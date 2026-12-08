package ar.rama.ai;

import android.graphics.Canvas;
import android.graphics.ColorFilter;
import android.graphics.LinearGradient;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.Shader;
import android.graphics.drawable.Drawable;
import kotlin.Deprecated;
import kotlin.jvm.internal.DefaultConstructorMarker;
import kotlin.jvm.internal.Intrinsics;
public final class Icono extends Drawable {
    public static final float GRILLA = 24.0f;
    final int color;
    final int[] degradado;
    final float grosor;
    final Paint pincel;
    final boolean relleno;
    final Path ruta;

    @Override // android.graphics.drawable.Drawable
    @Deprecated(message = "Lo exige Drawable")
    public int getOpacity() {
        return -3;
    }

    public /* synthetic */ Icono(Path path, int i, float f, boolean z, int[] iArr, int i2, DefaultConstructorMarker defaultConstructorMarker) {
        this(path, i, (i2 & 4) != 0 ? 2.0f : f, (i2 & 8) != 0 ? false : z, (i2 & 16) != 0 ? null : iArr);
    }

    public Icono(Path ruta, int i, float f, boolean z, int[] iArr) {
        Intrinsics.checkNotNullParameter(ruta, "ruta");
        this.ruta = ruta;
        this.color = i;
        this.grosor = f;
        this.relleno = z;
        this.degradado = iArr;
        Paint paint = new Paint(1);
        paint.setColor(i);
        paint.setStyle(z ? Paint.Style.FILL : Paint.Style.STROKE);
        paint.setStrokeWidth(f);
        paint.setStrokeCap(Paint.Cap.ROUND);
        paint.setStrokeJoin(Paint.Join.ROUND);
        if (iArr != null) {
            paint.setShader(new LinearGradient(2.0f, 2.0f, 22.0f, 22.0f, iArr, (float[]) null, Shader.TileMode.CLAMP));
        }
        this.pincel = paint;
    }

    @Override // android.graphics.drawable.Drawable
    public void draw(Canvas lienzo) {
        Intrinsics.checkNotNullParameter(lienzo, "lienzo");
        float fMin = Math.min(getBounds().width(), getBounds().height());
        if (fMin <= 0.0f) {
            return;
        }
        lienzo.save();
        lienzo.translate(getBounds().left + ((getBounds().width() - fMin) / 2.0f), getBounds().top + ((getBounds().height() - fMin) / 2.0f));
        float f = fMin / 24.0f;
        lienzo.scale(f, f);
        lienzo.drawPath(this.ruta, this.pincel);
        lienzo.restore();
    }

    @Override // android.graphics.drawable.Drawable
    public void setAlpha(int alfa) {
        this.pincel.setAlpha(alfa);
    }

    @Override // android.graphics.drawable.Drawable
    public void setColorFilter(ColorFilter filtro) {
        this.pincel.setColorFilter(filtro);
    }
}
