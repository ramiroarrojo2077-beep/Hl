package ar.rama.ai;

import kotlin.jvm.internal.Ref;
public final /* synthetic */ class MainActivity$enviar$oyente$1$$ExternalSyntheticLambda0 implements Runnable {
    public final /* synthetic */ TarjetaPensar f$0;
    public final /* synthetic */ StringBuilder f$1;
    public final /* synthetic */ MainActivity f$2;
    public final /* synthetic */ String f$3;
    public final /* synthetic */ Ref.BooleanRef f$4;
    public final /* synthetic */ VistaRespuesta f$5;

    public /* synthetic */ MainActivity$enviar$oyente$1$$ExternalSyntheticLambda0(TarjetaPensar tarjetaPensar, StringBuilder sb, MainActivity mainActivity, String str, Ref.BooleanRef booleanRef, VistaRespuesta vistaRespuesta) {
        this.f$0 = tarjetaPensar;
        this.f$1 = sb;
        this.f$2 = mainActivity;
        this.f$3 = str;
        this.f$4 = booleanRef;
        this.f$5 = vistaRespuesta;
    }

    @Override // java.lang.Runnable
    public final void run() {
        MainActivity$enviar$oyente$1.texto$lambda$3(this.f$0, this.f$1, this.f$2, this.f$3, this.f$4, this.f$5);
    }
}
