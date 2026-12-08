package ar.rama.ai;

import android.view.KeyEvent;
import android.widget.TextView;
public final /* synthetic */ class MainActivity$$ExternalSyntheticLambda7 implements TextView.OnEditorActionListener {
    public final /* synthetic */ MainActivity f$0;

    public /* synthetic */ MainActivity$$ExternalSyntheticLambda7(MainActivity mainActivity) {
        this.f$0 = mainActivity;
    }

    @Override // android.widget.TextView.OnEditorActionListener
    public final boolean onEditorAction(TextView textView, int i, KeyEvent keyEvent) {
        return MainActivity.construirBarraEntrada$lambda$64$lambda$63(this.f$0, textView, i, keyEvent);
    }
}
