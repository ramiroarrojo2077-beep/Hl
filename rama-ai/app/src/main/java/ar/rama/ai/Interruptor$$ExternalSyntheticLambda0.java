package ar.rama.ai;

import android.animation.ValueAnimator;
public final /* synthetic */ class Interruptor$$ExternalSyntheticLambda0 implements ValueAnimator.AnimatorUpdateListener {
    public final /* synthetic */ Interruptor f$0;

    public /* synthetic */ Interruptor$$ExternalSyntheticLambda0(Interruptor interruptor) {
        this.f$0 = interruptor;
    }

    @Override // android.animation.ValueAnimator.AnimatorUpdateListener
    public final void onAnimationUpdate(ValueAnimator valueAnimator) {
        Interruptor.alternar$lambda$3$lambda$2(this.f$0, valueAnimator);
    }
}
