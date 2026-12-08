package ar.rama.ai;

import android.graphics.Outline;
import android.view.View;
import android.view.ViewOutlineProvider;
import android.widget.ImageView;
import kotlin.jvm.internal.Intrinsics;
public final class MainActivity$tarjetaAdjunto$1$1$1 extends ViewOutlineProvider {
    final /* synthetic */ ImageView $this_apply;

    MainActivity$tarjetaAdjunto$1$1$1(ImageView imageView) {
        this.$this_apply = imageView;
    }

    @Override // android.view.ViewOutlineProvider
    public void getOutline(View vista, Outline contorno) {
        Intrinsics.checkNotNullParameter(vista, "vista");
        Intrinsics.checkNotNullParameter(contorno, "contorno");
        contorno.setRoundRect(0, 0, vista.getWidth(), vista.getHeight(), TemaKt.dp(this.$this_apply, 11.0f));
    }
}
