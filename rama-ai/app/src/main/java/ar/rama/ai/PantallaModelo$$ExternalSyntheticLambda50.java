package ar.rama.ai;

import android.view.View;
import ar.rama.ai.motor.Edicion;
import ar.rama.ai.motor.Variante;
public final /* synthetic */ class PantallaModelo$$ExternalSyntheticLambda50 implements View.OnClickListener {
    public final /* synthetic */ PantallaModelo f$0;
    public final /* synthetic */ Edicion f$1;
    public final /* synthetic */ Variante f$2;

    public /* synthetic */ PantallaModelo$$ExternalSyntheticLambda50(PantallaModelo pantallaModelo, Edicion edicion, Variante variante) {
        this.f$0 = pantallaModelo;
        this.f$1 = edicion;
        this.f$2 = variante;
    }

    @Override // android.view.View.OnClickListener
    public final void onClick(View view) {
        PantallaModelo.selectorDeVariante$lambda$83$lambda$81$lambda$80(this.f$0, this.f$1, this.f$2, view);
    }
}
