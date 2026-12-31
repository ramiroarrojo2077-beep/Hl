package ar.mirador.vr;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.app.Presentation;
import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.PixelFormat;
import android.hardware.display.DisplayManager;
import android.hardware.display.VirtualDisplay;
import android.media.Image;
import android.media.ImageReader;
import android.net.Uri;
import android.os.Handler;
import android.os.HandlerThread;
import android.os.Looper;
import android.os.SystemClock;
import android.util.Log;
import android.view.InputDevice;
import android.view.KeyCharacterMap;
import android.view.KeyEvent;
import android.view.MotionEvent;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowManager;
import android.view.inputmethod.EditorInfo;
import android.view.inputmethod.InputConnection;
import android.webkit.GeolocationPermissions;
import android.webkit.JsPromptResult;
import android.webkit.JsResult;
import android.webkit.PermissionRequest;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import java.io.ByteArrayOutputStream;
import java.nio.ByteBuffer;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * Un navegador Android real que se dibuja en una pantalla virtual, no en la del teléfono.
 * Cada cuadro se comprime a JPEG y el motor VR lo pega sobre un panel 3D.
 *
 * Si el teléfono no entrega cuadros de la pantalla virtual, se pasa a un plan B más lento
 * (el navegador se dibuja a mano sobre una imagen; todo anda salvo los videos).
 */
final class Navegador {
    static final int ANCHO = 1120;
    static final int ALTO = 700;
    private static final int DENSIDAD = 280; // la página "ve" 640 × 400: tamaño de texto de celular
    private static final int ESPERA_PLAN_B_MS = 4000;
    private static final String TAG = "MiradorNavegador";

    private static final String JS_CAMPO =
            "(function(){var d=document,a=d.activeElement;while(a&&(a.shadowRoot||a.contentDocument)){d=a.shadowRoot||a.contentDocument;"
            + "if(!d.activeElement)break;a=d.activeElement}"
            + "var t=a&&a.tagName,e=!!a&&(a.isContentEditable||t==='TEXTAREA'||(t==='INPUT'&&!/^(button|submit|reset|checkbox|radio|range|color|file|image|hidden)$/i.test(a.type)));";

    private final Activity actividad;
    private final ViewGroup contenedorPlanB;
    private final Handler principal = new Handler(Looper.getMainLooper());
    private final HandlerThread hiloCuadros = new HandlerThread("mirador-cuadros");
    private final Object candado = new Object();
    private Handler manejadorCuadros;

    private WebView web;
    private ViewGroup marco; // contiene la página y, encima, los videos a pantalla completa
    private View videoCompleto;
    private WebChromeClient.CustomViewCallback alSalirDelVideo;
    private ImageReader lector;
    private VirtualDisplay pantalla;
    private Presentation presentacion;
    private boolean planB;
    private boolean abierto;
    private long inicioToque;

    // Compartido entre hilos, siempre con el candado.
    private byte[] cuadro;
    private long numero;
    private long entregado;
    private boolean pendiente;
    private Bitmap imagen;

    private volatile String url = "";
    private volatile String titulo = "";
    private volatile String error = "";
    private volatile int progreso = 100;
    private volatile boolean atras;
    private volatile boolean adelante;
    private volatile boolean campo;

    Navegador(Activity actividad, ViewGroup contenedorPlanB) {
        this.actividad = actividad;
        this.contenedorPlanB = contenedorPlanB;
    }

    /** WebView que se cree enfocado (así hay cursor y se puede escribir) y nunca llama al teclado del teléfono. */
    @SuppressLint("ViewConstructor")
    private static final class WebEnfocado extends WebView {
        WebEnfocado(Context c) {
            super(c);
        }

        @Override
        public boolean hasWindowFocus() {
            return true;
        }

        @Override
        public boolean onCheckIsTextEditor() {
            return false;
        }

        @Override
        public InputConnection onCreateInputConnection(EditorInfo info) {
            return null;
        }
    }

    // ---- Vida ----

    /** Hilo principal. */
    void abrir() {
        abierto = true;
        if (web != null) {
            web.onResume();
            return;
        }
        if (manejadorCuadros == null) {
            hiloCuadros.start();
            manejadorCuadros = new Handler(hiloCuadros.getLooper());
        }
        if (planB || !abrirEnPantallaVirtual()) abrirPlanB();
    }

    void pausar() {
        abierto = false;
        if (web != null) web.onPause();
    }

    void cerrar() {
        abierto = false;
        soltarVista();
        hiloCuadros.quitSafely();
    }

