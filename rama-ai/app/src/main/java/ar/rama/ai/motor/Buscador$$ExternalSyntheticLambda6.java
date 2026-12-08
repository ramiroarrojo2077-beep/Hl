package ar.rama.ai.motor;

import java.util.concurrent.Callable;
public final /* synthetic */ class Buscador$$ExternalSyntheticLambda6 implements Callable {
    public final /* synthetic */ Resultado f$0;
    public final /* synthetic */ Buscador f$1;
    public final /* synthetic */ String f$2;
    public final /* synthetic */ int f$3;

    public /* synthetic */ Buscador$$ExternalSyntheticLambda6(Resultado resultado, Buscador buscador, String str, int i) {
        this.f$0 = resultado;
        this.f$1 = buscador;
        this.f$2 = str;
        this.f$3 = i;
    }

    @Override // java.util.concurrent.Callable
    public final Object call() {
        return Buscador.leer$lambda$10$lambda$9(this.f$0, this.f$1, this.f$2, this.f$3);
    }
}
