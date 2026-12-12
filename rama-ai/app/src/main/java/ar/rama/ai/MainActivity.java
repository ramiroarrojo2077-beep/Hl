package ar.rama.ai;

import ar.rama.ai.nucleo.Respuestas;
import ar.rama.ai.motor.PasoRama;

import ar.rama.ai.nucleo.Nucleo;

import android.app.Activity;
import android.app.ActivityManager;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Bitmap;
import android.graphics.Path;
import android.graphics.drawable.Drawable;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.text.Editable;
import android.text.TextUtils;
import android.view.KeyEvent;
import android.view.View;
import android.widget.EditText;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import ar.rama.ai.EstadoDescarga;
import ar.rama.ai.motor.AjustesRama;
import ar.rama.ai.motor.AlmacenArchivo;
import ar.rama.ai.motor.Asistente;
import ar.rama.ai.motor.Catalogo;
import ar.rama.ai.motor.Conversaciones;
import ar.rama.ai.motor.Descargador;
import ar.rama.ai.motor.Edicion;
import ar.rama.ai.motor.Estilo;
import ar.rama.ai.motor.Estilos;
import ar.rama.ai.motor.Gguf;
import ar.rama.ai.motor.Identidad;
import ar.rama.ai.motor.InfoGguf;
import ar.rama.ai.motor.Llama;
import ar.rama.ai.motor.Memoria;
import ar.rama.ai.motor.Mensaje;
import ar.rama.ai.motor.MotorRama;
import ar.rama.ai.motor.NivelPensar;
import ar.rama.ai.motor.PlanDeMemoria;
import ar.rama.ai.motor.Rama;
import ar.rama.ai.motor.RespuestaRama;
import ar.rama.ai.motor.Variante;
import java.io.BufferedReader;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.Reader;
import java.lang.Thread;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Date;
import java.util.Iterator;
import java.util.List;
import java.util.ListIterator;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import kotlin.Deprecated;
import kotlin.ExceptionsKt;
import kotlin.Pair;
import kotlin.TuplesKt;
import kotlin.Unit;
import kotlin.collections.CollectionsKt;
import kotlin.io.ByteStreamsKt;
import kotlin.io.CloseableKt;
import kotlin.io.ConstantsKt;
import kotlin.io.FilesKt;
import kotlin.io.TextStreamsKt;
import kotlin.jvm.functions.Function0;
import kotlin.jvm.functions.Function1;
import kotlin.jvm.internal.Intrinsics;
import kotlin.jvm.internal.LongCompanionObject;
import kotlin.jvm.internal.Ref;
import kotlin.ranges.RangesKt;
import kotlin.text.Charsets;
import kotlin.text.StringsKt;
import kotlin.uuid.Uuid;
public final class MainActivity extends Activity {
    static final String ARCHIVO_ERROR = "ultimo-error.txt";
    static final long INACTIVIDAD = 120000;
    static final long MODELO_GRANDE = 3500000000L;
    static final int PEDIDO_ARCHIVO = 1001;
    static final int PEDIDO_AVISOS = 1003;
    static final int PEDIDO_ADAPTADOR = 1004;
    static final int PEDIDO_MODELO = 1002;
    static final int PEDIDO_GUARDAR = 1005;
    static final int TRIM_BAJO = 10;
    static final int TRIM_CRITICO = 15;
    static final int TRIM_FONDO = 40;
    static final int TRIM_MODERADO = 60;
    View avisoModelo;
    View bienvenida;
    ImageView botonEnviar;
    ImageView botonWeb;
    TextView chipModelo;
    Conversaciones conversaciones;
    DescargaEnSegundoPlano descargas;
    volatile boolean detener;
    boolean enPrimerPlano;
    EditText entrada;
    boolean generando;
    HojaInferior hoja;
    LinearLayout lista;
    PantallaChats pantallaChats;
    PantallaModelo pantallaModelo;
    CentroRama centro;
    boolean precalentarAlTerminar;
    View puntoEstado;
    FrameLayout raiz;
    ScrollView scroll;
    SelectorNivel selector;
    boolean soltadoPorInactividad;
    TextView subtitulo;
    TextView tostada;
    long ultimaEtapa;
    Adjunto ultimoAdjunto;
    /** El adjunto que va a salir con el próximo mensaje (se muestra arriba de la caja de texto). */
    Adjunto adjuntoPendiente;
    /** Hay un adjunto leyéndose para la caja de texto. */
    boolean leyendoAdjunto;
    /** Para descartar una lectura vieja si se quitó o cambió el adjunto mientras se leía. */
    int lecturaAdjunto;
    LinearLayout zonaAdjunto;
    /** Micrófono para dictar (ver VozRama). */
    ImageView botonVoz;
    /** Respuesta en segundo plano que esta pantalla está mostrando (null = ninguna). */
    Respuestas.EnCurso tareaVisible;
    NivelPensar nivel = NivelPensar.Companion.getPREDETERMINADO();
    Estilo estilo = Estilos.INSTANCE.getPREDETERMINADO();
    boolean buscarWeb = true;
    boolean mostrarRazonamiento = true;
    boolean ahorroRam = true;
    String chatActual = "";
    final ArrayList<Mensaje> historial = new ArrayList<>();
    final Handler principal = new Handler(Looper.getMainLooper());
    final Runnable ocultarTostada = new MainActivity$$ExternalSyntheticLambda68(this);
    final Runnable soltarPorInactividad = new MainActivity$$ExternalSyntheticLambda69(this);
    String preguntaEnCurso = "";
    String etapaEnCurso = "";

    /* JADX INFO: Access modifiers changed from: private */
    public static final void ocultarTostada$lambda$2(MainActivity mainActivity) {
        TextView textView = mainActivity.tostada;
        if (textView == null) {
            Intrinsics.throwUninitializedPropertyAccessException("tostada");
            textView = null;
        }
        textView.animate().alpha(0.0f).setDuration(250L).start();
    }

