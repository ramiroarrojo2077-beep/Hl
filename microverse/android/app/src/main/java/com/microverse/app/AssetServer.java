package com.microverse.app;

import android.content.res.AssetManager;
import android.net.Uri;
import android.webkit.WebResourceResponse;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * Serves the bundled web app (assets/www) from https://appassets.androidplatform.net/www/…
 * A real https origin (instead of file://) gives the page a secure context, working ES-module
 * workers, localStorage and normal CORS behaviour for the optional Claude API calls.
 */
final class AssetServer {
    private static final String PREFIX = "www";
    private static final Map<String, String> MIME = new HashMap<String, String>();
    static {
        MIME.put("html", "text/html");
        MIME.put("js", "text/javascript");
        MIME.put("mjs", "text/javascript");
        MIME.put("css", "text/css");
        MIME.put("json", "application/json");
        MIME.put("svg", "image/svg+xml");
        MIME.put("png", "image/png");
        MIME.put("jpg", "image/jpeg");
        MIME.put("jpeg", "image/jpeg");
        MIME.put("webp", "image/webp");
        MIME.put("woff", "font/woff");
        MIME.put("woff2", "font/woff2");
        MIME.put("ttf", "font/ttf");
        MIME.put("bin", "application/octet-stream");
        MIME.put("wasm", "application/wasm");
        MIME.put("txt", "text/plain");
    }

    private final AssetManager am;

    AssetServer(AssetManager am) {
        this.am = am;
    }

    WebResourceResponse serve(Uri uri) {
        List<String> seg = uri.getPathSegments();
        if (seg.isEmpty() || !PREFIX.equals(seg.get(0))) return notFound();
        StringBuilder path = new StringBuilder(PREFIX);
        for (int i = 1; i < seg.size(); i++) {
            String s = seg.get(i);
            if (s.isEmpty() || s.equals(".") || s.equals("..") || s.indexOf('\\') >= 0) return notFound();
            path.append('/').append(s);
        }
        if (seg.size() == 1) path.append("/index.html");
        String p = path.toString();
        try {
            InputStream in = am.open(p, AssetManager.ACCESS_STREAMING);
            String ext = p.substring(p.lastIndexOf('.') + 1).toLowerCase();
            String mime = MIME.containsKey(ext) ? MIME.get(ext) : "application/octet-stream";
            boolean text = mime.startsWith("text/") || mime.equals("application/json") || mime.equals("image/svg+xml");
            Map<String, String> headers = new HashMap<String, String>();
            // hashed bundle files never change within an install; index.html is re-read on each launch
            headers.put("Cache-Control", p.endsWith(".html") ? "no-cache" : "max-age=31536000, immutable");
            headers.put("X-Content-Type-Options", "nosniff");
            return new WebResourceResponse(mime, text ? "utf-8" : null, 200, "OK", headers, in);
        } catch (IOException e) {
            return notFound();
        }
    }

    private static WebResourceResponse notFound() {
        Map<String, String> headers = new HashMap<String, String>();
        return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", headers, new ByteArrayInputStream(new byte[0]));
    }
}
