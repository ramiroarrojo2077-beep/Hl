package com.microverse.app;

import android.content.Context;
import android.content.Intent;
import android.os.Bundle;
import android.os.SystemClock;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import android.util.Log;

import org.json.JSONException;
import org.json.JSONObject;

import java.util.ArrayList;

/**
 * Dictation with partial results. Android's recognizer stops after a pause, which would cut a long
 * question in half, so a session keeps restarting the recognizer and accumulates the recognized
 * segments until the user taps the microphone again (stop), the user stays silent after having
 * said something, or the session reaches MAX_SESSION_MS. Main thread only.
 */
final class SpeechController {
    interface Sink {
        void event(String name, JSONObject extra);
    }

    private static final long MAX_SESSION_MS = 90_000;
    private static final long RMS_INTERVAL_MS = 70;

    private final Context ctx;
    private final Sink sink;
    private SpeechRecognizer rec;
    private boolean active;
    private boolean stopRequested;
    private String lang = "es-AR";
    private final StringBuilder text = new StringBuilder();
    private long sessionStart;
    private long lastRms;

    SpeechController(Context ctx, Sink sink) {
        this.ctx = ctx;
        this.sink = sink;
    }

    boolean available() {
        return SpeechRecognizer.isRecognitionAvailable(ctx);
    }

    void start(String language) {
        if (active) return;
        if (!available()) { error(11, "recognizer unavailable"); return; }
        lang = language == null || language.isEmpty() ? "es-AR" : language;
        text.setLength(0);
        stopRequested = false;
        active = true;
        sessionStart = SystemClock.elapsedRealtime();
        listen();
    }

    private void listen() {
        destroyRecognizer();
        rec = SpeechRecognizer.createSpeechRecognizer(ctx);
        rec.setRecognitionListener(listener);
        Intent i = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
        i.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
        i.putExtra(RecognizerIntent.EXTRA_LANGUAGE, lang);
        i.putExtra(RecognizerIntent.EXTRA_LANGUAGE_PREFERENCE, lang);
        i.putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true);
        i.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1);
        // give the user time to think between phrases
        i.putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_COMPLETE_SILENCE_LENGTH_MILLIS, 2500L);
        i.putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_POSSIBLY_COMPLETE_SILENCE_LENGTH_MILLIS, 2000L);
        i.putExtra(RecognizerIntent.EXTRA_CALLING_PACKAGE, ctx.getPackageName());
        rec.startListening(i);
    }

    /** User tapped stop: finish the current segment and deliver the whole transcript. */
    void stop() {
        if (!active) return;
        stopRequested = true;
        if (rec != null) rec.stopListening();
    }

    /** Discard everything (user cancelled). No event: the page already reset its state. */
    void cancel() {
        if (!active) return;
        active = false;
        text.setLength(0);
        destroyRecognizer();
    }

    /** App went to background: deliver what was understood so far instead of losing it. */
    void interrupt() {
        if (!active) return;
        destroyRecognizer();
        finish();
    }

    void destroy() {
        active = false;
        destroyRecognizer();
    }

    private void destroyRecognizer() {
        if (rec != null) {
            try { rec.cancel(); } catch (RuntimeException ignored) { }
            rec.destroy();
            rec = null;
        }
    }

    private void finish() {
        active = false;
        String t = text.toString().trim();
        if (t.isEmpty()) error(7, "no match");
        else send("final", "text", t);
    }

    private void error(int code, String message) {
        active = false;
        JSONObject o = new JSONObject();
        try {
            o.put("code", code);
            o.put("message", message);
        } catch (JSONException ignored) { }
        sink.event("error", o);
    }

    private void send(String event, String key, Object value) {
        JSONObject o = new JSONObject();
        try { if (key != null) o.put(key, value); } catch (JSONException ignored) { }
        sink.event(event, o);
    }

    private static String first(Bundle b) {
        if (b == null) return "";
        ArrayList<String> r = b.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
        return r == null || r.isEmpty() || r.get(0) == null ? "" : r.get(0).trim();
    }

    private String joined(String segment) {
        if (segment.isEmpty()) return text.toString().trim();
        return text.length() == 0 ? segment : text.toString().trim() + " " + segment;
    }

    private boolean shouldContinue() {
        return active && !stopRequested && SystemClock.elapsedRealtime() - sessionStart < MAX_SESSION_MS;
    }

    private final RecognitionListener listener = new RecognitionListener() {
        @Override public void onReadyForSpeech(Bundle params) { send("ready", null, null); }
        @Override public void onBeginningOfSpeech() { send("begin", null, null); }

        @Override
        public void onRmsChanged(float rmsdB) {
            long now = SystemClock.elapsedRealtime();
            if (now - lastRms < RMS_INTERVAL_MS) return;
            lastRms = now;
            // typical range is about -2..10 dB
            double level = Math.max(0, Math.min(1, (rmsdB + 2) / 12.0));
            send("rms", "level", level);
        }

        @Override public void onBufferReceived(byte[] buffer) { }
        @Override public void onEndOfSpeech() { if (stopRequested) send("end", null, null); }

        @Override
        public void onError(int code) {
            if (!active) return;
            boolean silence = code == SpeechRecognizer.ERROR_NO_MATCH || code == SpeechRecognizer.ERROR_SPEECH_TIMEOUT;
            if (silence && text.length() > 0) {
                // silence after the user already said something: the question is complete
                destroyRecognizer();
                finish();
                return;
            }
            if (silence && stopRequested) { destroyRecognizer(); finish(); return; }
            Log.w(MainActivity.TAG, "speech error " + code);
            destroyRecognizer();
            error(code, "recognizer error " + code);
        }

        @Override
        public void onResults(Bundle results) {
            if (!active) return;
            String seg = first(results);
            if (!seg.isEmpty()) {
                if (text.length() > 0) text.append(' ');
                text.append(seg);
            }
            if (shouldContinue() && !seg.isEmpty()) {
                send("partial", "text", text.toString());
                listen(); // keep listening for the rest of a long question
            } else {
                destroyRecognizer();
                finish();
            }
        }

        @Override
        public void onPartialResults(Bundle partial) {
            if (!active) return;
            String seg = first(partial);
            if (!seg.isEmpty()) send("partial", "text", joined(seg));
        }

        @Override public void onEvent(int eventType, Bundle params) { }
    };
}
