package ar.rama.ai;

import android.view.View;
import ar.rama.ai.motor.Resultado;
import kotlin.jvm.functions.Function1;
public final /* synthetic */ class VistaRespuesta$$ExternalSyntheticLambda4 implements View.OnClickListener {
    public final /* synthetic */ Function1 f$0;
    public final /* synthetic */ Resultado f$1;

    public /* synthetic */ VistaRespuesta$$ExternalSyntheticLambda4(Function1 function1, Resultado resultado) {
        this.f$0 = function1;
        this.f$1 = resultado;
    }

    @Override // android.view.View.OnClickListener
    public final void onClick(View view) {
        VistaRespuesta.agregarFuentes$lambda$30$lambda$22$lambda$21(this.f$0, this.f$1, view);
    }
}
