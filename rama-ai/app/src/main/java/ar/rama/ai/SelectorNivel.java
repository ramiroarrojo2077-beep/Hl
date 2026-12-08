package ar.rama.ai;

import android.content.Context;
import android.graphics.Path;
import android.graphics.drawable.Drawable;
import android.text.TextUtils;
import android.widget.LinearLayout;
import android.widget.TextView;
import ar.rama.ai.motor.NivelPensar;
import java.util.LinkedHashMap;
import java.util.Map;
import kotlin.Pair;
import kotlin.Unit;
import kotlin.jvm.functions.Function1;
import kotlin.jvm.internal.Intrinsics;
public final class SelectorNivel extends LinearLayout {
    final Function1<NivelPensar, Unit> alElegir;
    NivelPensar nivel;
    final LinkedHashMap<NivelPensar, TextView> segmentos;

    /* JADX WARN: 'super' call moved to the top of the method (can break code semantics) */
    /* JADX WARN: Multi-variable type inference failed */
    public SelectorNivel(Context contexto, Function1<? super NivelPensar, Unit> alElegir) {
        super(contexto);
        Intrinsics.checkNotNullParameter(contexto, "contexto");
        Intrinsics.checkNotNullParameter(alElegir, "alElegir");
        this.alElegir = (kotlin.jvm.functions.Function1) alElegir;
        this.segmentos = new LinkedHashMap<>();
        this.nivel = NivelPensar.Companion.getPREDETERMINADO();
        setOrientation(0);
        SelectorNivel selectorNivel = this;
        setBackground(TemaKt.redondeado$default(Colores.SUPERFICIE, TemaKt.dp(selectorNivel, 12.0f), Colores.BORDE_TENUE, TemaKt.dp(selectorNivel, 1.0f), null, 16, null));
        setPadding(TemaKt.dp(selectorNivel, 3.0f), TemaKt.dp(selectorNivel, 3.0f), TemaKt.dp(selectorNivel, 3.0f), TemaKt.dp(selectorNivel, 3.0f));
        for (NivelPensar nivelPensar : NivelPensar.getEntries()) {
            TextView textView = new TextView(contexto);
            textView.setText(nivelPensar.getNombre());
            textView.setGravity(17);
            textView.setSingleLine();
            textView.setEllipsize(TextUtils.TruncateAt.END);
            TextView textView2 = textView;
            TemaKt.relleno(textView2, TemaKt.dp(textView2, 6.0f), TemaKt.dp(textView2, 8.0f));
            textView.setContentDescription("Pensar " + nivelPensar.getNombre() + ": " + nivelPensar.getDescripcion());
            textView.setOnClickListener(new SelectorNivel$$ExternalSyntheticLambda0(this, nivelPensar));
            this.segmentos.put(nivelPensar, textView);
            addView(textView2, VistasKt.lp$default(0, -2, 1.0f, null, 8, null));
        }
        pintar();
    }

    public final NivelPensar getNivel() {
        return this.nivel;
    }

    public final void elegir(NivelPensar n, boolean avisar) {
        Intrinsics.checkNotNullParameter(n, "n");
        this.nivel = n;
        pintar();
        if (avisar) {
            this.alElegir.invoke(n);
        }
    }

    final void pintar() {
        Drawable drawablePulsable$default;
        for (Map.Entry<NivelPensar, TextView> entry : this.segmentos.entrySet()) {
            NivelPensar key = entry.getKey();
            TextView value = entry.getValue();
            boolean z = key == this.nivel;
            SelectorNivel selectorNivel = this;
            float fDp = TemaKt.dp(selectorNivel, 9.0f);
            int i = Colores.TEXTO_3;
            TemaKt.estilo(value, 13.0f, z ? Colores.TEXTO : -9472381, z ? Peso.NEGRITA : Peso.MEDIO, 1.0f);
            if (z) {
                drawablePulsable$default = TemaKt.pulsable(Colores.SUPERFICIE_ALTA, fDp, Colores.BORDE, TemaKt.dp(selectorNivel, 1.0f));
            } else {
                drawablePulsable$default = TemaKt.pulsable$default(Colores.SUPERFICIE, fDp, 0, 0, 12, null);
            }
            value.setBackground(drawablePulsable$default);
            Pair<Path, Boolean> pairNivel = Trazos.INSTANCE.nivel(key);
            Path pathComponent1 = pairNivel.component1();
            boolean zBooleanValue = pairNivel.component2().booleanValue();
            if (z) {
                i = Colores.ACENTO_CLARO;
            }
            Icono icono = new Icono(pathComponent1, i, 2.0f, zBooleanValue, null, 16, null);
            icono.setBounds(0, 0, TemaKt.dp(selectorNivel, 13.0f), TemaKt.dp(selectorNivel, 13.0f));
            value.setCompoundDrawables(icono, null, null, null);
            value.setCompoundDrawablePadding(TemaKt.dp(selectorNivel, 5.0f));
        }
    }
}
