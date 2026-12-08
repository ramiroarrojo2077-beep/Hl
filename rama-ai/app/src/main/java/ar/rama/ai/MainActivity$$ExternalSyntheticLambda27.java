package ar.rama.ai;

import android.net.Uri;
import kotlin.jvm.functions.Function0;
public final /* synthetic */ class MainActivity$$ExternalSyntheticLambda27 implements Function0 {
    public final /* synthetic */ MainActivity f$0;
    public final /* synthetic */ Uri f$1;
    public final /* synthetic */ VistaRespuesta f$2;

    public /* synthetic */ MainActivity$$ExternalSyntheticLambda27(MainActivity mainActivity, Uri uri, VistaRespuesta vistaRespuesta) {
        this.f$0 = mainActivity;
        this.f$1 = uri;
        this.f$2 = vistaRespuesta;
    }

    @Override // kotlin.jvm.functions.Function0
    public final Object invoke() {
        return MainActivity.importarModelo$lambda$147(this.f$0, this.f$1, this.f$2);
    }
}