    @Override // android.app.Activity
    protected void onCreate(Bundle estadoGuardado) {
        FrameLayout frameLayout;
        Conversaciones conversaciones;
        HojaInferior hojaInferior;
        FrameLayout frameLayout2;
        DescargaEnSegundoPlano descargaEnSegundoPlano;
        FrameLayout frameLayout3;
        super.onCreate(estadoGuardado);
        Nucleo.iniciar(this);
        Nucleo.pantallas++;
        final Runnable alTerminarCarga = () -> {
            if (!isFinishing() && this.subtitulo != null) {
                pintarEstadoModelo();
                seguirConPendiente();
            }
        };
        Nucleo.alTerminarCarga = alTerminarCarga;
        this.alTerminarCargaPropio = alTerminarCarga;
        instalarReporteDeErrores();
        MainActivity mainActivity = this;
        Fuentes.INSTANCE.cargar(mainActivity);
        Markdown.INSTANCE.setSangria(TemaKt.dp(mainActivity, 15.0f));
        getWindow().setStatusBarColor(Colores.FONDO);
        getWindow().setNavigationBarColor(Colores.FONDO);
        SharedPreferences sharedPreferencesPreferencias = preferencias();
        this.nivel = NivelPensar.Companion.porId(sharedPreferencesPreferencias.getString("nivel", null));
        this.estilo = Estilos.INSTANCE.porId(sharedPreferencesPreferencias.getString("estilo", null));
        this.buscarWeb = sharedPreferencesPreferencias.getBoolean("web", true);
        this.mostrarRazonamiento = sharedPreferencesPreferencias.getBoolean("razonamiento", true);
        this.ahorroRam = sharedPreferencesPreferencias.getBoolean("ahorro-ram", true);
        this.conversaciones = Nucleo.conversaciones();
        this.descargas = new DescargaEnSegundoPlano(mainActivity);
        // Cada vez que se abre la app empieza un chat nuevo; los anteriores quedan en
        // «Chats guardados». Sólo se vuelve al último si Android recrea la pantalla
        // (estadoGuardado != null: la app se había ido a segundo plano y el sistema la cerró).
        String string = estadoGuardado != null ? sharedPreferencesPreferencias.getString("chat", null) : null;
        if (string == null) {
            string = Conversaciones.INSTANCE.nuevoId();
            sharedPreferencesPreferencias.edit().putString("chat", string).apply();
        }
        this.chatActual = string;
        FrameLayout frameLayout4 = new FrameLayout(mainActivity);
        frameLayout4.setBackgroundColor(Colores.FONDO);
        frameLayout4.setFitsSystemWindows(true);
        this.raiz = frameLayout4;
        frameLayout4.addView(construirPantalla(), new FrameLayout.LayoutParams(-1, -1));
        FrameLayout frameLayout5 = this.raiz;
        if (frameLayout5 == null) {
            Intrinsics.throwUninitializedPropertyAccessException("raiz");
            frameLayout5 = null;
        }
        this.hoja = new HojaInferior(frameLayout5);
        MainActivity mainActivity2 = this;
        FrameLayout frameLayout6 = this.raiz;
        if (frameLayout6 == null) {
            Intrinsics.throwUninitializedPropertyAccessException("raiz");
            frameLayout = null;
        } else {
            frameLayout = frameLayout6;
        }
        Conversaciones conversaciones2 = this.conversaciones;
        if (conversaciones2 == null) {
            Intrinsics.throwUninitializedPropertyAccessException("conversaciones");
            conversaciones = null;
        } else {
            conversaciones = conversaciones2;
        }
        HojaInferior hojaInferior2 = this.hoja;
        if (hojaInferior2 == null) {
            Intrinsics.throwUninitializedPropertyAccessException("hoja");
            hojaInferior = null;
        } else {
            hojaInferior = hojaInferior2;
        }
        this.pantallaChats = new PantallaChats(mainActivity2, frameLayout, conversaciones, hojaInferior, new MainActivity$$ExternalSyntheticLambda39(this), new MainActivity$$ExternalSyntheticLambda45(this), new MainActivity$$ExternalSyntheticLambda46(this), new MainActivity$$ExternalSyntheticLambda47(this));
        FrameLayout frameLayout7 = this.raiz;
        if (frameLayout7 == null) {
            Intrinsics.throwUninitializedPropertyAccessException("raiz");
            frameLayout2 = null;
        } else {
            frameLayout2 = frameLayout7;
        }
        DescargaEnSegundoPlano descargaEnSegundoPlano2 = this.descargas;
        if (descargaEnSegundoPlano2 == null) {
            Intrinsics.throwUninitializedPropertyAccessException("descargas");
            descargaEnSegundoPlano = null;
        } else {
            descargaEnSegundoPlano = descargaEnSegundoPlano2;
        }
        this.pantallaModelo = new PantallaModelo(mainActivity2, frameLayout2, descargaEnSegundoPlano, new MainActivity$$ExternalSyntheticLambda48(this), new MainActivity$$ExternalSyntheticLambda49(this), new MainActivity$$ExternalSyntheticLambda50(this), new MainActivity$$ExternalSyntheticLambda51(this), new MainActivity$$ExternalSyntheticLambda52(this), new MainActivity$$ExternalSyntheticLambda53(this), new MainActivity$$ExternalSyntheticLambda40(this), new MainActivity$$ExternalSyntheticLambda41(this), new MainActivity$$ExternalSyntheticLambda42(this), new MainActivity$$ExternalSyntheticLambda43(this));
        this.centro = new CentroRama(this, frameLayout2);
        FrameLayout frameLayout8 = this.raiz;
        if (frameLayout8 == null) {
            Intrinsics.throwUninitializedPropertyAccessException("raiz");
            frameLayout3 = null;
        } else {
            frameLayout3 = frameLayout8;
        }
        setContentView(frameLayout3);
        ServicioRama.INSTANCE.setAlDetener(new MainActivity$$ExternalSyntheticLambda44(this));
        Avisos.INSTANCE.crearCanales(mainActivity);
        // Descargas que quedaron a medias (corte de red, Android cerró la app…).
        ar.rama.ai.descargas.GestorDescargas.reanudarPendientes(mainActivity);
        ar.rama.ai.nucleo.TrabajoMantenimiento.programar(mainActivity);
        ar.rama.ai.nucleo.TrabajoAprendizaje.programar(mainActivity);
        ar.rama.ai.nucleo.Respuestas.alGuardarArchivos = (cuantos, visible) -> {
            if (visible && this.enPrimerPlano) {
                avisar((cuantos == 1 ? "Guardé 1 archivo" : "Guardé " + cuantos + " archivos") + " en Archivos de RAMA CODE (Centro RAMA)");
            }
            if (this.centro != null && this.centro.getVisible()) {
                this.centro.refrescar();
            }
            return Unit.INSTANCE;
        };
        cargarCerebro();
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit onCreate$lambda$5(MainActivity mainActivity, String it) {
        Intrinsics.checkNotNullParameter(it, "it");
        mainActivity.abrirChat(it);
        return Unit.INSTANCE;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit onCreate$lambda$6(MainActivity mainActivity) {
        mainActivity.nuevoChat();
        return Unit.INSTANCE;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit onCreate$lambda$7(MainActivity mainActivity) {
        mainActivity.empezarDeCero();
        return Unit.INSTANCE;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final File onCreate$lambda$8(MainActivity mainActivity) {
        MotorRama motorRama = Nucleo.motor;
        if (motorRama != null) {
            return motorRama.getArchivo();
        }
        return null;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final PlanDeMemoria onCreate$lambda$9(MainActivity mainActivity) {
        MotorRama motorRama = Nucleo.motor;
        if (motorRama != null) {
            return motorRama.getPlan();
        }
        return null;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit onCreate$lambda$12(MainActivity mainActivity, File it) {
        Intrinsics.checkNotNullParameter(it, "it");
        cargarModelo$default(mainActivity, it, false, 2, null);
        return Unit.INSTANCE;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit onCreate$lambda$13(MainActivity mainActivity) {
        mainActivity.quitarModelo(true);
        return Unit.INSTANCE;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit onCreate$lambda$14(MainActivity mainActivity, File archivo) {
        File archivo2;
        Intrinsics.checkNotNullParameter(archivo, "archivo");
        MotorRama motorRama = Nucleo.motor;
        if (Intrinsics.areEqual((motorRama == null || (archivo2 = motorRama.getArchivo()) == null) ? null : archivo2.getAbsolutePath(), archivo.getAbsolutePath())) {
            mainActivity.quitarModelo(true);
        }
        archivo.delete();
        mainActivity.avisar("Modelo borrado del teléfono.");
        return Unit.INSTANCE;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit onCreate$lambda$15(MainActivity mainActivity) {
        mainActivity.pedirModelo();
        return Unit.INSTANCE;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit onCreate$lambda$16(MainActivity mainActivity, String texto, String aviso) {
        Intrinsics.checkNotNullParameter(texto, "texto");
        Intrinsics.checkNotNullParameter(aviso, "aviso");
        mainActivity.copiar(texto, aviso);
        return Unit.INSTANCE;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit onCreate$lambda$17(MainActivity mainActivity, File it) {
        Intrinsics.checkNotNullParameter(it, "it");
        mainActivity.alTerminarDescarga(it);
        return Unit.INSTANCE;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit onCreate$lambda$19(MainActivity mainActivity) {
        mainActivity.principal.post(new MainActivity$$ExternalSyntheticLambda0(mainActivity));
        return Unit.INSTANCE;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final void onCreate$lambda$19$lambda$18(MainActivity mainActivity) {
        if (mainActivity.generando) {
            mainActivity.detenerRespuesta();
        }
    }

    @Override // android.app.Activity
    protected void onPause() {
        super.onPause();
        VozRama.cancelar(this);
        guardarChat();
    }

    @Override // android.app.Activity
    public void onRequestPermissionsResult(int codigo, String[] permisos, int[] resultados) {
        super.onRequestPermissionsResult(codigo, permisos, resultados);
        VozRama.alPermiso(this, codigo, resultados);
    }

    @Override // android.app.Activity
    protected void onDestroy() {
        PantallaModelo pantallaModelo = this.pantallaModelo;
        if (pantallaModelo == null) {
            Intrinsics.throwUninitializedPropertyAccessException("pantallaModelo");
            pantallaModelo = null;
        }
        pantallaModelo.cerrar();
        if (this.centro != null) {
            this.centro.cerrar();
        }
        ServicioRama.INSTANCE.setAlDetener(null);
        ar.rama.ai.nucleo.Respuestas.alGuardarArchivos = null;
        // La respuesta en curso NO se cancela: sigue en segundo plano y se guarda sola.
        desengancharVista();
        Nucleo.pantallas--;
        if (Nucleo.alTerminarCarga == this.alTerminarCargaPropio) {
            Nucleo.alTerminarCarga = null;
        }
        if (Nucleo.pantallas <= 0) {
            Nucleo.chatVisible = null;
            Nucleo.soltarModelo();
        }
        super.onDestroy();
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final void onDestroy$lambda$20(MainActivity mainActivity, MotorRama motorRama) {
        Asistente asistente = Nucleo.asistente;
        if (asistente != null) {
            asistente.setMotor(null);
        }
        if (motorRama != null) {
            motorRama.cerrar();
        }
    }

    @Override // android.app.Activity
    @Deprecated(message = "Sigue funcionando en API 34 sin opt-in a la navegación predictiva")
    public void onBackPressed() {
        HojaInferior hojaInferior = this.hoja;
        PantallaChats pantallaChats = null;
        PantallaModelo pantallaModelo = null;
        if (hojaInferior == null) {
            Intrinsics.throwUninitializedPropertyAccessException("hoja");
            hojaInferior = null;
        }
        if (hojaInferior.getAbierta()) {
            HojaInferior hojaInferior2 = this.hoja;
            if (hojaInferior2 == null) {
                Intrinsics.throwUninitializedPropertyAccessException("hoja");
                hojaInferior2 = null;
            }
            HojaInferior.cerrar$default(hojaInferior2, false, 1, null);
            return;
        }
        if (this.centro != null && this.centro.getVisible()) {
            this.centro.ocultar();
            return;
        }
        PantallaModelo pantallaModelo2 = this.pantallaModelo;
        if (pantallaModelo2 == null) {
            Intrinsics.throwUninitializedPropertyAccessException("pantallaModelo");
            pantallaModelo2 = null;
        }
        if (pantallaModelo2.getVisible()) {
            PantallaModelo pantallaModelo3 = this.pantallaModelo;
            if (pantallaModelo3 == null) {
                Intrinsics.throwUninitializedPropertyAccessException("pantallaModelo");
            } else {
                pantallaModelo = pantallaModelo3;
            }
            pantallaModelo.ocultar();
            return;
        }
        PantallaChats pantallaChats2 = this.pantallaChats;
        if (pantallaChats2 == null) {
            Intrinsics.throwUninitializedPropertyAccessException("pantallaChats");
            pantallaChats2 = null;
        }
        if (!pantallaChats2.getVisible()) {
            super.onBackPressed();
            return;
        }
        PantallaChats pantallaChats3 = this.pantallaChats;
        if (pantallaChats3 == null) {
            Intrinsics.throwUninitializedPropertyAccessException("pantallaChats");
        } else {
            pantallaChats = pantallaChats3;
        }
        pantallaChats.ocultar();
    }

    @Override // android.app.Activity, android.content.ComponentCallbacks2
    public void onTrimMemory(int nivelMemoria) {
        PlanDeMemoria plan;
        super.onTrimMemory(nivelMemoria);
        MotorRama motorRama = Nucleo.motor;
        boolean z = ((motorRama == null || (plan = motorRama.getPlan()) == null) ? 0L : plan.getTotal()) > MODELO_GRANDE;
        if (nivelMemoria < TRIM_MODERADO && nivelMemoria != TRIM_CRITICO) {
            if (!z) {
                return;
            }
            if (nivelMemoria < 40 && nivelMemoria != TRIM_BAJO) {
                return;
            }
        }
        soltarModelo();
    }

    @Override // android.app.Activity
    protected void onStop() {
        super.onStop();
        this.enPrimerPlano = false;
        Nucleo.chatVisible = null;
        if (this.generando) {
            Avisos.INSTANCE.actualizar(this, this.preguntaEnCurso, this.etapaEnCurso);
        }
        armarSueltaPorInactividad();
    }

    final void armarSueltaPorInactividad() {
        PlanDeMemoria plan;
        this.principal.removeCallbacks(this.soltarPorInactividad);
        MotorRama motorRama = Nucleo.motor;
        if (((motorRama == null || (plan = motorRama.getPlan()) == null) ? 0L : plan.getTotal()) > MODELO_GRANDE) {
            this.principal.postDelayed(this.soltarPorInactividad, INACTIVIDAD);
        }
    }

    @Override // android.app.Activity
    protected void onStart() {
        super.onStart();
        this.enPrimerPlano = true;
        Nucleo.chatVisible = this.chatActual;
        Avisos.INSTANCE.limpiarLista(this);
        this.principal.removeCallbacks(this.soltarPorInactividad);
        if (this.soltadoPorInactividad && Nucleo.modeloEnPausa && Nucleo.motor == null && !Nucleo.cargandoModelo) {
            this.soltadoPorInactividad = false;
            String string = preferencias().getString("modelo", null);
            if (string != null) {
                File file = new File(string);
                File file2 = file.exists() ? file : null;
                if (file2 != null) {
                    cargarModelo(file2, true);
                }
            }
        }
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final void soltarPorInactividad$lambda$24(MainActivity mainActivity) {
        if (mainActivity.soltarModelo()) {
            mainActivity.soltadoPorInactividad = true;
        }
    }

    final boolean soltarModelo() {
        MotorRama motorRama;
        if (Respuestas.hayActivas() || (motorRama = Nucleo.motor) == null || Nucleo.cargandoModelo) {
            return false;
        }
        Nucleo.motor = null;
        Nucleo.modeloEnPausa = true;
        Nucleo.trabajador.execute(new MainActivity$$ExternalSyntheticLambda37(this, motorRama));
        this.principal.post(new MainActivity$$ExternalSyntheticLambda38(this));
        return true;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final void soltarModelo$lambda$25(MainActivity mainActivity, MotorRama motorRama) {
        Asistente asistente = Nucleo.asistente;
        if (asistente != null) {
            asistente.setMotor(null);
        }
        if (motorRama != null) {
            motorRama.cerrar();
        }
    }

    final SharedPreferences preferencias() {
        SharedPreferences sharedPreferences = getSharedPreferences("rama", 0);
        Intrinsics.checkNotNullExpressionValue(sharedPreferences, "getSharedPreferences(...)");
        return sharedPreferences;
    }

    final void cargarCerebro() {
        TextView textView = this.subtitulo;
        if (textView == null) {
            Intrinsics.throwUninitializedPropertyAccessException("subtitulo");
            textView = null;
        }
        textView.setText("despertando…");
        Asistente yaCargado = Nucleo.asistente;
        if (yaCargado != null) {
            // El proceso siguió vivo (p. ej. respondiendo en segundo plano): se reusa todo.
            cargarCerebro$lambda$31$lambda$30(yaCargado, this);
            return;
        }
        this.principal.postDelayed(new MainActivity$$ExternalSyntheticLambda35(this), 8000L);
        enSegundoPlano("cargando mi base de conocimiento", new MainActivity$$ExternalSyntheticLambda36(this));
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final void cargarCerebro$lambda$27(MainActivity mainActivity) {
        if (Nucleo.asistente == null) {
            TextView textView = mainActivity.subtitulo;
            if (textView == null) {
                Intrinsics.throwUninitializedPropertyAccessException("subtitulo");
                textView = null;
            }
            textView.setText("sigo despertando…");
            mainActivity.burbujaRama("Estoy tardando más de lo normal en cargar mi base de conocimiento (pasaron 8 segundos). Sigo intentando; si en un rato no respondo, cerrá y volvé a abrir la app.");
        }
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit cargarCerebro$lambda$31(MainActivity mainActivity) {
        try {
            return cargarCerebro$lambda$31$cuerpo(mainActivity);
        } catch (java.io.IOException e) {
            throw KtCompat.sneaky(e);
        }
    }

    private static Unit cargarCerebro$lambda$31$cuerpo(MainActivity mainActivity) throws java.io.IOException {
        String text;
        InputStream inputStreamOpen = mainActivity.getAssets().open("conocimiento.json");
        Intrinsics.checkNotNullExpressionValue(inputStreamOpen, "open(...)");
        Reader inputStreamReader = new InputStreamReader(inputStreamOpen, Charsets.UTF_8);
        BufferedReader bufferedReader = inputStreamReader instanceof BufferedReader ? (BufferedReader) inputStreamReader : new BufferedReader(inputStreamReader, ConstantsKt.DEFAULT_BUFFER_SIZE);
        try {
            String text2 = TextStreamsKt.readText(bufferedReader);
            CloseableKt.closeFinally(bufferedReader, null);
            try {
                InputStream inputStreamOpen2 = mainActivity.getAssets().open("datos.json");
                Intrinsics.checkNotNullExpressionValue(inputStreamOpen2, "open(...)");
                Reader inputStreamReader2 = new InputStreamReader(inputStreamOpen2, Charsets.UTF_8);
                bufferedReader = inputStreamReader2 instanceof BufferedReader ? (BufferedReader) inputStreamReader2 : new BufferedReader(inputStreamReader2, ConstantsKt.DEFAULT_BUFFER_SIZE);
                try {
                    text = TextStreamsKt.readText(bufferedReader);
                    CloseableKt.closeFinally(bufferedReader, null);
                } finally {
                }
            } catch (IOException unused) {
                text = null;
            }
            mainActivity.principal.post(new MainActivity$$ExternalSyntheticLambda54(new Asistente(new Rama(text2, new Memoria(new AlmacenArchivo(new File(mainActivity.getFilesDir(), "aprendido.json"))), null, text)), mainActivity));
            return Unit.INSTANCE;
        } finally {
        }
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final void cargarCerebro$lambda$31$lambda$30(Asistente asistente, MainActivity mainActivity) {
        // Si una respuesta retomada en segundo plano ya armó el asistente (y abrió el modelo), se usa ese.
        if (Nucleo.asistente != null) {
            asistente = Nucleo.asistente;
        }
        if (asistente.getMotor() == null) {
            asistente.setMotor(Nucleo.motor);
        }
        Nucleo.configurarAsistente(asistente);
        Nucleo.asistente = asistente;
        Conversaciones conversaciones = mainActivity.conversaciones;
        if (conversaciones == null) {
            Intrinsics.throwUninitializedPropertyAccessException("conversaciones");
            conversaciones = null;
        }
        if (!conversaciones.cargar(mainActivity.chatActual).isEmpty()) {
            mainActivity.abrirChat(mainActivity.chatActual);
        } else {
            mainActivity.mostrarBienvenida();
        }
        mainActivity.pintarEstadoModelo();
        mainActivity.mostrarErrorAnterior();
        if (Respuestas.hayActivas() && Respuestas.deChat(mainActivity.chatActual) == null
                && mainActivity.getIntent() != null && mainActivity.getIntent().getStringExtra(Avisos.EXTRA_CHAT) == null) {
            mainActivity.avisar("Sigo respondiendo en el chat anterior: está en Chats guardados y te aviso cuando termine.");
        }
        if (Nucleo.motor == null && !Nucleo.cargandoModelo) {
            mainActivity.restaurarModelo();
        } else {
            mainActivity.pintarEstadoModelo();
            if (Nucleo.cargandoModelo) {
                // Lo está cargando una respuesta retomada: se muestra el avance.
                String ruta = mainActivity.preferencias().getString("modelo", "");
                mainActivity.vigilarCarga(new File(ruta));
            }
        }
        mainActivity.atenderArchivoCompartido(mainActivity.getIntent());
        mainActivity.atenderAccesoDirecto(mainActivity.getIntent());
    }

    /** Abre el Centro RAMA (Modelos, Descargas, RAMA LEARNING, Actividad, Rendimiento, Configuración). */
    final void abrirCentro(String pantalla) {
        if (this.centro == null) {
            return;
        }
        if (this.hoja != null && this.hoja.getAbierta()) {
            HojaInferior.cerrar$default(this.hoja, false, 1, null);
        }
        if (this.pantallaModelo != null && this.pantallaModelo.getVisible()) {
            this.pantallaModelo.ocultar();
        }
        this.centro.mostrar(pantalla);
    }

    /** Catálogo de modelos de siempre (PantallaModelo). */
    final void abrirPantallaModelo() {
        if (this.pantallaModelo != null) {
            this.pantallaModelo.mostrar();
        }
    }

    /** Selector de archivo para importar un adaptador LoRA (.gguf). */
    final void pedirAdaptador() {
        Intent intent = new Intent("android.intent.action.OPEN_DOCUMENT");
        intent.addCategory("android.intent.category.OPENABLE");
        intent.setType("*/*");
        try {
            startActivityForResult(intent, PEDIDO_ADAPTADOR);
        } catch (Exception unused) {
            avisar("No encontré una app para elegir archivos.");
        }
    }

    final void importarAdaptador(Uri uri) {
        if (Nucleo.motor == null) {
            avisar("Primero cargá un modelo: el adaptador se aplica sobre el modelo en uso.");
            return;
        }
        String nombre = uri.getLastPathSegment();
        if (nombre == null) {
            nombre = "adaptador.gguf";
        }
        int barra = nombre.lastIndexOf('/');
        final String limpio = barra >= 0 ? nombre.substring(barra + 1) : nombre;
        avisar("Instalando el adaptador LoRA…");
        new Thread(() -> {
            String error;
            try (InputStream entrada = getContentResolver().openInputStream(uri)) {
                error = entrada == null ? "no pude abrir el archivo" : ar.rama.ai.aprendizaje.Adaptacion.instalarYAplicar(entrada, limpio, ar.rama.ai.aprendizaje.Adaptacion.escala());
            } catch (Exception e) {
                error = String.valueOf(e.getMessage());
            }
            final String fin = error;
            this.principal.post(() -> {
                avisar(fin == null ? "Adaptador aplicado. Los pesos originales del modelo no se modificaron; podés quitarlo cuando quieras." : "No pude aplicar el adaptador: " + fin);
                if (this.centro != null && this.centro.getVisible()) {
                    this.centro.refrescar();
                }
                pintarEstadoModelo();
            });
        }, "rama-lora").start();
    }

    /** Cambia el nivel de razonamiento desde un perfil (sin aviso extra). */
    final void aplicarNivel(NivelPensar elegido) {
        this.nivel = elegido;
        preferencias().edit().putString("nivel", elegido.getId()).apply();
        if (this.selector != null) {
            this.selector.elegir(elegido, false);
        }
    }

    /** Notificaciones que abren un chat concreto o una pantalla del Centro RAMA. */
    final void atenderAccesoDirecto(Intent intencion) {
        if (intencion == null || Nucleo.asistente == null) {
            return;
        }
        String chat = intencion.getStringExtra(Avisos.EXTRA_CHAT);
        if (chat != null) {
            intencion.removeExtra(Avisos.EXTRA_CHAT);
            if (!chat.equals(this.chatActual) || this.tareaVisible == null) {
                abrirChat(chat);
            }
        }
        String pantalla = intencion.getStringExtra(Avisos.EXTRA_PANTALLA);
        if (pantalla != null) {
            intencion.removeExtra(Avisos.EXTRA_PANTALLA);
            abrirCentro(pantalla);
        }
    }

    @Override // android.app.Activity
    protected void onNewIntent(Intent nuevo) {
        super.onNewIntent(nuevo);
        if (nuevo != null) {
            atenderArchivoCompartido(nuevo);
            atenderAccesoDirecto(nuevo);
        }
    }

    final View construirPantalla() {
        MainActivity mainActivity = this;
        LinearLayout linearLayout = new LinearLayout(mainActivity);
        linearLayout.setOrientation(1);
        linearLayout.addView(construirEncabezado());
        SelectorNivel selectorNivel = new SelectorNivel(mainActivity, new MainActivity$$ExternalSyntheticLambda70(this));
        this.selector = selectorNivel;
        selectorNivel.elegir(this.nivel, false);
        SelectorNivel selectorNivel2 = this.selector;
        View view = null;
        if (selectorNivel2 == null) {
            Intrinsics.throwUninitializedPropertyAccessException("selector");
            selectorNivel2 = null;
        }
        linearLayout.addView(selectorNivel2, VistasKt.lp$default(-1, -2, 0.0f, new MainActivity$$ExternalSyntheticLambda71(this), 4, null));
        FrameLayout frameLayout = new FrameLayout(mainActivity);
        ScrollView scrollView = new ScrollView(mainActivity);
        scrollView.setFillViewport(true);
        scrollView.setClipToPadding(false);
        scrollView.setVerticalScrollBarEnabled(false);
        ScrollView scrollView2 = scrollView;
        scrollView.setPadding(TemaKt.dp(scrollView2, 14.0f), TemaKt.dp(scrollView2, 6.0f), TemaKt.dp(scrollView2, 14.0f), TemaKt.dp(scrollView2, 14.0f));
        this.scroll = scrollView;
        LinearLayout linearLayout2 = new LinearLayout(mainActivity);
        linearLayout2.setOrientation(1);
        this.lista = linearLayout2;
        ScrollView scrollView3 = this.scroll;
        if (scrollView3 == null) {
            Intrinsics.throwUninitializedPropertyAccessException("scroll");
            scrollView3 = null;
        }
        LinearLayout linearLayout3 = this.lista;
        if (linearLayout3 == null) {
            Intrinsics.throwUninitializedPropertyAccessException("lista");
            linearLayout3 = null;
        }
        scrollView3.addView(linearLayout3, new FrameLayout.LayoutParams(-1, -2));
        ScrollView scrollView4 = this.scroll;
        if (scrollView4 == null) {
            Intrinsics.throwUninitializedPropertyAccessException("scroll");
            scrollView4 = null;
        }
        frameLayout.addView(scrollView4, new FrameLayout.LayoutParams(-1, -1));
        TextView textView = new TextView(mainActivity);
        TemaKt.estilo(textView, 12.5f, Colores.TEXTO, Peso.MEDIO, 1.25f);
        textView.setGravity(17);
        TextView textView2 = textView;
        TemaKt.relleno(textView2, TemaKt.dp(textView2, 14.0f), TemaKt.dp(textView2, 10.0f));
        textView.setBackground(TemaKt.redondeado$default(Colores.SUPERFICIE_ALTA, TemaKt.dp(textView2, 10.0f), Colores.BORDE, TemaKt.dp(textView2, 1.0f), null, 16, null));
        textView.setAlpha(0.0f);
        textView.setElevation(TemaKt.dp(textView2, 6.0f));
        textView.setMaxWidth((int) (textView.getResources().getDisplayMetrics().widthPixels * 0.88f));
        this.tostada = textView;
        FrameLayout.LayoutParams layoutParams = new FrameLayout.LayoutParams(-2, -2, 81);
        layoutParams.bottomMargin = TemaKt.dp(mainActivity, 10.0f);
        Unit unit = Unit.INSTANCE;
        frameLayout.addView(textView, layoutParams);
        linearLayout.addView(frameLayout, VistasKt.lp$default(-1, 0, 1.0f, null, 8, null));
        View viewConstruirAvisoModelo = construirAvisoModelo();
        this.avisoModelo = viewConstruirAvisoModelo;
        if (viewConstruirAvisoModelo == null) {
            Intrinsics.throwUninitializedPropertyAccessException("avisoModelo");
        } else {
            view = viewConstruirAvisoModelo;
        }
        linearLayout.addView(view, VistasKt.lp$default(-1, -2, 0.0f, new MainActivity$$ExternalSyntheticLambda72(this), 4, null));
        linearLayout.addView(construirBarraEntrada());
        return linearLayout;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit construirPantalla$lambda$33(MainActivity mainActivity, NivelPensar elegido) {
        Intrinsics.checkNotNullParameter(elegido, "elegido");
        mainActivity.elegirNivel(elegido);
        return Unit.INSTANCE;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit construirPantalla$lambda$34(MainActivity mainActivity, LinearLayout.LayoutParams lp) {
        Intrinsics.checkNotNullParameter(lp, "$this$lp");
        MainActivity mainActivity2 = mainActivity;
        lp.setMargins(TemaKt.dp(mainActivity2, 14.0f), TemaKt.dp(mainActivity2, 2.0f), TemaKt.dp(mainActivity2, 14.0f), TemaKt.dp(mainActivity2, 6.0f));
        return Unit.INSTANCE;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit construirPantalla$lambda$39(MainActivity mainActivity, LinearLayout.LayoutParams lp) {
        Intrinsics.checkNotNullParameter(lp, "$this$lp");
        MainActivity mainActivity2 = mainActivity;
        lp.setMargins(TemaKt.dp(mainActivity2, 12.0f), 0, TemaKt.dp(mainActivity2, 12.0f), TemaKt.dp(mainActivity2, 8.0f));
        return Unit.INSTANCE;
    }

    final View construirEncabezado() {
        MainActivity mainActivity = this;
        LinearLayout linearLayout = new LinearLayout(mainActivity);
        linearLayout.setOrientation(0);
        linearLayout.setGravity(16);
        LinearLayout linearLayout2 = linearLayout;
        linearLayout.setPadding(TemaKt.dp(linearLayout2, 14.0f), TemaKt.dp(linearLayout2, 10.0f), TemaKt.dp(linearLayout2, 12.0f), TemaKt.dp(linearLayout2, 10.0f));
        linearLayout.addView(VistasKt.botonIcono(mainActivity, Trazos.INSTANCE.menu(), "Chats guardados", (Uuid.SIZE_BITS & 4) != 0 ? 42.0f : 0.0f, (Uuid.SIZE_BITS & 8) != 0 ? 20.0f : 0.0f, (Uuid.SIZE_BITS & 16) != 0 ? -5656646 : Colores.TEXTO, (Uuid.SIZE_BITS & 32) != 0 ? -15263200 : 0, (Uuid.SIZE_BITS & 64) != 0 ? -14539218 : 0, (Uuid.SIZE_BITS & Uuid.SIZE_BITS) != 0 ? false : false, new MainActivity$$ExternalSyntheticLambda55(this)));
        LinearLayout linearLayout3 = new LinearLayout(mainActivity);
        linearLayout3.setOrientation(1);
        LinearLayout linearLayout4 = linearLayout3;
        linearLayout3.setPadding(TemaKt.dp(linearLayout4, 12.0f), 0, TemaKt.dp(linearLayout4, 8.0f), 0);
        TextView textView = new TextView(mainActivity);
        textView.setText(Identidad.NOMBRE);
        TemaKt.estilo(textView, 19.0f, Colores.TEXTO, Peso.NEGRITA, 1.0f);
        linearLayout3.addView(textView);
        LinearLayout linearLayout5 = new LinearLayout(mainActivity);
        linearLayout5.setOrientation(0);
        linearLayout5.setGravity(16);
        View view = new View(mainActivity);
        this.puntoEstado = view;
        linearLayout5.addView(view, VistasKt.lp$default(TemaKt.dp(mainActivity, 7.0f), TemaKt.dp(mainActivity, 7.0f), 0.0f, new MainActivity$$ExternalSyntheticLambda56(this), 4, null));
        TextView textView2 = new TextView(mainActivity);
        TemaKt.estilo(textView2, 12.0f, Colores.TEXTO_3, Peso.MEDIO, 1.0f);
        textView2.setSingleLine();
        textView2.setEllipsize(TextUtils.TruncateAt.END);
        this.subtitulo = textView2;
        linearLayout5.addView(textView2);
        linearLayout3.addView(linearLayout5, VistasKt.lp$default(-2, -2, 0.0f, new MainActivity$$ExternalSyntheticLambda57(this), 4, null));
        linearLayout.addView(linearLayout4, VistasKt.lp$default(0, -2, 1.0f, null, 8, null));
        TextView textView3 = new TextView(mainActivity);
        TemaKt.estilo(textView3, 12.5f, Colores.TEXTO_2, Peso.MEDIO, 1.0f);
        TextView textView4 = textView3;
        TemaKt.relleno(textView4, TemaKt.dp(textView4, 11.0f), TemaKt.dp(textView4, 8.0f));
        textView3.setSingleLine();
        textView3.setMaxWidth(TemaKt.dp(textView4, 130.0f));
        textView3.setEllipsize(TextUtils.TruncateAt.END);
        textView3.setContentDescription("Modelo Rama");
        textView3.setOnClickListener(new MainActivity$$ExternalSyntheticLambda58(this));
        this.chipModelo = textView3;
        linearLayout.addView(textView3, VistasKt.lp$default(-2, -2, 0.0f, new MainActivity$$ExternalSyntheticLambda59(this), 4, null));
        linearLayout.addView(VistasKt.botonIcono(mainActivity, Trazos.INSTANCE.chip(), "Centro RAMA", 42.0f, 20.0f, Colores.TEXTO, 0, 0, false, () -> { abrirCentro(null); return Unit.INSTANCE; }));
        linearLayout.addView(VistasKt.botonIcono(mainActivity, Trazos.INSTANCE.ajustes(), "Ajustes", (Uuid.SIZE_BITS & 4) != 0 ? 42.0f : 0.0f, (Uuid.SIZE_BITS & 8) != 0 ? 20.0f : 0.0f, (Uuid.SIZE_BITS & 16) != 0 ? -5656646 : Colores.TEXTO, (Uuid.SIZE_BITS & 32) != 0 ? -15263200 : 0, (Uuid.SIZE_BITS & 64) != 0 ? -14539218 : 0, (Uuid.SIZE_BITS & Uuid.SIZE_BITS) != 0 ? false : false, new MainActivity$$ExternalSyntheticLambda60(this)));
        return linearLayout2;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit construirEncabezado$lambda$41(MainActivity mainActivity) {
        PantallaChats pantallaChats = mainActivity.pantallaChats;
        if (pantallaChats == null) {
            Intrinsics.throwUninitializedPropertyAccessException("pantallaChats");
            pantallaChats = null;
        }
        pantallaChats.mostrar();
        return Unit.INSTANCE;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit construirEncabezado$lambda$45(MainActivity mainActivity, LinearLayout.LayoutParams lp) {
        Intrinsics.checkNotNullParameter(lp, "$this$lp");
        lp.rightMargin = TemaKt.dp(mainActivity, 6.0f);
        return Unit.INSTANCE;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit construirEncabezado$lambda$47(MainActivity mainActivity, LinearLayout.LayoutParams lp) {
        Intrinsics.checkNotNullParameter(lp, "$this$lp");
        lp.topMargin = TemaKt.dp(mainActivity, 3.0f);
        return Unit.INSTANCE;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final void construirEncabezado$lambda$49$lambda$48(MainActivity mainActivity, View view) {
        PantallaModelo pantallaModelo = mainActivity.pantallaModelo;
        if (pantallaModelo == null) {
            Intrinsics.throwUninitializedPropertyAccessException("pantallaModelo");
            pantallaModelo = null;
        }
        pantallaModelo.mostrar();
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit construirEncabezado$lambda$50(MainActivity mainActivity, LinearLayout.LayoutParams lp) {
        Intrinsics.checkNotNullParameter(lp, "$this$lp");
        lp.rightMargin = TemaKt.dp(mainActivity, 8.0f);
        return Unit.INSTANCE;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit construirEncabezado$lambda$51(MainActivity mainActivity) {
        mainActivity.mostrarAjustes();
        return Unit.INSTANCE;
    }

    final View construirAvisoModelo() {
        MainActivity mainActivity = this;
        LinearLayout linearLayout = new LinearLayout(mainActivity);
        linearLayout.setOrientation(0);
        linearLayout.setGravity(16);
        LinearLayout linearLayout2 = linearLayout;
        linearLayout.setBackground(TemaKt.pulsable(Colores.SUPERFICIE, TemaKt.dp(linearLayout2, 14.0f), Colores.BORDE, TemaKt.dp(linearLayout2, 1.0f)));
        linearLayout.setPadding(TemaKt.dp(linearLayout2, 12.0f), TemaKt.dp(linearLayout2, 11.0f), TemaKt.dp(linearLayout2, 12.0f), TemaKt.dp(linearLayout2, 11.0f));
        linearLayout.setOnClickListener(new MainActivity$$ExternalSyntheticLambda89(this));
        ImageView imageView = new ImageView(mainActivity);
        imageView.setImageDrawable(new Icono(Trazos.INSTANCE.descargar(), Colores.TEXTO, 2.2f, false, null, 24, null));
        ImageView imageView2 = imageView;
        imageView.setPadding(TemaKt.dp(imageView2, 8.0f), TemaKt.dp(imageView2, 8.0f), TemaKt.dp(imageView2, 8.0f), TemaKt.dp(imageView2, 8.0f));
        imageView.setBackground(TemaKt.redondeado$default(Colores.ACENTO, TemaKt.dp(imageView2, 10.0f), 0, 0, null, 28, null));
        linearLayout.addView(imageView2, VistasKt.lp$default(TemaKt.dp(mainActivity, 36.0f), TemaKt.dp(mainActivity, 36.0f), 0.0f, new MainActivity$$ExternalSyntheticLambda90(this), 4, null));
        LinearLayout linearLayout3 = new LinearLayout(mainActivity);
        linearLayout3.setOrientation(1);
        TextView textView = new TextView(mainActivity);
        textView.setText("Descargá el modelo Rama");
        TemaKt.estilo(textView, 14.0f, Colores.TEXTO, Peso.NEGRITA, 1.1f);
        linearLayout3.addView(textView);
        TextView textView2 = new TextView(mainActivity);
        textView2.setText("Una sola vez y después funciona sin internet. Tocá acá.");
        TemaKt.estilo(textView2, 12.0f, Colores.TEXTO_2, Peso.NORMAL, 1.2f);
        linearLayout3.addView(textView2, VistasKt.lp$default(-2, -2, 0.0f, new MainActivity$$ExternalSyntheticLambda91(this), 4, null));
        linearLayout.addView(linearLayout3, VistasKt.lp$default(0, -2, 1.0f, null, 8, null));
        return linearLayout2;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final void construirAvisoModelo$lambda$53$lambda$52(MainActivity mainActivity, View view) {
        PantallaModelo pantallaModelo = mainActivity.pantallaModelo;
        if (pantallaModelo == null) {
            Intrinsics.throwUninitializedPropertyAccessException("pantallaModelo");
            pantallaModelo = null;
        }
        pantallaModelo.mostrar();
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit construirAvisoModelo$lambda$55(MainActivity mainActivity, LinearLayout.LayoutParams lp) {
        Intrinsics.checkNotNullParameter(lp, "$this$lp");
        lp.rightMargin = TemaKt.dp(mainActivity, 12.0f);
        return Unit.INSTANCE;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit construirAvisoModelo$lambda$59(MainActivity mainActivity, LinearLayout.LayoutParams lp) {
        Intrinsics.checkNotNullParameter(lp, "$this$lp");
        lp.topMargin = TemaKt.dp(mainActivity, 2.0f);
        return Unit.INSTANCE;
    }

    final View construirBarraEntrada() {
        MainActivity mainActivity = this;
        LinearLayout linearLayout = new LinearLayout(mainActivity);
        linearLayout.setOrientation(1);
        LinearLayout linearLayout2 = linearLayout;
        linearLayout.setPadding(TemaKt.dp(linearLayout2, 12.0f), 0, TemaKt.dp(linearLayout2, 12.0f), TemaKt.dp(linearLayout2, 12.0f));
        LinearLayout zona = new LinearLayout(mainActivity);
        zona.setOrientation(1);
        zona.setVisibility(8);
        this.zonaAdjunto = zona;
        LinearLayout.LayoutParams lpZona = new LinearLayout.LayoutParams(-1, -2);
        lpZona.bottomMargin = TemaKt.dp(mainActivity, 6.0f);
        linearLayout.addView(zona, lpZona);
        LinearLayout linearLayout3 = new LinearLayout(mainActivity);
        linearLayout3.setOrientation(0);
        linearLayout3.setGravity(80);
        LinearLayout linearLayout4 = linearLayout3;
        linearLayout3.setBackground(TemaKt.redondeado$default(Colores.SUPERFICIE, TemaKt.dp(linearLayout4, 24.0f), Colores.BORDE, TemaKt.dp(linearLayout4, 1.0f), null, 16, null));
        linearLayout3.setPadding(TemaKt.dp(linearLayout4, 5.0f), TemaKt.dp(linearLayout4, 5.0f), TemaKt.dp(linearLayout4, 5.0f), TemaKt.dp(linearLayout4, 5.0f));
        linearLayout3.addView(VistasKt.botonIcono(mainActivity, Trazos.INSTANCE.mas(), "Adjuntar foto, PDF o video", (Uuid.SIZE_BITS & 4) != 0 ? 42.0f : 40.0f, (Uuid.SIZE_BITS & 8) != 0 ? 20.0f : 19.0f, (Uuid.SIZE_BITS & 16) != 0 ? -5656646 : Colores.TEXTO_2, (Uuid.SIZE_BITS & 32) != 0 ? -15263200 : Colores.SUPERFICIE_ALTA, (Uuid.SIZE_BITS & 64) != 0 ? -14539218 : 0, (Uuid.SIZE_BITS & Uuid.SIZE_BITS) != 0 ? false : false, new MainActivity$$ExternalSyntheticLambda6(this)));
        EditText editText = new EditText(mainActivity);
        editText.setHint("Preguntale a Rama…");
        TemaKt.estilo(editText, 15.5f, Colores.TEXTO, Peso.NORMAL, 1.25f);
        editText.setHintTextColor(Colores.TEXTO_3);
        editText.setBackground(null);
        EditText editText2 = editText;
        editText.setPadding(TemaKt.dp(editText2, 10.0f), TemaKt.dp(editText2, 10.0f), TemaKt.dp(editText2, 8.0f), TemaKt.dp(editText2, 10.0f));
        editText.setMaxLines(5);
        editText.setHorizontallyScrolling(false);
        editText.setInputType(147457);
        editText.setImeOptions(4);
        editText.setOnEditorActionListener(new MainActivity$$ExternalSyntheticLambda7(this));
        editText.addTextChangedListener(new MainActivity$construirBarraEntrada$2$2(this));
        this.entrada = editText;
        linearLayout3.addView(editText, VistasKt.lp$default(0, -2, 1.0f, null, 8, null));
        ImageView voz = VistasKt.botonIcono(mainActivity, VozRama.microfono(), "Hablar (dictado)", 40.0f, 19.0f, Colores.TEXTO_2, 0, 0, false, () -> {
            VozRama.alternar(this);
            return Unit.INSTANCE;
        });
        this.botonVoz = voz;
        linearLayout3.addView(voz, new LinearLayout.LayoutParams(TemaKt.dp(mainActivity, 40.0f), TemaKt.dp(mainActivity, 40.0f)));
        ImageView imageViewBotonIcono = VistasKt.botonIcono(mainActivity, Trazos.INSTANCE.globo(), "Búsqueda web", (Uuid.SIZE_BITS & 4) != 0 ? 42.0f : 40.0f, (Uuid.SIZE_BITS & 8) != 0 ? 20.0f : 19.0f, (Uuid.SIZE_BITS & 16) != 0 ? -5656646 : 0, (Uuid.SIZE_BITS & 32) != 0 ? -15263200 : 0, (Uuid.SIZE_BITS & 64) != 0 ? -14539218 : 0, (Uuid.SIZE_BITS & Uuid.SIZE_BITS) != 0 ? false : false, new MainActivity$$ExternalSyntheticLambda8(this));
        this.botonWeb = imageViewBotonIcono;
        if (imageViewBotonIcono == null) {
            Intrinsics.throwUninitializedPropertyAccessException("botonWeb");
            imageViewBotonIcono = null;
        }
        linearLayout3.addView(imageViewBotonIcono, VistasKt.lp$default(TemaKt.dp(mainActivity, 40.0f), TemaKt.dp(mainActivity, 40.0f), 0.0f, new MainActivity$$ExternalSyntheticLambda9(this), 4, null));
        ImageView imageViewBotonIcono2 = VistasKt.botonIcono(mainActivity, Trazos.INSTANCE.enviar(), "Enviar", (Uuid.SIZE_BITS & 4) != 0 ? 42.0f : 40.0f, (Uuid.SIZE_BITS & 8) != 0 ? 20.0f : 19.0f, (Uuid.SIZE_BITS & 16) != 0 ? -5656646 : 0, (Uuid.SIZE_BITS & 32) != 0 ? -15263200 : 0, (Uuid.SIZE_BITS & 64) != 0 ? -14539218 : 0, (Uuid.SIZE_BITS & Uuid.SIZE_BITS) != 0 ? false : false, new MainActivity$$ExternalSyntheticLambda10(this));
        this.botonEnviar = imageViewBotonIcono2;
        if (imageViewBotonIcono2 == null) {
            Intrinsics.throwUninitializedPropertyAccessException("botonEnviar");
            imageViewBotonIcono2 = null;
        }
        linearLayout3.addView(imageViewBotonIcono2, VistasKt.lp$default(TemaKt.dp(mainActivity, 40.0f), TemaKt.dp(mainActivity, 40.0f), 0.0f, null, 12, null));
        linearLayout.addView(linearLayout4, VistasKt.lp$default(-1, -2, 0.0f, null, 12, null));
        pintarBotonWeb();
        pintarBotonEnviar();
        return linearLayout2;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit construirBarraEntrada$lambda$62(MainActivity mainActivity) {
        mainActivity.pedirArchivo();
        return Unit.INSTANCE;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final boolean construirBarraEntrada$lambda$64$lambda$63(MainActivity mainActivity, TextView textView, int i, KeyEvent keyEvent) {
        boolean z = keyEvent != null && keyEvent.getKeyCode() == 66 && keyEvent.getAction() == 0;
        if (i != 4 && i != 6 && !z) {
            return false;
        }
        mainActivity.enviar(textView.getText().toString());
        return true;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit construirBarraEntrada$lambda$65(MainActivity mainActivity) {
        mainActivity.alternarWeb();
        return Unit.INSTANCE;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit construirBarraEntrada$lambda$66(MainActivity mainActivity, LinearLayout.LayoutParams lp) {
        Intrinsics.checkNotNullParameter(lp, "$this$lp");
        lp.rightMargin = TemaKt.dp(mainActivity, 5.0f);
        return Unit.INSTANCE;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit construirBarraEntrada$lambda$67(MainActivity mainActivity) {
        if (mainActivity.generando) {
            mainActivity.detenerRespuesta();
        } else {
            EditText editText = mainActivity.entrada;
            if (editText == null) {
                Intrinsics.throwUninitializedPropertyAccessException("entrada");
                editText = null;
            }
            mainActivity.enviar(editText.getText().toString());
        }
        return Unit.INSTANCE;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public final void pintarBotonEnviar() {
        ImageView imageView;
        if (this.botonEnviar == null || this.entrada == null) {
            return;
        }
        float fDp = TemaKt.dp(this, 20.0f);
        ImageView imageView2 = null;
        if (this.generando) {
            ImageView imageView3 = this.botonEnviar;
            if (imageView3 == null) {
                Intrinsics.throwUninitializedPropertyAccessException("botonEnviar");
                imageView3 = null;
            }
            imageView3.setImageDrawable(new Icono(Trazos.INSTANCE.detener(), Colores.TEXTO, 2.0f, true, null, 16, null));
            ImageView imageView4 = this.botonEnviar;
            if (imageView4 == null) {
                Intrinsics.throwUninitializedPropertyAccessException("botonEnviar");
                imageView4 = null;
            }
            imageView4.setBackground(TemaKt.pulsable$default(Colores.PELIGRO, fDp, 0, 0, 12, null));
            ImageView imageView5 = this.botonEnviar;
            if (imageView5 == null) {
                Intrinsics.throwUninitializedPropertyAccessException("botonEnviar");
            } else {
                imageView2 = imageView5;
            }
            imageView2.setContentDescription("Detener");
            return;
        }
        EditText editText = this.entrada;
        if (editText == null) {
            Intrinsics.throwUninitializedPropertyAccessException("entrada");
            editText = null;
        }
        Editable text = editText.getText();
        Intrinsics.checkNotNullExpressionValue(text, "getText(...)");
        boolean z = !StringsKt.isBlank(text) || this.adjuntoPendiente != null;
        ImageView imageView6 = this.botonEnviar;
        if (imageView6 == null) {
            Intrinsics.throwUninitializedPropertyAccessException("botonEnviar");
            imageView6 = null;
        }
        imageView6.setImageDrawable(new Icono(Trazos.INSTANCE.enviar(), z ? Colores.TEXTO : Colores.TEXTO_3, 2.4f, false, null, 24, null));
        ImageView imageView7 = this.botonEnviar;
        if (imageView7 == null) {
            Intrinsics.throwUninitializedPropertyAccessException("botonEnviar");
            imageView = null;
        } else {
            imageView = imageView7;
        }
        imageView.setBackground(z ? TemaKt.pulsable$default(Colores.ACENTO, fDp, 0, 0, 12, null) : TemaKt.pulsable$default(Colores.SUPERFICIE_ALTA, fDp, 0, 0, 12, null));
        ImageView imageView8 = this.botonEnviar;
        if (imageView8 == null) {
            Intrinsics.throwUninitializedPropertyAccessException("botonEnviar");
        } else {
            imageView2 = imageView8;
        }
        imageView2.setContentDescription("Enviar");
    }

    final void pintarBotonWeb() {
        MainActivity mainActivity = this;
        float fDp = TemaKt.dp(mainActivity, 20.0f);
        ImageView imageView = this.botonWeb;
        ImageView imageView2 = null;
        if (imageView == null) {
            Intrinsics.throwUninitializedPropertyAccessException("botonWeb");
            imageView = null;
        }
        imageView.setImageDrawable(new Icono(Trazos.INSTANCE.globo(), this.buscarWeb ? Colores.ACENTO_CLARO : Colores.TEXTO_3, 2.0f, false, null, 24, null));
        ImageView imageView3 = this.botonWeb;
        if (imageView3 == null) {
            Intrinsics.throwUninitializedPropertyAccessException("botonWeb");
            imageView3 = null;
        }
        imageView3.setBackground(this.buscarWeb ? TemaKt.pulsable(Colores.INSTANCE.alfa(Colores.ACENTO, 0.14f), fDp, Colores.INSTANCE.alfa(Colores.ACENTO, 0.45f), TemaKt.dp(mainActivity, 1.0f)) : TemaKt.pulsable$default(Colores.SUPERFICIE_ALTA, fDp, 0, 0, 12, null));
        ImageView imageView4 = this.botonWeb;
        if (imageView4 == null) {
            Intrinsics.throwUninitializedPropertyAccessException("botonWeb");
        } else {
            imageView2 = imageView4;
        }
        imageView2.setContentDescription(this.buscarWeb ? "Búsqueda web activada" : "Búsqueda web apagada");
    }

    /* JADX INFO: Access modifiers changed from: private */
    public final void pintarEstadoModelo() {
        Pair pair;
        String str;
        String strRemovePrefix;
        String nombre;
        MotorRama motorRama = Nucleo.motor;
        if (Nucleo.cargandoModelo) {
            float progreso = ar.rama.ai.nucleo.CargaModelo.progreso();
            String texto = ar.rama.ai.nucleo.CargaModelo.empezo == 0L ? "cargando el modelo… (esperando al motor)"
                    : progreso >= 1f ? "cargando el modelo… preparando la memoria"
                    : progreso >= 0f ? "cargando el modelo… " + Math.round(progreso * 100) + " %" : "cargando el modelo…";
            pair = TuplesKt.to(texto, Integer.valueOf(Colores.ACENTO_CLARO));
        } else if (motorRama != null && motorRama.getPlan().getEnAhorro()) {
            pair = TuplesKt.to(motorRama.getNombre() + " · ahorro de RAM (" + motorRama.getPlan().getEnUsoLegible() + ')', Integer.valueOf(Colores.AVISO));
        } else if (motorRama != null) {
            pair = TuplesKt.to(motorRama.getNombre() + " · lista · " + motorRama.getPlan().getTotalLegible() + " de RAM", Integer.valueOf(Colores.EXITO));
        } else if (Nucleo.modeloEnPausa) {
            pair = TuplesKt.to("modelo en pausa (se recarga solo)", Integer.valueOf(Colores.TEXTO_3));
        } else {
            pair = !Llama.INSTANCE.getDisponible() ? TuplesKt.to("sin motor en este teléfono", Integer.valueOf(Colores.PELIGRO)) : TuplesKt.to("sin modelo · tocá Modelo", Integer.valueOf(Colores.AVISO));
        }
        String str2 = (String) pair.component1();
        int iIntValue = ((Number) pair.component2()).intValue();
        TextView textView = this.subtitulo;
        View view = null;
        if (textView == null) {
            Intrinsics.throwUninitializedPropertyAccessException("subtitulo");
            textView = null;
        }
        textView.setText(str2);
        View view2 = this.puntoEstado;
        if (view2 == null) {
            Intrinsics.throwUninitializedPropertyAccessException("puntoEstado");
            view2 = null;
        }
        GradientDrawable gradientDrawable = new GradientDrawable();
        gradientDrawable.setShape(1);
        gradientDrawable.setColor(iIntValue);
        view2.setBackground(gradientDrawable);
        MainActivity mainActivity = this;
        float fDp = TemaKt.dp(mainActivity, 10.0f);
        TextView textView2 = this.chipModelo;
        if (textView2 == null) {
            Intrinsics.throwUninitializedPropertyAccessException("chipModelo");
            textView2 = null;
        }
        if (Nucleo.cargandoModelo) {
            str = "Cargando…";
        } else if (motorRama != null) {
            Edicion edicion = motorRama.getEdicion();
            if (edicion == null || (nombre = edicion.getNombre()) == null || (strRemovePrefix = StringsKt.removePrefix(nombre, (CharSequence) "Rama ")) == null) {
                strRemovePrefix = "Propio";
            }
            str = strRemovePrefix;
        } else {
            str = "Modelo";
        }
        textView2.setText(str);
        Trazos trazos = Trazos.INSTANCE;
        Icono icono = new Icono(motorRama != null ? trazos.chip() : trazos.descargar(), Colores.TEXTO_2, 2.2f, false, null, 24, null);
        icono.setBounds(0, 0, TemaKt.dp(mainActivity, 14.0f), TemaKt.dp(mainActivity, 14.0f));
        TextView textView3 = this.chipModelo;
        if (textView3 == null) {
            Intrinsics.throwUninitializedPropertyAccessException("chipModelo");
            textView3 = null;
        }
        textView3.setCompoundDrawables(icono, null, null, null);
        TextView textView4 = this.chipModelo;
        if (textView4 == null) {
            Intrinsics.throwUninitializedPropertyAccessException("chipModelo");
            textView4 = null;
        }
        textView4.setCompoundDrawablePadding(TemaKt.dp(mainActivity, 6.0f));
        TextView textView5 = this.chipModelo;
        if (textView5 == null) {
            Intrinsics.throwUninitializedPropertyAccessException("chipModelo");
            textView5 = null;
        }
        textView5.setBackground(TemaKt.pulsable(Colores.SUPERFICIE, fDp, Colores.BORDE, TemaKt.dp(mainActivity, 1.0f)));
        View view3 = this.avisoModelo;
        if (view3 == null) {
            Intrinsics.throwUninitializedPropertyAccessException("avisoModelo");
        } else {
            view = view3;
        }
        view.setVisibility((motorRama != null || Nucleo.cargandoModelo || Nucleo.modeloEnPausa || !Llama.INSTANCE.getDisponible()) ? 8 : 0);
    }

    final void elegirNivel(NivelPensar elegido) {
        String str;
        this.nivel = elegido;
        preferencias().edit().putString("nivel", elegido.getId()).apply();
        if (elegido.getPiensa()) {
            str = " · piensa hasta ~" + elegido.getPresupuesto() + " tokens";
        } else {
            str = "";
        }
        avisar(elegido.getNombre() + ": " + elegido.getDescripcion() + str);
    }

    final void alternarWeb() {
        this.buscarWeb = !this.buscarWeb;
        preferencias().edit().putBoolean("web", this.buscarWeb).apply();
        pintarBotonWeb();
        ImageView imageView = this.botonWeb;
        if (imageView == null) {
            Intrinsics.throwUninitializedPropertyAccessException("botonWeb");
            imageView = null;
        }
        VistasKt.rebote(imageView);
        avisar(this.buscarWeb ? "Búsqueda web activada: busco cuando la pregunta lo necesita." : "Búsqueda web apagada: respondo sólo con lo que tengo en el teléfono.");
    }

    /* JADX WARN: Multi-variable type inference failed */
    /* JADX WARN: Type inference failed for: r0v41, types: [T, android.widget.LinearLayout] */
    final void mostrarAjustes() {
        HojaInferior hojaInferior;
        MainActivity mainActivity = this;
        LinearLayout linearLayout = new LinearLayout(mainActivity);
        linearLayout.setOrientation(1);
        int i = 0;
        linearLayout.addView(VistasKt.rotulo$default(mainActivity, "Centro RAMA", 0, 2, null));
        String[][] secciones = {{"modelos", "Modelos"}, {"descargas", "Descargas"}, {"coder", "Archivos RAMA CODE"}, {"learning", "RAMA LEARNING"}, {"actividad", "Actividad RAMA"}, {"rendimiento", "Rendimiento"}, {"configuracion", "Configuración"}};
        LinearLayout filaCentro = null;
        for (int k = 0; k < secciones.length; k++) {
            if (k % 2 == 0) {
                filaCentro = new LinearLayout(mainActivity);
                filaCentro.setOrientation(0);
                LinearLayout.LayoutParams lpFila = new LinearLayout.LayoutParams(-1, -2);
                lpFila.bottomMargin = TemaKt.dp(mainActivity, 8.0f);
                linearLayout.addView(filaCentro, lpFila);
            }
            final String idSeccion = secciones[k][0];
            TextView botonSeccion = VistasKt.boton(mainActivity, secciones[k][1], null, null, false, () -> { abrirCentro(idSeccion); return Unit.INSTANCE; });
            LinearLayout.LayoutParams lpBoton = new LinearLayout.LayoutParams(0, -2, 1.0f);
            if (k % 2 == 0) {
                lpBoton.rightMargin = TemaKt.dp(mainActivity, 8.0f);
            }
            filaCentro.addView(botonSeccion, lpBoton);
        }
        linearLayout.addView(VistasKt.rotulo$default(mainActivity, "Estilo de respuesta", 0, 2, null));
        LinearLayout linearLayout2 = new LinearLayout(mainActivity);
        linearLayout2.setOrientation(1);
        TextView textView = new TextView(mainActivity);
        TemaKt.estilo(textView, 12.5f, Colores.TEXTO_2, Peso.NORMAL, 1.35f);
        ArrayList arrayList = new ArrayList();
        Ref.ObjectRef objectRef = new Ref.ObjectRef();
        int i2 = 0;
        for (Object obj : Estilos.INSTANCE.getTODOS()) {
            int i3 = i2 + 1;
            if (i2 < 0) {
                CollectionsKt.throwIndexOverflow();
            }
            Estilo estilo = (Estilo) obj;
            if (i2 % 3 == 0) {
                LinearLayout linearLayout3 = new LinearLayout(mainActivity);
                linearLayout3.setOrientation(i);
                objectRef.element = linearLayout3;
                linearLayout2.addView((View) objectRef.element, VistasKt.lp$default(-1, -2, 0.0f, new MainActivity$$ExternalSyntheticLambda74(this), 4, null));
            }
            TextView textView2 = new TextView(mainActivity);
            textView2.setText(estilo.getNombre());
            textView2.setGravity(17);
            TextView textView3 = textView2;
            TemaKt.relleno(textView3, TemaKt.dp(textView3, 12.0f), TemaKt.dp(textView3, 9.0f));
            Ref.ObjectRef objectRef2 = objectRef;
            ArrayList arrayList2 = arrayList;
            textView2.setOnClickListener(new MainActivity$$ExternalSyntheticLambda76(this, estilo, textView2, arrayList, textView));
            arrayList2.add(TuplesKt.to(estilo, textView2));
            Object t = objectRef2.element;
            Intrinsics.checkNotNull(t);
            ((LinearLayout) t).addView(textView3, VistasKt.lp$default(-2, -2, 0.0f, new MainActivity$$ExternalSyntheticLambda77(this), 4, null));
            arrayList = arrayList2;
            objectRef = objectRef2;
            i2 = i3;
            i = 0;
        }
        mostrarAjustes$pintarEstilos(arrayList, this, textView);
        linearLayout.addView(linearLayout2);
        linearLayout.addView(textView, VistasKt.lp$default(-1, -2, 0.0f, new MainActivity$$ExternalSyntheticLambda78(this), 4, null));
        linearLayout.addView(VistasKt.rotulo$default(mainActivity, "Opciones", 0, 2, null), VistasKt.lp$default(-2, -2, 0.0f, new MainActivity$$ExternalSyntheticLambda79(this), 4, null));
        linearLayout.addView(filaInterruptor("Buscar en la web", "Cuando la pregunta necesita datos actuales o verificables.", this.buscarWeb, Colores.ACENTO, new MainActivity$$ExternalSyntheticLambda80(this)));
        linearLayout.addView(filaInterruptor("Ahorro de RAM", "Deja abrir RAMA ULTRA con poca memoria libre: lee del almacenamiento la parte de los pesos que no entra. Responde más lento, pero no hace falta tener 5 GB libres.", this.ahorroRam, Colores.ACENTO, new MainActivity$$ExternalSyntheticLambda81(this)));
        linearLayout.addView(filaInterruptor("Mostrar el razonamiento", "Ver en vivo cómo piensa, qué busca y qué lee antes de responder.", this.mostrarRazonamiento, Colores.ACENTO, new MainActivity$$ExternalSyntheticLambda82(this)));
        linearLayout.addView(VistasKt.rotulo$default(mainActivity, "Niveles de pensamiento", 0, 2, null), VistasKt.lp$default(-2, -2, 0.0f, new MainActivity$$ExternalSyntheticLambda83(this), 4, null));
        for (NivelPensar nivelPensar : NivelPensar.getEntries()) {
            LinearLayout linearLayout4 = new LinearLayout(mainActivity);
            linearLayout4.setOrientation(0);
            LinearLayout linearLayout5 = linearLayout4;
            linearLayout4.setPadding(0, TemaKt.dp(linearLayout5, 7.0f), 0, TemaKt.dp(linearLayout5, 7.0f));
            Pair<Path, Boolean> pairNivel = Trazos.INSTANCE.nivel(nivelPensar);
            Path pathComponent1 = pairNivel.component1();
            boolean zBooleanValue = pairNivel.component2().booleanValue();
            ImageView imageView = new ImageView(mainActivity);
            imageView.setImageDrawable(new Icono(pathComponent1, Colores.ACENTO_CLARO, 2.2f, zBooleanValue, null, 16, null));
            ImageView imageView2 = imageView;
            imageView.setPadding(TemaKt.dp(imageView2, 7.0f), TemaKt.dp(imageView2, 7.0f), TemaKt.dp(imageView2, 7.0f), TemaKt.dp(imageView2, 7.0f));
            imageView.setBackground(TemaKt.redondeado$default(Colores.SUPERFICIE_ALTA, TemaKt.dp(imageView2, 9.0f), Colores.BORDE_TENUE, TemaKt.dp(imageView2, 1.0f), null, 16, null));
            linearLayout4.addView(imageView2, VistasKt.lp$default(TemaKt.dp(mainActivity, 32.0f), TemaKt.dp(mainActivity, 32.0f), 0.0f, new MainActivity$$ExternalSyntheticLambda84(this), 4, null));
            LinearLayout linearLayout6 = new LinearLayout(mainActivity);
            linearLayout6.setOrientation(1);
            TextView textView4 = new TextView(mainActivity);
            StringBuilder sb = new StringBuilder();
            sb.append(nivelPensar.getNombre());
            sb.append(nivelPensar.getPiensa() ? "  ·  hasta " + nivelPensar.getPresupuesto() + " tokens de razonamiento" : "  ·  sin razonamiento");
            textView4.setText(sb.toString());
            TemaKt.estilo(textView4, 13.5f, Colores.TEXTO, Peso.NEGRITA, 1.1f);
            linearLayout6.addView(textView4);
            TextView textView5 = new TextView(mainActivity);
            StringBuilder sb2 = new StringBuilder();
            sb2.append(nivelPensar.getDescripcion());
            sb2.append(nivelPensar.getPaginasALeer() > 0 ? " Lee hasta " + nivelPensar.getPaginasALeer() + " página(s) al buscar." : "");
            textView5.setText(sb2.toString());
            TemaKt.estilo(textView5, 12.5f, Colores.TEXTO_2, Peso.NORMAL, 1.3f);
            linearLayout6.addView(textView5);
            linearLayout4.addView(linearLayout6, VistasKt.lp$default(0, -2, 1.0f, null, 8, null));
            linearLayout.addView(linearLayout5);
        }
        TextView textView6 = new TextView(mainActivity);
        textView6.setText("Rama 4.2 · modelos de código abierto Qwen3 y Mellum2.1 de JetBrains (Apache 2.0) · llama.cpp · Inter");
        TemaKt.estilo(textView6, 11.5f, Colores.TEXTO_3, Peso.NORMAL, 1.3f);
        textView6.setGravity(17);
        linearLayout.addView(textView6, VistasKt.lp$default(-1, -2, 0.0f, new MainActivity$$ExternalSyntheticLambda75(this), 4, null));
        HojaInferior hojaInferior2 = this.hoja;
        if (hojaInferior2 == null) {
            Intrinsics.throwUninitializedPropertyAccessException("hoja");
            hojaInferior = null;
        } else {
            hojaInferior = hojaInferior2;
        }
        hojaInferior.mostrar("Ajustes", linearLayout);
    }

    static final void mostrarAjustes$pintarEstilos(ArrayList<Pair<Estilo, TextView>> arrayList, MainActivity mainActivity, TextView textView) {
        Drawable drawablePulsable;
        Iterator<Pair<Estilo, TextView>> it = arrayList.iterator();
        Intrinsics.checkNotNullExpressionValue(it, "iterator(...)");
        while (it.hasNext()) {
            Pair<Estilo, TextView> next = it.next();
            Intrinsics.checkNotNullExpressionValue(next, "next(...)");
            Pair<Estilo, TextView> pair = next;
            Estilo estiloComponent1 = pair.component1();
            TextView textViewComponent2 = pair.component2();
            boolean zAreEqual = Intrinsics.areEqual(estiloComponent1.getId(), mainActivity.estilo.getId());
            MainActivity mainActivity2 = mainActivity;
            float fDp = TemaKt.dp(mainActivity2, 10.0f);
            TemaKt.estilo(textViewComponent2, 13.0f, zAreEqual ? Colores.TEXTO : Colores.TEXTO_2, zAreEqual ? Peso.NEGRITA : Peso.MEDIO, 1.0f);
            if (zAreEqual) {
                drawablePulsable = TemaKt.pulsable(Colores.INSTANCE.mezclar(Colores.SUPERFICIE_ALTA, Colores.ACENTO, 0.14f), fDp, Colores.ACENTO, TemaKt.dp(mainActivity2, 1.0f));
            } else {
                drawablePulsable = TemaKt.pulsable(Colores.SUPERFICIE_ALTA, fDp, Colores.BORDE, TemaKt.dp(mainActivity2, 1.0f));
            }
            textViewComponent2.setBackground(drawablePulsable);
        }
        textView.setText(mainActivity.estilo.getDescripcion());
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit mostrarAjustes$lambda$77$lambda$73(MainActivity mainActivity, LinearLayout.LayoutParams lp) {
        Intrinsics.checkNotNullParameter(lp, "$this$lp");
        lp.topMargin = TemaKt.dp(mainActivity, 8.0f);
        return Unit.INSTANCE;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final void mostrarAjustes$lambda$77$lambda$75$lambda$74(MainActivity mainActivity, Estilo estilo, TextView textView, ArrayList arrayList, TextView textView2, View view) {
        if (!Intrinsics.areEqual(mainActivity.estilo.getId(), estilo.getId())) {
            mainActivity.estilo = estilo;
            mainActivity.preferencias().edit().putString("estilo", estilo.getId()).apply();
            mainActivity.precalentar();
        }
        mostrarAjustes$pintarEstilos(arrayList, mainActivity, textView2);
        VistasKt.rebote(textView);
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit mostrarAjustes$lambda$77$lambda$76(MainActivity mainActivity, LinearLayout.LayoutParams lp) {
        Intrinsics.checkNotNullParameter(lp, "$this$lp");
        lp.rightMargin = TemaKt.dp(mainActivity, 8.0f);
        return Unit.INSTANCE;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit mostrarAjustes$lambda$78(MainActivity mainActivity, LinearLayout.LayoutParams lp) {
        Intrinsics.checkNotNullParameter(lp, "$this$lp");
        MainActivity mainActivity2 = mainActivity;
        lp.topMargin = TemaKt.dp(mainActivity2, 8.0f);
        lp.bottomMargin = TemaKt.dp(mainActivity2, 18.0f);
        return Unit.INSTANCE;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit mostrarAjustes$lambda$79(MainActivity mainActivity, LinearLayout.LayoutParams lp) {
        Intrinsics.checkNotNullParameter(lp, "$this$lp");
        lp.bottomMargin = TemaKt.dp(mainActivity, 6.0f);
        return Unit.INSTANCE;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit mostrarAjustes$lambda$80(MainActivity mainActivity, boolean z) {
        mainActivity.buscarWeb = z;
        mainActivity.preferencias().edit().putBoolean("web", z).apply();
        mainActivity.pintarBotonWeb();
        return Unit.INSTANCE;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit mostrarAjustes$lambda$81(MainActivity mainActivity, boolean z) {
        mainActivity.ahorroRam = z;
        mainActivity.preferencias().edit().putBoolean("ahorro-ram", z).apply();
        PantallaModelo pantallaModelo = mainActivity.pantallaModelo;
        PantallaModelo pantallaModelo2 = null;
        if (pantallaModelo == null) {
            Intrinsics.throwUninitializedPropertyAccessException("pantallaModelo");
            pantallaModelo = null;
        }
        if (pantallaModelo.getVisible()) {
            PantallaModelo pantallaModelo3 = mainActivity.pantallaModelo;
            if (pantallaModelo3 == null) {
                Intrinsics.throwUninitializedPropertyAccessException("pantallaModelo");
            } else {
                pantallaModelo2 = pantallaModelo3;
            }
            pantallaModelo2.refrescar();
        }
        return Unit.INSTANCE;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit mostrarAjustes$lambda$82(MainActivity mainActivity, boolean z) {
        mainActivity.mostrarRazonamiento = z;
        mainActivity.preferencias().edit().putBoolean("razonamiento", z).apply();
        return Unit.INSTANCE;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit mostrarAjustes$lambda$83(MainActivity mainActivity, LinearLayout.LayoutParams lp) {
        Intrinsics.checkNotNullParameter(lp, "$this$lp");
        MainActivity mainActivity2 = mainActivity;
        lp.topMargin = TemaKt.dp(mainActivity2, 18.0f);
        lp.bottomMargin = TemaKt.dp(mainActivity2, 6.0f);
        return Unit.INSTANCE;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit mostrarAjustes$lambda$86(MainActivity mainActivity, LinearLayout.LayoutParams lp) {
        Intrinsics.checkNotNullParameter(lp, "$this$lp");
        lp.rightMargin = TemaKt.dp(mainActivity, 12.0f);
        return Unit.INSTANCE;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit mostrarAjustes$lambda$91(MainActivity mainActivity, LinearLayout.LayoutParams lp) {
        Intrinsics.checkNotNullParameter(lp, "$this$lp");
        lp.topMargin = TemaKt.dp(mainActivity, 18.0f);
        return Unit.INSTANCE;
    }

    final View filaInterruptor(String titulo, String detalle, boolean activo, int color, Function1<? super Boolean, Unit> alCambiar) {
        MainActivity mainActivity = this;
        LinearLayout linearLayout = new LinearLayout(mainActivity);
        linearLayout.setOrientation(0);
        linearLayout.setGravity(16);
        LinearLayout linearLayout2 = linearLayout;
        linearLayout.setPadding(0, TemaKt.dp(linearLayout2, 8.0f), 0, TemaKt.dp(linearLayout2, 8.0f));
        LinearLayout linearLayout3 = new LinearLayout(mainActivity);
        linearLayout3.setOrientation(1);
        TextView textView = new TextView(mainActivity);
        textView.setText(titulo);
        TemaKt.estilo(textView, 14.5f, Colores.TEXTO, Peso.NEGRITA, 1.1f);
        linearLayout3.addView(textView);
        TextView textView2 = new TextView(mainActivity);
        textView2.setText(detalle);
        TemaKt.estilo(textView2, 12.5f, Colores.TEXTO_2, Peso.NORMAL, 1.3f);
        linearLayout3.addView(textView2, VistasKt.lp$default(-1, -2, 0.0f, new MainActivity$$ExternalSyntheticLambda28(this), 4, null));
        linearLayout.addView(linearLayout3, VistasKt.lp(0, -2, 1.0f, new MainActivity$$ExternalSyntheticLambda29(this)));
        Interruptor interruptor = new Interruptor(mainActivity, activo, color, alCambiar);
        linearLayout.addView(interruptor, VistasKt.lp$default(TemaKt.dp(mainActivity, 50.0f), TemaKt.dp(mainActivity, 30.0f), 0.0f, null, 12, null));
        linearLayout.setOnClickListener(new MainActivity$$ExternalSyntheticLambda30(interruptor));
        return linearLayout2;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit filaInterruptor$lambda$96(MainActivity mainActivity, LinearLayout.LayoutParams lp) {
        Intrinsics.checkNotNullParameter(lp, "$this$lp");
        lp.topMargin = TemaKt.dp(mainActivity, 2.0f);
        return Unit.INSTANCE;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit filaInterruptor$lambda$97(MainActivity mainActivity, LinearLayout.LayoutParams lp) {
        Intrinsics.checkNotNullParameter(lp, "$this$lp");
        lp.rightMargin = TemaKt.dp(mainActivity, 12.0f);
        return Unit.INSTANCE;
    }

    final void mostrarBienvenida() {
        if (this.bienvenida != null) {
            return;
        }
        View viewConstruirBienvenida = construirBienvenida();
        this.bienvenida = viewConstruirBienvenida;
        LinearLayout linearLayout = this.lista;
        if (linearLayout == null) {
            Intrinsics.throwUninitializedPropertyAccessException("lista");
            linearLayout = null;
        }
        linearLayout.addView(viewConstruirBienvenida, 0);
    }

    final void quitarBienvenida() {
        View view = this.bienvenida;
        if (view != null) {
            LinearLayout linearLayout = this.lista;
            if (linearLayout == null) {
                Intrinsics.throwUninitializedPropertyAccessException("lista");
                linearLayout = null;
            }
            linearLayout.removeView(view);
        }
        this.bienvenida = null;
    }

    final View construirBienvenida() {
        MainActivity mainActivity = this;
        LinearLayout linearLayout = new LinearLayout(mainActivity);
        linearLayout.setOrientation(1);
        linearLayout.setGravity(1);
        LinearLayout linearLayout2 = linearLayout;
        linearLayout.setPadding(TemaKt.dp(linearLayout2, 4.0f), TemaKt.dp(linearLayout2, 36.0f), TemaKt.dp(linearLayout2, 4.0f), TemaKt.dp(linearLayout2, 8.0f));
        linearLayout.addView(VistasKt.avatarRama(mainActivity, 52.0f), VistasKt.lp$default(TemaKt.dp(mainActivity, 52.0f), TemaKt.dp(mainActivity, 52.0f), 0.0f, null, 12, null));
        TextView textView = new TextView(mainActivity);
        textView.setText("Hola, soy Rama");
        TemaKt.estilo(textView, 24.0f, Colores.TEXTO, Peso.NEGRITA, 1.05f);
        textView.setGravity(17);
        linearLayout.addView(textView, VistasKt.lp$default(-2, -2, 0.0f, new MainActivity$$ExternalSyntheticLambda11(this), 4, null));
        TextView textView2 = new TextView(mainActivity);
        textView2.setText("Tu IA de código abierto. Pienso adentro de tu teléfono, busco en la web cuando hace falta y vos elegís cuánto razono.");
        TemaKt.estilo(textView2, 14.5f, Colores.TEXTO_2, Peso.NORMAL, 1.4f);
        textView2.setGravity(17);
        linearLayout.addView(textView2, VistasKt.lp$default(-1, -2, 0.0f, new MainActivity$$ExternalSyntheticLambda12(this), 4, null));
        for (List list : CollectionsKt.chunked(CollectionsKt.listOf(new Pair[]{TuplesKt.to("¿Qué pasó hoy en Argentina?", Trazos.INSTANCE.globo()), TuplesKt.to("¿A cuánto está el dólar hoy?", Trazos.INSTANCE.calculadora()), TuplesKt.to("Explicame la relatividad como si tuviera 12 años", Trazos.INSTANCE.lamparita()), TuplesKt.to("Ayudame a escribir un mensaje para mi jefe", Trazos.INSTANCE.lapiz())}), 2)) {
            LinearLayout linearLayout3 = new LinearLayout(mainActivity);
            linearLayout3.setOrientation(0);
            int i = 0;
            for (Object obj : list) {
                int i2 = i + 1;
                if (i < 0) {
                    CollectionsKt.throwIndexOverflow();
                }
                Pair pair = (Pair) obj;
                linearLayout3.addView(tarjetaSugerencia((String) pair.component1(), (Path) pair.component2()), VistasKt.lp(0, -1, 1.0f, new MainActivity$$ExternalSyntheticLambda13(i, this)));
                i = i2;
            }
            linearLayout.addView(linearLayout3, VistasKt.lp$default(-1, -2, 0.0f, new MainActivity$$ExternalSyntheticLambda14(this), 4, null));
        }
        return linearLayout2;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit construirBienvenida$lambda$102(MainActivity mainActivity, LinearLayout.LayoutParams lp) {
        Intrinsics.checkNotNullParameter(lp, "$this$lp");
        lp.topMargin = TemaKt.dp(mainActivity, 18.0f);
        return Unit.INSTANCE;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit construirBienvenida$lambda$104(MainActivity mainActivity, LinearLayout.LayoutParams lp) {
        Intrinsics.checkNotNullParameter(lp, "$this$lp");
        MainActivity mainActivity2 = mainActivity;
        lp.setMargins(TemaKt.dp(mainActivity2, 16.0f), TemaKt.dp(mainActivity2, 8.0f), TemaKt.dp(mainActivity2, 16.0f), TemaKt.dp(mainActivity2, 26.0f));
        return Unit.INSTANCE;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit construirBienvenida$lambda$107$lambda$106(int i, MainActivity mainActivity, LinearLayout.LayoutParams lp) {
        Intrinsics.checkNotNullParameter(lp, "$this$lp");
        if (i == 0) {
            lp.rightMargin = TemaKt.dp(mainActivity, 10.0f);
        }
        return Unit.INSTANCE;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit construirBienvenida$lambda$108(MainActivity mainActivity, LinearLayout.LayoutParams lp) {
        Intrinsics.checkNotNullParameter(lp, "$this$lp");
        lp.bottomMargin = TemaKt.dp(mainActivity, 10.0f);
        return Unit.INSTANCE;
    }

    final View tarjetaSugerencia(String texto, Path trazo) {
        MainActivity mainActivity = this;
        float fDp = TemaKt.dp(mainActivity, 14.0f);
        LinearLayout linearLayout = new LinearLayout(mainActivity);
        linearLayout.setOrientation(1);
        LinearLayout linearLayout2 = linearLayout;
        linearLayout.setBackground(TemaKt.pulsable(Colores.SUPERFICIE, fDp, Colores.BORDE_TENUE, TemaKt.dp(linearLayout2, 1.0f)));
        linearLayout.setPadding(TemaKt.dp(linearLayout2, 14.0f), TemaKt.dp(linearLayout2, 14.0f), TemaKt.dp(linearLayout2, 14.0f), TemaKt.dp(linearLayout2, 14.0f));
        linearLayout.setOnClickListener(new MainActivity$$ExternalSyntheticLambda86(linearLayout, this, texto));
        ImageView imageView = new ImageView(mainActivity);
        imageView.setImageDrawable(new Icono(trazo, Colores.TEXTO_2, 2.0f, false, null, 24, null));
        linearLayout.addView(imageView, VistasKt.lp$default(TemaKt.dp(mainActivity, 18.0f), TemaKt.dp(mainActivity, 18.0f), 0.0f, new MainActivity$$ExternalSyntheticLambda87(this), 4, null));
        TextView textView = new TextView(mainActivity);
        textView.setText(texto);
        TemaKt.estilo(textView, 13.5f, Colores.TEXTO, Peso.MEDIO, 1.3f);
        linearLayout.addView(textView);
        return linearLayout2;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final void tarjetaSugerencia$lambda$110$lambda$109(LinearLayout linearLayout, MainActivity mainActivity, String str, View view) {
        VistasKt.rebote(linearLayout);
        mainActivity.enviar(str);
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit tarjetaSugerencia$lambda$112(MainActivity mainActivity, LinearLayout.LayoutParams lp) {
        Intrinsics.checkNotNullParameter(lp, "$this$lp");
        lp.bottomMargin = TemaKt.dp(mainActivity, 12.0f);
        return Unit.INSTANCE;
    }

    final void burbujaUsuario(String texto) {
        TextView textView = new TextView(this);
        textView.setText(texto);
        TemaKt.estilo(textView, 15.5f, Colores.TEXTO, Peso.NORMAL, 1.35f);
        TextView textView2 = textView;
        textView.setPadding(TemaKt.dp(textView2, 15.0f), TemaKt.dp(textView2, 11.0f), TemaKt.dp(textView2, 15.0f), TemaKt.dp(textView2, 11.0f));
        float fDp = TemaKt.dp(textView2, 18.0f);
        textView.setBackground(TemaKt.redondeado$default(Colores.SUPERFICIE_ALTA, 0.0f, 0, 0, TemaKt.esquinas(fDp, TemaKt.dp(textView2, 6.0f), fDp), 12, null));
        textView.setMaxWidth((int) (textView.getResources().getDisplayMetrics().widthPixels * 0.8f));
        textView.setOnLongClickListener(new MainActivity$$ExternalSyntheticLambda4(this, texto));
        LinearLayout linearLayout = this.lista;
        if (linearLayout == null) {
            Intrinsics.throwUninitializedPropertyAccessException("lista");
            linearLayout = null;
        }
        linearLayout.addView(textView2, VistasKt.lp$default(-2, -2, 0.0f, new MainActivity$$ExternalSyntheticLambda5(this), 4, null));
        alFinal();
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final boolean burbujaUsuario$lambda$115$lambda$114(MainActivity mainActivity, String str, View view) {
        copiar$default(mainActivity, str, null, 2, null);
        return true;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit burbujaUsuario$lambda$116(MainActivity mainActivity, LinearLayout.LayoutParams lp) {
        Intrinsics.checkNotNullParameter(lp, "$this$lp");
        lp.gravity = 8388613;
        MainActivity mainActivity2 = mainActivity;
        lp.topMargin = TemaKt.dp(mainActivity2, 14.0f);
        lp.bottomMargin = TemaKt.dp(mainActivity2, 4.0f);
        return Unit.INSTANCE;
    }

    final VistaRespuesta nuevaRespuesta(NivelPensar nivelMostrado) {
        VistaRespuesta vistaRespuesta = new VistaRespuesta(this, nivelMostrado, new MainActivity$$ExternalSyntheticLambda19(this));
        LinearLayout linearLayout = this.lista;
        if (linearLayout == null) {
            Intrinsics.throwUninitializedPropertyAccessException("lista");
            linearLayout = null;
        }
        linearLayout.addView(vistaRespuesta.getVista(), VistasKt.lp$default(-1, -2, 0.0f, new MainActivity$$ExternalSyntheticLambda20(this), 4, null));
        alFinal();
        return vistaRespuesta;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit nuevaRespuesta$lambda$117(MainActivity mainActivity, String it) {
        Intrinsics.checkNotNullParameter(it, "it");
        copiar$default(mainActivity, it, null, 2, null);
        return Unit.INSTANCE;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit nuevaRespuesta$lambda$118(MainActivity mainActivity, LinearLayout.LayoutParams lp) {
        Intrinsics.checkNotNullParameter(lp, "$this$lp");
        MainActivity mainActivity2 = mainActivity;
        lp.topMargin = TemaKt.dp(mainActivity2, 16.0f);
        lp.bottomMargin = TemaKt.dp(mainActivity2, 4.0f);
        lp.rightMargin = TemaKt.dp(mainActivity2, 18.0f);
        return Unit.INSTANCE;
    }

    final VistaRespuesta burbujaRama(String texto) {
        VistaRespuesta vistaRespuestaNuevaRespuesta = nuevaRespuesta(null);
        vistaRespuestaNuevaRespuesta.mostrarTexto(Markdown.formatear$default(Markdown.INSTANCE, texto, null, null, 6, null), false);
        return vistaRespuestaNuevaRespuesta;
    }

    final void avisar(String texto) {
        TextView textView = this.tostada;
        TextView textView2 = null;
        if (textView == null) {
            Intrinsics.throwUninitializedPropertyAccessException("tostada");
            textView = null;
        }
        textView.setText(texto);
        TextView textView3 = this.tostada;
        if (textView3 == null) {
            Intrinsics.throwUninitializedPropertyAccessException("tostada");
            textView3 = null;
        }
        textView3.animate().cancel();
        TextView textView4 = this.tostada;
        if (textView4 == null) {
            Intrinsics.throwUninitializedPropertyAccessException("tostada");
            textView4 = null;
        }
        textView4.setAlpha(0.0f);
        TextView textView5 = this.tostada;
        if (textView5 == null) {
            Intrinsics.throwUninitializedPropertyAccessException("tostada");
            textView5 = null;
        }
        textView5.setTranslationY(TemaKt.dp(this, 8.0f));
        TextView textView6 = this.tostada;
        if (textView6 == null) {
            Intrinsics.throwUninitializedPropertyAccessException("tostada");
        } else {
            textView2 = textView6;
        }
        textView2.animate().alpha(1.0f).translationY(0.0f).setDuration(200L).start();
        this.principal.removeCallbacks(this.ocultarTostada);
        this.principal.postDelayed(this.ocultarTostada, RangesKt.coerceAtMost(2200 + (texto.length() * 25), 6000L));
    }

    /* JADX INFO: Access modifiers changed from: private */
    public final void alFinal() {
        ScrollView scrollView = this.scroll;
        if (scrollView == null) {
            Intrinsics.throwUninitializedPropertyAccessException("scroll");
            scrollView = null;
        }
        scrollView.post(new MainActivity$$ExternalSyntheticLambda1(this));
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final void alFinal$lambda$119(MainActivity mainActivity) {
        ScrollView scrollView = mainActivity.scroll;
        if (scrollView == null) {
            Intrinsics.throwUninitializedPropertyAccessException("scroll");
            scrollView = null;
        }
        scrollView.fullScroll(130);
    }

    final void enviar(String texto) {
        String string = StringsKt.trim((CharSequence) texto).toString();
        Adjunto pendiente = this.adjuntoPendiente;
        if (string.length() == 0 && pendiente == null) {
            if (VozRama.escuchando()) {
                VozRama.detener(this);
                return;
            }
            if (this.leyendoAdjunto) {
                avisar("Esperá un segundo: todavía estoy leyendo el archivo.");
            }
            return;
        }
        if (this.generando) {
            avisar("Esperá que termine, o tocá el botón rojo para detener.");
            return;
        }
        if (this.leyendoAdjunto && pendiente == null) {
            avisar("Esperá un segundo: todavía estoy leyendo el archivo.");
            return;
        }
        Asistente asistente = Nucleo.asistente;
        if (asistente == null) {
            avisar("Dame un segundo, todavía me estoy despertando.");
            return;
        }
        VozRama.cancelar(this);
        if (pendiente != null) {
            enviarConAdjunto(pendiente, string.length() == 0 ? AdjuntosRama.preguntaPorDefecto(pendiente) : string);
            return;
        }
        // Seguimiento sobre la última foto: se vuelve a mirar para contestar.
        Adjunto ultimo = this.ultimoAdjunto;
        if (ultimo != null && "imagen".equals(ultimo.getTipo()) && ultimo.uri != null && ar.rama.ai.vision.VisionRama.instalada(this)
                && AdjuntosRama.preguntaPorLaFoto(string, this.historial.size() - ultimo.enMensaje)) {
            limpiarEntrada();
            quitarBienvenida();
            burbujaUsuario(string);
            iniciarVision(string, string, ultimo);
            return;
        }
        if (asegurarModelo(string)) {
            limpiarEntrada();
            quitarBienvenida();
            burbujaUsuario(string);
            lanzarRespuesta(string);
        }
    }

    private void limpiarEntrada() {
        EditText editText = this.entrada;
        if (editText != null) {
            editText.setText("");
        }
    }

    /** Manda la pregunta junto con el adjunto que estaba esperando en la caja de texto. */
    private void enviarConAdjunto(Adjunto adj, String pregunta) {
        boolean esImagen = "imagen".equals(adj.getTipo());
        boolean pdfSinTexto = "pdf".equals(adj.getTipo()) && adj.contenido == null;
        // Una pregunta por los datos de la foto (cámara, fecha…) la contesta el modelo principal con el EXIF.
        boolean conVision = esImagen && !Asistente.PREGUNTA_POR_DATOS.containsMatchIn(ar.rama.ai.motor.Texto.INSTANCE.normalizar(pregunta));
        String marcado = Asistente.MARCA_ADJUNTO + adj.getNombre() + "\n" + pregunta;
        // Si hay que recargar el modelo, asegurarModelo vuelve a llamar a enviar: el adjunto sigue esperando.
        if (!conVision && !asegurarModelo(pregunta)) {
            return;
        }
        quitarAdjuntoPendiente(false);
        limpiarEntrada();
        quitarBienvenida();
        adj.recien = true;
        adj.enMensaje = this.historial.size();
        this.ultimoAdjunto = adj;
        tarjetaAdjunto(adj);
        burbujaUsuario(pregunta);
        if (conVision) {
            iniciarVision(marcado, pregunta, adj);
            return;
        }
        if (pdfSinTexto) {
            VistaRespuesta lectura = nuevaRespuesta(null);
            lectura.mostrarPuntos();
            AdjuntosRama.leerPaginas(this, adj, lectura, () -> {
                if (this.lista != null) {
                    this.lista.removeView(lectura.getVista());
                }
                lanzarRespuesta(marcado);
            });
            return;
        }
        lanzarRespuesta(marcado);
    }

    /** Respuesta de RAMA VISIÓN a una pregunta sobre una foto. */
    private void iniciarVision(String paraElChat, String pregunta, Adjunto adj) {
        this.historial.add(new Mensaje("user", paraElChat));
        guardarChat();
        VistaRespuesta vista = nuevaRespuesta(null);
        vista.mostrarPuntos();
        AdjuntosRama.responderSobreImagen(this, adj, pregunta, vista);
    }

    /** RAMA VISIÓN está trabajando para este chat: el botón pasa a "detener". */
    final void empezarVision() {
        this.generando = true;
        this.detener = false;
        pintarBotonEnviar();
    }

    final void salirDeVision() {
        if (this.generando && this.tareaVisible == null) {
            this.generando = false;
            pintarBotonEnviar();
        }
    }

    /** Guarda la respuesta de visión en su chat (aunque ya se esté viendo otro). */
    final void terminarVision(String chat, String texto) {
        if (chat.equals(this.chatActual)) {
            this.historial.add(new Mensaje("assistant", texto));
            salirDeVision();
            guardarChat();
            return;
        }
        try {
            Conversaciones c = this.conversaciones;
            if (c != null) {
                ArrayList<Mensaje> mensajes = new ArrayList<>(c.cargar(chat));
                mensajes.add(new Mensaje("assistant", texto));
                c.guardar(chat, mensajes, null);
            }
        } catch (Exception e) {
        }
    }

    /** Burbuja de respuesta + pedido al motor. La burbuja del usuario ya está puesta. */
    private void lanzarRespuesta(String string) {
        {
            NivelPensar nivelPensar = this.nivel;
            VistaRespuesta vistaRespuestaNuevaRespuesta = nuevaRespuesta(nivelPensar);
            TarjetaPensar tarjetaPensarAgregarTarjeta = this.mostrarRazonamiento ? vistaRespuestaNuevaRespuesta.agregarTarjeta(nivelPensar, new MainActivity$$ExternalSyntheticLambda2(this)) : null;
            vistaRespuestaNuevaRespuesta.mostrarPuntos();
            this.generando = true;
            this.detener = false;
            pintarBotonEnviar();
            if (Avisos.INSTANCE.permitidas(this)) {
                ar.rama.ai.nucleo.SegundoPlano.ofrecerUnaVez(this);
            }
            pedirPermisoDeAvisos();
            this.preguntaEnCurso = string;
            this.etapaEnCurso = "Pensando…";
            List list = CollectionsKt.toList(this.historial);
            this.historial.add(new Mensaje("user", string));
            boolean hayOtra = Respuestas.hayActivas();
            EnganchePantalla enganche = new EnganchePantalla(this, string, vistaRespuestaNuevaRespuesta, tarjetaPensarAgregarTarjeta);
            this.tareaVisible = Respuestas.responder(this, this.chatActual, string, list, this.ultimoAdjunto, new AjustesRama(nivelPensar, this.estilo, this.buscarWeb), enganche);
            if (hayOtra) {
                this.etapaEnCurso = "En cola…";
                avisar("En cola: empiezo apenas termine la respuesta del otro chat.");
            }
        }
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit enviar$lambda$120(MainActivity mainActivity) {
        mainActivity.alFinal();
        return Unit.INSTANCE;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final void enviar$lambda$123(Asistente asistente, String str, List list, Adjunto adjunto, AjustesRama ajustesRama, MainActivity$enviar$oyente$1 mainActivity$enviar$oyente$1, MainActivity mainActivity, VistaRespuesta vistaRespuesta, TarjetaPensar tarjetaPensar) {
        RespuestaRama respuestaRamaResponder;
        try {
            respuestaRamaResponder = asistente.responder(str, list, adjunto, ajustesRama, mainActivity$enviar$oyente$1);
        } catch (Throwable th) {
            mainActivity.principal.post(new MainActivity$$ExternalSyntheticLambda21(mainActivity, th));
            respuestaRamaResponder = null;
        }
        mainActivity.principal.post(new MainActivity$$ExternalSyntheticLambda22(mainActivity, str, vistaRespuesta, tarjetaPensar, respuestaRamaResponder));
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final void enviar$lambda$123$lambda$121(MainActivity mainActivity, Throwable th) {
        StringBuilder sb = new StringBuilder("Me tropecé escribiendo la respuesta:\n\n`");
        sb.append(th.getClass().getSimpleName());
        sb.append(": ");
        String message = th.getMessage();
        if (message == null) {
            message = "sin detalle";
        }
        sb.append(message);
        sb.append('`');
        mainActivity.burbujaRama(sb.toString());
    }

    /* JADX INFO: Access modifiers changed from: private */
    public final void contarEtapa(String etapa) {
        // La notificación del servicio la actualiza Respuestas (también sin pantalla).
        this.etapaEnCurso = etapa;
    }

    final void pedirPermisoDeAvisos() {
        if (Build.VERSION.SDK_INT < 33 || Avisos.INSTANCE.permitidas(this)) {
            return;
        }
        SharedPreferences sharedPreferencesPreferencias = preferencias();
        if (sharedPreferencesPreferencias.getBoolean("pidio-avisos", false)) {
            return;
        }
        sharedPreferencesPreferencias.edit().putBoolean("pidio-avisos", true).apply();
        try {
            requestPermissions(new String[]{"android.permission.POST_NOTIFICATIONS"}, PEDIDO_AVISOS);
        } catch (Exception unused) {
        }
    }

    final void precalentar() {
        if (this.generando) {
            this.precalentarAlTerminar = true;
        } else {
            Nucleo.trabajador.execute(new MainActivity$$ExternalSyntheticLambda16(this, this.estilo));
        }
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final void precalentar$lambda$124(MainActivity mainActivity, Estilo estilo) {
        Asistente asistente = Nucleo.asistente;
        if (asistente != null) {
            asistente.precalentar(estilo);
        }
    }

    /* JADX INFO: Access modifiers changed from: private */
    public final void terminarRespuesta(String pregunta, VistaRespuesta vista, TarjetaPensar tarjeta, RespuestaRama respuesta) {
        this.generando = false;
        this.tareaVisible = null;
        pintarBotonEnviar();
        if (!this.enPrimerPlano) {
            // El aviso de "respuesta lista" lo da Respuestas (sabe de qué chat es).
            armarSueltaPorInactividad();
        }
        if (this.precalentarAlTerminar) {
            this.precalentarAlTerminar = false;
            precalentar();
        }
        if (tarjeta != null) {
            tarjeta.cerrar(respuesta);
        }
        if (respuesta == null) {
            vista.mostrarTexto("(no pude responder)", false);
            CollectionsKt.removeLastOrNull(this.historial);
            return;
        }
        String texto = respuesta.getTexto();
        vista.mostrarTexto(Markdown.INSTANCE.formatear(texto, respuesta.getFuentes(), new MainActivity$$ExternalSyntheticLambda64(this)), !respuesta.getFuentes().isEmpty());
        vista.agregarFuentes(respuesta.getFuentes(), new MainActivity$$ExternalSyntheticLambda65(this));
        vista.agregarPie(respuesta.getRespaldo(), new MainActivity$$ExternalSyntheticLambda66(this));
        if (respuesta.getDetenida() && Intrinsics.areEqual(texto, "(detenido)")) {
            CollectionsKt.removeLastOrNull(this.historial);
        } else {
            Boolean.valueOf(this.historial.add(new Mensaje("assistant", texto)));
        }
        guardarChat();
        alFinal();
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit terminarRespuesta$lambda$125(MainActivity mainActivity, String it) {
        Intrinsics.checkNotNullParameter(it, "it");
        mainActivity.abrirEnlace(it);
        return Unit.INSTANCE;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit terminarRespuesta$lambda$126(MainActivity mainActivity, String it) {
        Intrinsics.checkNotNullParameter(it, "it");
        mainActivity.abrirEnlace(it);
        return Unit.INSTANCE;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit terminarRespuesta$lambda$127(MainActivity mainActivity, String it) {
        Intrinsics.checkNotNullParameter(it, "it");
        mainActivity.avisar(it);
        return Unit.INSTANCE;
    }

    final void detenerRespuesta() {
        this.detener = true;
        Respuestas.EnCurso enCurso = this.tareaVisible;
        if (enCurso != null) {
            Respuestas.cancelar(enCurso);
        } else {
            // Lo que estaba haciendo era RAMA VISIÓN (mirar una foto o leer páginas).
            ar.rama.ai.vision.VisionRama.cancelar();
        }
        avisar("Deteniendo…");
    }

    final void guardarChat() {
        // Mientras hay una respuesta en curso en este chat, el archivo lo maneja
        // Respuestas (pregunta al enviar, respuesta al terminar): no pisarlo.
        if (this.historial.isEmpty() || this.tareaVisible != null) {
            return;
        }
        try {
            Conversaciones conversaciones = this.conversaciones;
            if (conversaciones == null) {
                Intrinsics.throwUninitializedPropertyAccessException("conversaciones");
                conversaciones = null;
            }
            conversaciones.guardar(this.chatActual, CollectionsKt.toList(this.historial), null);
            preferencias().edit().putString("chat", this.chatActual).apply();
        } catch (Exception e) {
            avisar("No pude guardar el chat: " + e.getMessage());
        }
    }

    final void nuevoChat() {
        // Cambiar de chat ya no corta la respuesta: sigue en segundo plano y ella
        // guarda el chat (por eso no se guarda acá si había una en curso).
        boolean delFondo = this.tareaVisible != null;
        desengancharVista();
        if (!delFondo) {
            guardarChat();
        }
        empezarDeCero();
    }

    final void empezarDeCero() {
        this.chatActual = Conversaciones.INSTANCE.nuevoId();
        this.historial.clear();
        this.ultimoAdjunto = null;
        LinearLayout linearLayout = this.lista;
        if (linearLayout == null) {
            Intrinsics.throwUninitializedPropertyAccessException("lista");
            linearLayout = null;
        }
        linearLayout.removeAllViews();
        this.bienvenida = null;
        preferencias().edit().putString("chat", this.chatActual).apply();
        if (this.enPrimerPlano) {
            Nucleo.chatVisible = this.chatActual;
        }
        mostrarBienvenida();
    }

    final void abrirChat(String id) {
        boolean delFondo = this.tareaVisible != null;
        desengancharVista();
        if (!delFondo && !Intrinsics.areEqual(id, this.chatActual)) {
            guardarChat();
        }
        Conversaciones conversaciones = this.conversaciones;
        if (conversaciones == null) {
            Intrinsics.throwUninitializedPropertyAccessException("conversaciones");
            conversaciones = null;
        }
        List<Mensaje> listCargar = conversaciones.cargar(id);
        this.chatActual = id;
        this.historial.clear();
        this.historial.addAll(listCargar);
        this.ultimoAdjunto = null;
        LinearLayout linearLayout = this.lista;
        if (linearLayout == null) {
            Intrinsics.throwUninitializedPropertyAccessException("lista");
            linearLayout = null;
        }
        linearLayout.removeAllViews();
        this.bienvenida = null;
        preferencias().edit().putString("chat", id).apply();
        for (Mensaje mensaje : listCargar) {
            boolean zAreEqual = Intrinsics.areEqual(mensaje.getRol(), "user");
            String contenido = mensaje.getContenido();
            if (zAreEqual) {
                burbujaUsuario(contenido);
            } else {
                burbujaRama(contenido);
            }
        }
        if (this.enPrimerPlano) {
            Nucleo.chatVisible = id;
        }
        Respuestas.EnCurso enCurso = Respuestas.deChat(id);
        if (enCurso != null) {
            engancharEnCurso(enCurso);
        } else if (listCargar.isEmpty()) {
            mostrarBienvenida();
        }
        alFinal();
    }

    /** Deja de mostrar la respuesta en curso (que sigue corriendo y se guarda sola). */
    final void desengancharVista() {
        Respuestas.EnCurso enCurso = this.tareaVisible;
        if (enCurso != null) {
            enCurso.setVista(null);
        }
        this.tareaVisible = null;
        if (this.generando) {
            this.generando = false;
            pintarBotonEnviar();
        }
    }

    /** Vuelve a mostrar una respuesta que siguió generándose mientras no se veía. */
    final void engancharEnCurso(Respuestas.EnCurso enCurso) {
        quitarBienvenida();
        NivelPensar nivelPensar = this.nivel;
        VistaRespuesta vista = nuevaRespuesta(nivelPensar);
        TarjetaPensar tarjeta = this.mostrarRazonamiento ? vista.agregarTarjeta(nivelPensar, new MainActivity$$ExternalSyntheticLambda2(this)) : null;
        vista.mostrarPuntos();
        this.generando = true;
        this.detener = false;
        pintarBotonEnviar();
        this.preguntaEnCurso = enCurso.getPregunta();
        this.etapaEnCurso = enCurso.getEtapa();
        EnganchePantalla enganche = new EnganchePantalla(this, enCurso.getPregunta(), vista, tarjeta);
        for (PasoRama paso : enCurso.getPasos()) {
            enganche.paso(paso);
        }
        String pensado = enCurso.getPensamiento().toString();
        if (!pensado.isEmpty()) {
            enganche.pensamiento(pensado);
        }
        String escrito = enCurso.getTexto().toString();
        if (!escrito.isEmpty()) {
            enganche.texto(escrito);
        }
        this.tareaVisible = enCurso;
        enCurso.setVista(enganche);
    }

    static /* synthetic */ void copiar$default(MainActivity mainActivity, String str, String str2, int i, Object obj) {
        if ((i & 2) != 0) {
            str2 = "Copiado";
        }
        mainActivity.copiar(str, str2);
    }

    final void copiar(String texto, String aviso) {
        try {
            Object systemService = getSystemService("clipboard");
            Intrinsics.checkNotNull(systemService, "null cannot be cast to non-null type android.content.ClipboardManager");
            ((ClipboardManager) systemService).setPrimaryClip(ClipData.newPlainText(Identidad.NOMBRE, texto));
            avisar(aviso);
        } catch (Exception unused) {
            avisar("No pude copiar");
        }
    }

    final void abrirEnlace(String url) {
        try {
            startActivity(new Intent("android.intent.action.VIEW", Uri.parse(url)));
        } catch (Exception unused) {
            avisar("No pude abrir el enlace.");
        }
    }

    final int ramTotalGb() {
        try {
            Object systemService = getSystemService("activity");
            Intrinsics.checkNotNull(systemService, "null cannot be cast to non-null type android.app.ActivityManager");
            ActivityManager.MemoryInfo mi = new ActivityManager.MemoryInfo();
            ((ActivityManager) systemService).getMemoryInfo(mi);
            return (int) Math.ceil(mi.totalMem / 1.0E9d);
        } catch (Exception unused) {
            return 0;
        }
    }

    final long memoriaLibre() {
        try {
            Object systemService = getSystemService("activity");
            Intrinsics.checkNotNull(systemService, "null cannot be cast to non-null type android.app.ActivityManager");
            ActivityManager.MemoryInfo memoryInfo = new ActivityManager.MemoryInfo();
            ((ActivityManager) systemService).getMemoryInfo(memoryInfo);
            return memoryInfo.availMem;
        } catch (Exception unused) {
            return LongCompanionObject.MAX_VALUE;
        }
    }

    final void restaurarModelo() {
        Object obj = null;
        String string = preferencias().getString("modelo", null);
        File file = string != null ? new File(string) : null;
        String interrumpida = ar.rama.ai.nucleo.CargaModelo.interrumpida();
        if (interrumpida != null) {
            File f = new File(interrumpida);
            burbujaRama("La última vez que abrí «" + f.getName() + "», Android cerró la app en plena carga (casi siempre es falta de memoria libre). "
                    + "No lo vuelvo a abrir solo para no trabarme: cerrá otras apps y tocá **Modelo** para probar de nuevo, o elegí una variante más liviana.");
            pintarEstadoModelo();
            return;
        }
        if (file != null && file.exists()) {
            cargarModelo(file, true);
            return;
        }
        List<Edicion> listPlus = CollectionsKt.plus((Collection) CollectionsKt.listOf(Catalogo.INSTANCE.recomendada(ramTotalGb())), (Iterable) Catalogo.INSTANCE.getEDICIONES());
        ArrayList arrayList = new ArrayList(CollectionsKt.collectionSizeOrDefault(listPlus, TRIM_BAJO));
        for (Edicion edicion : listPlus) {
            DescargaEnSegundoPlano descargaEnSegundoPlano = this.descargas;
            if (descargaEnSegundoPlano == null) {
                Intrinsics.throwUninitializedPropertyAccessException("descargas");
                descargaEnSegundoPlano = null;
            }
            arrayList.add(descargaEnSegundoPlano.archivoDe(edicion));
        }
        Iterator it = arrayList.iterator();
        while (true) {
            if (!it.hasNext()) {
                break;
            }
            Object next = it.next();
            File file2 = (File) next;
            if (file2.exists()) {
                DescargaEnSegundoPlano descargaEnSegundoPlano2 = this.descargas;
                if (descargaEnSegundoPlano2 == null) {
                    Intrinsics.throwUninitializedPropertyAccessException("descargas");
                    descargaEnSegundoPlano2 = null;
                }
                Catalogo catalogo = Catalogo.INSTANCE;
                String name = file2.getName();
                Intrinsics.checkNotNullExpressionValue(name, "getName(...)");
                Edicion edicionDeArchivo = catalogo.deArchivo(name);
                Intrinsics.checkNotNull(edicionDeArchivo);
                if (descargaEnSegundoPlano2.estado(edicionDeArchivo) instanceof EstadoDescarga.Terminada) {
                    obj = next;
                    break;
                }
            }
        }
        File file3 = (File) obj;
        if (file3 != null) {
            cargarModelo(file3, true);
        }
        pintarEstadoModelo();
    }

    static /* synthetic */ void cargarModelo$default(MainActivity mainActivity, File file, boolean z, int i, Object obj) {
        if ((i & 2) != 0) {
            z = false;
        }
        mainActivity.cargarModelo(file, z);
    }

    private Runnable alTerminarCargaPropio;

    /** Modelo elegido mientras otro se cargaba: se abre al terminar (o cancelar) la carga actual. */
    private volatile File cargaPendiente;
    /** Por qué no abrió el último modelo (lo arma CargaModelo con el error de llama.cpp). */
    private volatile String errorCarga;
    private volatile boolean cargaCancelada;
    private volatile boolean cargaCortadaPorTraba;
    private volatile File cargandoArchivo;

    final void cargarModelo(File archivo, boolean silencioso) {
        if (Nucleo.cargandoModelo) {
            if (silencioso) {
                return;
            }
            File enCurso = this.cargandoArchivo;
            if (enCurso != null && enCurso.getAbsolutePath().equals(archivo.getAbsolutePath()) && this.cargaPendiente == null) {
                float p = ar.rama.ai.nucleo.CargaModelo.progreso();
                avisar("Ya lo estoy cargando" + (p >= 0f && p < 1f ? " (" + Math.round(p * 100) + " %)" : "") + "…");
                return;
            }
            // Antes se ignoraba en silencio y parecía que el modelo «no cargaba»: ahora se
            // cancela la carga en curso y se abre el elegido.
            this.cargaPendiente = archivo;
            ar.rama.ai.nucleo.CargaModelo.cancelar();
            avisar("Cancelo la carga anterior y abro " + archivo.getName() + "…");
            vigilarCarga(archivo);
            return;
        }
        if (!Llama.INSTANCE.getDisponible()) {
            StringBuilder sb = new StringBuilder("Este teléfono no puede correr el modelo: ");
            String motivoNoDisponible = Llama.INSTANCE.getMotivoNoDisponible();
            if (motivoNoDisponible == null) {
                motivoNoDisponible = "falta el motor";
            }
            sb.append(motivoNoDisponible);
            burbujaRama(sb.toString());
            return;
        }
        Nucleo.cargandoModelo = true;
        MotorRama motorRama = Nucleo.motor;
        Nucleo.motor = null;
        this.errorCarga = null;
        this.cargaCancelada = false;
        this.cargaCortadaPorTraba = false;
        this.cargandoArchivo = archivo;
        pintarEstadoModelo();
        vigilarCarga(archivo);
        Nucleo.trabajador.execute(() -> {
            try {
                cargarModelo$lambda$133(archivo, this, motorRama, silencioso);
            } catch (Throwable t) {
                // Nunca dejar «cargando el modelo…» colgado por una excepción.
                this.errorCarga = t.getClass().getSimpleName() + ": " + t.getMessage();
                this.principal.post(new MainActivity$$ExternalSyntheticLambda24(this, null, archivo, MotorRama.INSTANCE.planear(archivo, null, ramTotalGb(), memoriaLibre(), this.ahorroRam), silencioso));
            }
        });
    }

    /**
     * Mientras se carga: muestra el porcentaje y, si no avanza, corta la carga y explica.
     * También cubre la espera en cola (el hilo del motor ocupado con otra cosa).
     */
    private void vigilarCarga(File archivo) {
        final long inicio = System.currentTimeMillis();
        final float[] ultimo = {-2f};
        final long[] ultimoCambio = {inicio};
        this.principal.postDelayed(new Runnable() {
            @Override
            public void run() {
                if (!Nucleo.cargandoModelo || isFinishing()) {
                    pintarEstadoModelo();
                    return;
                }
                long ahora = System.currentTimeMillis();
                float p = ar.rama.ai.nucleo.CargaModelo.progreso();
                if (p != ultimo[0]) {
                    ultimo[0] = p;
                    ultimoCambio[0] = ahora;
                }
                pintarEstadoModelo();
                long empezo = ar.rama.ai.nucleo.CargaModelo.empezo;
                if (empezo == 0L && ahora - inicio > 20000L) {
                    // El hilo del motor está ocupado: si es una respuesta retomada en segundo
                    // plano (sin pantalla), el modelo que eligió el usuario tiene prioridad.
                    for (Respuestas.EnCurso ec : Respuestas.activas()) {
                        if (ec.getVista() == null) {
                            Respuestas.cancelar(ec);
                        }
                    }
                }
                if (empezo != 0L && p >= 0f && p < 1f && ahora - ultimoCambio[0] > 120000L) {
                    cargaCortadaPorTraba = true;
                    ar.rama.ai.nucleo.CargaModelo.cancelar();
                    burbujaRama("La carga de «" + archivo.getName() + "» quedó trabada en " + Math.max(0, Math.round(p * 100)) + " % durante 2 minutos, así que la corté. Probá de nuevo desde **Modelo**; si se repite, elegí una variante más liviana.");
                    ultimoCambio[0] = ahora;
                }
                MainActivity.this.principal.postDelayed(this, 700L);
            }
        }, 700L);
    }

    /** Después de cada carga (bien, mal o cancelada): si eligieron otro modelo mientras tanto, se abre. */
    private void seguirConPendiente() {
        File f = this.cargaPendiente;
        if (f != null && !Nucleo.cargandoModelo) {
            this.cargaPendiente = null;
            cargarModelo(f, false);
        }
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final void cargarModelo$lambda$133(File file, MainActivity mainActivity, MotorRama motorRama, boolean z) {
        MotorRama motorRamaAbrir$default;
        PlanDeMemoria plan;
        InfoGguf infoGgufLeer = Gguf.INSTANCE.leer(file);
        PlanDeMemoria planDeMemoriaPlanear = MotorRama.INSTANCE.planear(file, infoGgufLeer, mainActivity.ramTotalGb(), mainActivity.memoriaLibre() + ((motorRama == null || (plan = motorRama.getPlan()) == null) ? 0L : plan.getTotal()), mainActivity.ahorroRam);
        if (!planDeMemoriaPlanear.getAlcanza()) {
            mainActivity.principal.post(new MainActivity$$ExternalSyntheticLambda23(mainActivity, motorRama, file, planDeMemoriaPlanear));
            return;
        }
        Asistente asistente = Nucleo.asistente;
        if (asistente != null) {
            asistente.setMotor(null);
        }
        if (motorRama != null) {
            motorRama.cerrar();
        }
        ar.rama.ai.nucleo.CargaModelo.Resultado resultado = ar.rama.ai.nucleo.CargaModelo.abrir(file, planDeMemoriaPlanear, infoGgufLeer, Nucleo.configMotor());
        motorRamaAbrir$default = resultado.motor;
        mainActivity.errorCarga = resultado.error;
        mainActivity.cargaCancelada = resultado.cancelada;
        if (resultado.cancelada) {
            // Cancelada para abrir otro: no se vuelve al anterior.
            motorRama = null;
        }
        if (motorRamaAbrir$default != null) {
            // Adaptador LoRA elegido en RAMA LEARNING (si no corresponde a este modelo se descarta).
            ar.rama.ai.aprendizaje.Adaptacion.reaplicar(motorRamaAbrir$default);
        }
        // Gestor de modelos: si el nuevo no abre, se vuelve al anterior (que sigue en disco).
        if (motorRamaAbrir$default == null && motorRama != null && motorRama.getArchivo().exists()
                && !motorRama.getArchivo().getAbsolutePath().equals(file.getAbsolutePath())) {
            MotorRama previo = null;
            try {
                File anterior = motorRama.getArchivo();
                InfoGguf infoAnterior = Gguf.INSTANCE.leer(anterior);
                PlanDeMemoria planAnterior = MotorRama.INSTANCE.planear(anterior, infoAnterior, mainActivity.ramTotalGb(), mainActivity.memoriaLibre(), mainActivity.ahorroRam);
                if (planAnterior.getAlcanza()) {
                    previo = ar.rama.ai.nucleo.CargaModelo.abrir(anterior, planAnterior, infoAnterior, Nucleo.configMotor()).motor;
                }
            } catch (Throwable unused2) {
                previo = null;
            }
            if (previo != null) {
                ar.rama.ai.descargas.GestorModelos.revertir(file);
                Asistente asistente3 = Nucleo.asistente;
                if (asistente3 != null) {
                    asistente3.setMotor(previo);
                }
                MotorRama previoFinal = previo;
                mainActivity.principal.post(() -> {
                    Nucleo.cargandoModelo = false;
                    Nucleo.motor = previoFinal;
                    Nucleo.modeloEnPausa = false;
                    mainActivity.burbujaRama("No pude abrir «" + file.getName() + "», así que sigo con **" + previoFinal.getNombre() + "**, que funcionaba. No borré ni reemplacé nada.");
                    mainActivity.pintarEstadoModelo();
                    mainActivity.precalentar();
                    mainActivity.seguirConPendiente();
                });
                return;
            }
        }
        Asistente asistente2 = Nucleo.asistente;
        if (asistente2 != null) {
            asistente2.setMotor(motorRamaAbrir$default);
        }
        mainActivity.principal.post(new MainActivity$$ExternalSyntheticLambda24(mainActivity, motorRamaAbrir$default, file, planDeMemoriaPlanear, z));
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final void cargarModelo$lambda$133$lambda$131(MainActivity mainActivity, MotorRama motorRama, File file, PlanDeMemoria planDeMemoria) {
        Nucleo.cargandoModelo = false;
        Nucleo.motor = motorRama;
        mainActivity.burbujaRama(mainActivity.faltaMemoria(file, planDeMemoria));
        mainActivity.pintarEstadoModelo();
        mainActivity.seguirConPendiente();
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final void cargarModelo$lambda$133$lambda$132(MainActivity mainActivity, MotorRama motorRama, File file, PlanDeMemoria planDeMemoria, boolean z) {
        Nucleo.cargandoModelo = false;
        Nucleo.motor = motorRama;
        Nucleo.modeloEnPausa = false;
        if (motorRama == null) {
            // Gestor de modelos: si había una versión anterior de este archivo, vuelve.
            String motivo = mainActivity.errorCarga;
            if (mainActivity.cargaCancelada && mainActivity.cargaPendiente != null) {
                // Se canceló para abrir el que eligieron después: sin mensaje de error.
            } else if (mainActivity.cargaCancelada && mainActivity.cargaCortadaPorTraba) {
                // Ya lo explicó el vigilante.
            } else if (mainActivity.cargaCancelada) {
                mainActivity.burbujaRama("Corté la carga de «" + file.getName() + "». Tocá **Modelo** para elegir uno.");
            } else if (ar.rama.ai.descargas.GestorModelos.revertir(file)) {
                mainActivity.burbujaRama("La versión nueva de «" + file.getName() + "» no abrió" + (motivo != null ? " (" + motivo + ")" : "") + ", así que restauré la anterior, que funcionaba. Tocá **Modelo** para cargarla.");
            } else if (motivo != null) {
                mainActivity.burbujaRama("No pude cargar «" + file.getName() + "»: " + motivo + ".");
            } else {
                mainActivity.burbujaRama("No pude cargar «" + file.getName() + "». Puede que el archivo esté incompleto, que no sea un GGUF o que al teléfono le falte memoria para esta edición.");
            }
        } else {
            ar.rama.ai.descargas.GestorModelos.confirmar(file);
            mainActivity.preferencias().edit().putString("modelo", file.getAbsolutePath()).apply();
            mainActivity.precalentar();
            if (planDeMemoria.getEnAhorro()) {
                mainActivity.burbujaRama("Abrí **" + motorRama.getNombre() + "** en **modo ahorro de RAM**: reservo " + PlanDeMemoria.INSTANCE.legible(planDeMemoria.getFijo()) + " fijos y de los " + PlanDeMemoria.INSTANCE.legible(planDeMemoria.getBytesPesos()) + " de pesos dejo en memoria unos " + PlanDeMemoria.INSTANCE.legible(planDeMemoria.getPesosResidentes()) + "; el resto lo leo del almacenamiento a medida que hace falta.\n\nAsí entra en tu teléfono, pero cada palabra tarda bastante más y pienso menos para no demorar. Si cerrás otras aplicaciones y la volvés a abrir desde **Modelo**, va más rápido.");
            } else if (!z) {
                mainActivity.avisar(motorRama.getNombre() + " lista · " + planDeMemoria.getContexto() + " tokens de contexto · usa ~" + planDeMemoria.getTotalLegible() + " de RAM");
            }
        }
        mainActivity.pintarEstadoModelo();
        PantallaModelo pantallaModelo = mainActivity.pantallaModelo;
        PantallaModelo pantallaModelo2 = null;
        if (pantallaModelo == null) {
            Intrinsics.throwUninitializedPropertyAccessException("pantallaModelo");
            pantallaModelo = null;
        }
        if (pantallaModelo.getVisible()) {
            PantallaModelo pantallaModelo3 = mainActivity.pantallaModelo;
            if (pantallaModelo3 == null) {
                Intrinsics.throwUninitializedPropertyAccessException("pantallaModelo");
            } else {
                pantallaModelo2 = pantallaModelo3;
            }
            pantallaModelo2.refrescar();
        }
        mainActivity.seguirConPendiente();
    }

    final String faltaMemoria(File archivo, PlanDeMemoria plan) {
        Variante variante;
        String string;
        StringBuilder sb;
        String totalLegible;
        String name;
        List<Variante> variantes;
        Object next;
        Catalogo catalogo = Catalogo.INSTANCE;
        String name2 = archivo.getName();
        Intrinsics.checkNotNullExpressionValue(name2, "getName(...)");
        Edicion edicionDeArchivo = catalogo.deArchivo(name2);
        int iRamTotalGb = ramTotalGb();
        Object obj = null;
        if (edicionDeArchivo == null || (variantes = edicionDeArchivo.getVariantes()) == null) {
            variante = null;
        } else {
            ArrayList arrayList = new ArrayList();
            for (Object obj2 : variantes) {
                if (((Variante) obj2).getBytesAproximados() < plan.getBytesPesos() - 200000000) {
                    arrayList.add(obj2);
                }
            }
            Iterator it = arrayList.iterator();
            if (it.hasNext()) {
                next = it.next();
                if (it.hasNext()) {
                    long bytesAproximados = ((Variante) next).getBytesAproximados();
                    do {
                        Object next2 = it.next();
                        long bytesAproximados2 = ((Variante) next2).getBytesAproximados();
                        if (bytesAproximados > bytesAproximados2) {
                            next = next2;
                            bytesAproximados = bytesAproximados2;
                        }
                    } while (it.hasNext());
                }
            } else {
                next = null;
            }
            variante = (Variante) next;
        }
        List<Edicion> ediciones = Catalogo.INSTANCE.getEDICIONES();
        ArrayList arrayList2 = new ArrayList(CollectionsKt.collectionSizeOrDefault(ediciones, TRIM_BAJO));
        for (Edicion edicion : ediciones) {
            DescargaEnSegundoPlano descargaEnSegundoPlano = this.descargas;
            if (descargaEnSegundoPlano == null) {
                Intrinsics.throwUninitializedPropertyAccessException("descargas");
                descargaEnSegundoPlano = null;
            }
            arrayList2.add(descargaEnSegundoPlano.efectiva(edicion, iRamTotalGb));
        }
        ArrayList arrayList3 = arrayList2;
        ListIterator listIterator = arrayList3.listIterator(arrayList3.size());
        while (true) {
            if (!listIterator.hasPrevious()) {
                break;
            }
            Object objPrevious = listIterator.previous();
            Edicion edicion2 = (Edicion) objPrevious;
            if (edicion2.getMemoriaTipica().getTotal() < plan.getTotal()) {
                if (!Intrinsics.areEqual(edicion2.getId(), edicionDeArchivo != null ? edicionDeArchivo.getId() : null)) {
                    obj = objPrevious;
                    break;
                }
            }
        }
        Edicion edicion3 = (Edicion) obj;
        boolean zSeLeeDelArchivo = MotorRama.INSTANCE.seLeeDelArchivo(Gguf.INSTANCE.leer(archivo), archivo);
        long jMinimoParaAbrir = PlanDeMemoria.INSTANCE.minimoParaAbrir(plan.getBytesPesos(), edicionDeArchivo != null ? edicionDeArchivo.getElementosKvPorToken() : 0L, true);
        if (zSeLeeDelArchivo && !this.ahorroRam) {
            string = ", o activá **Ahorro de RAM** en Ajustes: con eso abre desde unos " + PlanDeMemoria.INSTANCE.legible(jMinimoParaAbrir) + " libres (más lenta).";
        } else if (variante != null) {
            StringBuilder sb2 = new StringBuilder(", o borrala y bajá la variante **");
            sb2.append(variante.getNombre());
            sb2.append("** (");
            sb2.append(variante.getCuantizacion());
            sb2.append("), que ocupa unos ");
            sb2.append(PlanDeMemoria.INSTANCE.estimar(variante.getBytesAproximados(), edicionDeArchivo != null ? edicionDeArchivo.getElementosKvPorToken() : 0L, ConstantsKt.DEFAULT_BLOCK_SIZE).getTotalLegible());
            sb2.append('.');
            string = sb2.toString();
        } else if (edicion3 != null) {
            string = ", o usá **" + edicion3.getNombre() + "**, que ocupa unos " + edicion3.getMemoriaTipica().getTotalLegible() + '.';
        } else {
            string = ".";
        }
        if (zSeLeeDelArchivo && this.ahorroRam) {
            sb = new StringBuilder("aun en modo ahorro necesita unos ");
            totalLegible = PlanDeMemoria.INSTANCE.legible(jMinimoParaAbrir);
        } else {
            sb = new StringBuilder("necesita unos ");
            totalLegible = plan.getTotalLegible();
        }
        sb.append(totalLegible);
        String string2 = sb.toString();
        StringBuilder sb3 = new StringBuilder("No me alcanza la memoria para abrir **");
        if (edicionDeArchivo == null || (name = edicionDeArchivo.getNombre()) == null) {
            name = archivo.getName();
        }
        sb3.append(name);
        sb3.append("**: ");
        sb3.append(string2);
        sb3.append(" (pesos ");
        sb3.append(PlanDeMemoria.INSTANCE.legible(plan.getBytesPesos()));
        sb3.append(", memoria de la charla ");
        sb3.append(PlanDeMemoria.INSTANCE.legible(plan.getBytesCache()));
        sb3.append(" y cálculo ");
        sb3.append(PlanDeMemoria.INSTANCE.legible(plan.getBytesComputo()));
        sb3.append(") y ahora hay ");
        sb3.append(PlanDeMemoria.INSTANCE.legible(plan.getLibre()));
        sb3.append(" libres.\n\nCerrá otras aplicaciones (sobre todo juegos, cámara y navegador) y probá de nuevo");
        sb3.append(string);
        return sb3.toString();
    }

    final void quitarModelo(boolean borrarPreferencia) {
        MotorRama motorRama = Nucleo.motor;
        Nucleo.motor = null;
        Nucleo.modeloEnPausa = false;
        if (borrarPreferencia) {
            preferencias().edit().remove("modelo").apply();
        }
        Nucleo.trabajador.execute(new MainActivity$$ExternalSyntheticLambda73(this, motorRama));
        pintarEstadoModelo();
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final void quitarModelo$lambda$138(MainActivity mainActivity, MotorRama motorRama) {
        Asistente asistente = Nucleo.asistente;
        if (asistente != null) {
            asistente.setMotor(null);
        }
        if (motorRama != null) {
            motorRama.cerrar();
        }
    }

    final boolean asegurarModelo(String pregunta) {
        if (Nucleo.motor == null && Nucleo.modeloEnPausa) {
            String string = preferencias().getString("modelo", null);
            File file = string != null ? new File(string) : null;
            if (file == null || !file.exists()) {
                Nucleo.modeloEnPausa = false;
            } else {
                avisar("Recargando el modelo, que había soltado para liberar memoria…");
                Nucleo.cargandoModelo = true;
                pintarEstadoModelo();
                Nucleo.trabajador.execute(new MainActivity$$ExternalSyntheticLambda88(file, this, pregunta));
                return false;
            }
        }
        return true;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final void asegurarModelo$lambda$141(File file, MainActivity mainActivity, String str) {
        InfoGguf infoGgufLeer = Gguf.INSTANCE.leer(file);
        PlanDeMemoria planDeMemoriaPlanear = MotorRama.INSTANCE.planear(file, infoGgufLeer, mainActivity.ramTotalGb(), mainActivity.memoriaLibre(), mainActivity.ahorroRam);
        MotorRama motorRamaAbrir$default = null;
        if (planDeMemoriaPlanear.getAlcanza()) {
            motorRamaAbrir$default = ar.rama.ai.nucleo.CargaModelo.abrir(file, planDeMemoriaPlanear, infoGgufLeer, Nucleo.configMotor()).motor;
        }
        MotorRama motorRama = motorRamaAbrir$default;
        Asistente asistente = Nucleo.asistente;
        if (asistente != null) {
            asistente.setMotor(motorRama);
        }
        mainActivity.principal.post(new MainActivity$$ExternalSyntheticLambda62(mainActivity, motorRama, str, planDeMemoriaPlanear, file));
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final void asegurarModelo$lambda$141$lambda$140(MainActivity mainActivity, MotorRama motorRama, String str, PlanDeMemoria planDeMemoria, File file) {
        Nucleo.cargandoModelo = false;
        Nucleo.motor = motorRama;
        mainActivity.pintarEstadoModelo();
        if (motorRama != null) {
            Nucleo.modeloEnPausa = false;
            mainActivity.enviar(str);
            Unit unit = Unit.INSTANCE;
        } else if (planDeMemoria.getAlcanza()) {
            mainActivity.burbujaRama("No pude recargar el modelo.");
        } else {
            mainActivity.burbujaRama(mainActivity.faltaMemoria(file, planDeMemoria));
        }
    }

    final void alTerminarDescarga(File archivo) {
        String name;
        String name2;
        if (!Descargador.INSTANCE.esGguf(archivo)) {
            archivo.delete();
            burbujaRama("La descarga terminó pero el archivo no es un modelo válido. Probá bajarlo de nuevo desde **Modelo**.");
            return;
        }
        Catalogo catalogo = Catalogo.INSTANCE;
        String name3 = archivo.getName();
        Intrinsics.checkNotNullExpressionValue(name3, "getName(...)");
        Edicion edicionDeArchivo = catalogo.deArchivo(name3);
        if (Nucleo.motor == null && !Nucleo.cargandoModelo) {
            StringBuilder sb = new StringBuilder("¡Listo! Terminó la descarga de **");
            if (edicionDeArchivo == null || (name2 = edicionDeArchivo.getNombre()) == null) {
                name2 = archivo.getName();
            }
            sb.append(name2);
            sb.append("**. La cargo y ya podés preguntarme lo que quieras.");
            burbujaRama(sb.toString());
            cargarModelo$default(this, archivo, false, 2, null);
            return;
        }
        StringBuilder sb2 = new StringBuilder("Terminó la descarga de ");
        if (edicionDeArchivo == null || (name = edicionDeArchivo.getNombre()) == null) {
            name = archivo.getName();
        }
        sb2.append(name);
        sb2.append('.');
        avisar(sb2.toString());
    }

    final void pedirModelo() {
        Intent intent = new Intent("android.intent.action.OPEN_DOCUMENT");
        intent.addCategory("android.intent.category.OPENABLE");
        intent.setType("*/*");
        try {
            startActivityForResult(intent, PEDIDO_MODELO);
        } catch (Exception unused) {
            avisar("No encontré una app para elegir archivos.");
        }
    }

    final void importarModelo(Uri uri) {
        PantallaModelo pantallaModelo = this.pantallaModelo;
        if (pantallaModelo == null) {
            Intrinsics.throwUninitializedPropertyAccessException("pantallaModelo");
            pantallaModelo = null;
        }
        pantallaModelo.ocultar();
        enSegundoPlano("importando el modelo", new MainActivity$$ExternalSyntheticLambda27(this, uri, burbujaRama("Copiando el modelo al almacenamiento de la app…")));
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit importarModelo$lambda$147(MainActivity mainActivity, Uri uri, VistaRespuesta vistaRespuesta) {
        try {
            return importarModelo$lambda$147$cuerpo(mainActivity, uri, vistaRespuesta);
        } catch (java.io.IOException e) {
            throw KtCompat.sneaky(e);
        }
    }

    private static Unit importarModelo$lambda$147$cuerpo(MainActivity mainActivity, Uri uri, VistaRespuesta vistaRespuesta) throws java.io.IOException {
        File file = new File(mainActivity.getFilesDir(), DescargaEnSegundoPlano.CARPETA);
        file.mkdirs();
        File file2 = new File(file, "importado.gguf");
        InputStream inputStreamOpenInputStream = mainActivity.getContentResolver().openInputStream(uri);
        if (inputStreamOpenInputStream != null) {
            long jCopyTo;
            try (InputStream inputStream = inputStreamOpenInputStream;
                 FileOutputStream fileOutputStream = new FileOutputStream(file2)) {
                jCopyTo = ByteStreamsKt.copyTo(inputStream, fileOutputStream, 1048576);
            }
            mainActivity.principal.post(new MainActivity$$ExternalSyntheticLambda61(file2, vistaRespuesta, jCopyTo, mainActivity));
            return Unit.INSTANCE;
        } else {
            throw new IOException("no pude abrir el archivo elegido");
        }
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final void importarModelo$lambda$147$lambda$146(File file, VistaRespuesta vistaRespuesta, long j, MainActivity mainActivity) {
        if (!Descargador.INSTANCE.esGguf(file)) {
            file.delete();
            vistaRespuesta.mostrarTexto("Ese archivo no es un modelo GGUF. Fijate que la extensión sea **.gguf**.", false);
            return;
        }
        vistaRespuesta.mostrarTexto("Copiado (" + AnalizadorAdjuntos.INSTANCE.pesoLegible(j) + "). Lo cargo…", false);
        cargarModelo$default(mainActivity, file, false, 2, null);
    }

    final void pedirArchivo() {
        // Galería, cámara o archivo (ver AdjuntosRama).
        AdjuntosRama.mostrarSelector(this);
    }

    final void pedirDocumentoViejo() {
        Intent intent = new Intent("android.intent.action.OPEN_DOCUMENT");
        intent.addCategory("android.intent.category.OPENABLE");
        intent.setType("*/*");
        intent.putExtra("android.intent.extra.MIME_TYPES", new String[]{"image/*", "video/*", "application/pdf"});
        try {
            startActivityForResult(intent, PEDIDO_ARCHIVO);
        } catch (Exception unused) {
            avisar("No encontré una app para elegir archivos en este teléfono.");
        }
    }

    @Override // android.app.Activity
    @Deprecated(message = "startActivityForResult sigue siendo la vía simple en una Activity sin AndroidX")
    protected void onActivityResult(int codigo, int resultado, Intent datos) {
        super.onActivityResult(codigo, resultado, datos);
        if (AdjuntosRama.alResultado(this, codigo, resultado, datos) || VozRama.alResultado(this, codigo, resultado, datos)) {
            return;
        }
        Uri data = datos != null ? datos.getData() : null;
        if (resultado != -1 || data == null) {
            return;
        }
        if (codigo == PEDIDO_ARCHIVO) {
            procesarAdjunto(data);
        } else {
            if (codigo == PEDIDO_ADAPTADOR) {
                importarAdaptador(data);
                return;
            }
            if (codigo == PEDIDO_GUARDAR) {
                if (this.centro != null) {
                    this.centro.alElegirDestino(data);
                }
                return;
            }
            if (codigo != PEDIDO_MODELO) {
                return;
            }
            importarModelo(data);
        }
    }

    final void atenderArchivoCompartido(Intent intencion) {
        Uri uri;
        if (Intrinsics.areEqual(intencion != null ? intencion.getAction() : null, "android.intent.action.SEND") && (uri = (Uri) intencion.getParcelableExtra("android.intent.extra.STREAM")) != null) {
            intencion.removeExtra("android.intent.extra.STREAM");
            procesarAdjunto(uri);
            return;
        }
        // Texto compartido desde otra app (sin archivo): queda escrito en la caja para preguntar.
        if (intencion != null && "android.intent.action.SEND".equals(intencion.getAction())) {
            CharSequence texto = intencion.getCharSequenceExtra("android.intent.extra.TEXT");
            if (texto != null && texto.length() > 0 && this.entrada != null) {
                intencion.removeExtra("android.intent.extra.TEXT");
                this.entrada.setText(texto);
                this.entrada.setSelection(this.entrada.getText().length());
                this.entrada.requestFocus();
            }
        }
    }

    /**
     * Lo adjuntado (galería, cámara, archivo o compartido desde otra app) no se manda solo:
     * queda arriba de la caja de texto, como parte del próximo mensaje, para escribir qué se
     * quiere saber y mandarlo junto.
     */
    final void procesarAdjunto(Uri uri) {
        int turno = ++this.lecturaAdjunto;
        this.leyendoAdjunto = true;
        this.adjuntoPendiente = null;
        String nombre;
        try {
            nombre = AnalizadorAdjuntos.INSTANCE.nombreYTamanio(this, uri).getFirst();
        } catch (Exception e) {
            nombre = "Archivo";
        }
        mostrarChipAdjunto(null, nombre);
        pintarBotonEnviar();
        Thread hilo = new Thread(() -> {
            Adjunto leido;
            try {
                leido = AnalizadorAdjuntos.INSTANCE.analizar(this, uri);
            } catch (Throwable t) {
                leido = null;
            }
            final Adjunto adjunto = leido;
            this.principal.post(() -> alLeerAdjunto(turno, adjunto, uri));
        }, "rama-adjunto");
        hilo.start();
    }

    private void alLeerAdjunto(int turno, Adjunto adjunto, Uri uri) {
        if (turno != this.lecturaAdjunto) {
            return;
        }
        this.leyendoAdjunto = false;
        if (adjunto == null) {
            quitarAdjuntoPendiente(true);
            avisar("No pude leer ese archivo. Puede que la app que lo comparte no me dé acceso.");
            return;
        }
        adjunto.uri = uri;
        this.adjuntoPendiente = adjunto;
        mostrarChipAdjunto(adjunto, adjunto.getNombre());
        EditText editText = this.entrada;
        if (editText != null) {
            editText.setHint(AdjuntosRama.pista(adjunto));
            editText.requestFocus();
            try {
                ((android.view.inputmethod.InputMethodManager) getSystemService("input_method")).showSoftInput(editText, 0);
            } catch (Exception e) {
            }
        }
        pintarBotonEnviar();
    }

    private void mostrarChipAdjunto(Adjunto adjunto, String nombre) {
        LinearLayout zona = this.zonaAdjunto;
        if (zona == null) {
            return;
        }
        zona.removeAllViews();
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(-2, -2);
        zona.addView(AdjuntosRama.chip(this, adjunto, nombre, () -> {
            quitarAdjuntoPendiente(true);
            return Unit.INSTANCE;
        }), lp);
        zona.setVisibility(0);
    }

    /** Saca el adjunto de la caja de texto (con la X, o porque ya salió con el mensaje). */
    final void quitarAdjuntoPendiente(boolean conLaX) {
        this.lecturaAdjunto++;
        this.leyendoAdjunto = false;
        this.adjuntoPendiente = null;
        LinearLayout zona = this.zonaAdjunto;
        if (zona != null) {
            zona.removeAllViews();
            zona.setVisibility(8);
        }
        restaurarPista();
        pintarBotonEnviar();
    }

    /** La pista de la caja de texto según haya o no un adjunto esperando. */
    final void restaurarPista() {
        EditText editText = this.entrada;
        if (editText != null) {
            Adjunto adj = this.adjuntoPendiente;
            editText.setHint(adj != null ? AdjuntosRama.pista(adj) : "Preguntale a Rama…");
        }
    }

    final void tarjetaAdjunto(Adjunto adjunto) {
        MainActivity mainActivity = this;
        float fDp = TemaKt.dp(mainActivity, 16.0f);
        LinearLayout linearLayout = new LinearLayout(mainActivity);
        linearLayout.setOrientation(1);
        LinearLayout linearLayout2 = linearLayout;
        linearLayout.setBackground(TemaKt.redondeado$default(Colores.SUPERFICIE_ALTA, fDp, Colores.BORDE, TemaKt.dp(linearLayout2, 1.0f), null, 16, null));
        linearLayout.setPadding(TemaKt.dp(linearLayout2, 6.0f), TemaKt.dp(linearLayout2, 6.0f), TemaKt.dp(linearLayout2, 6.0f), TemaKt.dp(linearLayout2, 10.0f));
        Bitmap miniatura = adjunto.getMiniatura();
        if (miniatura != null) {
            int i = (int) (getResources().getDisplayMetrics().widthPixels * 0.62f);
            int iCoerceIn = RangesKt.coerceIn((miniatura.getHeight() * i) / RangesKt.coerceAtLeast(miniatura.getWidth(), 1), TemaKt.dp(mainActivity, 90.0f), TemaKt.dp(mainActivity, 300.0f));
            ImageView imageView = new ImageView(mainActivity);
            imageView.setImageBitmap(miniatura);
            imageView.setScaleType(ImageView.ScaleType.CENTER_CROP);
            imageView.setClipToOutline(true);
            imageView.setOutlineProvider(new MainActivity$tarjetaAdjunto$1$1$1(imageView));
            linearLayout.addView(imageView, VistasKt.lp$default(i, iCoerceIn, 0.0f, null, 12, null));
        }
        LinearLayout linearLayout3 = new LinearLayout(mainActivity);
        linearLayout3.setOrientation(0);
        linearLayout3.setGravity(16);
        LinearLayout linearLayout4 = linearLayout3;
        linearLayout3.setPadding(TemaKt.dp(linearLayout4, 8.0f), TemaKt.dp(linearLayout4, 10.0f), TemaKt.dp(linearLayout4, 8.0f), 0);
        ImageView imageView2 = new ImageView(mainActivity);
        imageView2.setImageDrawable(new Icono(Trazos.INSTANCE.documento(), Colores.TEXTO_2, 2.0f, false, null, 24, null));
        linearLayout3.addView(imageView2, VistasKt.lp$default(TemaKt.dp(mainActivity, 16.0f), TemaKt.dp(mainActivity, 16.0f), 0.0f, new MainActivity$$ExternalSyntheticLambda25(this), 4, null));
        LinearLayout linearLayout5 = new LinearLayout(mainActivity);
        linearLayout5.setOrientation(1);
        TextView textView = new TextView(mainActivity);
        textView.setText(adjunto.getNombre());
        TemaKt.estilo(textView, 13.5f, Colores.TEXTO, Peso.NEGRITA, 1.2f);
        textView.setMaxLines(2);
        textView.setEllipsize(TextUtils.TruncateAt.MIDDLE);
        linearLayout5.addView(textView);
        TextView textView2 = new TextView(mainActivity);
        textView2.setText(adjunto.getTipo() + " · " + AnalizadorAdjuntos.INSTANCE.pesoLegible(adjunto.getTamanioBytes()));
        TemaKt.estilo(textView2, 11.5f, Colores.TEXTO_3, Peso.MEDIO, 1.0f);
        linearLayout5.addView(textView2);
        linearLayout3.addView(linearLayout5, VistasKt.lp$default(0, -2, 1.0f, null, 8, null));
        linearLayout.addView(linearLayout4);
        LinearLayout linearLayout6 = this.lista;
        if (linearLayout6 == null) {
            Intrinsics.throwUninitializedPropertyAccessException("lista");
            linearLayout6 = null;
        }
        linearLayout6.addView(linearLayout2, VistasKt.lp$default(-2, -2, 0.0f, new MainActivity$$ExternalSyntheticLambda26(this), 4, null));
        alFinal();
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit tarjetaAdjunto$lambda$159(MainActivity mainActivity, LinearLayout.LayoutParams lp) {
        Intrinsics.checkNotNullParameter(lp, "$this$lp");
        lp.rightMargin = TemaKt.dp(mainActivity, 8.0f);
        return Unit.INSTANCE;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit tarjetaAdjunto$lambda$163(MainActivity mainActivity, LinearLayout.LayoutParams lp) {
        Intrinsics.checkNotNullParameter(lp, "$this$lp");
        lp.gravity = 8388613;
        MainActivity mainActivity2 = mainActivity;
        lp.topMargin = TemaKt.dp(mainActivity2, 12.0f);
        lp.bottomMargin = TemaKt.dp(mainActivity2, 4.0f);
        return Unit.INSTANCE;
    }

    final View fichaDatos(List<Pair<String, String>> datos) {
        MainActivity mainActivity = this;
        LinearLayout linearLayout = new LinearLayout(mainActivity);
        linearLayout.setOrientation(1);
        LinearLayout linearLayout2 = linearLayout;
        linearLayout.setBackground(TemaKt.redondeado$default(Colores.SUPERFICIE, TemaKt.dp(linearLayout2, 12.0f), Colores.BORDE_TENUE, TemaKt.dp(linearLayout2, 1.0f), null, 16, null));
        linearLayout.setPadding(TemaKt.dp(linearLayout2, 14.0f), TemaKt.dp(linearLayout2, 10.0f), TemaKt.dp(linearLayout2, 14.0f), TemaKt.dp(linearLayout2, 10.0f));
        for (Pair<String, String> pair : datos) {
            String strComponent1 = pair.component1();
            String strComponent2 = pair.component2();
            LinearLayout linearLayout3 = new LinearLayout(mainActivity);
            linearLayout3.setOrientation(0);
            LinearLayout linearLayout4 = linearLayout3;
            linearLayout3.setPadding(0, TemaKt.dp(linearLayout4, 3.0f), 0, TemaKt.dp(linearLayout4, 3.0f));
            TextView textView = new TextView(mainActivity);
            textView.setText(strComponent1);
            TemaKt.estilo(textView, 12.0f, Colores.TEXTO_3, Peso.MEDIO, 1.2f);
            linearLayout3.addView(textView, VistasKt.lp$default(0, -2, 1.0f, null, 8, null));
            TextView textView2 = new TextView(mainActivity);
            textView2.setText(strComponent2);
            TemaKt.estilo(textView2, 12.0f, Colores.TEXTO, Peso.MEDIO, 1.2f);
            textView2.setGravity(8388613);
            linearLayout3.addView(textView2, VistasKt.lp$default(0, -2, 1.3f, null, 8, null));
            linearLayout.addView(linearLayout4);
        }
        return linearLayout2;
    }

    final void enSegundoPlano(String queHacia, Function0<Unit> tarea) {
        Nucleo.trabajador.execute(new MainActivity$$ExternalSyntheticLambda34(tarea, this, queHacia));
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final void enSegundoPlano$lambda$169(Function0 function0, MainActivity mainActivity, String str) {
        try {
            function0.invoke();
        } catch (Throwable th) {
            mainActivity.principal.post(new MainActivity$$ExternalSyntheticLambda31(mainActivity, str, th));
        }
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final void enSegundoPlano$lambda$169$lambda$168(MainActivity mainActivity, String str, Throwable th) {
        TextView textView = mainActivity.subtitulo;
        if (textView == null) {
            Intrinsics.throwUninitializedPropertyAccessException("subtitulo");
            textView = null;
        }
        textView.setText("algo falló");
        StringBuilder sb = new StringBuilder("Me tropecé ");
        sb.append(str);
        sb.append(":\n\n`");
        sb.append(th.getClass().getSimpleName());
        sb.append(": ");
        String message = th.getMessage();
        if (message == null) {
            message = "sin detalle";
        }
        sb.append(message);
        sb.append('`');
        mainActivity.burbujaRama(sb.toString());
    }

    final void instalarReporteDeErrores() {
        Thread.setDefaultUncaughtExceptionHandler(new MainActivity$$ExternalSyntheticLambda17(this, Thread.getDefaultUncaughtExceptionHandler()));
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final void instalarReporteDeErrores$lambda$170(MainActivity mainActivity, Thread.UncaughtExceptionHandler uncaughtExceptionHandler, Thread thread, Throwable th) {
        try {
            File file = new File(mainActivity.getFilesDir(), ARCHIVO_ERROR);
            StringBuilder sb = new StringBuilder();
            sb.append(new Date());
            sb.append("\nhilo: ");
            sb.append(thread.getName());
            sb.append("\n\n");
            Intrinsics.checkNotNull(th);
            sb.append(ExceptionsKt.stackTraceToString(th));
            KtCompat.writeText$default(file, sb.toString(), null, 2, null);
        } catch (Throwable unused) {
        }
        if (uncaughtExceptionHandler != null) {
            uncaughtExceptionHandler.uncaughtException(thread, th);
        }
    }

    final void mostrarErrorAnterior() {
        File file = new File(getFilesDir(), ARCHIVO_ERROR);
        if (file.exists()) {
            try {
                burbujaRama("La vez pasada me cerré de golpe por un error. Te lo dejo tal cual, para que se pueda arreglar:\n\n```\n" + StringsKt.take(KtCompat.readText$default(file, null, 1, null), 2500) + "\n```");
            } catch (Exception unused) {
            } catch (Throwable th) {
                file.delete();
                throw th;
            }
            file.delete();
        }
    }
}
