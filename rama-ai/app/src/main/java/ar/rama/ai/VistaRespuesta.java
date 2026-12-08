package ar.rama.ai;

import android.content.Context;
import android.graphics.Path;
import android.text.TextUtils;
import android.text.method.LinkMovementMethod;
import android.view.View;
import android.widget.HorizontalScrollView;
import android.widget.LinearLayout;
import android.widget.TextView;
import ar.rama.ai.motor.Html;
import ar.rama.ai.motor.Identidad;
import ar.rama.ai.motor.NivelPensar;
import ar.rama.ai.motor.Respaldo;
import ar.rama.ai.motor.Resultado;
import java.util.List;
import kotlin.NoWhenBranchMatchedException;
import kotlin.Pair;
import kotlin.Unit;
import kotlin.collections.CollectionsKt;
import kotlin.jvm.functions.Function0;
import kotlin.jvm.functions.Function1;
import kotlin.jvm.internal.Intrinsics;
import kotlin.uuid.Uuid;
public final class VistaRespuesta {
    final Function1<String, Unit> alCopiar;
    final Context contexto;
    final TextView cuerpo;
    final LinearLayout pie;
    PuntosPensando puntos;
    TarjetaPensar tarjeta;
    final LinearLayout tarjetaTexto;
    final LinearLayout vista;
    public /* synthetic */ class WhenMappings {
        public static final /* synthetic */ int[] $EnumSwitchMapping$0;

        static {
            int[] iArr = new int[Respaldo.values().length];
            try {
                iArr[Respaldo.CALCULO.ordinal()] = 1;
            } catch (NoSuchFieldError unused) {
            }
            try {
                iArr[Respaldo.WEB.ordinal()] = 2;
            } catch (NoSuchFieldError unused2) {
            }
            try {
                iArr[Respaldo.BASE.ordinal()] = 3;
            } catch (NoSuchFieldError unused3) {
            }
            try {
                iArr[Respaldo.SOLO_MODELO.ordinal()] = 4;
            } catch (NoSuchFieldError unused4) {
            }
            $EnumSwitchMapping$0 = iArr;
        }
    }

    /* JADX WARN: Multi-variable type inference failed */
    public VistaRespuesta(Context contexto, NivelPensar nivelPensar, Function1<? super String, Unit> alCopiar) {
        Intrinsics.checkNotNullParameter(contexto, "contexto");
        Intrinsics.checkNotNullParameter(alCopiar, "alCopiar");
        this.contexto = contexto;
        this.alCopiar = (kotlin.jvm.functions.Function1) alCopiar;
        LinearLayout linearLayout = new LinearLayout(contexto);
        linearLayout.setOrientation(1);
        this.vista = linearLayout;
        LinearLayout linearLayout2 = new LinearLayout(contexto);
        linearLayout2.setOrientation(1);
        linearLayout2.setPadding(TemaKt.dp(contexto, 2.0f), 0, TemaKt.dp(contexto, 2.0f), 0);
        this.tarjetaTexto = linearLayout2;
        TextView textView = new TextView(contexto);
        TemaKt.estilo(textView, 15.5f, Colores.TEXTO, Peso.NORMAL, 1.5f);
        textView.setTextIsSelectable(false);
        textView.setOnLongClickListener(new VistaRespuesta$$ExternalSyntheticLambda8(this, textView));
        this.cuerpo = textView;
        LinearLayout linearLayout3 = new LinearLayout(contexto);
        linearLayout3.setOrientation(1);
        this.pie = linearLayout3;
        LinearLayout linearLayout4 = new LinearLayout(contexto);
        linearLayout4.setOrientation(0);
        linearLayout4.setGravity(16);
        linearLayout4.addView(VistasKt.avatarRama(contexto, 22.0f), VistasKt.lp$default(TemaKt.dp(contexto, 22.0f), TemaKt.dp(contexto, 22.0f), 0.0f, new VistaRespuesta$$ExternalSyntheticLambda9(this), 4, null));
        TextView textView2 = new TextView(contexto);
        textView2.setText(Identidad.NOMBRE);
        TemaKt.estilo(textView2, 13.5f, Colores.TEXTO, Peso.NEGRITA, 1.0f);
        linearLayout4.addView(textView2);
        if (nivelPensar != null) {
            Pair<Path, Boolean> pairNivel = Trazos.INSTANCE.nivel(nivelPensar);
            pairNivel.component1();
            pairNivel.component2().booleanValue();
            TextView textView3 = new TextView(contexto);
            textView3.setText("· " + nivelPensar.getNombre());
            TemaKt.estilo(textView3, 12.5f, Colores.TEXTO_3, Peso.MEDIO, 1.0f);
            linearLayout4.addView(textView3, VistasKt.lp$default(-2, -2, 0.0f, new VistaRespuesta$$ExternalSyntheticLambda10(this), 4, null));
        }
        linearLayout.addView(linearLayout4, VistasKt.lp$default(-2, -2, 0.0f, new VistaRespuesta$$ExternalSyntheticLambda11(this), 4, null));
        linearLayout2.addView(textView);
        linearLayout.addView(linearLayout2, VistasKt.lp$default(-1, -2, 0.0f, null, 12, null));
        linearLayout.addView(linearLayout3, VistasKt.lp$default(-1, -2, 0.0f, null, 12, null));
    }

