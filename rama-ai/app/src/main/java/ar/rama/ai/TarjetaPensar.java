package ar.rama.ai;

import android.content.Context;
import android.graphics.Path;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.text.TextUtils;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextView;
import ar.rama.ai.motor.NivelPensar;
import ar.rama.ai.motor.PasoRama;
import ar.rama.ai.motor.RespuestaRama;
import ar.rama.ai.motor.TipoPaso;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Locale;
import kotlin.NoWhenBranchMatchedException;
import kotlin.Pair;
import kotlin.TuplesKt;
import kotlin.Unit;
import kotlin.collections.CollectionsKt;
import kotlin.jvm.functions.Function0;
import kotlin.jvm.internal.Intrinsics;
import kotlin.jvm.internal.StringCompanionObject;
import kotlin.text.StringsKt;
public final class TarjetaPensar {
    boolean abierta;
    final Function0<Unit> alCrecer;
    int cantidadPasos;
    boolean cerrada;
    final int color;
    final Context contexto;
    final LinearLayout cuerpo;
    long finPensar;
    final ImageView flecha;
    final long inicio;
    final NivelPensar nivel;
    final LinearLayout pasos;
    boolean pintarPendiente;
    final Handler principal;
    final TextView razonamiento;
    final TarjetaPensar$reloj$1 reloj;
    final StringBuilder textoPensado;
    final TextView tiempo;
    final TextView titulo;
    final LinearLayout vista;
    public /* synthetic */ class WhenMappings {
        public static final /* synthetic */ int[] $EnumSwitchMapping$0;

        static {
            int[] iArr = new int[TipoPaso.values().length];
            try {
                iArr[TipoPaso.HABILIDAD.ordinal()] = 1;
            } catch (NoSuchFieldError unused) {
            }
            try {
                iArr[TipoPaso.BASE.ordinal()] = 2;
            } catch (NoSuchFieldError unused2) {
            }
            try {
                iArr[TipoPaso.WEB.ordinal()] = 3;
            } catch (NoSuchFieldError unused3) {
            }
            try {
                iArr[TipoPaso.LECTURA.ordinal()] = 4;
            } catch (NoSuchFieldError unused4) {
            }
            try {
                iArr[TipoPaso.HERRAMIENTA.ordinal()] = 5;
            } catch (NoSuchFieldError unused5) {
            }
            try {
                iArr[TipoPaso.MOTOR.ordinal()] = 6;
            } catch (NoSuchFieldError unused6) {
            }
            try {
                iArr[TipoPaso.PRESUPUESTO.ordinal()] = 7;
            } catch (NoSuchFieldError unused7) {
            }
            try {
                iArr[TipoPaso.ADJUNTO.ordinal()] = 8;
            } catch (NoSuchFieldError unused8) {
            }
            try {
                iArr[TipoPaso.AVISO.ordinal()] = 9;
            } catch (NoSuchFieldError unused9) {
            }
            $EnumSwitchMapping$0 = iArr;
        }
    }

