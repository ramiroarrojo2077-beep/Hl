package ar.rama.ai;

import ar.rama.ai.motor.RespuestaRama;
public final /* synthetic */ class MainActivity$$ExternalSyntheticLambda22 implements Runnable {
    public final /* synthetic */ MainActivity f$0;
    public final /* synthetic */ String f$1;
    public final /* synthetic */ VistaRespuesta f$2;
    public final /* synthetic */ TarjetaPensar f$3;
    public final /* synthetic */ RespuestaRama f$4;

    public /* synthetic */ MainActivity$$ExternalSyntheticLambda22(MainActivity mainActivity, String str, VistaRespuesta vistaRespuesta, TarjetaPensar tarjetaPensar, RespuestaRama respuestaRama) {
        this.f$0 = mainActivity;
        this.f$1 = str;
        this.f$2 = vistaRespuesta;
        this.f$3 = tarjetaPensar;
        this.f$4 = respuestaRama;
    }

    @Override // java.lang.Runnable
    public final void run() {
        this.f$0.terminarRespuesta(this.f$1, this.f$2, this.f$3, this.f$4);
    }
}
