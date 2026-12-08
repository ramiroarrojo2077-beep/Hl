package ar.rama.ai.motor;

import java.util.concurrent.Callable;
public final /* synthetic */ class Buscador$$ExternalSyntheticLambda2 implements Callable {
    public final /* synthetic */ Buscador f$0;
    public final /* synthetic */ String f$1;

    public /* synthetic */ Buscador$$ExternalSyntheticLambda2(Buscador buscador, String str) {
        this.f$0 = buscador;
        this.f$1 = str;
    }

    @Override // java.util.concurrent.Callable
    public final Object call() {
        return this.f$0.duckDuckGoLite(this.f$1);
    }
}
