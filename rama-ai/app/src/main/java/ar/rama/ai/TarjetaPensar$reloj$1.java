package ar.rama.ai;

import android.os.SystemClock;
import android.widget.TextView;
public final class TarjetaPensar$reloj$1 implements Runnable {
    final /* synthetic */ TarjetaPensar this$0;

    TarjetaPensar$reloj$1(TarjetaPensar tarjetaPensar) {
        this.this$0 = tarjetaPensar;
    }

    @Override // java.lang.Runnable
    public void run() {
        if (this.this$0.cerrada) {
            return;
        }
        TextView textView = this.this$0.tiempo;
        TarjetaPensar tarjetaPensar = this.this$0;
        textView.setText(tarjetaPensar.segundos((tarjetaPensar.finPensar > 0 ? this.this$0.finPensar : SystemClock.elapsedRealtime()) - this.this$0.inicio));
        if (this.this$0.finPensar == 0) {
            this.this$0.principal.postDelayed(this, 100L);
        }
    }
}
