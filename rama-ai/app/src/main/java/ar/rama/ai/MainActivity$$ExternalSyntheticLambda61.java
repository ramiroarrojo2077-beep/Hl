package ar.rama.ai;

import java.io.File;
public final /* synthetic */ class MainActivity$$ExternalSyntheticLambda61 implements Runnable {
    public final /* synthetic */ File f$0;
    public final /* synthetic */ VistaRespuesta f$1;
    public final /* synthetic */ long f$2;
    public final /* synthetic */ MainActivity f$3;

    public /* synthetic */ MainActivity$$ExternalSyntheticLambda61(File file, VistaRespuesta vistaRespuesta, long j, MainActivity mainActivity) {
        this.f$0 = file;
        this.f$1 = vistaRespuesta;
        this.f$2 = j;
        this.f$3 = mainActivity;
    }

    @Override // java.lang.Runnable
    public final void run() {
        MainActivity.importarModelo$lambda$147$lambda$146(this.f$0, this.f$1, this.f$2, this.f$3);
    }
}
