package ar.rama.ai;

import ar.rama.ai.motor.PasoRama;
public final /* synthetic */ class MainActivity$enviar$oyente$1$$ExternalSyntheticLambda1 implements Runnable {
    public final /* synthetic */ TarjetaPensar f$0;
    public final /* synthetic */ PasoRama f$1;
    public final /* synthetic */ MainActivity f$2;

    public /* synthetic */ MainActivity$enviar$oyente$1$$ExternalSyntheticLambda1(TarjetaPensar tarjetaPensar, PasoRama pasoRama, MainActivity mainActivity) {
        this.f$0 = tarjetaPensar;
        this.f$1 = pasoRama;
        this.f$2 = mainActivity;
    }

    @Override // java.lang.Runnable
    public final void run() {
        MainActivity$enviar$oyente$1.paso$lambda$0(this.f$0, this.f$1, this.f$2);
    }
}
