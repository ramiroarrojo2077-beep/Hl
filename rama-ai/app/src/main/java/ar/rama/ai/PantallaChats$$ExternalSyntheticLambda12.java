package ar.rama.ai;

import android.view.View;
import ar.rama.ai.motor.ResumenConversacion;
public final /* synthetic */ class PantallaChats$$ExternalSyntheticLambda12 implements View.OnLongClickListener {
    public final /* synthetic */ PantallaChats f$0;
    public final /* synthetic */ ResumenConversacion f$1;

    public /* synthetic */ PantallaChats$$ExternalSyntheticLambda12(PantallaChats pantallaChats, ResumenConversacion resumenConversacion) {
        this.f$0 = pantallaChats;
        this.f$1 = resumenConversacion;
    }

    @Override // android.view.View.OnLongClickListener
    public final boolean onLongClick(View view) {
        return PantallaChats.fila$lambda$21$lambda$20(this.f$0, this.f$1, view);
    }
}
