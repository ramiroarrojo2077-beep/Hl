package ar.rama.ai;

import java.util.concurrent.ThreadFactory;
public final /* synthetic */ class MainActivity$$ExternalSyntheticLambda67 implements ThreadFactory {
    @Override // java.util.concurrent.ThreadFactory
    public final Thread newThread(Runnable runnable) {
        return MainActivity.trabajador$lambda$1(runnable);
    }
}
