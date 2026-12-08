package ar.rama.ai;

import android.animation.ValueAnimator;
public final /* synthetic */ class BarraProgreso$$ExternalSyntheticLambda0 implements ValueAnimator.AnimatorUpdateListener {
    public final /* synthetic */ BarraProgreso f$0;

    public /* synthetic */ BarraProgreso$$ExternalSyntheticLambda0(BarraProgreso barraProgreso) {
        this.f$0 = barraProgreso;
    }

    @Override // android.animation.ValueAnimator.AnimatorUpdateListener
    public final void onAnimationUpdate(ValueAnimator valueAnimator) {
        BarraProgreso.animador$lambda$2$lambda$1(this.f$0, valueAnimator);
    }
}
