package ar.rama.ai.motor;

import kotlin.jvm.internal.Intrinsics;
public final class ErrorCalculo extends RuntimeException {
    /* JADX WARN: 'super' call moved to the top of the method (can break code semantics) */
    public ErrorCalculo(String mensaje) {
        super(mensaje);
        Intrinsics.checkNotNullParameter(mensaje, "mensaje");
    }
}