    private void soltarVista() {
        salirDelVideo();
        if (presentacion != null) {
            try {
                presentacion.dismiss();
            } catch (RuntimeException e) {
                Log.w(TAG, "Al cerrar la presentación", e);
            }
            presentacion = null;
        }
        if (web != null) {
            if (web.getParent() instanceof ViewGroup) ((ViewGroup) web.getParent()).removeView(web);
            web.destroy();
            web = null;
        }
        if (pantalla != null) pantalla.release();
        pantalla = null;
        if (lector != null) {
            ImageReader viejo = lector;
            lector = null;
            manejadorCuadros.post(viejo::close);
        }
    }

    private boolean abrirEnPantallaVirtual() {
        try {
            lector = ImageReader.newInstance(ANCHO, ALTO, PixelFormat.RGBA_8888, 3);
            lector.setOnImageAvailableListener(l -> {
                synchronized (candado) {
                    pendiente = true;
                }
                codificar();
            }, manejadorCuadros);
            DisplayManager dm = (DisplayManager) actividad.getSystemService(Context.DISPLAY_SERVICE);
            pantalla = dm.createVirtualDisplay("mirador-navegador", ANCHO, ALTO, DENSIDAD, lector.getSurface(), 0);
            if (pantalla == null) throw new IllegalStateException("sin pantalla virtual");
            presentacion = new Presentation(actividad, pantalla.getDisplay());
            presentacion.setCancelable(false);
            // Sin foco de ventana: si no, el visor dejaría de recibir el control Bluetooth.
            presentacion.getWindow().addFlags(WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_HARDWARE_ACCELERATED);
            web = crearWeb(presentacion.getContext());
            marco = new FrameLayout(presentacion.getContext());
            marco.addView(web, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
            presentacion.setContentView(marco);
            presentacion.show();
            enfocar();
        } catch (RuntimeException e) {
            Log.w(TAG, "No hay pantalla virtual", e);
            soltarVista();
            return false;
        }
        principal.postDelayed(() -> {
            boolean hayCuadros;
            synchronized (candado) {
                hayCuadros = numero > 0;
            }
            if (!hayCuadros && web != null && !planB && abierto) {
                Log.w(TAG, "La pantalla virtual no entrega cuadros: plan B");
                String seguir = url;
                soltarVista();
                abrirPlanB();
                if (!seguir.isEmpty()) web.loadUrl(seguir);
            }
        }, ESPERA_PLAN_B_MS);
        return true;
    }

    private void abrirPlanB() {
        planB = true;
        WebView esta = crearWeb(actividad);
        web = esta;
        web.setLayerType(View.LAYER_TYPE_SOFTWARE, null);
        marco = contenedorPlanB;
        contenedorPlanB.addView(web, new FrameLayout.LayoutParams(ANCHO, ALTO));
        enfocar();
        Bitmap mapa = Bitmap.createBitmap(ANCHO, ALTO, Bitmap.Config.ARGB_8888);
        Canvas lienzo = new Canvas(mapa);
        principal.post(new Runnable() {
            @Override
            public void run() {
                if (web != esta) return; // se cerró o se rearmó: ese otro tiene su propio ciclo
                if (abierto) {
                    synchronized (candado) {
                        if (entregado >= numero) {
                            lienzo.save();
                            lienzo.translate(-web.getScrollX(), -web.getScrollY());
                            web.draw(lienzo);
                            lienzo.restore();
                            publicar(mapa);
                        }
                    }
                }
                principal.postDelayed(this, 110);
            }
        });
    }

    private void enfocar() {
        web.setFocusableInTouchMode(true);
        web.requestFocus();
        web.dispatchWindowFocusChanged(true);
    }

    // ---- Cuadros ----

    /** Convierte el último cuadro solo cuando el visor ya se llevó el anterior: no se gasta batería de más. */
    private void codificar() {
        synchronized (candado) {
            if (!pendiente || entregado < numero || lector == null) return;
            pendiente = false;
            try (Image foto = lector.acquireLatestImage()) {
                if (foto == null) return;
                Image.Plane plano = foto.getPlanes()[0];
                int anchoFila = plano.getRowStride() / plano.getPixelStride();
                if (imagen == null || imagen.getWidth() != anchoFila) imagen = Bitmap.createBitmap(anchoFila, ALTO, Bitmap.Config.ARGB_8888);
                ByteBuffer datos = plano.getBuffer();
                datos.rewind();
                // La última fila puede venir sin el relleno final.
                if (datos.remaining() < anchoFila * ALTO * 4) {
                    ByteBuffer completo = ByteBuffer.allocate(anchoFila * ALTO * 4);
                    completo.put(datos);
                    completo.rewind();
                    datos = completo;
                }
                imagen.copyPixelsFromBuffer(datos);
                publicar(imagen);
            } catch (IllegalStateException e) {
                Log.w(TAG, "Cuadro perdido", e);
            }
        }
    }

    private void publicar(Bitmap mapa) {
        ByteArrayOutputStream salida = new ByteArrayOutputStream(160 << 10);
        Bitmap recorte = mapa.getWidth() == ANCHO ? mapa : Bitmap.createBitmap(mapa, 0, 0, ANCHO, ALTO);
        recorte.compress(Bitmap.CompressFormat.JPEG, 82, salida);
        if (recorte != mapa) recorte.recycle();
        cuadro = salida.toByteArray();
        numero++;
        candado.notifyAll();
    }

    /** Espera un cuadro más nuevo que el que ya tiene el visor. Null si no hubo cambios en la página. */
    ServidorLocal.Respuesta siguiente(long visto) throws InterruptedException {
        synchronized (candado) {
            entregado = Math.max(entregado, Math.min(visto, numero));
            if (pendiente && manejadorCuadros != null) manejadorCuadros.post(this::codificar);
            long limite = SystemClock.uptimeMillis() + 1500;
            // Si "visto" es mayor, el visor se reinició: se le manda lo que haya.
            while (numero == visto || numero == 0) {
                long falta = limite - SystemClock.uptimeMillis();
                if (falta <= 0) return ServidorLocal.Respuesta.vacia();
                candado.wait(falta);
            }
            return ServidorLocal.Respuesta.bytes("image/jpeg", cuadro).con("X-Cuadro", Long.toString(numero));
        }
    }

    // ---- Acciones (hilo principal) ----

    void ir(String destino) {
        if (web == null || !esWeb(destino)) return;
        error = "";
        campo = false;
        url = destino;
        web.loadUrl(destino);
    }

    private boolean salirDelVideo() {
        if (videoCompleto == null) return false;
        marco.removeView(videoCompleto);
        videoCompleto = null;
        alSalirDelVideo.onCustomViewHidden();
        return true;
    }

    void atras() {
        if (salirDelVideo()) return;
        if (web != null && web.canGoBack()) web.goBack();
    }

    void adelante() {
        if (web != null && web.canGoForward()) web.goForward();
    }

    void recargar() {
        if (web != null) web.reload();
    }

    /** fase: 0 apoya, 1 mueve, 2 levanta, 3 cancela. Coordenadas de 0 a 1. */
    void tocar(int fase, double x, double y) {
        if (web == null) return;
        long ahora = SystemClock.uptimeMillis();
        if (fase == 0) inicioToque = ahora;
        int accion = fase == 0 ? MotionEvent.ACTION_DOWN : fase == 1 ? MotionEvent.ACTION_MOVE : fase == 2 ? MotionEvent.ACTION_UP : MotionEvent.ACTION_CANCEL;
        float px = (float) (Math.max(0, Math.min(1, x)) * (ANCHO - 1));
        float py = (float) (Math.max(0, Math.min(1, y)) * (ALTO - 1));
        MotionEvent evento = MotionEvent.obtain(inicioToque, ahora, accion, px, py, 0);
        evento.setSource(InputDevice.SOURCE_TOUCHSCREEN);
        marco.dispatchTouchEvent(evento);
        evento.recycle();
        if (fase == 2) principal.postDelayed(this::revisarCampo, 350);
    }

    private void revisarCampo() {
        if (web != null) web.evaluateJavascript(JS_CAMPO + "return e})()", r -> campo = "true".equals(r));
    }

    void escribir(String texto) {
        if (web == null || texto.isEmpty()) return;
        String js = JS_CAMPO + "return e&&d.execCommand('insertText',false," + JSONObject.quote(texto) + ")})()";
        web.evaluateJavascript(js, r -> {
            if ("true".equals(r) || web == null) return;
            // Campos dentro de marcos de otro sitio: se escribe como un teclado físico.
            KeyEvent[] teclas = KeyCharacterMap.load(KeyCharacterMap.VIRTUAL_KEYBOARD).getEvents(texto.toCharArray());
            if (teclas != null) for (KeyEvent k : teclas) web.dispatchKeyEvent(k);
        });
    }

    void tecla(String nombre) {
        if (web == null) return;
        int codigo = "enter".equals(nombre) ? KeyEvent.KEYCODE_ENTER : "borrar".equals(nombre) ? KeyEvent.KEYCODE_DEL : 0;
        if (codigo == 0) return;
        web.dispatchKeyEvent(new KeyEvent(KeyEvent.ACTION_DOWN, codigo));
        web.dispatchKeyEvent(new KeyEvent(KeyEvent.ACTION_UP, codigo));
    }

    String estado() throws JSONException {
        return new JSONObject().put("url", url).put("titulo", titulo).put("progreso", progreso).put("atras", atras || videoCompleto != null)
                .put("adelante", adelante).put("campo", campo).put("error", error).put("planB", planB).toString();
    }

    // ---- WebView ----

    private static boolean esWeb(String u) {
        return u != null && (u.startsWith("https://") || u.startsWith("http://"));
    }

    private void actualizar(WebView v) {
        if (v.getUrl() != null) url = v.getUrl();
        titulo = v.getTitle() == null ? "" : v.getTitle();
        atras = v.canGoBack();
        adelante = v.canGoForward();
    }

    @SuppressLint("SetJavaScriptEnabled")
    private WebView crearWeb(Context contexto) {
        WebView v = new WebEnfocado(contexto);
        v.setBackgroundColor(Color.WHITE);
        WebSettings s = v.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setLoadWithOverviewMode(true);
        s.setUseWideViewPort(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setSupportMultipleWindows(false); // los "abrir en otra pestaña" siguen en este panel
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        v.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView w, WebResourceRequest pedido) {
                String destino = pedido.getUrl().toString();
                if (esWeb(destino)) return false;
                // Enlaces que quieren abrir otra app: si traen una versión web, se usa esa.
                if (destino.startsWith("intent:")) {
                    try {
                        String web = Intent.parseUri(destino, Intent.URI_INTENT_SCHEME).getStringExtra("browser_fallback_url");
                        if (esWeb(web)) w.loadUrl(web);
                    } catch (java.net.URISyntaxException ignorado) {
                        // Enlace roto: no se hace nada.
                    }
                }
                return true;
            }

            @Override
            public void onPageStarted(WebView w, String u, Bitmap icono) {
                error = "";
                campo = false;
                actualizar(w);
                url = u;
            }

            @Override
            public void onPageFinished(WebView w, String u) {
                actualizar(w);
                w.dispatchWindowFocusChanged(true);
            }

            @Override
            public void doUpdateVisitedHistory(WebView w, String u, boolean recarga) {
                actualizar(w);
            }

            @Override
            public void onReceivedError(WebView w, WebResourceRequest pedido, WebResourceError e) {
                if (pedido.isForMainFrame()) error = "No se pudo abrir la página. Revisá la conexión a internet.";
            }

            @Override
            public boolean onRenderProcessGone(WebView w, RenderProcessGoneDetail detalle) {
                // El sistema mató la página por memoria: se rearma el navegador sin tirar abajo la app.
                String seguir = url;
                soltarVista();
                abrir();
                if (esWeb(seguir) && detalle != null && !detalle.didCrash()) ir(seguir);
                return true;
            }
        });
        v.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onProgressChanged(WebView w, int p) {
                progreso = p;
                actualizar(w);
            }

