package ar.rama.ai;

import ar.rama.ai.motor.AjustesRama;
import ar.rama.ai.motor.Asistente;
import java.util.List;
public final /* synthetic */ class MainActivity$$ExternalSyntheticLambda3 implements Runnable {
    public final /* synthetic */ Asistente f$0;
    public final /* synthetic */ String f$1;
    public final /* synthetic */ List f$2;
    public final /* synthetic */ Adjunto f$3;
    public final /* synthetic */ AjustesRama f$4;
    public final /* synthetic */ MainActivity$enviar$oyente$1 f$5;
    public final /* synthetic */ MainActivity f$6;
    public final /* synthetic */ VistaRespuesta f$7;
    public final /* synthetic */ TarjetaPensar f$8;

    public /* synthetic */ MainActivity$$ExternalSyntheticLambda3(Asistente asistente, String str, List list, Adjunto adjunto, AjustesRama ajustesRama, MainActivity$enviar$oyente$1 mainActivity$enviar$oyente$1, MainActivity mainActivity, VistaRespuesta vistaRespuesta, TarjetaPensar tarjetaPensar) {
        this.f$0 = asistente;
        this.f$1 = str;
        this.f$2 = list;
        this.f$3 = adjunto;
        this.f$4 = ajustesRama;
        this.f$5 = mainActivity$enviar$oyente$1;
        this.f$6 = mainActivity;
        this.f$7 = vistaRespuesta;
        this.f$8 = tarjetaPensar;
    }

    @Override // java.lang.Runnable
    public final void run() {
        MainActivity.enviar$lambda$123(this.f$0, this.f$1, this.f$2, this.f$3, this.f$4, this.f$5, this.f$6, this.f$7, this.f$8);
    }
}
