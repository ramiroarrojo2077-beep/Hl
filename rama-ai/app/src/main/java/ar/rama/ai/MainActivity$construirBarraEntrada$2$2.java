package ar.rama.ai;

import android.text.Editable;
import android.text.TextWatcher;
public final class MainActivity$construirBarraEntrada$2$2 implements TextWatcher {
    final /* synthetic */ MainActivity this$0;

    @Override // android.text.TextWatcher
    public void beforeTextChanged(CharSequence s, int a, int b, int c) {
    }

    @Override // android.text.TextWatcher
    public void onTextChanged(CharSequence s, int a, int b, int c) {
    }

    MainActivity$construirBarraEntrada$2$2(MainActivity mainActivity) {
        this.this$0 = mainActivity;
    }

    @Override // android.text.TextWatcher
    public void afterTextChanged(Editable s) {
        this.this$0.pintarBotonEnviar();
    }
}
