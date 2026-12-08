package ar.rama.ai;

import kotlin.jvm.internal.Ref;
public final /* synthetic */ class MainActivity$enviar$oyente$1$$ExternalSyntheticLambda3 implements Runnable {
    public final /* synthetic */ Ref.BooleanRef f$0;
    public final /* synthetic */ MainActivity f$1;
    public final /* synthetic */ VistaRespuesta f$2;
    public final /* synthetic */ StringBuilder f$3;

    public /* synthetic */ MainActivity$enviar$oyente$1$$ExternalSyntheticLambda3(Ref.BooleanRef booleanRef, MainActivity mainActivity, VistaRespuesta vistaRespuesta, StringBuilder sb) {
        this.f$0 = booleanRef;
        this.f$1 = mainActivity;
        this.f$2 = vistaRespuesta;
        this.f$3 = sb;
    }

    @Override // java.lang.Runnable
    public final void run() {
        MainActivity$enviar$oyente$1.texto$lambda$3$lambda$2(this.f$0, this.f$1, this.f$2, this.f$3);
    }
}
