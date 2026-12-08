package ar.rama.ai;

import java.io.IOException;
import kotlin.jvm.internal.Intrinsics;
public final class PantallaModelo$vigilar$1 implements Runnable {
    final /* synthetic */ PantallaModelo this$0;

    PantallaModelo$vigilar$1(PantallaModelo pantallaModelo) {
        this.this$0 = pantallaModelo;
    }

    @Override // java.lang.Runnable
    public void run() {
        this.this$0.revisarDescargas();
        if (this.this$0.getVisible() && !Intrinsics.areEqual(this.this$0.firma(), this.this$0.ultimaFirma)) {
            this.this$0.refrescar();
        }
        if (this.this$0.getVisible() || (!this.this$0.enCurso.isEmpty())) {
            this.this$0.principal.postDelayed(this, 1000L);
        }
    }
}
