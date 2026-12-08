package ar.rama.ai;

import java.io.File;
public final /* synthetic */ class MainActivity$$ExternalSyntheticLambda88 implements Runnable {
    public final /* synthetic */ File f$0;
    public final /* synthetic */ MainActivity f$1;
    public final /* synthetic */ String f$2;

    public /* synthetic */ MainActivity$$ExternalSyntheticLambda88(File file, MainActivity mainActivity, String str) {
        this.f$0 = file;
        this.f$1 = mainActivity;
        this.f$2 = str;
    }

    @Override // java.lang.Runnable
    public final void run() {
        MainActivity.asegurarModelo$lambda$141(this.f$0, this.f$1, this.f$2);
    }
}