            @Override
            public void onReceivedTitle(WebView w, String t) {
                titulo = t == null ? "" : t;
            }

            @Override
            public void onShowCustomView(View vista, CustomViewCallback c) {
                if (planB || videoCompleto != null) {
                    c.onCustomViewHidden();
                    return;
                }
                videoCompleto = vista;
                alSalirDelVideo = c;
                marco.addView(vista, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
            }

            @Override
            public void onHideCustomView() {
                salirDelVideo();
            }

            // Los carteles del sistema saldrían en la pantalla del teléfono, imposibles de tocar con el visor puesto.
            @Override
            public boolean onJsAlert(WebView w, String u, String m, JsResult r) {
                r.confirm();
                return true;
            }

            @Override
            public boolean onJsConfirm(WebView w, String u, String m, JsResult r) {
                r.cancel();
                return true;
            }

            @Override
            public boolean onJsPrompt(WebView w, String u, String m, String d, JsPromptResult r) {
                r.cancel();
                return true;
            }

            @Override
            public boolean onJsBeforeUnload(WebView w, String u, String m, JsResult r) {
                r.confirm();
                return true;
            }

            @Override
            public void onPermissionRequest(PermissionRequest pedido) {
                pedido.deny(); // las páginas no acceden a la cámara ni al micrófono
            }

            @Override
            public void onGeolocationPermissionsShowPrompt(String origen, GeolocationPermissions.Callback c) {
                c.invoke(origen, false, false);
            }
        });
        return v;
    }
}
