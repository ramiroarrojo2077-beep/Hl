package ar.rama.ai;

import ar.rama.ai.motor.MotorRama;
public final /* synthetic */ class MainActivity$$ExternalSyntheticLambda37 implements Runnable {
    public final /* synthetic */ MainActivity f$0;
    public final /* synthetic */ MotorRama f$1;

    public /* synthetic */ MainActivity$$ExternalSyntheticLambda37(MainActivity mainActivity, MotorRama motorRama) {
        this.f$0 = mainActivity;
        this.f$1 = motorRama;
    }

    @Override // java.lang.Runnable
    public final void run() {
        MainActivity.soltarModelo$lambda$25(this.f$0, this.f$1);
    }
}
