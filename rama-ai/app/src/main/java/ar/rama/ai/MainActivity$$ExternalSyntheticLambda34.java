package ar.rama.ai;

import kotlin.jvm.functions.Function0;
public final /* synthetic */ class MainActivity$$ExternalSyntheticLambda34 implements Runnable {
    public final /* synthetic */ Function0 f$0;
    public final /* synthetic */ MainActivity f$1;
    public final /* synthetic */ String f$2;

    public /* synthetic */ MainActivity$$ExternalSyntheticLambda34(Function0 function0, MainActivity mainActivity, String str) {
        this.f$0 = function0;
        this.f$1 = mainActivity;
        this.f$2 = str;
    }

    @Override // java.lang.Runnable
    public final void run() {
        MainActivity.enSegundoPlano$lambda$169(this.f$0, this.f$1, this.f$2);
    }
}
