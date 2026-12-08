package ar.rama.ai;

import ar.rama.ai.motor.OyenteRama;
import ar.rama.ai.motor.PasoRama;
import kotlin.jvm.internal.Intrinsics;
import kotlin.jvm.internal.Ref;
public final class MainActivity$enviar$oyente$1 implements OyenteRama {
    final /* synthetic */ StringBuilder $escrito;
    final /* synthetic */ Ref.BooleanRef $pintarPendiente;
    final /* synthetic */ TarjetaPensar $tarjeta;
    final /* synthetic */ VistaRespuesta $vista;
    final /* synthetic */ MainActivity this$0;

    MainActivity$enviar$oyente$1(MainActivity mainActivity, TarjetaPensar tarjetaPensar, StringBuilder sb, Ref.BooleanRef booleanRef, VistaRespuesta vistaRespuesta) {
        this.this$0 = mainActivity;
        this.$tarjeta = tarjetaPensar;
        this.$escrito = sb;
        this.$pintarPendiente = booleanRef;
        this.$vista = vistaRespuesta;
    }

    @Override // ar.rama.ai.motor.OyenteRama
    public void paso(PasoRama paso) {
        Intrinsics.checkNotNullParameter(paso, "paso");
        this.this$0.principal.post(new MainActivity$enviar$oyente$1$$ExternalSyntheticLambda1(this.$tarjeta, paso, this.this$0));
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final void paso$lambda$0(TarjetaPensar tarjetaPensar, PasoRama pasoRama, MainActivity mainActivity) {
        if (tarjetaPensar != null) {
            tarjetaPensar.agregarPaso(pasoRama);
        }
        mainActivity.contarEtapa(pasoRama.getTitulo());
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final void pensamiento$lambda$1(TarjetaPensar tarjetaPensar, String str) {
        if (tarjetaPensar != null) {
            tarjetaPensar.agregarPensamiento(str);
        }
    }

    @Override // ar.rama.ai.motor.OyenteRama
    public void pensamiento(String fragmento) {
        Intrinsics.checkNotNullParameter(fragmento, "fragmento");
        this.this$0.principal.post(new MainActivity$enviar$oyente$1$$ExternalSyntheticLambda2(this.$tarjeta, fragmento));
    }

    @Override // ar.rama.ai.motor.OyenteRama
    public void texto(String fragmento) {
        Intrinsics.checkNotNullParameter(fragmento, "fragmento");
        this.this$0.principal.post(new MainActivity$enviar$oyente$1$$ExternalSyntheticLambda0(this.$tarjeta, this.$escrito, this.this$0, fragmento, this.$pintarPendiente, this.$vista));
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final void texto$lambda$3(TarjetaPensar tarjetaPensar, StringBuilder sb, MainActivity mainActivity, String str, Ref.BooleanRef booleanRef, VistaRespuesta vistaRespuesta) {
        if (tarjetaPensar != null) {
            tarjetaPensar.terminarPensar();
        }
        if (sb.length() == 0) {
            mainActivity.contarEtapa("Escribiendo la respuesta…");
        }
        sb.append(str);
        if (booleanRef.element) {
            return;
        }
        booleanRef.element = true;
        mainActivity.principal.postDelayed(new MainActivity$enviar$oyente$1$$ExternalSyntheticLambda3(booleanRef, mainActivity, vistaRespuesta, sb), 45L);
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final void texto$lambda$3$lambda$2(Ref.BooleanRef booleanRef, MainActivity mainActivity, VistaRespuesta vistaRespuesta, StringBuilder sb) {
        booleanRef.element = false;
        if (mainActivity.generando) {
            Markdown markdown = Markdown.INSTANCE;
            String string = sb.toString();
            Intrinsics.checkNotNullExpressionValue(string, "toString(...)");
            vistaRespuesta.mostrarTexto(Markdown.formatear$default(markdown, string, null, null, 6, null), false);
            mainActivity.alFinal();
        }
    }

    @Override // ar.rama.ai.motor.OyenteRama
    public boolean seguir() {
        return !this.this$0.detener;
    }
}
