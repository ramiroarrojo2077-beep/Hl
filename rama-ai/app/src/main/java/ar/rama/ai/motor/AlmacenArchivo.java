package ar.rama.ai.motor;

import ar.rama.ai.KtCompat;
import java.io.File;
import kotlin.io.FilesKt;
import kotlin.jvm.internal.Intrinsics;
public final class AlmacenArchivo implements Almacen {
    final File archivo;

    public AlmacenArchivo(File archivo) {
        Intrinsics.checkNotNullParameter(archivo, "archivo");
        this.archivo = archivo;
    }

    @Override // ar.rama.ai.motor.Almacen
    public String leer() {
        try {
            if (this.archivo.exists()) {
                return KtCompat.readText$default(this.archivo, null, 1, null);
            }
            return null;
        } catch (Exception e) {
            return null;
        }
    }

    @Override // ar.rama.ai.motor.Almacen
    public void escribir(String contenido) {
        Intrinsics.checkNotNullParameter(contenido, "contenido");
        File parentFile = this.archivo.getParentFile();
        if (parentFile != null) {
            parentFile.mkdirs();
        }
        File temporal = new File(this.archivo.getParentFile(), this.archivo.getName() + ".tmp");
        KtCompat.writeText$default(temporal, contenido, null, 2, null);
        if (!temporal.renameTo(this.archivo)) {
            KtCompat.writeText$default(this.archivo, contenido, null, 2, null);
            temporal.delete();
        }
    }
}
