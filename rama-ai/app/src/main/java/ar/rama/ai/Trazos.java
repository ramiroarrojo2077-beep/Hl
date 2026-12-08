package ar.rama.ai;

import android.graphics.Path;
import android.graphics.RectF;
import ar.rama.ai.motor.NivelPensar;
import java.util.Iterator;
import kotlin.NoWhenBranchMatchedException;
import kotlin.Pair;
import kotlin.TuplesKt;
import kotlin.Unit;
import kotlin.collections.CollectionsKt;
import kotlin.jvm.functions.Function1;
import kotlin.jvm.internal.Intrinsics;
public final class Trazos {
    public static final Trazos INSTANCE = new Trazos();
    public /* synthetic */ class WhenMappings {
        public static final /* synthetic */ int[] $EnumSwitchMapping$0;

        static {
            int[] iArr = new int[NivelPensar.values().length];
            try {
                iArr[NivelPensar.BAJO.ordinal()] = 1;
            } catch (NoSuchFieldError unused) {
            }
            try {
                iArr[NivelPensar.NORMAL.ordinal()] = 2;
            } catch (NoSuchFieldError unused2) {
            }
            try {
                iArr[NivelPensar.ALTO.ordinal()] = 3;
            } catch (NoSuchFieldError unused3) {
            }
            try {
                iArr[NivelPensar.MAX.ordinal()] = 4;
            } catch (NoSuchFieldError unused4) {
            }
            $EnumSwitchMapping$0 = iArr;
        }
    }

    Trazos() {
    }

    final Path p(Function1<? super Path, Unit> bloque) {
        Path path = new Path();
        bloque.invoke(path);
        return path;
    }

    final void circulo(Path path, float f, float f2, float f3) {
        path.addCircle(f, f2, f3, Path.Direction.CW);
    }

    final void linea(Path path, float f, float f2, float f3, float f4) {
        path.moveTo(f, f2);
        path.lineTo(f3, f4);
    }

    final void caja(Path path, float f, float f2, float f3, float f4, float f5) {
        path.addRoundRect(new RectF(f, f2, f3, f4), f5, f5, Path.Direction.CW);
    }

