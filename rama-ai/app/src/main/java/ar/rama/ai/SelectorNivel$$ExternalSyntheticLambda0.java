package ar.rama.ai;

import android.view.View;
import ar.rama.ai.motor.NivelPensar;
public final /* synthetic */ class SelectorNivel$$ExternalSyntheticLambda0 implements View.OnClickListener {
    public final /* synthetic */ SelectorNivel f$0;
    public final /* synthetic */ NivelPensar f$1;

    public /* synthetic */ SelectorNivel$$ExternalSyntheticLambda0(SelectorNivel selectorNivel, NivelPensar nivelPensar) {
        this.f$0 = selectorNivel;
        this.f$1 = nivelPensar;
    }

    @Override // android.view.View.OnClickListener
    public final void onClick(View view) {
        this.f$0.elegir(this.f$1, true);
    }
}
