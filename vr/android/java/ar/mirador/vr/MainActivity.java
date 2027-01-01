package ar.mirador.vr;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.app.AlertDialog;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.SharedPreferences;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.BatteryManager;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
import android.util.DisplayMetrics;
import android.util.Log;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowManager;
import android.webkit.ConsoleMessage;
import android.webkit.PermissionRequest;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import java.io.ByteArrayOutputStream;
import java.io.FileNotFoundException;
import java.io.IOException;
import java.io.InputStream;
import java.math.BigInteger;
import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.util.ArrayList;
import java.util.List;
import org.json.JSONException;
import org.json.JSONObject;

public final class MainActivity extends Activity {
    private static final String TAG = "Mirador";

    private ServidorLocal servidor;
    private Navegador navegador;
    private Medios medios;
    private Voz voz;
    private WebView visor;
    private FrameLayout raiz;
    private SharedPreferences guardado;

    @Override
    protected void onCreate(Bundle estado) {
        super.onCreate(estado);
        guardado = getSharedPreferences("mirador", MODE_PRIVATE);
        anotarCaidas();
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        raiz = new FrameLayout(this);
        raiz.setBackgroundColor(0xFF0B1526);
        setContentView(raiz);
        medios = new Medios(this);
        voz = new Voz(this);

        FrameLayout detras = new FrameLayout(this);
        raiz.addView(detras, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        navegador = new Navegador(this, detras);

        String clave = new BigInteger(160, new SecureRandom()).toString(36);
        servidor = new ServidorLocal(clave, this::atender);
        try {
            servidor.iniciar();
            if (versionWeb() < WEB_MINIMA) avisar("Falta actualizar Android", "Mirador VR necesita una versión más nueva de \"Android System WebView\" (y de Chrome). "
                    + "Actualizalos desde Play Store y volvé a abrir la app.\n\nVersión instalada: " + paqueteWeb());
            abrirVisor();
            String caida = guardado.getString("caida", null);
            if (caida != null) {
                guardado.edit().remove("caida").apply();
                avisar("La última vez se cerró por un error", caida);
            }
        } catch (Exception | LinkageError e) {
            Log.e(TAG, "No arrancó", e);
            avisar("No se pudo iniciar Mirador VR", detalle(e));
        }
    }

    // ---- Si algo falla, que se pueda ver y copiar en el teléfono ----

    private static final int WEB_MINIMA = 99; // la primera con todo lo que usan los paneles

    private static String paqueteWeb() {
        PackageInfo p = WebView.getCurrentWebViewPackage();
        return p == null ? "ninguna" : p.packageName + " " + p.versionName;
    }

    private static int versionWeb() {
        try {
            PackageInfo p = WebView.getCurrentWebViewPackage();
            return p == null ? WEB_MINIMA : Integer.parseInt(p.versionName.split("\\.")[0]);
        } catch (RuntimeException e) {
            return WEB_MINIMA; // numeración rara: se prueba igual
        }
    }

    private static String detalle(Throwable e) {
        String web;
        try {
            web = paqueteWeb();
        } catch (RuntimeException | LinkageError otro) {
            web = "desconocida";
        }
        return Build.MANUFACTURER + " " + Build.MODEL + " · Android " + Build.VERSION.RELEASE + " · WebView " + web + "\n\n" + Log.getStackTraceString(e);
    }

    /** Guarda el motivo antes de que Android cierre la app, para mostrarlo la próxima vez. No se envía a ningún lado. */
    private void anotarCaidas() {
        SharedPreferences donde = guardado;
        Thread.UncaughtExceptionHandler delSistema = Thread.getDefaultUncaughtExceptionHandler();
        if (delSistema instanceof Anotador) return;
        Thread.setDefaultUncaughtExceptionHandler(new Anotador(donde, delSistema));
    }

    private static final class Anotador implements Thread.UncaughtExceptionHandler {
        private final SharedPreferences donde;
        private final Thread.UncaughtExceptionHandler delSistema;

        Anotador(SharedPreferences donde, Thread.UncaughtExceptionHandler delSistema) {
            this.donde = donde;
            this.delSistema = delSistema;
        }

        @SuppressLint("ApplySharedPref")
        @Override
        public void uncaughtException(Thread hilo, Throwable e) {
            donde.edit().putString("caida", detalle(e)).commit(); // commit: hay que esperar a que quede escrito
            if (delSistema != null) delSistema.uncaughtException(hilo, e);
        }
    }

    private void avisar(String titulo, String texto) {
        new AlertDialog.Builder(this, android.R.style.Theme_DeviceDefault_Dialog_Alert)
                .setTitle(titulo)
                .setMessage(texto)
                .setPositiveButton("Cerrar", null)
                .setNeutralButton("Copiar", (d, cual) ->
                        ((ClipboardManager) getSystemService(CLIPBOARD_SERVICE)).setPrimaryClip(ClipData.newPlainText(titulo, texto)))
                .show();
    }

    @SuppressLint("SetJavaScriptEnabled")
    private void abrirVisor() {
        visor = new WebView(this);
        visor.setBackgroundColor(0xFF0B1526);
        WebSettings s = visor.getSettings();
        s.setJavaScriptEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setTextZoom(100);
        String base = servidor.raiz();
        visor.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest pedido) {
                return !pedido.getUrl().toString().startsWith(base);
            }

            @Override
            public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail detalle) {
                raiz.removeView(v);
                v.destroy();
                abrirVisor();
                return true;
            }
        });
        visor.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onPermissionRequest(PermissionRequest pedido) {
                boolean propio = base.startsWith(pedido.getOrigin().toString());
                for (String recurso : pedido.getResources()) {
                    if (propio && PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(recurso) && tiene(Manifest.permission.CAMERA)) {
                        pedido.grant(new String[] {recurso});
                        return;
                    }
                }
                pedido.deny();
            }

            @Override
            public boolean onConsoleMessage(ConsoleMessage m) {
                Log.i(TAG, m.message() + " (" + m.lineNumber() + ")");
                return true;
            }
        });
        raiz.addView(visor, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        visor.requestFocus();
        visor.loadUrl(base + "index.html");
    }

    // ---- Pedidos del motor VR (llegan en hilos del servidor) ----

    private ServidorLocal.Respuesta atender(ServidorLocal.Pedido p) throws Exception {
        if (!p.ruta.startsWith("api/")) return recurso(p.ruta);
        boolean video = !"foto".equals(p.texto("tipo", "video"));
        switch (p.ruta.substring(4)) {
            case "sistema":
                return ServidorLocal.Respuesta.json(sistema());
            case "ajustes":
                if ("POST".equals(p.metodo)) guardado.edit().putString("ajustes", new String(p.cuerpo, StandardCharsets.UTF_8)).apply();
                return ServidorLocal.Respuesta.json(guardado.getString("ajustes", "{}"));
            case "permisos":
                runOnUiThread(() -> pedirPermiso(p.texto("cual", "")));
                return ServidorLocal.Respuesta.vacia();
            case "medios/lista":
                return ServidorLocal.Respuesta.json(medios.lista(video));
            case "medios/archivo":
                return medios.archivo(video, (long) p.numero("id", -1));
            case "medios/mini":
                return medios.miniatura(video, (long) p.numero("id", -1));
            case "voz":
                return ServidorLocal.Respuesta.json(voz.escuchar());
            case "nav/cuadro":
                return navegador.siguiente((long) p.numero("visto", 0));
            case "nav/estado":
                return ServidorLocal.Respuesta.json(navegador.estado());
            case "nav/abrir":
                return enPantalla(() -> navegador.abrir());
            case "nav/pausar":
                return enPantalla(() -> navegador.pausar());
            case "nav/ir":
                return enPantalla(() -> navegador.ir(p.texto("url", "")));
            case "nav/atras":
                return enPantalla(() -> navegador.atras());
            case "nav/adelante":
                return enPantalla(() -> navegador.adelante());
            case "nav/recargar":
                return enPantalla(() -> navegador.recargar());
            case "nav/toque":
                return enPantalla(() -> navegador.tocar((int) p.numero("fase", 3), p.numero("x", 0), p.numero("y", 0)));
            case "nav/texto":
                return enPantalla(() -> navegador.escribir(p.texto("t", "")));
            case "nav/tecla":
                return enPantalla(() -> navegador.tecla(p.texto("t", "")));
            default:
                return null;
        }
    }

    private ServidorLocal.Respuesta enPantalla(Runnable accion) {
        runOnUiThread(accion);
        return ServidorLocal.Respuesta.vacia();
    }

    private ServidorLocal.Respuesta recurso(String ruta) throws IOException {
        if (ruta.contains("..")) return null;
        try (InputStream entrada = getAssets().open("web/" + ruta)) {
            ByteArrayOutputStream salida = new ByteArrayOutputStream(Math.max(entrada.available(), 1024));
            byte[] bloque = new byte[64 << 10];
            int n;
            while ((n = entrada.read(bloque)) > 0) salida.write(bloque, 0, n);
            return ServidorLocal.Respuesta.bytes(tipo(ruta), salida.toByteArray());
        } catch (FileNotFoundException e) {
            return null;
        }
    }

    private static String tipo(String ruta) {
        if (ruta.endsWith(".html")) return "text/html; charset=utf-8";
        if (ruta.endsWith(".js")) return "text/javascript; charset=utf-8";
        if (ruta.endsWith(".css")) return "text/css; charset=utf-8";
        if (ruta.endsWith(".wasm")) return "application/wasm";
        if (ruta.endsWith(".woff2")) return "font/woff2";
        return "application/octet-stream";
    }

    @SuppressWarnings("deprecation")
    private String sistema() throws JSONException {
        // Las medidas reales de la pantalla definen dónde va cada imagen detrás de los lentes.
        DisplayMetrics m = new DisplayMetrics();
        getWindowManager().getDefaultDisplay().getRealMetrics(m);
        Intent bateria = registerReceiver(null, new IntentFilter(Intent.ACTION_BATTERY_CHANGED));
        int nivel = bateria == null ? -1 : bateria.getIntExtra(BatteryManager.EXTRA_LEVEL, -1);
        int escala = bateria == null ? 100 : Math.max(1, bateria.getIntExtra(BatteryManager.EXTRA_SCALE, 100));
        boolean galeria = false;
        for (String permiso : deGaleria()) galeria |= tiene(permiso);
        return new JSONObject()
                .put("anchoMm", m.widthPixels / m.xdpi * 25.4)
                .put("altoMm", m.heightPixels / m.ydpi * 25.4)
                .put("camara", tiene(Manifest.permission.CAMERA))
                .put("microfono", tiene(Manifest.permission.RECORD_AUDIO))
                .put("galeria", galeria)
                .put("voz", voz.disponible())
                .put("bateria", nivel < 0 ? -1 : nivel * 100 / escala)
                .toString();
    }

    // ---- Permisos ----

    private boolean tiene(String permiso) {
        return checkSelfPermission(permiso) == PackageManager.PERMISSION_GRANTED;
    }

    private static List<String> deGaleria() {
        List<String> l = new ArrayList<>();
        if (Build.VERSION.SDK_INT >= 33) {
            l.add("android.permission.READ_MEDIA_VIDEO");
            l.add("android.permission.READ_MEDIA_IMAGES");
            if (Build.VERSION.SDK_INT >= 34) l.add("android.permission.READ_MEDIA_VISUAL_USER_SELECTED");
        } else {
            l.add(Manifest.permission.READ_EXTERNAL_STORAGE);
        }
        return l;
    }

    private void pedirPermiso(String cual) {
        List<String> pedidos = new ArrayList<>();
        if ("camara".equals(cual)) pedidos.add(Manifest.permission.CAMERA);
        else if ("microfono".equals(cual)) pedidos.add(Manifest.permission.RECORD_AUDIO);
        else if ("galeria".equals(cual)) pedidos.addAll(deGaleria());
        else return;
        // Si ya lo negaron dos veces, Android no vuelve a preguntar: hay que ir a los ajustes de la app.
        String marca = "pedido-" + cual;
        if (guardado.getBoolean(marca, false) && !shouldShowRequestPermissionRationale(pedidos.get(0))) {
            startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", getPackageName(), null)));
            return;
        }
        guardado.edit().putBoolean(marca, true).apply();
        requestPermissions(pedidos.toArray(new String[0]), 1);
    }

    @Override
    public void onRequestPermissionsResult(int codigo, String[] permisos, int[] resultados) {
        avisar("permisos");
    }

    private void avisar(String evento) {
        if (visor != null) visor.evaluateJavascript("window.dispatchEvent(new Event('mirador-" + evento + "'))", null);
    }

    // ---- Ciclo de vida ----

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        // En el visor, "atrás" vuelve al menú; en la portada, sale de la app.
        if (visor == null) {
            super.onBackPressed();
            return;
        }
        visor.evaluateJavascript("!!(window.miradorAtras&&window.miradorAtras())", r -> {
            if (!"true".equals(r)) finish();
        });
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onWindowFocusChanged(boolean conFoco) {
        super.onWindowFocusChanged(conFoco);
        if (conFoco) {
            getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN
                    | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                    | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
        }
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (visor != null) visor.onResume();
        avisar("permisos"); // puede volver de los ajustes de Android
    }

    @Override
    protected void onPause() {
        if (visor != null) visor.onPause();
        navegador.pausar();
        super.onPause();
    }

    @Override
    protected void onDestroy() {
        servidor.detener();
        navegador.cerrar();
        voz.soltar();
        if (visor != null) {
            raiz.removeView(visor);
            visor.destroy();
            visor = null;
        }
        super.onDestroy();
    }
}
