package ar.rama.ai.motor;

import java.util.concurrent.ThreadFactory;
public final /* synthetic */ class Buscador$$ExternalSyntheticLambda0 implements ThreadFactory {
    @Override // java.util.concurrent.ThreadFactory
    public final Thread newThread(Runnable runnable) {
        return Buscador.HILOS$lambda$12(runnable);
    }
}