    public TarjetaPensar(Context contexto, NivelPensar nivel, Function0<Unit> alCrecer) {
        Intrinsics.checkNotNullParameter(contexto, "contexto");
        Intrinsics.checkNotNullParameter(nivel, "nivel");
        Intrinsics.checkNotNullParameter(alCrecer, "alCrecer");
        this.contexto = contexto;
        this.nivel = nivel;
        this.alCrecer = alCrecer;
        this.color = Colores.TEXTO_2;
        Handler handler = new Handler(Looper.getMainLooper());
        this.principal = handler;
        this.inicio = SystemClock.elapsedRealtime();
        this.abierta = true;
        this.textoPensado = new StringBuilder();
        LinearLayout linearLayout = new LinearLayout(contexto);
        linearLayout.setOrientation(1);
        LinearLayout linearLayout2 = linearLayout;
        linearLayout.setBackground(TemaKt.redondeado$default(Colores.SUPERFICIE, TemaKt.dp(linearLayout2, 12.0f), Colores.BORDE_TENUE, TemaKt.dp(linearLayout2, 1.0f), null, 16, null));
        linearLayout.setPadding(TemaKt.dp(linearLayout2, 14.0f), TemaKt.dp(linearLayout2, 11.0f), TemaKt.dp(linearLayout2, 14.0f), TemaKt.dp(linearLayout2, 11.0f));
        this.vista = linearLayout;
        TextView textView = new TextView(contexto);
        textView.setText(nivel.getPiensa() ? "Pensando…" : "Preparando…");
        TemaKt.estilo(textView, 13.0f, Colores.TEXTO_2, Peso.MEDIO, 1.0f);
        this.titulo = textView;
        TextView textView2 = new TextView(contexto);
        TemaKt.estilo(textView2, 12.0f, Colores.TEXTO_3, Peso.MEDIO, 1.0f);
        this.tiempo = textView2;
        ImageView imageView = new ImageView(contexto);
        imageView.setImageDrawable(new Icono(Trazos.INSTANCE.chevron(), Colores.TEXTO_3, 2.2f, false, null, 24, null));
        imageView.setRotation(180.0f);
        this.flecha = imageView;
        LinearLayout linearLayout3 = new LinearLayout(contexto);
        linearLayout3.setOrientation(1);
        this.cuerpo = linearLayout3;
        LinearLayout linearLayout4 = new LinearLayout(contexto);
        linearLayout4.setOrientation(1);
        this.pasos = linearLayout4;
        TextView textView3 = new TextView(contexto);
        TemaKt.estilo(textView3, 12.5f, Colores.TEXTO_2, Peso.NORMAL, 1.35f);
        textView3.setTypeface(textView3.getTypeface(), 2);
        textView3.setVisibility(8);
        this.razonamiento = textView3;
        TarjetaPensar$reloj$1 tarjetaPensar$reloj$1 = new TarjetaPensar$reloj$1(this);
        this.reloj = tarjetaPensar$reloj$1;
        LinearLayout linearLayout5 = new LinearLayout(contexto);
        linearLayout5.setOrientation(0);
        linearLayout5.setGravity(16);
        Pair<Path, Boolean> pairNivel = Trazos.INSTANCE.nivel(nivel);
        Path pathComponent1 = pairNivel.component1();
        boolean zBooleanValue = pairNivel.component2().booleanValue();
        ImageView imageView2 = new ImageView(contexto);
        imageView2.setImageDrawable(new Icono(pathComponent1, Colores.ACENTO_CLARO, 2.0f, zBooleanValue, null, 16, null));
        linearLayout5.addView(imageView2, VistasKt.lp$default(TemaKt.dp(contexto, 16.0f), TemaKt.dp(contexto, 16.0f), 0.0f, new TarjetaPensar$$ExternalSyntheticLambda2(this), 4, null));
        linearLayout5.addView(textView, VistasKt.lp$default(0, -2, 1.0f, null, 8, null));
        linearLayout5.addView(textView2, VistasKt.lp$default(-2, -2, 0.0f, new TarjetaPensar$$ExternalSyntheticLambda3(this), 4, null));
        linearLayout5.addView(imageView, VistasKt.lp$default(TemaKt.dp(contexto, 15.0f), TemaKt.dp(contexto, 15.0f), 0.0f, null, 12, null));
        linearLayout.addView(linearLayout5);
        linearLayout3.addView(linearLayout4);
        linearLayout3.addView(textView3, VistasKt.lp$default(-1, -2, 0.0f, new TarjetaPensar$$ExternalSyntheticLambda4(this), 4, null));
        linearLayout.addView(linearLayout3, VistasKt.lp$default(-1, -2, 0.0f, new TarjetaPensar$$ExternalSyntheticLambda5(this), 4, null));
        linearLayout.setOnClickListener(new TarjetaPensar$$ExternalSyntheticLambda6(this));
        handler.post(tarjetaPensar$reloj$1);
    }

