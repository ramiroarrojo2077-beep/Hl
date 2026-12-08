package ar.rama.ai;

import ar.rama.ai.motor.MotorRama;
import ar.rama.ai.motor.PlanDeMemoria;
import java.io.File;
public final /* synthetic */ class MainActivity$$ExternalSyntheticLambda24 implements Runnable {
    public final /* synthetic */ MainActivity f$0;
    public final /* synthetic */ MotorRama f$1;
    public final /* synthetic */ File f$2;
    public final /* synthetic */ PlanDeMemoria f$3;
    public final /* synthetic */ boolean f$4;

    public /* synthetic */ MainActivity$$ExternalSyntheticLambda24(MainActivity mainActivity, MotorRama motorRama, File file, PlanDeMemoria planDeMemoria, boolean z) {
        this.f$0 = mainActivity;
        this.f$1 = motorRama;
        this.f$2 = file;
        this.f$3 = planDeMemoria;
        this.f$4 = z;
    }

    @Override // java.lang.Runnable
    public final void run() {
        MainActivity.cargarModelo$lambda$133$lambda$132(this.f$0, this.f$1, this.f$2, this.f$3, this.f$4);
    }
}