    public final Path rama() {
        return p(new Trazos$$ExternalSyntheticLambda30());
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit rama$lambda$0(Path p) {
        Intrinsics.checkNotNullParameter(p, "$this$p");
        Trazos trazos = INSTANCE;
        trazos.linea(p, 12.0f, 21.0f, 12.0f, 8.5f);
        trazos.linea(p, 12.0f, 15.0f, 7.0f, 11.0f);
        trazos.linea(p, 12.0f, 12.5f, 17.0f, 8.5f);
        return Unit.INSTANCE;
    }

    public final Path ramaBrotes() {
        return p(new Trazos$$ExternalSyntheticLambda1());
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit ramaBrotes$lambda$1(Path p) {
        Intrinsics.checkNotNullParameter(p, "$this$p");
        Trazos trazos = INSTANCE;
        trazos.circulo(p, 12.0f, 6.5f, 2.4f);
        trazos.circulo(p, 6.0f, 10.2f, 2.1f);
        trazos.circulo(p, 18.0f, 7.7f, 2.1f);
        return Unit.INSTANCE;
    }

    public final Path menu() {
        return p(new Trazos$$ExternalSyntheticLambda21());
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit menu$lambda$2(Path p) {
        Intrinsics.checkNotNullParameter(p, "$this$p");
        Trazos trazos = INSTANCE;
        trazos.linea(p, 4.0f, 7.0f, 20.0f, 7.0f);
        trazos.linea(p, 4.0f, 12.0f, 16.0f, 12.0f);
        trazos.linea(p, 4.0f, 17.0f, 12.0f, 17.0f);
        return Unit.INSTANCE;
    }

    public final Path chats() {
        return p(new Trazos$$ExternalSyntheticLambda16());
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit chats$lambda$3(Path p) {
        Intrinsics.checkNotNullParameter(p, "$this$p");
        p.moveTo(20.0f, 11.5f);
        p.cubicTo(20.0f, 15.6f, 16.4f, 19.0f, 12.0f, 19.0f);
        p.cubicTo(10.8f, 19.0f, 9.7f, 18.8f, 8.7f, 18.4f);
        p.lineTo(4.0f, 20.0f);
        p.lineTo(5.3f, 16.2f);
        p.cubicTo(4.5f, 14.8f, 4.0f, 13.2f, 4.0f, 11.5f);
        p.cubicTo(4.0f, 7.4f, 7.6f, 4.0f, 12.0f, 4.0f);
        p.cubicTo(16.4f, 4.0f, 20.0f, 7.4f, 20.0f, 11.5f);
        p.close();
        return Unit.INSTANCE;
    }

    public final Path mas() {
        return p(new Trazos$$ExternalSyntheticLambda3());
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit mas$lambda$4(Path p) {
        Intrinsics.checkNotNullParameter(p, "$this$p");
        Trazos trazos = INSTANCE;
        trazos.linea(p, 12.0f, 5.0f, 12.0f, 19.0f);
        trazos.linea(p, 5.0f, 12.0f, 19.0f, 12.0f);
        return Unit.INSTANCE;
    }

    public final Path enviar() {
        return p(new Trazos$$ExternalSyntheticLambda18());
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit enviar$lambda$5(Path p) {
        Intrinsics.checkNotNullParameter(p, "$this$p");
        INSTANCE.linea(p, 12.0f, 19.0f, 12.0f, 5.5f);
        p.moveTo(6.0f, 11.0f);
        p.lineTo(12.0f, 5.0f);
        p.lineTo(18.0f, 11.0f);
        return Unit.INSTANCE;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit detener$lambda$6(Path p) {
        Intrinsics.checkNotNullParameter(p, "$this$p");
        INSTANCE.caja(p, 6.5f, 6.5f, 17.5f, 17.5f, 2.5f);
        return Unit.INSTANCE;
    }

    public final Path detener() {
        return p(new Trazos$$ExternalSyntheticLambda24());
    }

    public final Path cerrar() {
        return p(new Trazos$$ExternalSyntheticLambda0());
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit cerrar$lambda$7(Path p) {
        Intrinsics.checkNotNullParameter(p, "$this$p");
        Trazos trazos = INSTANCE;
        trazos.linea(p, 6.0f, 6.0f, 18.0f, 18.0f);
        trazos.linea(p, 18.0f, 6.0f, 6.0f, 18.0f);
        return Unit.INSTANCE;
    }

    public final Path atras() {
        return p(new Trazos$$ExternalSyntheticLambda22());
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit atras$lambda$8(Path p) {
        Intrinsics.checkNotNullParameter(p, "$this$p");
        p.moveTo(14.5f, 5.5f);
        p.lineTo(8.0f, 12.0f);
        p.lineTo(14.5f, 18.5f);
        return Unit.INSTANCE;
    }

    public final Path globo() {
        return p(new Trazos$$ExternalSyntheticLambda12());
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit globo$lambda$9(Path p) {
        Intrinsics.checkNotNullParameter(p, "$this$p");
        Trazos trazos = INSTANCE;
        trazos.circulo(p, 12.0f, 12.0f, 8.5f);
        trazos.linea(p, 3.5f, 12.0f, 20.5f, 12.0f);
        p.moveTo(12.0f, 3.5f);
        p.cubicTo(14.6f, 6.0f, 15.6f, 9.0f, 15.6f, 12.0f);
        p.cubicTo(15.6f, 15.0f, 14.6f, 18.0f, 12.0f, 20.5f);
        p.cubicTo(9.4f, 18.0f, 8.4f, 15.0f, 8.4f, 12.0f);
        p.cubicTo(8.4f, 9.0f, 9.4f, 6.0f, 12.0f, 3.5f);
        return Unit.INSTANCE;
    }

    public final Path destello() {
        return p(new Trazos$$ExternalSyntheticLambda14());
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit destello$lambda$10(Path p) {
        Intrinsics.checkNotNullParameter(p, "$this$p");
        p.moveTo(12.0f, 2.5f);
        p.cubicTo(12.8f, 7.6f, 14.4f, 9.2f, 21.5f, 12.0f);
        p.cubicTo(14.4f, 14.8f, 12.8f, 16.4f, 12.0f, 21.5f);
        p.cubicTo(11.2f, 16.4f, 9.6f, 14.8f, 2.5f, 12.0f);
        p.cubicTo(9.6f, 9.2f, 11.2f, 7.6f, 12.0f, 2.5f);
        p.close();
        return Unit.INSTANCE;
    }

    public final Path rayo() {
        return p(new Trazos$$ExternalSyntheticLambda7());
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit rayo$lambda$11(Path p) {
        Intrinsics.checkNotNullParameter(p, "$this$p");
        p.moveTo(13.5f, 2.5f);
        p.lineTo(5.0f, 13.5f);
        p.lineTo(11.0f, 13.5f);
        p.lineTo(10.0f, 21.5f);
        p.lineTo(19.0f, 10.0f);
        p.lineTo(13.0f, 10.0f);
        p.close();
        return Unit.INSTANCE;
    }

    public final Path lamparita() {
        return p(new Trazos$$ExternalSyntheticLambda26());
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit lamparita$lambda$12(Path p) {
        Intrinsics.checkNotNullParameter(p, "$this$p");
        p.moveTo(9.0f, 17.0f);
        p.lineTo(9.0f, 15.2f);
        p.cubicTo(7.0f, 13.9f, 5.8f, 11.9f, 5.8f, 9.6f);
        p.cubicTo(5.8f, 6.1f, 8.6f, 3.3f, 12.0f, 3.3f);
        p.cubicTo(15.4f, 3.3f, 18.2f, 6.1f, 18.2f, 9.6f);
        p.cubicTo(18.2f, 11.9f, 17.0f, 13.9f, 15.0f, 15.2f);
        p.lineTo(15.0f, 17.0f);
        p.close();
        INSTANCE.linea(p, 9.5f, 20.5f, 14.5f, 20.5f);
        return Unit.INSTANCE;
    }

    public final Path fuego() {
        return p(new Trazos$$ExternalSyntheticLambda6());
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit fuego$lambda$13(Path p) {
        Intrinsics.checkNotNullParameter(p, "$this$p");
        p.moveTo(12.0f, 2.5f);
        p.cubicTo(13.0f, 6.0f, 17.5f, 8.2f, 17.5f, 13.8f);
        p.cubicTo(17.5f, 18.2f, 15.0f, 21.5f, 12.0f, 21.5f);
        p.cubicTo(9.0f, 21.5f, 6.5f, 18.6f, 6.5f, 15.2f);
        p.cubicTo(6.5f, 12.4f, 8.0f, 11.0f, 9.0f, 9.5f);
        p.cubicTo(9.4f, 11.2f, 10.2f, 12.3f, 11.2f, 12.6f);
        p.cubicTo(10.6f, 9.4f, 11.0f, 5.8f, 12.0f, 2.5f);
        p.close();
        return Unit.INSTANCE;
    }

    public final Path chevron() {
        return p(new Trazos$$ExternalSyntheticLambda2());
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit chevron$lambda$14(Path p) {
        Intrinsics.checkNotNullParameter(p, "$this$p");
        p.moveTo(6.0f, 9.5f);
        p.lineTo(12.0f, 15.5f);
        p.lineTo(18.0f, 9.5f);
        return Unit.INSTANCE;
    }

    public final Path papelera() {
        return p(new Trazos$$ExternalSyntheticLambda23());
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit papelera$lambda$15(Path p) {
        Intrinsics.checkNotNullParameter(p, "$this$p");
        Trazos trazos = INSTANCE;
        trazos.linea(p, 4.5f, 7.0f, 19.5f, 7.0f);
        p.moveTo(9.0f, 7.0f);
        p.lineTo(9.8f, 4.5f);
        p.lineTo(14.2f, 4.5f);
        p.lineTo(15.0f, 7.0f);
        p.moveTo(6.5f, 7.0f);
        p.lineTo(7.4f, 19.0f);
        p.cubicTo(7.5f, 19.9f, 8.1f, 20.5f, 9.0f, 20.5f);
        p.lineTo(15.0f, 20.5f);
        p.cubicTo(15.9f, 20.5f, 16.5f, 19.9f, 16.6f, 19.0f);
        p.lineTo(17.5f, 7.0f);
        trazos.linea(p, 10.2f, 10.5f, 10.4f, 17.0f);
        trazos.linea(p, 13.8f, 10.5f, 13.6f, 17.0f);
        return Unit.INSTANCE;
    }

    public final Path lapiz() {
        return p(new Trazos$$ExternalSyntheticLambda27());
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit lapiz$lambda$16(Path p) {
        Intrinsics.checkNotNullParameter(p, "$this$p");
        p.moveTo(4.5f, 19.5f);
        p.lineTo(5.3f, 15.6f);
        p.lineTo(15.8f, 5.1f);
        p.cubicTo(16.6f, 4.3f, 17.9f, 4.3f, 18.7f, 5.1f);
        p.lineTo(18.9f, 5.3f);
        p.cubicTo(19.7f, 6.1f, 19.7f, 7.4f, 18.9f, 8.2f);
        p.lineTo(8.4f, 18.7f);
        p.close();
        INSTANCE.linea(p, 14.0f, 7.0f, 17.0f, 10.0f);
        return Unit.INSTANCE;
    }

    public final Path copiar() {
        return p(new Trazos$$ExternalSyntheticLambda28());
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit copiar$lambda$17(Path p) {
        Intrinsics.checkNotNullParameter(p, "$this$p");
        INSTANCE.caja(p, 8.5f, 8.5f, 19.5f, 19.5f, 2.5f);
        p.moveTo(15.5f, 8.5f);
        p.lineTo(15.5f, 6.5f);
        p.cubicTo(15.5f, 5.4f, 14.6f, 4.5f, 13.5f, 4.5f);
        p.lineTo(6.5f, 4.5f);
        p.cubicTo(5.4f, 4.5f, 4.5f, 5.4f, 4.5f, 6.5f);
        p.lineTo(4.5f, 13.5f);
        p.cubicTo(4.5f, 14.6f, 5.4f, 15.5f, 6.5f, 15.5f);
        p.lineTo(8.5f, 15.5f);
        return Unit.INSTANCE;
    }

    public final Path visto() {
        return p(new Trazos$$ExternalSyntheticLambda5());
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit visto$lambda$18(Path p) {
        Intrinsics.checkNotNullParameter(p, "$this$p");
        p.moveTo(5.0f, 12.5f);
        p.lineTo(9.8f, 17.0f);
        p.lineTo(19.0f, 7.0f);
        return Unit.INSTANCE;
    }

    public final Path advertencia() {
        return p(new Trazos$$ExternalSyntheticLambda4());
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit advertencia$lambda$19(Path p) {
        Intrinsics.checkNotNullParameter(p, "$this$p");
        p.moveTo(12.0f, 4.0f);
        p.lineTo(21.0f, 19.5f);
        p.lineTo(3.0f, 19.5f);
        p.close();
        Trazos trazos = INSTANCE;
        trazos.linea(p, 12.0f, 10.0f, 12.0f, 14.0f);
        trazos.linea(p, 12.0f, 16.8f, 12.0f, 17.0f);
        return Unit.INSTANCE;
    }

    public final Path documento() {
        return p(new Trazos$$ExternalSyntheticLambda17());
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit documento$lambda$20(Path p) {
        Intrinsics.checkNotNullParameter(p, "$this$p");
        p.moveTo(14.0f, 3.5f);
        p.lineTo(7.0f, 3.5f);
        p.cubicTo(5.9f, 3.5f, 5.0f, 4.4f, 5.0f, 5.5f);
        p.lineTo(5.0f, 18.5f);
        p.cubicTo(5.0f, 19.6f, 5.9f, 20.5f, 7.0f, 20.5f);
        p.lineTo(17.0f, 20.5f);
        p.cubicTo(18.1f, 20.5f, 19.0f, 19.6f, 19.0f, 18.5f);
        p.lineTo(19.0f, 8.5f);
        p.close();
        p.moveTo(14.0f, 3.5f);
        p.lineTo(14.0f, 8.5f);
        p.lineTo(19.0f, 8.5f);
        Trazos trazos = INSTANCE;
        trazos.linea(p, 8.5f, 13.0f, 15.5f, 13.0f);
        trazos.linea(p, 8.5f, 16.5f, 13.0f, 16.5f);
        return Unit.INSTANCE;
    }

    public final Path chip() {
        return p(new Trazos$$ExternalSyntheticLambda25());
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit chip$lambda$21(Path p) {
        Intrinsics.checkNotNullParameter(p, "$this$p");
        Trazos trazos = INSTANCE;
        trazos.caja(p, 6.5f, 6.5f, 17.5f, 17.5f, 2.5f);
        trazos.caja(p, 9.5f, 9.5f, 14.5f, 14.5f, 1.0f);
        Float fValueOf = Float.valueOf(9.5f);
        Float fValueOf2 = Float.valueOf(12.0f);
        Float fValueOf3 = Float.valueOf(14.5f);
        Iterator it = CollectionsKt.listOf(new Float[]{fValueOf, fValueOf2, fValueOf3}).iterator();
        while (it.hasNext()) {
            float fFloatValue = ((Number) it.next()).floatValue();
            Trazos trazos2 = INSTANCE;
            trazos2.linea(p, fFloatValue, 3.5f, fFloatValue, 6.5f);
            trazos2.linea(p, fFloatValue, 17.5f, fFloatValue, 20.5f);
        }
        Iterator it2 = CollectionsKt.listOf(new Float[]{fValueOf, fValueOf2, fValueOf3}).iterator();
        while (it2.hasNext()) {
            float fFloatValue2 = ((Number) it2.next()).floatValue();
            Trazos trazos3 = INSTANCE;
            trazos3.linea(p, 3.5f, fFloatValue2, 6.5f, fFloatValue2);
            trazos3.linea(p, 17.5f, fFloatValue2, 20.5f, fFloatValue2);
        }
        return Unit.INSTANCE;
    }

    public final Path ajustes() {
        return p(new Trazos$$ExternalSyntheticLambda10());
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit ajustes$lambda$22(Path p) {
        Intrinsics.checkNotNullParameter(p, "$this$p");
        Trazos trazos = INSTANCE;
        trazos.linea(p, 4.0f, 7.0f, 20.0f, 7.0f);
        trazos.linea(p, 4.0f, 17.0f, 20.0f, 17.0f);
        trazos.circulo(p, 9.0f, 7.0f, 2.3f);
        trazos.circulo(p, 15.0f, 17.0f, 2.3f);
        return Unit.INSTANCE;
    }

    public final Path descargar() {
        return p(new Trazos$$ExternalSyntheticLambda9());
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit descargar$lambda$23(Path p) {
        Intrinsics.checkNotNullParameter(p, "$this$p");
        Trazos trazos = INSTANCE;
        trazos.linea(p, 12.0f, 4.0f, 12.0f, 15.0f);
        p.moveTo(7.0f, 10.5f);
        p.lineTo(12.0f, 15.5f);
        p.lineTo(17.0f, 10.5f);
        trazos.linea(p, 5.0f, 20.0f, 19.0f, 20.0f);
        return Unit.INSTANCE;
    }

    public final Path lupa() {
        return p(new Trazos$$ExternalSyntheticLambda13());
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit lupa$lambda$24(Path p) {
        Intrinsics.checkNotNullParameter(p, "$this$p");
        Trazos trazos = INSTANCE;
        trazos.circulo(p, 10.5f, 10.5f, 6.0f);
        trazos.linea(p, 15.0f, 15.0f, 20.0f, 20.0f);
        return Unit.INSTANCE;
    }

    public final Path libro() {
        return p(new Trazos$$ExternalSyntheticLambda29());
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit libro$lambda$25(Path p) {
        Intrinsics.checkNotNullParameter(p, "$this$p");
        p.moveTo(12.0f, 6.5f);
        p.cubicTo(10.0f, 5.0f, 7.0f, 4.5f, 4.0f, 5.0f);
        p.lineTo(4.0f, 18.5f);
        p.cubicTo(7.0f, 18.0f, 10.0f, 18.5f, 12.0f, 20.0f);
        p.cubicTo(14.0f, 18.5f, 17.0f, 18.0f, 20.0f, 18.5f);
        p.lineTo(20.0f, 5.0f);
        p.cubicTo(17.0f, 4.5f, 14.0f, 5.0f, 12.0f, 6.5f);
        p.close();
        INSTANCE.linea(p, 12.0f, 6.5f, 12.0f, 20.0f);
        return Unit.INSTANCE;
    }

    public final Path calculadora() {
        return p(new Trazos$$ExternalSyntheticLambda8());
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit calculadora$lambda$26(Path p) {
        Intrinsics.checkNotNullParameter(p, "$this$p");
        Trazos trazos = INSTANCE;
        trazos.caja(p, 5.5f, 3.5f, 18.5f, 20.5f, 2.5f);
        trazos.caja(p, 8.0f, 6.0f, 16.0f, 9.5f, 1.0f);
        Iterator it = CollectionsKt.listOf(new Float[]{Float.valueOf(13.0f), Float.valueOf(17.0f)}).iterator();
        while (it.hasNext()) {
            float fFloatValue = ((Number) it.next()).floatValue();
            Iterator it2 = CollectionsKt.listOf(new Float[]{Float.valueOf(9.0f), Float.valueOf(12.0f), Float.valueOf(15.0f)}).iterator();
            while (it2.hasNext()) {
                float fFloatValue2 = ((Number) it2.next()).floatValue();
                INSTANCE.linea(p, fFloatValue2, fFloatValue, fFloatValue2 + 0.01f, fFloatValue);
            }
        }
        return Unit.INSTANCE;
    }

    public final Path ojo() {
        return p(new Trazos$$ExternalSyntheticLambda19());
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit ojo$lambda$27(Path p) {
        Intrinsics.checkNotNullParameter(p, "$this$p");
        p.moveTo(2.5f, 12.0f);
        p.cubicTo(4.8f, 7.5f, 8.2f, 5.5f, 12.0f, 5.5f);
        p.cubicTo(15.8f, 5.5f, 19.2f, 7.5f, 21.5f, 12.0f);
        p.cubicTo(19.2f, 16.5f, 15.8f, 18.5f, 12.0f, 18.5f);
        p.cubicTo(8.2f, 18.5f, 4.8f, 16.5f, 2.5f, 12.0f);
        p.close();
        INSTANCE.circulo(p, 12.0f, 12.0f, 3.0f);
        return Unit.INSTANCE;
    }

    public final Path reloj() {
        return p(new Trazos$$ExternalSyntheticLambda20());
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit reloj$lambda$28(Path p) {
        Intrinsics.checkNotNullParameter(p, "$this$p");
        INSTANCE.circulo(p, 12.0f, 12.0f, 8.5f);
        p.moveTo(12.0f, 7.5f);
        p.lineTo(12.0f, 12.0f);
        p.lineTo(15.0f, 14.0f);
        return Unit.INSTANCE;
    }

    public final Path enlace() {
        return p(new Trazos$$ExternalSyntheticLambda15());
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit enlace$lambda$29(Path p) {
        Intrinsics.checkNotNullParameter(p, "$this$p");
        p.moveTo(10.0f, 14.0f);
        p.lineTo(14.0f, 10.0f);
        p.moveTo(11.0f, 7.0f);
        p.lineTo(12.5f, 5.5f);
        p.cubicTo(14.4f, 3.6f, 17.6f, 3.6f, 19.5f, 5.5f);
        p.cubicTo(21.4f, 7.4f, 21.4f, 10.6f, 19.5f, 12.5f);
        p.lineTo(17.0f, 15.0f);
        p.moveTo(13.0f, 17.0f);
        p.lineTo(11.5f, 18.5f);
        p.cubicTo(9.6f, 20.4f, 6.4f, 20.4f, 4.5f, 18.5f);
        p.cubicTo(2.6f, 16.6f, 2.6f, 13.4f, 4.5f, 11.5f);
        p.lineTo(7.0f, 9.0f);
        return Unit.INSTANCE;
    }

    public final Path archivo() {
        return p(new Trazos$$ExternalSyntheticLambda11());
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit archivo$lambda$30(Path p) {
        Intrinsics.checkNotNullParameter(p, "$this$p");
        p.moveTo(20.0f, 11.2f);
        p.lineTo(12.2f, 19.0f);
        p.cubicTo(10.2f, 21.0f, 7.0f, 21.0f, 5.0f, 19.0f);
        p.cubicTo(3.0f, 17.0f, 3.0f, 13.8f, 5.0f, 11.8f);
        p.lineTo(12.8f, 4.0f);
        p.cubicTo(14.1f, 2.7f, 16.3f, 2.7f, 17.6f, 4.0f);
        p.cubicTo(18.9f, 5.3f, 18.9f, 7.5f, 17.6f, 8.8f);
        p.lineTo(9.8f, 16.6f);
        p.cubicTo(9.1f, 17.3f, 8.0f, 17.3f, 7.4f, 16.6f);
        p.cubicTo(6.7f, 15.9f, 6.7f, 14.8f, 7.4f, 14.2f);
        p.lineTo(14.6f, 7.0f);
        return Unit.INSTANCE;
    }

    public final Pair<Path, Boolean> nivel(NivelPensar nivel) {
        Intrinsics.checkNotNullParameter(nivel, "nivel");
        int i = WhenMappings.$EnumSwitchMapping$0[nivel.ordinal()];
        if (i == 1) {
            return TuplesKt.to(rayo(), true);
        }
        if (i == 2) {
            return TuplesKt.to(destello(), true);
        }
        if (i == 3) {
            return TuplesKt.to(lamparita(), false);
        }
        if (i != 4) {
            throw new NoWhenBranchMatchedException();
        }
        return TuplesKt.to(fuego(), true);
    }
}
