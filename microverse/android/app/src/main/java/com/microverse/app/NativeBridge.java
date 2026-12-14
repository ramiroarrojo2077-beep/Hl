package com.microverse.app;

import android.app.ActivityManager;
import android.content.ClipData;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.net.Uri;
import android.os.Handler;
import android.os.Looper;
import android.util.Base64;
import android.util.Log;
import android.webkit.JavascriptInterface;

import org.json.JSONException;
import org.json.JSONObject;

import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;

/**
 * The object exposed to the page as window.MicroverseNative (see web/src/platform/bridge.ts for
 * the contract). Methods are called on a WebView binder thread; anything touching Android UI or
 * the speech services is posted to the main thread. Asynchronous results go back as events.
 */
final class NativeBridge {
    private final MainActivity activity;
    private final Handler main = new Handler(Looper.getMainLooper());
    private final SpeechController speech;
    private final TtsController tts;
    private final SecretStore secrets;

    NativeBridge(MainActivity activity) {
        this.activity = activity;
        this.speech = new SpeechController(activity, new SpeechController.Sink() {
            @Override
            public void event(String name, JSONObject extra) {
                emit("speech", name, extra);
            }
        });
        this.tts = new TtsController(activity, new TtsController.Sink() {
            @Override
            public void event(String name, String id) {
                JSONObject o = new JSONObject();
                try { o.put("id", id); } catch (JSONException ignored) { }
                emit("tts", name, o);
            }
        });
        this.secrets = new SecretStore(activity);
    }

    private void emit(String type, String event, JSONObject extra) {
        try {
            JSONObject o = extra != null ? extra : new JSONObject();
            o.put("type", type);
            o.put("event", event);
            activity.emit(o);
        } catch (JSONException e) {
            Log.e(MainActivity.TAG, "emit", e);
        }
    }

    // ---------------------------------------------------------------- speech recognition

    private String pendingLang;

    @JavascriptInterface
    public boolean speechAvailable() {
        return speech.available();
    }

    @JavascriptInterface
    public void startListening(final String lang) {
        main.post(new Runnable() {
            @Override
            public void run() {
                if (!activity.hasMicPermission()) {
                    pendingLang = lang;
                    activity.requestMicPermission();
                    return;
                }
                speech.start(lang);
            }
        });
    }

    void onMicPermission(boolean granted) {
        JSONObject o = new JSONObject();
        try {
            o.put("type", "permission");
            o.put("name", "mic");
            o.put("granted", granted);
        } catch (JSONException ignored) { }
        activity.emit(o);
        String lang = pendingLang;
        pendingLang = null;
        if (granted && lang != null) speech.start(lang);
    }

    @JavascriptInterface
    public void stopListening() {
        main.post(new Runnable() {
            @Override
            public void run() { speech.stop(); }
        });
    }

    @JavascriptInterface
    public void cancelListening() {
        main.post(new Runnable() {
            @Override
            public void run() { speech.cancel(); }
        });
    }

    // ---------------------------------------------------------------- text to speech

    @JavascriptInterface
    public boolean ttsAvailable() {
        return tts.available();
    }

    @JavascriptInterface
    public void ttsSpeak(final String text, final String id, final double rate) {
        main.post(new Runnable() {
            @Override
            public void run() { tts.speak(text, id, (float) rate); }
        });
    }

    @JavascriptInterface
    public void ttsStop() {
        main.post(new Runnable() {
            @Override
            public void run() { tts.stop(); }
        });
    }

    // ---------------------------------------------------------------- secrets (Keystore AES-GCM)

    @JavascriptInterface
    public String secretGet(String key) {
        return secrets.get(key);
    }

    @JavascriptInterface
    public boolean secretSet(String key, String value) {
        return secrets.set(key, value);
    }

    @JavascriptInterface
    public void secretDelete(String key) {
        secrets.delete(key);
    }

    // ---------------------------------------------------------------- sharing, links, device info

    @JavascriptInterface
    public void share(final String title, final String text) {
        main.post(new Runnable() {
            @Override
            public void run() {
                Intent send = new Intent(Intent.ACTION_SEND);
                send.setType("text/plain");
                send.putExtra(Intent.EXTRA_SUBJECT, title);
                send.putExtra(Intent.EXTRA_TEXT, text);
                activity.startActivity(Intent.createChooser(send, title));
            }
        });
    }

    @JavascriptInterface
    public void shareImage(final String dataUrl, final String title) {
        final int comma = dataUrl.indexOf(',');
        if (!dataUrl.startsWith("data:image/png;base64,") || comma < 0) {
            Log.w(MainActivity.TAG, "shareImage: unsupported data url");
            return;
        }
        final File file;
        try {
            byte[] png = Base64.decode(dataUrl.substring(comma + 1), Base64.DEFAULT);
            File dir = new File(activity.getCacheDir(), ShareProvider.DIR);
            if (!dir.isDirectory() && !dir.mkdirs()) throw new IOException("cannot create " + dir);
            File[] old = dir.listFiles();
            if (old != null) for (File f : old) //noinspection ResultOfMethodCallIgnored
                f.delete();
            file = new File(dir, "microverse-" + System.currentTimeMillis() + ".png");
            FileOutputStream out = new FileOutputStream(file);
            try { out.write(png); } finally { out.close(); }
        } catch (IOException | IllegalArgumentException e) {
            Log.e(MainActivity.TAG, "shareImage", e);
            return;
        }
        main.post(new Runnable() {
            @Override
            public void run() {
                Uri uri = ShareProvider.uriFor(file);
                Intent send = new Intent(Intent.ACTION_SEND);
                send.setType("image/png");
                send.putExtra(Intent.EXTRA_STREAM, uri);
                send.putExtra(Intent.EXTRA_SUBJECT, title);
                send.setClipData(ClipData.newRawUri(title, uri));
                send.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                Intent chooser = Intent.createChooser(send, title);
                chooser.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                activity.startActivity(chooser);
            }
        });
    }

    @JavascriptInterface
    public void openUrl(final String url) {
        main.post(new Runnable() {
            @Override
            public void run() { activity.openExternal(url); }
        });
    }

    @JavascriptInterface
    public String appVersion() {
        try {
            PackageInfo pi = activity.getPackageManager().getPackageInfo(activity.getPackageName(), 0);
            return pi.versionName;
        } catch (Exception e) {
            return "?";
        }
    }

    /** Total device RAM in MB (used to choose a lighter simulation level on small devices). */
    @JavascriptInterface
    public int memoryClass() {
        ActivityManager am = (ActivityManager) activity.getSystemService(Context.ACTIVITY_SERVICE);
        ActivityManager.MemoryInfo mi = new ActivityManager.MemoryInfo();
        am.getMemoryInfo(mi);
        return (int) (mi.totalMem / (1024 * 1024));
    }

    // ---------------------------------------------------------------- lifecycle

    void onPause() {
        main.post(new Runnable() {
            @Override
            public void run() {
                speech.interrupt();
                tts.stop();
            }
        });
    }

    void destroy() {
        speech.destroy();
        tts.destroy();
    }
}
