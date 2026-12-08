package ar.rama.ai;

import android.graphics.Typeface;
import android.text.TextPaint;
import android.text.style.MetricAffectingSpan;
import kotlin.jvm.internal.Intrinsics;
public final class SpanFuente extends MetricAffectingSpan {
    final Typeface fuente;

    public SpanFuente(Typeface fuente) {
        Intrinsics.checkNotNullParameter(fuente, "fuente");
        this.fuente = fuente;
    }

    @Override // android.text.style.CharacterStyle
    public void updateDrawState(TextPaint pintura) {
        Intrinsics.checkNotNullParameter(pintura, "pintura");
        pintura.setTypeface(this.fuente);
    }

    @Override // android.text.style.MetricAffectingSpan
    public void updateMeasureState(TextPaint pintura) {
        Intrinsics.checkNotNullParameter(pintura, "pintura");
        pintura.setTypeface(this.fuente);
    }
}
