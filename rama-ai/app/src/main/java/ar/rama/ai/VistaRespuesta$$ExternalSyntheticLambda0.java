package ar.rama.ai;

import android.view.View;
import ar.rama.ai.motor.Respaldo;
import kotlin.jvm.functions.Function1;
public final /* synthetic */ class VistaRespuesta$$ExternalSyntheticLambda0 implements View.OnClickListener {
    public final /* synthetic */ Function1 f$0;
    public final /* synthetic */ Respaldo f$1;

    public /* synthetic */ VistaRespuesta$$ExternalSyntheticLambda0(Function1 function1, Respaldo respaldo) {
        this.f$0 = function1;
        this.f$1 = respaldo;
    }

    @Override // android.view.View.OnClickListener
    public final void onClick(View view) {
        VistaRespuesta.agregarPie$lambda$15$lambda$14(this.f$0, this.f$1, view);
    }
}
