package ar.rama.ai;

import android.app.Activity;
import android.app.ActivityManager;
import android.graphics.Path;
import android.graphics.drawable.Drawable;
import android.graphics.drawable.GradientDrawable;
import android.os.Handler;
import android.os.Looper;
import android.view.View;
import android.view.animation.DecelerateInterpolator;
import android.widget.FrameLayout;
import android.widget.HorizontalScrollView;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import ar.rama.ai.EstadoDescarga;
import ar.rama.ai.motor.Catalogo;
import ar.rama.ai.motor.Descargador;
import ar.rama.ai.motor.Edicion;
import ar.rama.ai.motor.Gguf;
import ar.rama.ai.motor.Identidad;
import ar.rama.ai.motor.InfoGguf;
import ar.rama.ai.motor.Llama;
import ar.rama.ai.motor.PlanDeMemoria;
import ar.rama.ai.motor.Variante;
import java.io.File;
import java.io.IOException;
import java.util.Arrays;
import java.util.HashMap;
import java.util.HashSet;
import java.util.Iterator;
import java.util.List;
import java.util.Locale;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import kotlin.Lazy;
import kotlin.LazyKt;
import kotlin.Pair;
import kotlin.TuplesKt;
import kotlin.Unit;
import kotlin.collections.CollectionsKt;
import kotlin.io.ConstantsKt;
import kotlin.jvm.functions.Function0;
import kotlin.jvm.functions.Function1;
import kotlin.jvm.functions.Function2;
import kotlin.jvm.internal.Intrinsics;
import kotlin.jvm.internal.StringCompanionObject;
import kotlin.ranges.RangesKt;
import kotlin.uuid.Uuid;
public final class PantallaModelo {
    final Activity actividad;
    final Function0<Boolean> ahorroRam;
    final Function1<File, Unit> alBorrar;
    final Function2<String, String, Unit> alCopiar;
    final Function0<Unit> alImportar;
    final Function0<Unit> alQuitar;
    final Function1<File, Unit> alTerminarDescarga;
    final Function1<File, Unit> alUsar;
    final Function0<Boolean> cargando;
    final HashMap<String, String> cuantizaciones;
    final DescargaEnSegundoPlano descargas;
    final HashSet<String> enCurso;
    final HashMap<String, String> errores;
    final Function0<File> modeloActivo;
    final Function0<PlanDeMemoria> planActivo;
    final Handler principal;
    final FrameLayout raiz;

    /* renamed from: ramDelTelefono$delegate, reason: from kotlin metadata */
    final Lazy ramDelTelefono;
    final ExecutorService red;
    final HashSet<String> resolviendo;
    final LinearLayout tarjetas;
    String ultimaFirma;
    final PantallaModelo$vigilar$1 vigilar;
    final View vista;

    /* JADX WARN: Multi-variable type inference failed */
    public PantallaModelo(Activity actividad, FrameLayout raiz, DescargaEnSegundoPlano descargas, Function0<? extends File> modeloActivo, Function0<PlanDeMemoria> planActivo, Function0<Boolean> ahorroRam, Function0<Boolean> cargando, Function1<? super File, Unit> alUsar, Function0<Unit> alQuitar, Function1<? super File, Unit> alBorrar, Function0<Unit> alImportar, Function2<? super String, ? super String, Unit> alCopiar, Function1<? super File, Unit> alTerminarDescarga) {
        Intrinsics.checkNotNullParameter(actividad, "actividad");
        Intrinsics.checkNotNullParameter(raiz, "raiz");
        Intrinsics.checkNotNullParameter(descargas, "descargas");
        Intrinsics.checkNotNullParameter(modeloActivo, "modeloActivo");
        Intrinsics.checkNotNullParameter(planActivo, "planActivo");
        Intrinsics.checkNotNullParameter(ahorroRam, "ahorroRam");
        Intrinsics.checkNotNullParameter(cargando, "cargando");
        Intrinsics.checkNotNullParameter(alUsar, "alUsar");
        Intrinsics.checkNotNullParameter(alQuitar, "alQuitar");
        Intrinsics.checkNotNullParameter(alBorrar, "alBorrar");
        Intrinsics.checkNotNullParameter(alImportar, "alImportar");
        Intrinsics.checkNotNullParameter(alCopiar, "alCopiar");
        Intrinsics.checkNotNullParameter(alTerminarDescarga, "alTerminarDescarga");
        this.actividad = actividad;
        this.raiz = raiz;
        this.descargas = descargas;
        this.modeloActivo = (kotlin.jvm.functions.Function0) modeloActivo;
        this.planActivo = planActivo;
        this.ahorroRam = ahorroRam;
        this.cargando = cargando;
        this.alUsar = (kotlin.jvm.functions.Function1) alUsar;
        this.alQuitar = alQuitar;
        this.alBorrar = (kotlin.jvm.functions.Function1) alBorrar;
        this.alImportar = alImportar;
        this.alCopiar = (kotlin.jvm.functions.Function2) alCopiar;
        this.alTerminarDescarga = (kotlin.jvm.functions.Function1) alTerminarDescarga;
        this.principal = new Handler(Looper.getMainLooper());
        this.red = Executors.newSingleThreadExecutor();
        LinearLayout linearLayout = new LinearLayout(actividad);
        linearLayout.setOrientation(1);
        this.tarjetas = linearLayout;
        this.resolviendo = new HashSet<>();
        this.errores = new HashMap<>();
        this.enCurso = new HashSet<>();
        this.vista = construir();
        this.ramDelTelefono = LazyKt.lazy(new PantallaModelo$$ExternalSyntheticLambda3(this));
        this.ultimaFirma = "";
        this.vigilar = new PantallaModelo$vigilar$1(this);
        for (Edicion edicion : Catalogo.INSTANCE.getEDICIONES()) {
            if (this.descargas.estado(edicion) instanceof EstadoDescarga.EnCurso) {
                this.enCurso.add(edicion.getId());
            }
        }
        if (true ^ this.enCurso.isEmpty()) {
            this.principal.postDelayed(this.vigilar, 1000L);
        }
        this.cuantizaciones = new HashMap<>();
    }

    public final View getVista() {
        return this.vista;
    }

    public final boolean getVisible() {
        return this.vista.getVisibility() == 0;
    }

