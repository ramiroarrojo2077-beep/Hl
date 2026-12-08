package ar.rama.ai;

import ar.rama.ai.motor.Descargador;
import ar.rama.ai.motor.Edicion;
public final /* synthetic */ class PantallaModelo$$ExternalSyntheticLambda9 implements Runnable {
    public final /* synthetic */ PantallaModelo f$0;
    public final /* synthetic */ Edicion f$1;
    public final /* synthetic */ Descargador.Resolucion f$2;

    public /* synthetic */ PantallaModelo$$ExternalSyntheticLambda9(PantallaModelo pantallaModelo, Edicion edicion, Descargador.Resolucion resolucion) {
        this.f$0 = pantallaModelo;
        this.f$1 = edicion;
        this.f$2 = resolucion;
    }

    @Override // java.lang.Runnable
    public final void run() {
        PantallaModelo.descargar$lambda$109$lambda$108(this.f$0, this.f$1, this.f$2);
    }
}
