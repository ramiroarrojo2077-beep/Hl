package ar.rama.ai;

import ar.rama.ai.motor.MotorRama;
import ar.rama.ai.motor.PlanDeMemoria;
import java.io.File;
public final /* synthetic */ class MainActivity$$ExternalSyntheticLambda62 implements Runnable {
    public final /* synthetic */ MainActivity f$0;
    public final /* synthetic */ MotorRama f$1;
    public final /* synthetic */ String f$2;
    public final /* synthetic */ PlanDeMemoria f$3;
    public final /* synthetic */ File f$4;

    public /* synthetic */ MainActivity$$ExternalSyntheticLambda62(MainActivity mainActivity, MotorRama motorRama, String str, PlanDeMemoria planDeMemoria, File file) {
        this.f$0 = mainActivity;
        this.f$1 = motorRama;
        this.f$2 = str;
        this.f$3 = planDeMemoria;
        this.f$4 = file;
    }

    @Override // java.lang.Runnable
    public final void run() {
        MainActivity.asegurarModelo$lambda$141$lambda$140(this.f$0, this.f$1, this.f$2, this.f$3, this.f$4);
    }
}