    public final LinearLayout getVista() {
        return this.vista;
    }

    public final TextView getCuerpo() {
        return this.cuerpo;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final boolean cuerpo$lambda$3$lambda$2(VistaRespuesta vistaRespuesta, TextView textView, View view) {
        vistaRespuesta.alCopiar.invoke(textView.getText().toString());
        return true;
    }

    public final LinearLayout getPie() {
        return this.pie;
    }

    public final TarjetaPensar getTarjeta() {
        return this.tarjeta;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit _init_$lambda$6(VistaRespuesta vistaRespuesta, LinearLayout.LayoutParams lp) {
        Intrinsics.checkNotNullParameter(lp, "$this$lp");
        lp.rightMargin = TemaKt.dp(vistaRespuesta.contexto, 8.0f);
        return Unit.INSTANCE;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit _init_$lambda$9(VistaRespuesta vistaRespuesta, LinearLayout.LayoutParams lp) {
        Intrinsics.checkNotNullParameter(lp, "$this$lp");
        lp.leftMargin = TemaKt.dp(vistaRespuesta.contexto, 6.0f);
        return Unit.INSTANCE;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit _init_$lambda$10(VistaRespuesta vistaRespuesta, LinearLayout.LayoutParams lp) {
        Intrinsics.checkNotNullParameter(lp, "$this$lp");
        lp.bottomMargin = TemaKt.dp(vistaRespuesta.contexto, 8.0f);
        return Unit.INSTANCE;
    }

    public final TarjetaPensar agregarTarjeta(NivelPensar nivel, Function0<Unit> alCrecer) {
        Intrinsics.checkNotNullParameter(nivel, "nivel");
        Intrinsics.checkNotNullParameter(alCrecer, "alCrecer");
        TarjetaPensar tarjetaPensar = new TarjetaPensar(this.contexto, nivel, alCrecer);
        this.vista.addView(tarjetaPensar.getVista(), 1, VistasKt.lp$default(-1, -2, 0.0f, new VistaRespuesta$$ExternalSyntheticLambda12(this), 4, null));
        this.tarjeta = tarjetaPensar;
        return tarjetaPensar;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit agregarTarjeta$lambda$11(VistaRespuesta vistaRespuesta, LinearLayout.LayoutParams lp) {
        Intrinsics.checkNotNullParameter(lp, "$this$lp");
        lp.bottomMargin = TemaKt.dp(vistaRespuesta.contexto, 8.0f);
        return Unit.INSTANCE;
    }

    public final void mostrarPuntos() {
        if (this.puntos != null) {
            return;
        }
        PuntosPensando puntosPensando = new PuntosPensando(this.contexto, null, 2, null);
        this.puntos = puntosPensando;
        this.tarjetaTexto.addView(puntosPensando, VistasKt.lp$default(TemaKt.dp(this.contexto, 40.0f), TemaKt.dp(this.contexto, 18.0f), 0.0f, null, 12, null));
    }

    public final void quitarPuntos() {
        PuntosPensando puntosPensando = this.puntos;
        if (puntosPensando != null) {
            this.tarjetaTexto.removeView(puntosPensando);
        }
        this.puntos = null;
    }

    public final void mostrarTexto(CharSequence texto, boolean conEnlaces) {
        Intrinsics.checkNotNullParameter(texto, "texto");
        quitarPuntos();
        this.cuerpo.setText(texto);
        if (conEnlaces) {
            this.cuerpo.setMovementMethod(LinkMovementMethod.getInstance());
        }
    }

    public final void agregarPie(Respaldo respaldo, Function1<? super String, Unit> alExplicar) {
        Path pathCalculadora;
        Intrinsics.checkNotNullParameter(respaldo, "respaldo");
        Intrinsics.checkNotNullParameter(alExplicar, "alExplicar");
        LinearLayout linearLayout = new LinearLayout(this.contexto);
        linearLayout.setOrientation(0);
        linearLayout.setGravity(16);
        int i = WhenMappings.$EnumSwitchMapping$0[respaldo.ordinal()];
        int i2 = Colores.TEXTO_3;
        if (i != 1 && i != 2 && i != 3) {
            if (i != 4) {
                throw new NoWhenBranchMatchedException();
            }
            i2 = Colores.AVISO;
        }
        int i3 = WhenMappings.$EnumSwitchMapping$0[respaldo.ordinal()];
        if (i3 == 1) {
            pathCalculadora = Trazos.INSTANCE.calculadora();
        } else if (i3 == 2) {
            pathCalculadora = Trazos.INSTANCE.globo();
        } else if (i3 == 3) {
            pathCalculadora = Trazos.INSTANCE.libro();
        } else {
            if (i3 != 4) {
                throw new NoWhenBranchMatchedException();
            }
            pathCalculadora = Trazos.INSTANCE.advertencia();
        }
        TextView textViewPastilla$default = VistasKt.pastilla$default(this.contexto, respaldo.getEtiqueta(), i2, pathCalculadora, false, 8, null);
        textViewPastilla$default.setOnClickListener(new VistaRespuesta$$ExternalSyntheticLambda0(alExplicar, respaldo));
        linearLayout.addView(textViewPastilla$default);
        linearLayout.addView(new View(this.contexto), VistasKt.lp$default(0, 1, 1.0f, null, 8, null));
        linearLayout.addView(VistasKt.botonIcono(this.contexto, Trazos.INSTANCE.copiar(), "Copiar respuesta", (Uuid.SIZE_BITS & 4) != 0 ? 42.0f : 32.0f, (Uuid.SIZE_BITS & 8) != 0 ? 20.0f : 15.0f, (Uuid.SIZE_BITS & 16) != 0 ? -5656646 : Colores.TEXTO_3, (Uuid.SIZE_BITS & 32) != 0 ? -15263200 : 0, (Uuid.SIZE_BITS & 64) != 0 ? -14539218 : 0, (Uuid.SIZE_BITS & Uuid.SIZE_BITS) != 0 ? false : false, new VistaRespuesta$$ExternalSyntheticLambda1(this)));
        this.pie.addView(linearLayout, VistasKt.lp$default(-1, -2, 0.0f, new VistaRespuesta$$ExternalSyntheticLambda2(this), 4, null));
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final void agregarPie$lambda$15$lambda$14(Function1 function1, Respaldo respaldo, View view) {
        function1.invoke(respaldo.getExplicacion());
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit agregarPie$lambda$16(VistaRespuesta vistaRespuesta) {
        vistaRespuesta.alCopiar.invoke(vistaRespuesta.cuerpo.getText().toString());
        return Unit.INSTANCE;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit agregarPie$lambda$17(VistaRespuesta vistaRespuesta, LinearLayout.LayoutParams lp) {
        Intrinsics.checkNotNullParameter(lp, "$this$lp");
        lp.topMargin = TemaKt.dp(vistaRespuesta.contexto, 8.0f);
        return Unit.INSTANCE;
    }

    public final void agregarFuentes(List<Resultado> fuentes, Function1<? super String, Unit> alAbrir) {
        Intrinsics.checkNotNullParameter(fuentes, "fuentes");
        Intrinsics.checkNotNullParameter(alAbrir, "alAbrir");
        if (fuentes.isEmpty()) {
            return;
        }
        this.pie.addView(VistasKt.rotulo$default(this.contexto, "Fuentes", 0, 2, null), VistasKt.lp$default(-2, -2, 0.0f, new VistaRespuesta$$ExternalSyntheticLambda3(this), 4, null));
        HorizontalScrollView horizontalScrollView = new HorizontalScrollView(this.contexto);
        horizontalScrollView.setHorizontalScrollBarEnabled(false);
        horizontalScrollView.setClipToPadding(false);
        LinearLayout linearLayout = new LinearLayout(this.contexto);
        linearLayout.setOrientation(0);
        int i = 0;
        for (Object obj : fuentes) {
            int i2 = i + 1;
            if (i < 0) {
                CollectionsKt.throwIndexOverflow();
            }
            Resultado resultado = (Resultado) obj;
            LinearLayout linearLayout2 = new LinearLayout(this.contexto);
            linearLayout2.setOrientation(1);
            linearLayout2.setBackground(TemaKt.pulsable(Colores.SUPERFICIE, TemaKt.dp(this.contexto, 12.0f), Colores.BORDE_TENUE, TemaKt.dp(this.contexto, 1.0f)));
            linearLayout2.setPadding(TemaKt.dp(this.contexto, 11.0f), TemaKt.dp(this.contexto, 9.0f), TemaKt.dp(this.contexto, 11.0f), TemaKt.dp(this.contexto, 9.0f));
            linearLayout2.setOnClickListener(new VistaRespuesta$$ExternalSyntheticLambda4(alAbrir, resultado));
            LinearLayout linearLayout3 = new LinearLayout(this.contexto);
            linearLayout3.setOrientation(0);
            linearLayout3.setGravity(16);
            TextView textView = new TextView(this.contexto);
            textView.setText(String.valueOf(i2));
            TemaKt.estilo(textView, 11.0f, Colores.TEXTO_2, Peso.NEGRITA, 1.0f);
            textView.setGravity(17);
            textView.setBackground(TemaKt.redondeado$default(Colores.SUPERFICIE_ALTA, TemaKt.dp(this.contexto, 9.0f), 0, 0, null, 28, null));
            linearLayout3.addView(textView, VistasKt.lp$default(TemaKt.dp(this.contexto, 18.0f), TemaKt.dp(this.contexto, 18.0f), 0.0f, new VistaRespuesta$$ExternalSyntheticLambda5(this), 4, null));
            TextView textView2 = new TextView(this.contexto);
            textView2.setText(Html.INSTANCE.dominio(resultado.getUrl()));
            TemaKt.estilo(textView2, 11.5f, Colores.TEXTO_2, Peso.MEDIO, 1.0f);
            textView2.setSingleLine();
            textView2.setEllipsize(TextUtils.TruncateAt.END);
            linearLayout3.addView(textView2);
            linearLayout2.addView(linearLayout3);
            TextView textView3 = new TextView(this.contexto);
            textView3.setText(resultado.getTitulo());
            TemaKt.estilo(textView3, 12.5f, Colores.TEXTO, Peso.MEDIO, 1.25f);
            textView3.setMaxLines(2);
            textView3.setEllipsize(TextUtils.TruncateAt.END);
            linearLayout2.addView(textView3, VistasKt.lp$default(-1, -2, 0.0f, new VistaRespuesta$$ExternalSyntheticLambda6(this), 4, null));
            linearLayout.addView(linearLayout2, VistasKt.lp$default(TemaKt.dp(this.contexto, 190.0f), -2, 0.0f, new VistaRespuesta$$ExternalSyntheticLambda7(this), 4, null));
            i = i2;
        }
        horizontalScrollView.addView(linearLayout);
        this.pie.addView(horizontalScrollView, VistasKt.lp$default(-1, -2, 0.0f, null, 12, null));
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit agregarFuentes$lambda$18(VistaRespuesta vistaRespuesta, LinearLayout.LayoutParams lp) {
        Intrinsics.checkNotNullParameter(lp, "$this$lp");
        lp.topMargin = TemaKt.dp(vistaRespuesta.contexto, 12.0f);
        lp.bottomMargin = TemaKt.dp(vistaRespuesta.contexto, 6.0f);
        return Unit.INSTANCE;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final void agregarFuentes$lambda$30$lambda$22$lambda$21(Function1 function1, Resultado resultado, View view) {
        function1.invoke(resultado.getUrl());
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit agregarFuentes$lambda$30$lambda$25(VistaRespuesta vistaRespuesta, LinearLayout.LayoutParams lp) {
        Intrinsics.checkNotNullParameter(lp, "$this$lp");
        lp.rightMargin = TemaKt.dp(vistaRespuesta.contexto, 7.0f);
        return Unit.INSTANCE;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit agregarFuentes$lambda$30$lambda$28(VistaRespuesta vistaRespuesta, LinearLayout.LayoutParams lp) {
        Intrinsics.checkNotNullParameter(lp, "$this$lp");
        lp.topMargin = TemaKt.dp(vistaRespuesta.contexto, 5.0f);
        return Unit.INSTANCE;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit agregarFuentes$lambda$30$lambda$29(VistaRespuesta vistaRespuesta, LinearLayout.LayoutParams lp) {
        Intrinsics.checkNotNullParameter(lp, "$this$lp");
        lp.rightMargin = TemaKt.dp(vistaRespuesta.contexto, 8.0f);
        return Unit.INSTANCE;
    }
}
