package ar.rama.ai;

import java.lang.Thread;
public final /* synthetic */ class MainActivity$$ExternalSyntheticLambda17 implements Thread.UncaughtExceptionHandler {
    public final /* synthetic */ MainActivity f$0;
    public final /* synthetic */ Thread.UncaughtExceptionHandler f$1;

    public /* synthetic */ MainActivity$$ExternalSyntheticLambda17(MainActivity mainActivity, Thread.UncaughtExceptionHandler uncaughtExceptionHandler) {
        this.f$0 = mainActivity;
        this.f$1 = uncaughtExceptionHandler;
    }

    @Override // java.lang.Thread.UncaughtExceptionHandler
    public final void uncaughtException(Thread thread, Throwable th) {
        MainActivity.instalarReporteDeErrores$lambda$170(this.f$0, this.f$1, thread, th);
    }
}
