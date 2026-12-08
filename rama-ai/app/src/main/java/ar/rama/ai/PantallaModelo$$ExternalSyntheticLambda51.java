package ar.rama.ai;

import android.widget.LinearLayout;
import ar.rama.ai.motor.Edicion;
import kotlin.jvm.functions.Function1;
public final /* synthetic */ class PantallaModelo$$ExternalSyntheticLambda51 implements Function1 {
    public final /* synthetic */ int f$0;
    public final /* synthetic */ Edicion f$1;
    public final /* synthetic */ PantallaModelo f$2;

    public /* synthetic */ PantallaModelo$$ExternalSyntheticLambda51(int i, Edicion edicion, PantallaModelo pantallaModelo) {
        this.f$0 = i;
        this.f$1 = edicion;
        this.f$2 = pantallaModelo;
    }

    @Override // kotlin.jvm.functions.Function1
    public final Object invoke(Object obj) {
        return PantallaModelo.selectorDeVariante$lambda$83$lambda$82(this.f$0, this.f$1, this.f$2, (LinearLayout.LayoutParams) obj);
    }
}
