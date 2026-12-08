package ar.rama.ai;

import ar.rama.ai.motor.Asistente;
public final /* synthetic */ class MainActivity$$ExternalSyntheticLambda54 implements Runnable {
    public final /* synthetic */ Asistente f$0;
    public final /* synthetic */ MainActivity f$1;

    public /* synthetic */ MainActivity$$ExternalSyntheticLambda54(Asistente asistente, MainActivity mainActivity) {
        this.f$0 = asistente;
        this.f$1 = mainActivity;
    }

    @Override // java.lang.Runnable
    public final void run() {
        MainActivity.cargarCerebro$lambda$31$lambda$30(this.f$0, this.f$1);
    }
}
