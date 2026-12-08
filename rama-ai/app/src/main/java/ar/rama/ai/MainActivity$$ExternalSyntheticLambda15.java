package ar.rama.ai;

import android.widget.TextView;
public final /* synthetic */ class MainActivity$$ExternalSyntheticLambda15 implements Runnable {
    public final /* synthetic */ MainActivity f$0;
    public final /* synthetic */ TextView f$1;
    public final /* synthetic */ Adjunto f$2;

    public /* synthetic */ MainActivity$$ExternalSyntheticLambda15(MainActivity mainActivity, TextView textView, Adjunto adjunto) {
        this.f$0 = mainActivity;
        this.f$1 = textView;
        this.f$2 = adjunto;
    }

    @Override // java.lang.Runnable
    public final void run() {
        MainActivity.procesarAdjunto$lambda$153$lambda$152(this.f$0, this.f$1, this.f$2);
    }
}
