package com.microverse.app;

import android.content.Context;
import android.os.Bundle;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.speech.tts.Voice;
import android.util.Log;

import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;

/**
 * Narration through the system TTS engine. Every utterance id the page sends gets exactly one
 * "done" or "error" event back (also when stopped), so the page's narrator never waits forever.
 * Utterances requested before the engine finished initializing are queued.
 */
final class TtsController {
    interface Sink {
        void event(String name, String id);
    }

    private static final int INITIALIZING = 0, READY = 1, FAILED = 2;

    private final Sink sink;
    private TextToSpeech tts;
    private volatile int state = INITIALIZING;
    private final List<String[]> queued = new ArrayList<String[]>();
    private final Set<String> inFlight = new LinkedHashSet<String>();
    private float rate = 1f;

    TtsController(Context ctx, Sink sink) {
        this.sink = sink;
        tts = new TextToSpeech(ctx.getApplicationContext(), new TextToSpeech.OnInitListener() {
            @Override
            public void onInit(int status) {
                if (status != TextToSpeech.SUCCESS) { fail(); return; }
                if (!pickSpanish()) { fail(); return; }
                tts.setOnUtteranceProgressListener(progress);
                state = READY;
                for (String[] q : queued) speak(q[0], q[1], rate);
                queued.clear();
            }
        });
    }

    /** False only once it is known that no usable Spanish voice exists. */
    boolean available() {
        return state != FAILED;
    }

    private void fail() {
        state = FAILED;
        for (String[] q : queued) sink.event("error", q[1]);
        queued.clear();
    }

    private boolean pickSpanish() {
        Locale[] prefs = { Locale.forLanguageTag("es-AR"), Locale.forLanguageTag("es-US"), Locale.forLanguageTag("es-MX"), Locale.forLanguageTag("es-ES"), Locale.forLanguageTag("es") };
        for (Locale l : prefs) {
            int r = tts.isLanguageAvailable(l);
            if (r >= TextToSpeech.LANG_AVAILABLE) {
                tts.setLanguage(l);
                try {
                    // prefer an offline voice when the engine offers one for that language
                    Set<Voice> voices = tts.getVoices();
                    if (voices != null) for (Voice v : voices)
                        if (v.getLocale().getLanguage().equals("es") && !v.isNetworkConnectionRequired() && v.getLocale().getCountry().equals(l.getCountry())) {
                            tts.setVoice(v);
                            break;
                        }
                } catch (RuntimeException e) {
                    Log.w(MainActivity.TAG, "tts voices", e);
                }
                return true;
            }
        }
        return false;
    }

    void speak(String text, String id, float r) {
        rate = r <= 0 ? 1f : r;
        if (state == FAILED) { sink.event("error", id); return; }
        if (state == INITIALIZING) { queued.add(new String[] { text, id }); return; }
        tts.setSpeechRate(rate);
        Bundle params = new Bundle();
        synchronized (inFlight) { inFlight.add(id); }
        int res = tts.speak(text, TextToSpeech.QUEUE_ADD, params, id);
        if (res != TextToSpeech.SUCCESS) finish(id, "error");
    }

    void stop() {
        for (String[] q : queued) sink.event("done", q[1]);
        queued.clear();
        if (state == READY) tts.stop();
        // engines do not reliably call onStop for queued utterances: release them all here
        List<String> ids;
        synchronized (inFlight) { ids = new ArrayList<String>(inFlight); inFlight.clear(); }
        for (String id : ids) sink.event("done", id);
    }

    void destroy() {
        if (tts != null) {
            tts.stop();
            tts.shutdown();
            tts = null;
        }
        state = FAILED;
    }

    private void finish(String id, String event) {
        boolean had;
        synchronized (inFlight) { had = inFlight.remove(id); }
        if (had) sink.event(event, id);
    }

    private final UtteranceProgressListener progress = new UtteranceProgressListener() {
        @Override public void onStart(String id) { sink.event("start", id); }
        @Override public void onDone(String id) { finish(id, "done"); }
        @Override public void onError(String id) { finish(id, "error"); }
        @Override public void onError(String id, int code) { finish(id, "error"); }
        @Override public void onStop(String id, boolean interrupted) { finish(id, "done"); }
    };
}
