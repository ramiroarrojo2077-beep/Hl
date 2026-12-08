package ar.rama.ai;

import ar.rama.ai.motor.MotorRama;
import java.io.File;
public final /* synthetic */ class MainActivity$$ExternalSyntheticLambda63 implements Runnable {
    public final /* synthetic */ File f$0;
    public final /* synthetic */ MainActivity f$1;
    public final /* synthetic */ MotorRama f$2;
    public final /* synthetic */ boolean f$3;

    public /* synthetic */ MainActivity$$ExternalSyntheticLambda63(File file, MainActivity mainActivity, MotorRama motorRama, boolean z) {
        this.f$0 = file;
        this.f$1 = mainActivity;
        this.f$2 = motorRama;
        this.f$3 = z;
    }

    @Override // java.lang.Runnable
    public final void run() {
        MainActivity.cargarModelo$lambda$133(this.f$0, this.f$1, this.f$2, this.f$3);
    }
}