    public final LinearLayout getVista() {
        return this.vista;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit _init_$lambda$9(TarjetaPensar tarjetaPensar, LinearLayout.LayoutParams lp) {
        Intrinsics.checkNotNullParameter(lp, "$this$lp");
        lp.rightMargin = TemaKt.dp(tarjetaPensar.contexto, 8.0f);
        return Unit.INSTANCE;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit _init_$lambda$10(TarjetaPensar tarjetaPensar, LinearLayout.LayoutParams lp) {
        Intrinsics.checkNotNullParameter(lp, "$this$lp");
        lp.rightMargin = TemaKt.dp(tarjetaPensar.contexto, 8.0f);
        return Unit.INSTANCE;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit _init_$lambda$11(TarjetaPensar tarjetaPensar, LinearLayout.LayoutParams lp) {
        Intrinsics.checkNotNullParameter(lp, "$this$lp");
        lp.topMargin = TemaKt.dp(tarjetaPensar.contexto, 6.0f);
        return Unit.INSTANCE;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit _init_$lambda$12(TarjetaPensar tarjetaPensar, LinearLayout.LayoutParams lp) {
        Intrinsics.checkNotNullParameter(lp, "$this$lp");
        lp.topMargin = TemaKt.dp(tarjetaPensar.contexto, 8.0f);
        return Unit.INSTANCE;
    }

    public final void agregarPaso(PasoRama paso) {
        Intrinsics.checkNotNullParameter(paso, "paso");
        if (paso.getTipo() == TipoPaso.MOTOR && !this.nivel.getPiensa()) {
            this.titulo.setText("Escribiendo…");
        }
        this.cantidadPasos++;
        Pair<Path, Integer> pairIconoDe = iconoDe(paso.getTipo());
        Path pathComponent1 = pairIconoDe.component1();
        int iIntValue = pairIconoDe.component2().intValue();
        LinearLayout linearLayout = new LinearLayout(this.contexto);
        linearLayout.setOrientation(0);
        linearLayout.setPadding(0, TemaKt.dp(this.contexto, 4.0f), 0, TemaKt.dp(this.contexto, 4.0f));
        ImageView imageView = new ImageView(this.contexto);
        imageView.setImageDrawable(new Icono(pathComponent1, iIntValue, 2.1f, false, null, 24, null));
        linearLayout.addView(imageView, VistasKt.lp$default(TemaKt.dp(this.contexto, 14.0f), TemaKt.dp(this.contexto, 14.0f), 0.0f, new TarjetaPensar$$ExternalSyntheticLambda1(this), 4, null));
        LinearLayout linearLayout2 = new LinearLayout(this.contexto);
        linearLayout2.setOrientation(1);
        TextView textView = new TextView(this.contexto);
        textView.setText(paso.getTitulo());
        TemaKt.estilo(textView, 12.5f, Colores.TEXTO_2, Peso.MEDIO, 1.1f);
        linearLayout2.addView(textView);
        TextView textView2 = new TextView(this.contexto);
        textView2.setText(paso.getDetalle());
        TemaKt.estilo(textView2, 12.0f, Colores.TEXTO_2, Peso.NORMAL, 1.3f);
        textView2.setMaxLines(7);
        textView2.setEllipsize(TextUtils.TruncateAt.END);
        linearLayout2.addView(textView2);
        linearLayout.addView(linearLayout2, VistasKt.lp$default(0, -2, 1.0f, null, 8, null));
        this.pasos.addView(linearLayout);
        this.alCrecer.invoke();
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit agregarPaso$lambda$16(TarjetaPensar tarjetaPensar, LinearLayout.LayoutParams lp) {
        Intrinsics.checkNotNullParameter(lp, "$this$lp");
        lp.rightMargin = TemaKt.dp(tarjetaPensar.contexto, 8.0f);
        lp.topMargin = TemaKt.dp(tarjetaPensar.contexto, 2.0f);
        return Unit.INSTANCE;
    }

    public final void agregarPensamiento(String fragmento) {
        Intrinsics.checkNotNullParameter(fragmento, "fragmento");
        this.textoPensado.append(fragmento);
        if (this.pintarPendiente) {
            return;
        }
        this.pintarPendiente = true;
        this.principal.postDelayed(new TarjetaPensar$$ExternalSyntheticLambda0(this), 70L);
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final void agregarPensamiento$lambda$20(TarjetaPensar tarjetaPensar) {
        tarjetaPensar.pintarPendiente = false;
        if (tarjetaPensar.cerrada) {
            return;
        }
        tarjetaPensar.razonamiento.setVisibility(0);
        String string = tarjetaPensar.textoPensado.toString();
        Intrinsics.checkNotNullExpressionValue(string, "toString(...)");
        String string2 = StringsKt.trim((CharSequence) string).toString();
        TextView textView = tarjetaPensar.razonamiento;
        if (string2.length() > 650) {
            string2 = "…" + KtCompat.substringAfter$default(StringsKt.takeLast(string2, 650), ' ', (String) null, 2, (Object) null);
        }
        textView.setText(string2);
        tarjetaPensar.alCrecer.invoke();
    }

    public final void terminarPensar() {
        String str;
        if (this.finPensar != 0) {
            return;
        }
        this.finPensar = SystemClock.elapsedRealtime();
        TextView textView = this.titulo;
        if (this.nivel.getPiensa() && (!StringsKt.isBlank(this.textoPensado))) {
            str = "Pensó " + segundos(this.finPensar - this.inicio);
        } else {
            str = "Listo";
        }
        textView.setText(str);
        this.tiempo.setText("");
        plegar(true);
    }

    public final void cerrar(RespuestaRama respuesta) {
        String strJoinToString$default;
        String pensamiento;
        String str;
        if (this.finPensar == 0) {
            this.finPensar = SystemClock.elapsedRealtime();
        }
        this.cerrada = true;
        this.principal.removeCallbacks(this.reloj);
        ArrayList arrayList = new ArrayList();
        if (respuesta != null && (!StringsKt.isBlank(respuesta.getPensamiento()))) {
            StringBuilder sb = new StringBuilder("Pensó ");
            sb.append(segundos(respuesta.getMilisPensando() > 0 ? respuesta.getMilisPensando() : this.finPensar - this.inicio));
            arrayList.add(sb.toString());
            if (respuesta.getTokensPensados() > 0) {
                arrayList.add(respuesta.getTokensPensados() + " tokens");
            }
        }
        int i = this.cantidadPasos;
        if (i > 0) {
            if (i == 1) {
                str = "1 paso";
            } else {
                str = this.cantidadPasos + " pasos";
            }
            arrayList.add(str);
        }
        TextView textView = this.titulo;
        if (arrayList.isEmpty()) {
            strJoinToString$default = "Nivel " + this.nivel.getNombre();
        } else {
            strJoinToString$default = KtCompat.joinToString$default(arrayList, " · ", null, null, 0, null, null, 62, null);
        }
        textView.setText(strJoinToString$default);
        this.tiempo.setText(this.nivel.getNombre());
        this.tiempo.setTextColor(Colores.TEXTO_3);
        String string = (respuesta == null || (pensamiento = respuesta.getPensamiento()) == null) ? null : StringsKt.trim((CharSequence) pensamiento).toString();
        if (string == null) {
            string = "";
        }
        String string2 = string;
        if (string2.length() == 0) {
            String string3 = this.textoPensado.toString();
            Intrinsics.checkNotNullExpressionValue(string3, "toString(...)");
            string2 = StringsKt.trim((CharSequence) string3).toString();
        }
        String str2 = string2;
        if (str2.length() > 0) {
            this.razonamiento.setVisibility(0);
            this.razonamiento.setText(str2);
        }
        plegar(true);
    }

    /* JADX INFO: Access modifiers changed from: private */
    public final void alternar() {
        plegar(this.abierta);
    }

    final void plegar(boolean plegada) {
        this.abierta = !plegada;
        this.cuerpo.setVisibility(plegada ? 8 : 0);
        this.flecha.animate().rotation(plegada ? 0.0f : 180.0f).setDuration(180L).start();
        if (plegada) {
            return;
        }
        this.alCrecer.invoke();
    }

    /* JADX INFO: Access modifiers changed from: private */
    public final String segundos(long milis) {
        StringCompanionObject stringCompanionObject = StringCompanionObject.INSTANCE;
        String str = String.format(new Locale("es", "AR"), "%.1f s", Arrays.copyOf(new Object[]{Float.valueOf(milis / 1000.0f)}, 1));
        Intrinsics.checkNotNullExpressionValue(str, "format(...)");
        return str;
    }

    final Pair<Path, Integer> iconoDe(TipoPaso tipo) {
        int i = WhenMappings.$EnumSwitchMapping$0[tipo.ordinal()];
        Integer numValueOf = Integer.valueOf(Colores.TEXTO_3);
        switch (i) {
            case 1:
                return TuplesKt.to(Trazos.INSTANCE.calculadora(), numValueOf);
            case 2:
                return TuplesKt.to(Trazos.INSTANCE.libro(), numValueOf);
            case 3:
                return TuplesKt.to(Trazos.INSTANCE.globo(), numValueOf);
            case 4:
                return TuplesKt.to(Trazos.INSTANCE.ojo(), numValueOf);
            case 5:
                return TuplesKt.to(Trazos.INSTANCE.destello(), numValueOf);
            case 6:
                return TuplesKt.to(Trazos.INSTANCE.chip(), numValueOf);
            case Avisos.ID_PROGRESO /* 7 */:
                return TuplesKt.to(Trazos.INSTANCE.reloj(), Integer.valueOf(Colores.AVISO));
            case 8:
                return TuplesKt.to(Trazos.INSTANCE.archivo(), numValueOf);
            case 9:
                return TuplesKt.to(Trazos.INSTANCE.advertencia(), Integer.valueOf(Colores.PELIGRO));
            default:
                throw new NoWhenBranchMatchedException();
        }
    }
}