    public final int getRamDelTelefono() {
        return ((Number) this.ramDelTelefono.getValue()).intValue();
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final int ramDelTelefono_delegate$lambda$1(PantallaModelo pantallaModelo) {
        try {
            Object systemService = pantallaModelo.actividad.getSystemService("activity");
            Intrinsics.checkNotNull(systemService, "null cannot be cast to non-null type android.app.ActivityManager");
            ActivityManager.MemoryInfo mi = new ActivityManager.MemoryInfo();
            ((ActivityManager) systemService).getMemoryInfo(mi);
            return (int) Math.ceil(mi.totalMem / 1.0E9d);
        } catch (Exception unused) {
            return 0;
        }
    }

    /* JADX INFO: Access modifiers changed from: private */
    public final String firma() {
        StringBuilder sb = new StringBuilder();
        sb.append(KtCompat.joinToString$default(Catalogo.INSTANCE.getEDICIONES(), "|", null, null, 0, null, new PantallaModelo$$ExternalSyntheticLambda47(this), 30, null));
        File fileInvoke = this.modeloActivo.invoke();
        sb.append(fileInvoke != null ? fileInvoke.getAbsolutePath() : null);
        sb.append(this.cargando.invoke().booleanValue());
        sb.append(this.ahorroRam.invoke().booleanValue());
        return sb.toString();
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final CharSequence firma$lambda$2(PantallaModelo pantallaModelo, Edicion e) {
        String simpleName;
        Intrinsics.checkNotNullParameter(e, "e");
        EstadoDescarga estadoDescargaEstado = pantallaModelo.descargas.estado(e);
        if (estadoDescargaEstado instanceof EstadoDescarga.EnCurso) {
            StringBuilder sb = new StringBuilder("c");
            EstadoDescarga.EnCurso enCurso = (EstadoDescarga.EnCurso) estadoDescargaEstado;
            sb.append(enCurso.getBajados() / 4000000);
            sb.append(enCurso.getEnPausa());
            simpleName = sb.toString();
        } else {
            simpleName = estadoDescargaEstado.getClass().getSimpleName();
        }
        StringBuilder sb2 = new StringBuilder();
        sb2.append(e.getId());
        sb2.append(simpleName);
        sb2.append(pantallaModelo.resolviendo.contains(e.getId()));
        sb2.append(pantallaModelo.errores.get(e.getId()));
        Variante variante = pantallaModelo.descargas.variante(e, pantallaModelo.getRamDelTelefono());
        sb2.append(variante != null ? variante.getId() : null);
        return sb2.toString();
    }

    final View construir() {
        LinearLayout linearLayout = new LinearLayout(this.actividad);
        linearLayout.setOrientation(1);
        linearLayout.setBackgroundColor(Colores.FONDO);
        linearLayout.setVisibility(8);
        linearLayout.setClickable(true);
        LinearLayout linearLayout2 = new LinearLayout(this.actividad);
        linearLayout2.setOrientation(0);
        linearLayout2.setGravity(16);
        LinearLayout linearLayout3 = linearLayout2;
        linearLayout2.setPadding(TemaKt.dp(linearLayout3, 14.0f), TemaKt.dp(linearLayout3, 12.0f), TemaKt.dp(linearLayout3, 14.0f), TemaKt.dp(linearLayout3, 8.0f));
        linearLayout2.addView(VistasKt.botonIcono(this.actividad, Trazos.INSTANCE.atras(), "Volver", (Uuid.SIZE_BITS & 4) != 0 ? 42.0f : 0.0f, (Uuid.SIZE_BITS & 8) != 0 ? 20.0f : 0.0f, (Uuid.SIZE_BITS & 16) != 0 ? -5656646 : 0, (Uuid.SIZE_BITS & 32) != 0 ? -15263200 : 0, (Uuid.SIZE_BITS & 64) != 0 ? -14539218 : 0, (Uuid.SIZE_BITS & Uuid.SIZE_BITS) != 0 ? false : false, new PantallaModelo$$ExternalSyntheticLambda0(this)));
        TextView textView = new TextView(this.actividad);
        textView.setText("Modelo Rama");
        TemaKt.estilo(textView, 20.0f, Colores.TEXTO, Peso.NEGRITA, 1.0f);
        linearLayout2.addView(textView, VistasKt.lp(0, -2, 1.0f, new PantallaModelo$$ExternalSyntheticLambda1(this)));
        linearLayout.addView(linearLayout3);
        ScrollView scrollView = new ScrollView(this.actividad);
        scrollView.setVerticalScrollBarEnabled(false);
        scrollView.setClipToPadding(false);
        ScrollView scrollView2 = scrollView;
        scrollView.setPadding(TemaKt.dp(scrollView2, 16.0f), TemaKt.dp(scrollView2, 4.0f), TemaKt.dp(scrollView2, 16.0f), TemaKt.dp(scrollView2, 28.0f));
        scrollView.addView(this.tarjetas);
        linearLayout.addView(scrollView2, VistasKt.lp$default(-1, 0, 1.0f, null, 8, null));
        LinearLayout linearLayout4 = linearLayout;
        this.raiz.addView(linearLayout4, new FrameLayout.LayoutParams(-1, -1));
        return linearLayout4;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit construir$lambda$5(PantallaModelo pantallaModelo) {
        pantallaModelo.ocultar();
        return Unit.INSTANCE;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit construir$lambda$7(PantallaModelo pantallaModelo, LinearLayout.LayoutParams lp) {
        Intrinsics.checkNotNullParameter(lp, "$this$lp");
        lp.leftMargin = pantallaModelo.dp(12.0f);
        return Unit.INSTANCE;
    }

    public final void mostrar() {
        refrescar();
        this.vista.setVisibility(0);
        this.vista.setTranslationX(RangesKt.coerceAtLeast((float) this.vista.getWidth(), (float) dp(300.0f)));
        this.vista.setAlpha(0.6f);
        this.vista.animate().translationX(0.0f).alpha(1.0f).setDuration(240L).setInterpolator(new DecelerateInterpolator(2.0f)).start();
        this.principal.removeCallbacks(this.vigilar);
        this.principal.postDelayed(this.vigilar, 1000L);
    }

    public final void ocultar() {
        if (getVisible()) {
            this.vista.animate().translationX(this.vista.getWidth()).alpha(0.4f).setDuration(200L).withEndAction(new PantallaModelo$$ExternalSyntheticLambda54(this)).start();
        }
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final void ocultar$lambda$9(PantallaModelo pantallaModelo) {
        pantallaModelo.vista.setVisibility(8);
    }

    public final void refrescar() {
        this.ultimaFirma = firma();
        this.tarjetas.removeAllViews();
        this.tarjetas.addView(heroe(), VistasKt.lp$default(-1, -2, 0.0f, new PantallaModelo$$ExternalSyntheticLambda40(this), 4, null));
        if (!Llama.INSTANCE.getDisponible()) {
            LinearLayout linearLayout = this.tarjetas;
            StringBuilder sb = new StringBuilder();
            String motivoNoDisponible = Llama.INSTANCE.getMotivoNoDisponible();
            if (motivoNoDisponible == null) {
                motivoNoDisponible = "No se pudo cargar el motor.";
            }
            sb.append(motivoNoDisponible);
            sb.append("\n\nRama sigue funcionando con sus habilidades exactas, su base propia y la búsqueda web.");
            linearLayout.addView(aviso("Este teléfono no puede correr el modelo", sb.toString(), Colores.PELIGRO), VistasKt.lp$default(-1, -2, 0.0f, new PantallaModelo$$ExternalSyntheticLambda41(this), 4, null));
        }
        Edicion edicionRecomendada = Catalogo.INSTANCE.recomendada(getRamDelTelefono());
        LinearLayout linearLayout2 = this.tarjetas;
        TextView textView = new TextView(this.actividad);
        textView.setText(getRamDelTelefono() > 0 ? "Tu teléfono tiene unos " + getRamDelTelefono() + " GB de RAM: te recomiendo " + edicionRecomendada.getNombre() + ", la más potente que entra. Es el mismo modelo en tres tamaños: bajá uno solo." : "No pude leer la memoria del teléfono. Si dudás, empezá por " + Catalogo.INSTANCE.getLIVIANA().getNombre() + '.');
        TemaKt.estilo(textView, 13.5f, Colores.TEXTO_2, Peso.NORMAL, 1.35f);
        linearLayout2.addView(textView, VistasKt.lp$default(-1, -2, 0.0f, new PantallaModelo$$ExternalSyntheticLambda42(this), 4, null));
        for (Edicion edicion : Catalogo.INSTANCE.getEDICIONES()) {
            this.tarjetas.addView(tarjetaEdicion(this.descargas.efectiva(edicion, getRamDelTelefono()), Intrinsics.areEqual(edicion.getId(), edicionRecomendada.getId())), VistasKt.lp$default(-1, -2, 0.0f, new PantallaModelo$$ExternalSyntheticLambda43(this), 4, null));
        }
        this.tarjetas.addView(tarjetaManual(), VistasKt.lp$default(-1, -2, 0.0f, new PantallaModelo$$ExternalSyntheticLambda44(this), 4, null));
        List<File> listHuerfanos = this.descargas.huerfanos();
        if (!listHuerfanos.isEmpty()) {
            this.tarjetas.addView(tarjetaHuerfanos(listHuerfanos), VistasKt.lp$default(-1, -2, 0.0f, new PantallaModelo$$ExternalSyntheticLambda45(this), 4, null));
        }
        LinearLayout linearLayout3 = this.tarjetas;
        TextView textView2 = new TextView(this.actividad);
        textView2.setText("Rama 4.1 · modelo de código abierto construido sobre Qwen3 (Apache 2.0). Motor: llama.cpp (MIT). Tipografía: Inter (OFL). Todo corre en tu teléfono: las preguntas no salen del dispositivo, salvo las búsquedas web que vos permitís.");
        TemaKt.estilo(textView2, 11.5f, Colores.TEXTO_3, Peso.NORMAL, 1.4f);
        textView2.setGravity(17);
        linearLayout3.addView(textView2, VistasKt.lp$default(-1, -2, 0.0f, new PantallaModelo$$ExternalSyntheticLambda46(this), 4, null));
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit refrescar$lambda$10(PantallaModelo pantallaModelo, LinearLayout.LayoutParams lp) {
        Intrinsics.checkNotNullParameter(lp, "$this$lp");
        lp.bottomMargin = pantallaModelo.dp(14.0f);
        return Unit.INSTANCE;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit refrescar$lambda$11(PantallaModelo pantallaModelo, LinearLayout.LayoutParams lp) {
        Intrinsics.checkNotNullParameter(lp, "$this$lp");
        lp.bottomMargin = pantallaModelo.dp(14.0f);
        return Unit.INSTANCE;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit refrescar$lambda$13(PantallaModelo pantallaModelo, LinearLayout.LayoutParams lp) {
        Intrinsics.checkNotNullParameter(lp, "$this$lp");
        lp.bottomMargin = pantallaModelo.dp(12.0f);
        return Unit.INSTANCE;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit refrescar$lambda$14(PantallaModelo pantallaModelo, LinearLayout.LayoutParams lp) {
        Intrinsics.checkNotNullParameter(lp, "$this$lp");
        lp.bottomMargin = pantallaModelo.dp(12.0f);
        return Unit.INSTANCE;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit refrescar$lambda$15(PantallaModelo pantallaModelo, LinearLayout.LayoutParams lp) {
        Intrinsics.checkNotNullParameter(lp, "$this$lp");
        lp.topMargin = pantallaModelo.dp(4.0f);
        lp.bottomMargin = pantallaModelo.dp(12.0f);
        return Unit.INSTANCE;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit refrescar$lambda$16(PantallaModelo pantallaModelo, LinearLayout.LayoutParams lp) {
        Intrinsics.checkNotNullParameter(lp, "$this$lp");
        lp.bottomMargin = pantallaModelo.dp(12.0f);
        return Unit.INSTANCE;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit refrescar$lambda$18(PantallaModelo pantallaModelo, LinearLayout.LayoutParams lp) {
        Intrinsics.checkNotNullParameter(lp, "$this$lp");
        lp.topMargin = pantallaModelo.dp(6.0f);
        return Unit.INSTANCE;
    }

    final View heroe() {
        LinearLayout linearLayout = new LinearLayout(this.actividad);
        linearLayout.setOrientation(1);
        LinearLayout linearLayout2 = linearLayout;
        linearLayout.setBackground(TemaKt.redondeado$default(Colores.SUPERFICIE, TemaKt.dp(linearLayout2, 16.0f), Colores.BORDE_TENUE, TemaKt.dp(linearLayout2, 1.0f), null, 16, null));
        linearLayout.setPadding(TemaKt.dp(linearLayout2, 18.0f), TemaKt.dp(linearLayout2, 18.0f), TemaKt.dp(linearLayout2, 18.0f), TemaKt.dp(linearLayout2, 16.0f));
        LinearLayout linearLayout3 = new LinearLayout(this.actividad);
        linearLayout3.setOrientation(0);
        linearLayout3.setGravity(16);
        FrameLayout frameLayout = new FrameLayout(this.actividad);
        FrameLayout frameLayout2 = frameLayout;
        frameLayout.setBackground(TemaKt.redondeado$default(Colores.SUPERFICIE_ALTA, TemaKt.dp(frameLayout2, 12.0f), Colores.BORDE, TemaKt.dp(frameLayout2, 1.0f), null, 16, null));
        ImageView imageView = new ImageView(this.actividad);
        imageView.setImageDrawable(new Icono(Trazos.INSTANCE.rama(), Colores.TEXTO, 2.4f, false, null, 24, null));
        FrameLayout.LayoutParams layoutParams = new FrameLayout.LayoutParams(-1, -1);
        layoutParams.setMargins(TemaKt.dp(frameLayout2, 10.0f), TemaKt.dp(frameLayout2, 10.0f), TemaKt.dp(frameLayout2, 10.0f), TemaKt.dp(frameLayout2, 10.0f));
        Unit unit = Unit.INSTANCE;
        frameLayout.addView(imageView, layoutParams);
        ImageView imageView2 = new ImageView(this.actividad);
        imageView2.setImageDrawable(new Icono(Trazos.INSTANCE.ramaBrotes(), Colores.ACENTO_CLARO, 0.0f, true, null, 16, null));
        FrameLayout.LayoutParams layoutParams2 = new FrameLayout.LayoutParams(-1, -1);
        layoutParams2.setMargins(TemaKt.dp(frameLayout2, 10.0f), TemaKt.dp(frameLayout2, 10.0f), TemaKt.dp(frameLayout2, 10.0f), TemaKt.dp(frameLayout2, 10.0f));
        Unit unit2 = Unit.INSTANCE;
        frameLayout.addView(imageView2, layoutParams2);
        linearLayout3.addView(frameLayout2, VistasKt.lp$default(dp(48.0f), dp(48.0f), 0.0f, new PantallaModelo$$ExternalSyntheticLambda4(this), 4, null));
        LinearLayout linearLayout4 = new LinearLayout(this.actividad);
        linearLayout4.setOrientation(1);
        TextView textView = new TextView(this.actividad);
        textView.setText(Identidad.NOMBRE);
        TemaKt.estilo(textView, 22.0f, Colores.TEXTO, Peso.NEGRITA, 1.0f);
        linearLayout4.addView(textView);
        TextView textView2 = new TextView(this.actividad);
        textView2.setText("Modelo de IA de código abierto");
        TemaKt.estilo(textView2, 13.0f, Colores.TEXTO_2, Peso.MEDIO, 1.1f);
        linearLayout4.addView(textView2, VistasKt.lp$default(-2, -2, 0.0f, new PantallaModelo$$ExternalSyntheticLambda5(this), 4, null));
        linearLayout3.addView(linearLayout4, VistasKt.lp$default(0, -2, 1.0f, null, 8, null));
        linearLayout.addView(linearLayout3);
        TextView textView3 = new TextView(this.actividad);
        textView3.setText("Un solo modelo que piensa dentro de tu teléfono, sale a buscar a la web cuando hace falta y te deja elegir cuánto razona antes de contestar.");
        TemaKt.estilo(textView3, 13.5f, Colores.TEXTO_2, Peso.NORMAL, 1.4f);
        linearLayout.addView(textView3, VistasKt.lp$default(-1, -2, 0.0f, new PantallaModelo$$ExternalSyntheticLambda6(this), 4, null));
        LinearLayout linearLayout5 = new LinearLayout(this.actividad);
        linearLayout5.setOrientation(0);
        for (Pair pair : CollectionsKt.listOf(new Pair[]{TuplesKt.to("Búsqueda web", Trazos.INSTANCE.globo()), TuplesKt.to("4 niveles", Trazos.INSTANCE.destello()), TuplesKt.to("Privado", Trazos.INSTANCE.chip())})) {
            String str = (String) pair.component1();
            Path path = (Path) pair.component2();
            TextView textView4 = new TextView(this.actividad);
            textView4.setText(str);
            TemaKt.estilo(textView4, 12.0f, Colores.TEXTO_2, Peso.MEDIO, 1.0f);
            TextView textView5 = textView4;
            TemaKt.relleno(textView5, TemaKt.dp(textView5, 9.0f), TemaKt.dp(textView5, 6.0f));
            textView4.setBackground(TemaKt.redondeado$default(Colores.SUPERFICIE_ALTA, TemaKt.dp(textView5, 8.0f), Colores.BORDE_TENUE, TemaKt.dp(textView5, 1.0f), null, 16, null));
            Icono icono = new Icono(path, Colores.TEXTO_3, 2.2f, false, null, 24, null);
            icono.setBounds(0, 0, TemaKt.dp(textView5, 12.0f), TemaKt.dp(textView5, 12.0f));
            textView4.setCompoundDrawables(icono, null, null, null);
            textView4.setCompoundDrawablePadding(TemaKt.dp(textView5, 5.0f));
            linearLayout5.addView(textView5, VistasKt.lp$default(-2, -2, 0.0f, new PantallaModelo$$ExternalSyntheticLambda7(this), 4, null));
        }
        HorizontalScrollView horizontalScrollView = new HorizontalScrollView(this.actividad);
        horizontalScrollView.setHorizontalScrollBarEnabled(false);
        horizontalScrollView.addView(linearLayout5);
        linearLayout.addView(horizontalScrollView, VistasKt.lp$default(-1, -2, 0.0f, new PantallaModelo$$ExternalSyntheticLambda8(this), 4, null));
        return linearLayout2;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit heroe$lambda$26(PantallaModelo pantallaModelo, LinearLayout.LayoutParams lp) {
        Intrinsics.checkNotNullParameter(lp, "$this$lp");
        lp.rightMargin = pantallaModelo.dp(14.0f);
        return Unit.INSTANCE;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit heroe$lambda$30(PantallaModelo pantallaModelo, LinearLayout.LayoutParams lp) {
        Intrinsics.checkNotNullParameter(lp, "$this$lp");
        lp.topMargin = pantallaModelo.dp(3.0f);
        return Unit.INSTANCE;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit heroe$lambda$32(PantallaModelo pantallaModelo, LinearLayout.LayoutParams lp) {
        Intrinsics.checkNotNullParameter(lp, "$this$lp");
        lp.topMargin = pantallaModelo.dp(12.0f);
        return Unit.INSTANCE;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit heroe$lambda$35(PantallaModelo pantallaModelo, LinearLayout.LayoutParams lp) {
        Intrinsics.checkNotNullParameter(lp, "$this$lp");
        lp.rightMargin = pantallaModelo.dp(6.0f);
        return Unit.INSTANCE;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit heroe$lambda$37(PantallaModelo pantallaModelo, LinearLayout.LayoutParams lp) {
        Intrinsics.checkNotNullParameter(lp, "$this$lp");
        lp.topMargin = pantallaModelo.dp(14.0f);
        return Unit.INSTANCE;
    }

    final View tarjetaEdicion(Edicion edicion, boolean recomendada) {
        int i;
        float f;
        GradientDrawable gradientDrawableRedondeado$default;
        String str;
        String str2;
        String strCuantizacionDe;
        String str3;
        File fileArchivoDe = this.descargas.archivoDe(edicion);
        File fileInvoke = this.modeloActivo.invoke();
        boolean zAreEqual = Intrinsics.areEqual(fileInvoke != null ? fileInvoke.getAbsolutePath() : null, fileArchivoDe.getAbsolutePath());
        EstadoDescarga estadoDescargaEstado = this.descargas.estado(edicion);
        float fDp = dp(16.0f);
        LinearLayout linearLayout = new LinearLayout(this.actividad);
        linearLayout.setOrientation(1);
        if (zAreEqual) {
            i = -11763992;
            f = 1.0f;
            gradientDrawableRedondeado$default = TemaKt.redondeado$default(Colores.SUPERFICIE, fDp, Colores.INSTANCE.alfa(Colores.ACENTO, 0.7f), TemaKt.dp(linearLayout, 1.5f), null, 16, null);
        } else {
            i = -11763992;
            f = 1.0f;
            gradientDrawableRedondeado$default = TemaKt.redondeado$default(Colores.SUPERFICIE, fDp, recomendada ? Colores.BORDE : Colores.BORDE_TENUE, TemaKt.dp(linearLayout, 1.0f), null, 16, null);
        }
        linearLayout.setBackground(gradientDrawableRedondeado$default);
        LinearLayout linearLayout2 = linearLayout;
        linearLayout.setPadding(TemaKt.dp(linearLayout2, 16.0f), TemaKt.dp(linearLayout2, 16.0f), TemaKt.dp(linearLayout2, 16.0f), TemaKt.dp(linearLayout2, 16.0f));
        LinearLayout linearLayout3 = new LinearLayout(this.actividad);
        linearLayout3.setOrientation(0);
        linearLayout3.setGravity(16);
        ImageView imageView = new ImageView(this.actividad);
        imageView.setImageDrawable(new Icono(Trazos.INSTANCE.chip(), (zAreEqual || recomendada) ? Colores.ACENTO_CLARO : Colores.TEXTO_2, 1.9f, false, null, 24, null));
        ImageView imageView2 = imageView;
        imageView.setPadding(TemaKt.dp(imageView2, 10.0f), TemaKt.dp(imageView2, 10.0f), TemaKt.dp(imageView2, 10.0f), TemaKt.dp(imageView2, 10.0f));
        imageView.setBackground(TemaKt.redondeado$default(Colores.SUPERFICIE_ALTA, TemaKt.dp(imageView2, 10.0f), Colores.BORDE_TENUE, TemaKt.dp(imageView2, f), null, 16, null));
        linearLayout3.addView(imageView2, VistasKt.lp$default(dp(42.0f), dp(42.0f), 0.0f, new PantallaModelo$$ExternalSyntheticLambda13(this), 4, null));
        LinearLayout linearLayout4 = new LinearLayout(this.actividad);
        linearLayout4.setOrientation(1);
        TextView textView = new TextView(this.actividad);
        textView.setText(edicion.getNombre());
        TemaKt.estilo(textView, 16.5f, Colores.TEXTO, Peso.NEGRITA, f);
        linearLayout4.addView(textView);
        TextView textView2 = new TextView(this.actividad);
        textView2.setText(edicion.getParametros() + " parámetros · descarga " + peso(edicion.getBytesAproximados()) + " · usa ~" + edicion.getMemoriaTipica().getTotalLegible() + " de RAM");
        TemaKt.estilo(textView2, 12.0f, Colores.TEXTO_3, Peso.MEDIO, 1.2f);
        linearLayout4.addView(textView2, VistasKt.lp$default(-2, -2, 0.0f, new PantallaModelo$$ExternalSyntheticLambda24(this), 4, null));
        linearLayout3.addView(linearLayout4, VistasKt.lp$default(0, -2, 1.0f, null, 8, null));
        linearLayout.addView(linearLayout3);
        LinearLayout linearLayout5 = new LinearLayout(this.actividad);
        linearLayout5.setOrientation(0);
        if (zAreEqual) {
            PlanDeMemoria planDeMemoriaInvoke = this.planActivo.invoke();
            if (this.cargando.invoke().booleanValue()) {
                str3 = "Cargando…";
            } else if (planDeMemoriaInvoke != null && planDeMemoriaInvoke.getEnAhorro()) {
                str3 = "En uso · ahorro de RAM · " + planDeMemoriaInvoke.getEnUsoLegible();
            } else if (planDeMemoriaInvoke != null) {
                str3 = "En uso · " + planDeMemoriaInvoke.getContexto() + " tokens · " + planDeMemoriaInvoke.getTotalLegible();
            } else {
                str3 = "En uso";
            }
            linearLayout5.addView(VistasKt.pastilla$default(this.actividad, str3, Colores.EXITO, Trazos.INSTANCE.visto(), false, 8, null), VistasKt.lp$default(-2, -2, 0.0f, new PantallaModelo$$ExternalSyntheticLambda26(this), 4, null));
        }
        if (recomendada) {
            linearLayout5.addView(VistasKt.pastilla(this.actividad, "Recomendada para vos", Colores.ACENTO_CLARO, Trazos.INSTANCE.destello(), true), VistasKt.lp$default(-2, -2, 0.0f, new PantallaModelo$$ExternalSyntheticLambda27(this), 4, null));
        }
        if (Intrinsics.areEqual(edicion.getId(), Catalogo.INSTANCE.getULTRA().getId()) && !zAreEqual) {
            linearLayout5.addView(VistasKt.pastilla(this.actividad, "La más potente", Colores.TEXTO_2, Trazos.INSTANCE.fuego(), true), VistasKt.lp$default(-2, -2, 0.0f, new PantallaModelo$$ExternalSyntheticLambda28(this), 4, null));
        }
        boolean z = estadoDescargaEstado instanceof EstadoDescarga.Terminada;
        if (z && fileArchivoDe.exists() && (strCuantizacionDe = cuantizacionDe(fileArchivoDe)) != null) {
            linearLayout5.addView(VistasKt.pastilla$default(this.actividad, strCuantizacionDe, Colores.TEXTO_2, null, false, 12, null), VistasKt.lp$default(-2, -2, 0.0f, new PantallaModelo$$ExternalSyntheticLambda29(this), 4, null));
        }
        if (linearLayout5.getChildCount() > 0) {
            linearLayout.addView(linearLayout5, VistasKt.lp$default(-1, -2, 0.0f, new PantallaModelo$$ExternalSyntheticLambda30(this), 4, null));
        }
        TextView textView3 = new TextView(this.actividad);
        textView3.setText(edicion.getDescripcion());
        TemaKt.estilo(textView3, 13.5f, Colores.TEXTO_2, Peso.NORMAL, 1.4f);
        linearLayout.addView(textView3, VistasKt.lp$default(-1, -2, 0.0f, new PantallaModelo$$ExternalSyntheticLambda31(this), 4, null));
        if (Intrinsics.areEqual(edicion.getId(), Catalogo.INSTANCE.getULTRA().getId())) {
            linearLayout.addView(requisitoDeMemoria(edicion), VistasKt.lp$default(-1, -2, 0.0f, new PantallaModelo$$ExternalSyntheticLambda32(this), 4, null));
        }
        LinearLayout linearLayout6 = new LinearLayout(this.actividad);
        linearLayout6.setOrientation(1);
        if (this.resolviendo.contains(edicion.getId())) {
            TextView textView4 = new TextView(this.actividad);
            textView4.setText("Buscando el archivo en Hugging Face…");
            TemaKt.estilo(textView4, 12.5f, Colores.TEXTO_2, Peso.MEDIO, 1.2f);
            linearLayout6.addView(textView4);
            BarraProgreso barraProgreso = new BarraProgreso(this.actividad, null, 2, null);
            barraProgreso.setIndeterminada(true);
            linearLayout6.addView(barraProgreso, VistasKt.lp$default(-1, dp(6.0f), 0.0f, new PantallaModelo$$ExternalSyntheticLambda33(this), 4, null));
        } else if (estadoDescargaEstado instanceof EstadoDescarga.EnCurso) {
            EstadoDescarga.EnCurso enCurso = (EstadoDescarga.EnCurso) estadoDescargaEstado;
            if (enCurso.getTotales() > 0) {
                StringCompanionObject stringCompanionObject = StringCompanionObject.INSTANCE;
                str2 = String.format(new Locale("es", "AR"), "%s de %s · %.0f%%", Arrays.copyOf(new Object[]{peso(enCurso.getBajados()), peso(enCurso.getTotales()), Float.valueOf(enCurso.getFraccion() * 100)}, 3));
                Intrinsics.checkNotNullExpressionValue(str2, "format(...)");
            } else {
                str2 = "Empezando… " + peso(enCurso.getBajados());
            }
            TextView textView5 = new TextView(this.actividad);
            if (enCurso.getEnPausa()) {
                str2 = str2 + " · en pausa (esperando red)";
            }
            textView5.setText(str2);
            TemaKt.estilo(textView5, 12.5f, Colores.TEXTO_2, Peso.MEDIO, 1.2f);
            linearLayout6.addView(textView5);
            BarraProgreso barraProgreso2 = new BarraProgreso(this.actividad, null, 2, null);
            if (enCurso.getTotales() > 0) {
                barraProgreso2.setFraccion(enCurso.getFraccion());
            } else {
                barraProgreso2.setIndeterminada(true);
            }
            linearLayout6.addView(barraProgreso2, VistasKt.lp$default(-1, dp(6.0f), 0.0f, new PantallaModelo$$ExternalSyntheticLambda14(this), 4, null));
            linearLayout6.addView(VistasKt.boton$default(this.actividad, "Cancelar descarga", null, Trazos.INSTANCE.cerrar(), false, new PantallaModelo$$ExternalSyntheticLambda15(this, edicion), 10, null), VistasKt.lp$default(-1, -2, 0.0f, new PantallaModelo$$ExternalSyntheticLambda16(this), 4, null));
        } else if (z && fileArchivoDe.exists()) {
            if (codeViejo(edicion, fileArchivoDe)) {
                // RAMA CODE instalado es el modelo anterior (Qwen2.5-Coder 3B): se ofrece Mellum2.1.
                TextView aviso = new TextView(this.actividad);
                aviso.setText("Tenés el modelo de código anterior (Qwen2.5-Coder 3B). Hay uno mucho mejor para tu teléfono: Mellum2.1 de JetBrains. "
                        + "Mientras baja seguís usando el actual; se reemplaza recién cuando termina y se verifica.");
                TemaKt.estilo(aviso, 12.5f, Colores.ACENTO, Peso.MEDIO, 1.3f);
                linearLayout6.addView(aviso, VistasKt.lp$default(-1, -2, 0.0f, null, 12, null));
                linearLayout6.addView(selectorDeVariante(edicion), VistasKt.lp$default(-1, -2, 0.0f, new PantallaModelo$$ExternalSyntheticLambda22(this), 4, null));
                Edicion nueva = edicion;
                linearLayout6.addView(VistasKt.boton$default(this.actividad, "Actualizar a Mellum2.1 (" + peso(edicion.getBytesAproximados()) + ')', Integer.valueOf(i), Trazos.INSTANCE.descargar(), false, new PantallaModelo$$ExternalSyntheticLambda23(this, nueva), 8, null), VistasKt.lp$default(-1, -2, 0.0f, new PantallaModelo$$ExternalSyntheticLambda16(this), 4, null));
            }
            if (zAreEqual) {
                linearLayout6.addView(VistasKt.boton$default(this.actividad, "Quitar de la memoria", null, Trazos.INSTANCE.cerrar(), false, new PantallaModelo$$ExternalSyntheticLambda17(this), 10, null), VistasKt.lp$default(-1, -2, 0.0f, null, 12, null));
            } else {
                linearLayout6.addView(VistasKt.boton$default(this.actividad, "Usar " + edicion.getNombre(), Integer.valueOf(i), Trazos.INSTANCE.visto(), false, new PantallaModelo$$ExternalSyntheticLambda18(this, fileArchivoDe), 8, null), VistasKt.lp$default(-1, -2, 0.0f, null, 12, null));
            }
            linearLayout6.addView(VistasKt.boton$default(this.actividad, "Borrar del teléfono (" + peso(fileArchivoDe.length()) + ')', null, Trazos.INSTANCE.papelera(), false, new PantallaModelo$$ExternalSyntheticLambda19(this, fileArchivoDe), 10, null), VistasKt.lp$default(-1, -2, 0.0f, new PantallaModelo$$ExternalSyntheticLambda20(this), 4, null));
        } else {
            String motivo = this.errores.get(edicion.getId());
            if (motivo == null) {
                EstadoDescarga.Fallo fallo = estadoDescargaEstado instanceof EstadoDescarga.Fallo ? (EstadoDescarga.Fallo) estadoDescargaEstado : null;
                motivo = fallo != null ? fallo.getMotivo() : null;
            }
            if (motivo != null) {
                TextView textView6 = new TextView(this.actividad);
                textView6.setText("No se pudo bajar: " + motivo);
                TemaKt.estilo(textView6, 12.5f, Colores.PELIGRO, Peso.MEDIO, 1.3f);
                linearLayout6.addView(textView6, VistasKt.lp$default(-1, -2, 0.0f, new PantallaModelo$$ExternalSyntheticLambda21(this), 4, null));
            }
            if (!edicion.getVariantes().isEmpty()) {
                linearLayout6.addView(selectorDeVariante(edicion), VistasKt.lp$default(-1, -2, 0.0f, new PantallaModelo$$ExternalSyntheticLambda22(this), 4, null));
            }
            Activity activity = this.actividad;
            if (motivo != null) {
                str = "Reintentar";
            } else {
                str = "Descargar " + edicion.getNombre() + " (" + peso(edicion.getBytesAproximados()) + ')';
            }
            linearLayout6.addView(VistasKt.boton$default(activity, str, recomendada ? Integer.valueOf(i) : null, Trazos.INSTANCE.descargar(), false, new PantallaModelo$$ExternalSyntheticLambda23(this, edicion), 8, null), VistasKt.lp$default(-1, -2, 0.0f, null, 12, null));
        }
        linearLayout.addView(linearLayout6, VistasKt.lp$default(-1, -2, 0.0f, new PantallaModelo$$ExternalSyntheticLambda25(this), 4, null));
        return linearLayout2;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit tarjetaEdicion$lambda$41(PantallaModelo pantallaModelo, LinearLayout.LayoutParams lp) {
        Intrinsics.checkNotNullParameter(lp, "$this$lp");
        lp.rightMargin = pantallaModelo.dp(12.0f);
        return Unit.INSTANCE;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit tarjetaEdicion$lambda$45(PantallaModelo pantallaModelo, LinearLayout.LayoutParams lp) {
        Intrinsics.checkNotNullParameter(lp, "$this$lp");
        lp.topMargin = pantallaModelo.dp(3.0f);
        return Unit.INSTANCE;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit tarjetaEdicion$lambda$47(PantallaModelo pantallaModelo, LinearLayout.LayoutParams lp) {
        Intrinsics.checkNotNullParameter(lp, "$this$lp");
        lp.rightMargin = pantallaModelo.dp(6.0f);
        return Unit.INSTANCE;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit tarjetaEdicion$lambda$48(PantallaModelo pantallaModelo, LinearLayout.LayoutParams lp) {
        Intrinsics.checkNotNullParameter(lp, "$this$lp");
        lp.rightMargin = pantallaModelo.dp(6.0f);
        return Unit.INSTANCE;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit tarjetaEdicion$lambda$49(PantallaModelo pantallaModelo, LinearLayout.LayoutParams lp) {
        Intrinsics.checkNotNullParameter(lp, "$this$lp");
        lp.rightMargin = pantallaModelo.dp(6.0f);
        return Unit.INSTANCE;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit tarjetaEdicion$lambda$51$lambda$50(PantallaModelo pantallaModelo, LinearLayout.LayoutParams lp) {
        Intrinsics.checkNotNullParameter(lp, "$this$lp");
        lp.rightMargin = pantallaModelo.dp(6.0f);
        return Unit.INSTANCE;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit tarjetaEdicion$lambda$52(PantallaModelo pantallaModelo, LinearLayout.LayoutParams lp) {
        Intrinsics.checkNotNullParameter(lp, "$this$lp");
        lp.topMargin = pantallaModelo.dp(12.0f);
        return Unit.INSTANCE;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit tarjetaEdicion$lambda$54(PantallaModelo pantallaModelo, LinearLayout.LayoutParams lp) {
        Intrinsics.checkNotNullParameter(lp, "$this$lp");
        lp.topMargin = pantallaModelo.dp(10.0f);
        return Unit.INSTANCE;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit tarjetaEdicion$lambda$55(PantallaModelo pantallaModelo, LinearLayout.LayoutParams lp) {
        Intrinsics.checkNotNullParameter(lp, "$this$lp");
        lp.topMargin = pantallaModelo.dp(10.0f);
        return Unit.INSTANCE;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit tarjetaEdicion$lambda$59(PantallaModelo pantallaModelo, LinearLayout.LayoutParams lp) {
        Intrinsics.checkNotNullParameter(lp, "$this$lp");
        lp.topMargin = pantallaModelo.dp(8.0f);
        return Unit.INSTANCE;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit tarjetaEdicion$lambda$62(PantallaModelo pantallaModelo, LinearLayout.LayoutParams lp) {
        Intrinsics.checkNotNullParameter(lp, "$this$lp");
        lp.topMargin = pantallaModelo.dp(8.0f);
        return Unit.INSTANCE;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit tarjetaEdicion$lambda$63(PantallaModelo pantallaModelo, Edicion edicion) {
        pantallaModelo.descargas.cancelar(edicion);
        pantallaModelo.enCurso.remove(edicion.getId());
        pantallaModelo.refrescar();
        return Unit.INSTANCE;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit tarjetaEdicion$lambda$64(PantallaModelo pantallaModelo, LinearLayout.LayoutParams lp) {
        Intrinsics.checkNotNullParameter(lp, "$this$lp");
        lp.topMargin = pantallaModelo.dp(12.0f);
        return Unit.INSTANCE;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit tarjetaEdicion$lambda$65(PantallaModelo pantallaModelo) {
        pantallaModelo.alQuitar.invoke();
        pantallaModelo.refrescar();
        return Unit.INSTANCE;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit tarjetaEdicion$lambda$66(PantallaModelo pantallaModelo, File file) {
        pantallaModelo.ocultar();
        pantallaModelo.alUsar.invoke(file);
        return Unit.INSTANCE;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit tarjetaEdicion$lambda$67(PantallaModelo pantallaModelo, File file) {
        pantallaModelo.alBorrar.invoke(file);
        pantallaModelo.refrescar();
        return Unit.INSTANCE;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit tarjetaEdicion$lambda$68(PantallaModelo pantallaModelo, LinearLayout.LayoutParams lp) {
        Intrinsics.checkNotNullParameter(lp, "$this$lp");
        lp.topMargin = pantallaModelo.dp(8.0f);
        return Unit.INSTANCE;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit tarjetaEdicion$lambda$70(PantallaModelo pantallaModelo, LinearLayout.LayoutParams lp) {
        Intrinsics.checkNotNullParameter(lp, "$this$lp");
        lp.bottomMargin = pantallaModelo.dp(8.0f);
        return Unit.INSTANCE;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit tarjetaEdicion$lambda$71(PantallaModelo pantallaModelo, LinearLayout.LayoutParams lp) {
        Intrinsics.checkNotNullParameter(lp, "$this$lp");
        lp.bottomMargin = pantallaModelo.dp(12.0f);
        return Unit.INSTANCE;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit tarjetaEdicion$lambda$72(PantallaModelo pantallaModelo, Edicion edicion) {
        pantallaModelo.descargar(edicion);
        return Unit.INSTANCE;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit tarjetaEdicion$lambda$73(PantallaModelo pantallaModelo, LinearLayout.LayoutParams lp) {
        Intrinsics.checkNotNullParameter(lp, "$this$lp");
        lp.topMargin = pantallaModelo.dp(14.0f);
        return Unit.INSTANCE;
    }

    final View selectorDeVariante(Edicion edicion) {
        Drawable drawablePulsable;
        LinearLayout linearLayout = new LinearLayout(this.actividad);
        int i = 1;
        linearLayout.setOrientation(1);
        Variante variante = this.descargas.variante(edicion, getRamDelTelefono());
        String str = null;
        linearLayout.addView(VistasKt.rotulo$default(this.actividad, "Memoria", 0, 2, null), VistasKt.lp$default(-2, -2, 0.0f, new PantallaModelo$$ExternalSyntheticLambda48(this), 4, null));
        LinearLayout linearLayout2 = new LinearLayout(this.actividad);
        linearLayout2.setOrientation(0);
        Iterator it = edicion.getVariantes().iterator();
        int i2 = 0;
        while (it.hasNext()) {
            Object next = it.next();
            int i3 = i2 + 1;
            if (i2 < 0) {
                CollectionsKt.throwIndexOverflow();
            }
            Variante variante2 = (Variante) next;
            boolean zAreEqual = Intrinsics.areEqual(variante2.getId(), variante != null ? variante.getId() : str);
            float fDp = dp(12.0f);
            LinearLayout linearLayout3 = new LinearLayout(this.actividad);
            linearLayout3.setOrientation(i);
            linearLayout3.setGravity(17);
            LinearLayout linearLayout4 = linearLayout3;
            Iterator it2 = it;
            linearLayout3.setPadding(TemaKt.dp(linearLayout4, 10.0f), TemaKt.dp(linearLayout4, 9.0f), TemaKt.dp(linearLayout4, 10.0f), TemaKt.dp(linearLayout4, 9.0f));
            if (zAreEqual) {
                drawablePulsable = TemaKt.pulsable(Colores.INSTANCE.mezclar(Colores.SUPERFICIE_ALTA, Colores.ACENTO, 0.1f), fDp, Colores.ACENTO, TemaKt.dp(linearLayout4, 1.5f));
            } else {
                drawablePulsable = TemaKt.pulsable(Colores.SUPERFICIE_ALTA, fDp, Colores.BORDE, TemaKt.dp(linearLayout4, 1.0f));
            }
            linearLayout3.setBackground(drawablePulsable);
            TextView textView = new TextView(this.actividad);
            textView.setText(variante2.getNombre());
            TemaKt.estilo(textView, 13.5f, zAreEqual ? Colores.TEXTO : Colores.TEXTO_2, Peso.NEGRITA, 1.0f);
            textView.setGravity(17);
            linearLayout3.addView(textView);
            PlanDeMemoria planDeMemoriaEstimar = PlanDeMemoria.INSTANCE.estimar(variante2.getBytesAproximados(), edicion.getElementosKvPorToken(), ConstantsKt.DEFAULT_BLOCK_SIZE);
            TextView textView2 = new TextView(this.actividad);
            textView2.setText(variante2.getCuantizacion() + " · usa ~" + planDeMemoriaEstimar.getTotalLegible());
            TemaKt.estilo(textView2, 11.5f, zAreEqual ? Colores.ACENTO_CLARO : Colores.TEXTO_3, Peso.MEDIO, 1.0f);
            textView2.setGravity(17);
            linearLayout3.addView(textView2, VistasKt.lp$default(-2, -2, 0.0f, new PantallaModelo$$ExternalSyntheticLambda49(linearLayout3), 4, null));
            linearLayout3.setOnClickListener(new PantallaModelo$$ExternalSyntheticLambda50(this, edicion, variante2));
            linearLayout2.addView(linearLayout4, VistasKt.lp(0, -2, 1.0f, new PantallaModelo$$ExternalSyntheticLambda51(i2, edicion, this)));
            i2 = i3;
            it = it2;
            i = 1;
            str = null;
        }
        linearLayout.addView(linearLayout2);
        if (variante != null) {
            TextView textView3 = new TextView(this.actividad);
            textView3.setText(variante.getDescripcion());
            TemaKt.estilo(textView3, 12.5f, Colores.TEXTO_2, Peso.NORMAL, 1.3f);
            linearLayout.addView(textView3, VistasKt.lp$default(-1, -2, 0.0f, new PantallaModelo$$ExternalSyntheticLambda52(this), 4, null));
        }
        return linearLayout;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit selectorDeVariante$lambda$75(PantallaModelo pantallaModelo, LinearLayout.LayoutParams lp) {
        Intrinsics.checkNotNullParameter(lp, "$this$lp");
        lp.bottomMargin = pantallaModelo.dp(8.0f);
        return Unit.INSTANCE;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit selectorDeVariante$lambda$83$lambda$81$lambda$79(LinearLayout linearLayout, LinearLayout.LayoutParams lp) {
        Intrinsics.checkNotNullParameter(lp, "$this$lp");
        lp.topMargin = TemaKt.dp(linearLayout, 3.0f);
        return Unit.INSTANCE;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final void selectorDeVariante$lambda$83$lambda$81$lambda$80(PantallaModelo pantallaModelo, Edicion edicion, Variante variante, View view) {
        pantallaModelo.descargas.elegirVariante(edicion, variante);
        pantallaModelo.refrescar();
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit selectorDeVariante$lambda$83$lambda$82(int i, Edicion edicion, PantallaModelo pantallaModelo, LinearLayout.LayoutParams lp) {
        Intrinsics.checkNotNullParameter(lp, "$this$lp");
        if (i < edicion.getVariantes().size() - 1) {
            lp.rightMargin = pantallaModelo.dp(8.0f);
        }
        return Unit.INSTANCE;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit selectorDeVariante$lambda$85(PantallaModelo pantallaModelo, LinearLayout.LayoutParams lp) {
        Intrinsics.checkNotNullParameter(lp, "$this$lp");
        lp.topMargin = pantallaModelo.dp(8.0f);
        return Unit.INSTANCE;
    }

    final View requisitoDeMemoria(Edicion edicion) {
        StringBuilder sb;
        String strLegible;
        String str;
        PlanDeMemoria.Companion companion = PlanDeMemoria.INSTANCE;
        long jMinimoParaAbrir = companion.minimoParaAbrir(edicion.getBytesAproximados(), edicion.getElementosKvPorToken(), false);
        long jMinimoParaAbrir2 = companion.minimoParaAbrir(edicion.getBytesAproximados(), edicion.getElementosKvPorToken(), true);
        boolean zBooleanValue = this.ahorroRam.invoke().booleanValue();
        LinearLayout linearLayout = new LinearLayout(this.actividad);
        linearLayout.setOrientation(1);
        LinearLayout linearLayout2 = linearLayout;
        linearLayout.setBackground(TemaKt.redondeado$default(Colores.SUPERFICIE_ALTA, TemaKt.dp(linearLayout2, 12.0f), Colores.BORDE_TENUE, TemaKt.dp(linearLayout2, 1.0f), null, 16, null));
        linearLayout.setPadding(TemaKt.dp(linearLayout2, 12.0f), TemaKt.dp(linearLayout2, 10.0f), TemaKt.dp(linearLayout2, 12.0f), TemaKt.dp(linearLayout2, 10.0f));
        TextView textView = new TextView(this.actividad);
        if (zBooleanValue) {
            sb = new StringBuilder("Pide desde ");
            strLegible = companion.legible(jMinimoParaAbrir2);
        } else {
            sb = new StringBuilder("Pide ");
            strLegible = companion.legible(jMinimoParaAbrir);
        }
        sb.append(strLegible);
        sb.append(" libres");
        textView.setText(sb.toString());
        TemaKt.estilo(textView, 13.5f, Colores.TEXTO, Peso.NEGRITA, 1.1f);
        linearLayout.addView(textView);
        TextView textView2 = new TextView(this.actividad);
        if (zBooleanValue) {
            str = "Con Ahorro de RAM: si no entra entera, lee del almacenamiento lo que falta (más lenta). Con " + companion.legible(jMinimoParaAbrir) + " libres va a velocidad completa.";
        } else {
            str = "Activá Ahorro de RAM en Ajustes para abrirla desde " + companion.legible(jMinimoParaAbrir2) + " libres (más lenta).";
        }
        textView2.setText(str);
        TemaKt.estilo(textView2, 12.0f, Colores.TEXTO_2, Peso.NORMAL, 1.3f);
        linearLayout.addView(textView2, VistasKt.lp$default(-1, -2, 0.0f, new PantallaModelo$$ExternalSyntheticLambda2(linearLayout), 4, null));
        return linearLayout2;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit requisitoDeMemoria$lambda$89$lambda$88(LinearLayout linearLayout, LinearLayout.LayoutParams lp) {
        Intrinsics.checkNotNullParameter(lp, "$this$lp");
        lp.topMargin = TemaKt.dp(linearLayout, 3.0f);
        return Unit.INSTANCE;
    }

    final HashMap<String, String> arquitecturas = new HashMap<>();

    /** ¿Es RAMA CODE con el modelo anterior instalado y la variante elegida es Mellum? */
    final boolean codeViejo(Edicion edicion, File archivo) {
        if (!Intrinsics.areEqual(edicion.getId(), Catalogo.INSTANCE.getCODE().getId())) {
            return false;
        }
        Variante elegida = this.descargas.variante(Catalogo.INSTANCE.getCODE(), getRamDelTelefono());
        if (elegida == null || Intrinsics.areEqual(elegida.getId(), Catalogo.INSTANCE.getCODE_LIVIANA().getId())) {
            return false;
        }
        String clave = archivo.getAbsolutePath() + ':' + archivo.length() + ':' + archivo.lastModified();
        String arq = this.arquitecturas.get(clave);
        if (arq == null && !this.arquitecturas.containsKey(clave)) {
            InfoGguf info = Gguf.INSTANCE.leer(archivo);
            arq = info != null ? info.getArquitectura() : null;
            this.arquitecturas.put(clave, arq);
        }
        return arq != null && !Intrinsics.areEqual(arq, "mellum");
    }

    final String cuantizacionDe(File archivo) {
        String str = archivo.getAbsolutePath() + ':' + archivo.length() + ':' + archivo.lastModified();
        HashMap<String, String> map = this.cuantizaciones;
        String cuantizacion = map.get(str);
        if (cuantizacion == null) {
            InfoGguf infoGgufLeer = Gguf.INSTANCE.leer(archivo);
            cuantizacion = infoGgufLeer != null ? infoGgufLeer.getCuantizacion() : null;
            map.put(str, cuantizacion);
        }
        return cuantizacion;
    }

    final View tarjetaManual() {
        LinearLayout linearLayout = new LinearLayout(this.actividad);
        linearLayout.setOrientation(1);
        LinearLayout linearLayout2 = linearLayout;
        linearLayout.setBackground(TemaKt.redondeado$default(Colores.SUPERFICIE, TemaKt.dp(linearLayout2, 16.0f), Colores.BORDE_TENUE, TemaKt.dp(linearLayout2, 1.0f), null, 16, null));
        linearLayout.setPadding(TemaKt.dp(linearLayout2, 16.0f), TemaKt.dp(linearLayout2, 14.0f), TemaKt.dp(linearLayout2, 16.0f), TemaKt.dp(linearLayout2, 16.0f));
        linearLayout.addView(VistasKt.rotulo$default(this.actividad, "¿No baja?", 0, 2, null));
        TextView textView = new TextView(this.actividad);
        textView.setText("Copiá el enlace, bajalo desde el navegador y después elegí el archivo .gguf acá. También sirve para probar otro modelo GGUF que tengas.");
        TemaKt.estilo(textView, 13.0f, Colores.TEXTO_2, Peso.NORMAL, 1.4f);
        linearLayout.addView(textView, VistasKt.lp$default(-1, -2, 0.0f, new PantallaModelo$$ExternalSyntheticLambda35(this), 4, null));
        Edicion edicionRecomendada = Catalogo.INSTANCE.recomendada(getRamDelTelefono());
        linearLayout.addView(VistasKt.boton$default(this.actividad, "Copiar enlace de " + edicionRecomendada.getNombre(), null, Trazos.INSTANCE.enlace(), false, new PantallaModelo$$ExternalSyntheticLambda36(this, edicionRecomendada), 10, null), VistasKt.lp$default(-1, -2, 0.0f, new PantallaModelo$$ExternalSyntheticLambda37(this), 4, null));
        linearLayout.addView(VistasKt.boton$default(this.actividad, "Elegir un .gguf del teléfono", null, Trazos.INSTANCE.documento(), false, new PantallaModelo$$ExternalSyntheticLambda38(this), 10, null), VistasKt.lp$default(-1, -2, 0.0f, new PantallaModelo$$ExternalSyntheticLambda39(this), 4, null));
        return linearLayout2;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit tarjetaManual$lambda$93(PantallaModelo pantallaModelo, LinearLayout.LayoutParams lp) {
        Intrinsics.checkNotNullParameter(lp, "$this$lp");
        lp.topMargin = pantallaModelo.dp(8.0f);
        return Unit.INSTANCE;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit tarjetaManual$lambda$94(PantallaModelo pantallaModelo, Edicion edicion) {
        pantallaModelo.alCopiar.invoke(Descargador.INSTANCE.enlaceManual(edicion), "Enlace copiado. Pegalo en el navegador, bajá el .gguf y volvé a elegirlo acá.");
        return Unit.INSTANCE;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit tarjetaManual$lambda$95(PantallaModelo pantallaModelo, LinearLayout.LayoutParams lp) {
        Intrinsics.checkNotNullParameter(lp, "$this$lp");
        lp.topMargin = pantallaModelo.dp(12.0f);
        return Unit.INSTANCE;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit tarjetaManual$lambda$96(PantallaModelo pantallaModelo) {
        pantallaModelo.alImportar.invoke();
        return Unit.INSTANCE;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit tarjetaManual$lambda$97(PantallaModelo pantallaModelo, LinearLayout.LayoutParams lp) {
        Intrinsics.checkNotNullParameter(lp, "$this$lp");
        lp.topMargin = pantallaModelo.dp(8.0f);
        return Unit.INSTANCE;
    }

    final View tarjetaHuerfanos(List<? extends File> viejos) {
        Iterator it = viejos.iterator();
        long length = 0;
        while (it.hasNext()) {
            length += ((File) it.next()).length();
        }
        LinearLayout linearLayout = new LinearLayout(this.actividad);
        linearLayout.setOrientation(1);
        LinearLayout linearLayout2 = linearLayout;
        linearLayout.setBackground(TemaKt.redondeado$default(Colores.SUPERFICIE, TemaKt.dp(linearLayout2, 16.0f), Colores.BORDE_TENUE, TemaKt.dp(linearLayout2, 1.0f), null, 16, null));
        linearLayout.setPadding(TemaKt.dp(linearLayout2, 16.0f), TemaKt.dp(linearLayout2, 14.0f), TemaKt.dp(linearLayout2, 16.0f), TemaKt.dp(linearLayout2, 16.0f));
        linearLayout.addView(VistasKt.rotulo$default(this.actividad, "Modelos viejos", 0, 2, null));
        TextView textView = new TextView(this.actividad);
        textView.setText(viejos.size() + " archivo(s) de la versión anterior ocupan " + peso(length) + ". Rama ya no los usa: podés borrarlos.");
        TemaKt.estilo(textView, 13.0f, Colores.TEXTO_2, Peso.NORMAL, 1.4f);
        linearLayout.addView(textView, VistasKt.lp$default(-1, -2, 0.0f, new PantallaModelo$$ExternalSyntheticLambda10(this), 4, null));
        linearLayout.addView(VistasKt.boton$default(this.actividad, "Borrar modelos viejos", Integer.valueOf(Colores.PELIGRO), Trazos.INSTANCE.papelera(), false, new PantallaModelo$$ExternalSyntheticLambda11(viejos, this), 8, null), VistasKt.lp$default(-1, -2, 0.0f, new PantallaModelo$$ExternalSyntheticLambda12(this), 4, null));
        return linearLayout2;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit tarjetaHuerfanos$lambda$101(PantallaModelo pantallaModelo, LinearLayout.LayoutParams lp) {
        Intrinsics.checkNotNullParameter(lp, "$this$lp");
        lp.topMargin = pantallaModelo.dp(8.0f);
        return Unit.INSTANCE;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit tarjetaHuerfanos$lambda$102(List list, PantallaModelo pantallaModelo) {
        Iterator it = list.iterator();
        while (it.hasNext()) {
            File file = (File) it.next();
            File fileInvoke = pantallaModelo.modeloActivo.invoke();
            if (Intrinsics.areEqual(fileInvoke != null ? fileInvoke.getAbsolutePath() : null, file.getAbsolutePath())) {
                pantallaModelo.alQuitar.invoke();
            }
            file.delete();
        }
        pantallaModelo.refrescar();
        return Unit.INSTANCE;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit tarjetaHuerfanos$lambda$103(PantallaModelo pantallaModelo, LinearLayout.LayoutParams lp) {
        Intrinsics.checkNotNullParameter(lp, "$this$lp");
        lp.topMargin = pantallaModelo.dp(12.0f);
        return Unit.INSTANCE;
    }

    final View aviso(String titulo, String cuerpo, int color) {
        LinearLayout linearLayout = new LinearLayout(this.actividad);
        linearLayout.setOrientation(1);
        LinearLayout linearLayout2 = linearLayout;
        linearLayout.setBackground(TemaKt.redondeado$default(Colores.INSTANCE.alfa(color, 0.08f), TemaKt.dp(linearLayout2, 14.0f), Colores.INSTANCE.alfa(color, 0.35f), TemaKt.dp(linearLayout2, 1.0f), null, 16, null));
        linearLayout.setPadding(TemaKt.dp(linearLayout2, 16.0f), TemaKt.dp(linearLayout2, 14.0f), TemaKt.dp(linearLayout2, 16.0f), TemaKt.dp(linearLayout2, 14.0f));
        TextView textView = new TextView(this.actividad);
        textView.setText(titulo);
        TemaKt.estilo(textView, 14.5f, color, Peso.NEGRITA, 1.2f);
        linearLayout.addView(textView);
        TextView textView2 = new TextView(this.actividad);
        textView2.setText(cuerpo);
        TemaKt.estilo(textView2, 13.0f, Colores.TEXTO_2, Peso.NORMAL, 1.4f);
        linearLayout.addView(textView2, VistasKt.lp$default(-1, -2, 0.0f, new PantallaModelo$$ExternalSyntheticLambda34(this), 4, null));
        return linearLayout2;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit aviso$lambda$107(PantallaModelo pantallaModelo, LinearLayout.LayoutParams lp) {
        Intrinsics.checkNotNullParameter(lp, "$this$lp");
        lp.topMargin = pantallaModelo.dp(6.0f);
        return Unit.INSTANCE;
    }

    final void descargar(Edicion edicion) {
        if (this.resolviendo.contains(edicion.getId())) {
            return;
        }
        this.errores.remove(edicion.getId());
        this.resolviendo.add(edicion.getId());
        refrescar();
        this.red.execute(new PantallaModelo$$ExternalSyntheticLambda53(edicion, this));
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final void descargar$lambda$109(Edicion edicion, PantallaModelo pantallaModelo) {
        Descargador.Resolucion resolucion;
        try {
            resolucion = Descargador.INSTANCE.resolver(edicion);
        } catch (Exception e) {
            String message = e.getMessage();
            if (message == null) {
                message = e.getClass().getSimpleName();
            }
            resolucion = new Descargador.Resolucion(null, CollectionsKt.listOf(message));
        }
        pantallaModelo.principal.post(new PantallaModelo$$ExternalSyntheticLambda9(pantallaModelo, edicion, resolucion));
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final void descargar$lambda$109$lambda$108(PantallaModelo pantallaModelo, Edicion edicion, Descargador.Resolucion resolucion) {
        pantallaModelo.resolviendo.remove(edicion.getId());
        String url = resolucion.getUrl();
        if (url == null) {
            pantallaModelo.errores.put(edicion.getId(), "no encontré el archivo (¿hay internet?).\n" + KtCompat.joinToString$default(CollectionsKt.take(resolucion.getIntentos(), 4), "\n", null, null, 0, null, null, 62, null));
        } else if (!pantallaModelo.descargas.encolar(edicion, url)) {
            pantallaModelo.errores.put(edicion.getId(), "el gestor de descargas del sistema no aceptó el pedido");
        } else {
            pantallaModelo.enCurso.add(edicion.getId());
            pantallaModelo.principal.removeCallbacks(pantallaModelo.vigilar);
            pantallaModelo.principal.postDelayed(pantallaModelo.vigilar, 800L);
        }
        if (pantallaModelo.getVisible()) {
            pantallaModelo.refrescar();
        }
    }

    /* JADX INFO: Access modifiers changed from: private */
    public final void revisarDescargas() {
        Iterator<String> it = this.enCurso.iterator();
        Intrinsics.checkNotNullExpressionValue(it, "iterator(...)");
        while (it.hasNext()) {
            String next = it.next();
            Intrinsics.checkNotNullExpressionValue(next, "next(...)");
            String str = next;
            Edicion edicionPorId = Catalogo.INSTANCE.porId(str);
            if (edicionPorId != null) {
                EstadoDescarga estadoDescargaEstado = this.descargas.estado(edicionPorId);
                if (estadoDescargaEstado instanceof EstadoDescarga.Terminada) {
                    it.remove();
                    this.alTerminarDescarga.invoke(((EstadoDescarga.Terminada) estadoDescargaEstado).getArchivo());
                } else if (estadoDescargaEstado instanceof EstadoDescarga.Fallo) {
                    it.remove();
                    this.errores.put(str, ((EstadoDescarga.Fallo) estadoDescargaEstado).getMotivo());
                } else if (estadoDescargaEstado instanceof EstadoDescarga.Ninguna) {
                    it.remove();
                }
            }
        }
    }

    public final void cerrar() {
        this.principal.removeCallbacks(this.vigilar);
        this.red.shutdownNow();
    }

    final String peso(long bytes) {
        if (bytes >= 1000000000) {
            StringCompanionObject stringCompanionObject = StringCompanionObject.INSTANCE;
            String str = String.format(new Locale("es", "AR"), "%.1f GB", Arrays.copyOf(new Object[]{Double.valueOf(bytes / 1.0E9d)}, 1));
            Intrinsics.checkNotNullExpressionValue(str, "format(...)");
            return str;
        }
        if (bytes >= 1000000) {
            StringCompanionObject stringCompanionObject2 = StringCompanionObject.INSTANCE;
            String str2 = String.format(new Locale("es", "AR"), "%.0f MB", Arrays.copyOf(new Object[]{Double.valueOf(bytes / 1000000.0d)}, 1));
            Intrinsics.checkNotNullExpressionValue(str2, "format(...)");
            return str2;
        }
        StringCompanionObject stringCompanionObject3 = StringCompanionObject.INSTANCE;
        String str3 = String.format(new Locale("es", "AR"), "%.0f KB", Arrays.copyOf(new Object[]{Double.valueOf(bytes / 1000.0d)}, 1));
        Intrinsics.checkNotNullExpressionValue(str3, "format(...)");
        return str3;
    }

    final int dp(float valor) {
        return TemaKt.dp(this.actividad, valor);
    }
}
