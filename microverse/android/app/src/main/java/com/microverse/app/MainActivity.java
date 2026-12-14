package com.microverse.app;

import android.Manifest;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.util.Log;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.webkit.ConsoleMessage;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.TextView;
import android.widget.Toast;

import org.json.JSONObject;

/**
 * Single-activity shell. The lab itself (interpreter, physics engines, 3D renderer, UI) is the
 * TypeScript app bundled under assets/www; this activity hosts it in a WebView and provides the
 * native services it cannot get from the web platform: speech recognition, text-to-speech,
 * Keystore-encrypted secrets, the share sheet and the back button.
 */
public class MainActivity extends Activity {
    static final String TAG = "Microverse";
    /** The bundled app is served from this virtual https origin (never from file://). */
    static final String ORIGIN_HOST = "appassets.androidplatform.net";
    static final String START_URL = "https://" + ORIGIN_HOST + "/www/index.html";
    static final int REQ_MIC = 41;

    private FrameLayout root;
    private WebView web;
    private AssetServer assets;
    private NativeBridge bridge;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        root = new FrameLayout(this);
        root.setBackgroundColor(Color.parseColor("#05070B"));
        setContentView(root);
        applyInsets();

        assets = new AssetServer(getAssets());
        bridge = new NativeBridge(this);
        if (!createWebView()) return;
        if (savedInstanceState != null) web.restoreState(savedInstanceState);
        if (web.getUrl() == null) web.loadUrl(START_URL);
    }

    /** Edge-to-edge (enforced from Android 15): keep the page clear of system bars, cutouts and the keyboard. */
    private void applyInsets() {
        root.setOnApplyWindowInsetsListener(new View.OnApplyWindowInsetsListener() {
            @Override
            public WindowInsets onApplyWindowInsets(View v, WindowInsets insets) {
                int l, t, r, b;
                if (Build.VERSION.SDK_INT >= 30) {
                    Insets bars = insets.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
                    Insets ime = insets.getInsets(WindowInsets.Type.ime());
                    l = bars.left; t = bars.top; r = bars.right; b = Math.max(bars.bottom, ime.bottom);
                } else {
                    l = insets.getSystemWindowInsetLeft(); t = insets.getSystemWindowInsetTop();
                    r = insets.getSystemWindowInsetRight(); b = insets.getSystemWindowInsetBottom();
                }
                v.setPadding(l, t, r, b);
                return insets;
            }
        });
    }

    private boolean createWebView() {
        try {
            web = new WebView(this);
        } catch (RuntimeException e) {
            // WebView provider missing/disabled or being updated
            Log.e(TAG, "WebView unavailable", e);
            TextView tv = new TextView(this);
            tv.setText(R.string.webview_missing);
            tv.setTextColor(Color.WHITE);
            tv.setPadding(48, 48, 48, 48);
            root.addView(tv);
            return false;
        }
        web.setBackgroundColor(Color.parseColor("#05070B"));
        root.addView(web, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        s.setMediaPlaybackRequiresUserGesture(true);
        s.setSupportZoom(false);
        s.setBuiltInZoomControls(false);
        s.setTextZoom(100);
        s.setOffscreenPreRaster(true);
        if ((getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0) WebView.setWebContentsDebuggingEnabled(true);

        web.addJavascriptInterface(bridge, "MicroverseNative");
        web.setWebViewClient(new ShellClient());
        web.setWebChromeClient(new WebChromeClient() {
            // Having a WebChromeClient enables the default alert()/confirm() dialogs used by the app.
            @Override
            public boolean onConsoleMessage(ConsoleMessage m) {
                if (m.messageLevel() == ConsoleMessage.MessageLevel.ERROR)
                    Log.w(TAG, "js: " + m.message() + " @" + m.sourceId() + ":" + m.lineNumber());
                return true;
            }
        });
        return true;
    }

    private class ShellClient extends WebViewClient {
        @Override
        public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest req) {
            Uri u = req.getUrl();
            if (ORIGIN_HOST.equals(u.getHost())) return assets.serve(u);
            return null; // network (Claude API, optional sim server) goes through normally
        }

        @Override
        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest req) {
            Uri u = req.getUrl();
            if (ORIGIN_HOST.equals(u.getHost())) return false;
            // the page never navigates away: anything else opens outside the app
            openExternal(u.toString());
            return true;
        }

        @Override
        public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
            // The renderer was killed (usually low memory with a heavy 3D scene). Rebuild instead of crashing.
            Log.w(TAG, "renderer gone, crashed=" + detail.didCrash());
            root.removeView(web);
            web.destroy();
            web = null;
            if (createWebView()) {
                web.loadUrl(START_URL);
                Toast.makeText(MainActivity.this, R.string.renderer_restart, Toast.LENGTH_LONG).show();
            }
            return true;
        }
    }

    // ------------------------------------------------------------------ services used by NativeBridge

    /** Delivers an event to window.__mvNative on the UI thread. */
    void emit(final JSONObject event) {
        runOnUiThread(new Runnable() {
            @Override
            public void run() {
                if (web == null) return;
                web.evaluateJavascript("window.__mvNative && window.__mvNative(" + JSONObject.quote(event.toString()) + ")", null);
            }
        });
    }

    boolean hasMicPermission() {
        return checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED;
    }

    void requestMicPermission() {
        requestPermissions(new String[] { Manifest.permission.RECORD_AUDIO }, REQ_MIC);
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        if (requestCode != REQ_MIC) return;
        boolean granted = grantResults.length > 0 && grantResults[0] == PackageManager.PERMISSION_GRANTED;
        bridge.onMicPermission(granted);
    }

    void openExternal(String url) {
        Uri u = Uri.parse(url);
        String scheme = u.getScheme();
        if (scheme == null || !(scheme.equals("https") || scheme.equals("mailto"))) {
            Log.w(TAG, "blocked external url scheme: " + scheme);
            return;
        }
        try {
            startActivity(new Intent(Intent.ACTION_VIEW, u).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
        } catch (ActivityNotFoundException e) {
            Toast.makeText(this, R.string.no_app_for_link, Toast.LENGTH_SHORT).show();
        }
    }

    // ------------------------------------------------------------------ lifecycle

    @Override
    public void onBackPressed() {
        if (web == null) { super.onBackPressed(); return; }
        // the web app owns navigation: it answers true when it handled the back press
        web.evaluateJavascript("(function(){try{return !!(window.__mvBack&&window.__mvBack());}catch(e){return false;}})()",
            new ValueCallback<String>() {
                @Override
                public void onReceiveValue(String handled) {
                    if (!"true".equals(handled)) moveTaskToBack(true);
                }
            });
    }

    @Override
    protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        if (web != null) web.saveState(out);
    }

    @Override
    protected void onPause() {
        super.onPause();
        bridge.onPause();
        if (web != null) web.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (web != null) web.onResume();
    }

    @Override
    protected void onDestroy() {
        bridge.destroy();
        if (web != null) {
            root.removeView(web);
            web.destroy();
            web = null;
        }
        super.onDestroy();
    }
}
