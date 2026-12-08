package ar.rama.ai;

import java.io.File;
import kotlin.jvm.internal.DefaultConstructorMarker;
import kotlin.jvm.internal.Intrinsics;
public abstract class EstadoDescarga {
    public /* synthetic */ EstadoDescarga(DefaultConstructorMarker defaultConstructorMarker) {
        this();
    }
    public static final class Ninguna extends EstadoDescarga {
        public static final Ninguna INSTANCE = new Ninguna();

        Ninguna() {
            super(null);
        }
    }

    EstadoDescarga() {
    }
    public static final /* data */ class EnCurso extends EstadoDescarga {
        final long bajados;
        final boolean enPausa;
        final long totales;

        public static /* synthetic */ EnCurso copy$default(EnCurso enCurso, long j, long j2, boolean z, int i, Object obj) {
            if ((i & 1) != 0) {
                j = enCurso.bajados;
            }
            long j3 = j;
            if ((i & 2) != 0) {
                j2 = enCurso.totales;
            }
            long j4 = j2;
            if ((i & 4) != 0) {
                z = enCurso.enPausa;
            }
            return enCurso.copy(j3, j4, z);
        }

        public final long component1() {
            return this.bajados;
        }

        public final long component2() {
            return this.totales;
        }

        public final boolean component3() {
            return this.enPausa;
        }

        public final EnCurso copy(long bajados, long totales, boolean enPausa) {
            return new EnCurso(bajados, totales, enPausa);
        }

        public boolean equals(Object other) {
            if (this == other) {
                return true;
            }
            if (!(other instanceof EnCurso)) {
                return false;
            }
            EnCurso enCurso = (EnCurso) other;
            return this.bajados == enCurso.bajados && this.totales == enCurso.totales && this.enPausa == enCurso.enPausa;
        }

        public int hashCode() {
            return (((Long.hashCode(this.bajados) * 31) + Long.hashCode(this.totales)) * 31) + Boolean.hashCode(this.enPausa);
        }

        public String toString() {
            return "EnCurso(bajados=" + this.bajados + ", totales=" + this.totales + ", enPausa=" + this.enPausa + ')';
        }

        public EnCurso(long j, long j2, boolean z) {
            super(null);
            this.bajados = j;
            this.totales = j2;
            this.enPausa = z;
        }

        public final long getBajados() {
            return this.bajados;
        }

        public final boolean getEnPausa() {
            return this.enPausa;
        }

        public final long getTotales() {
            return this.totales;
        }

        public final float getFraccion() {
            long j = this.totales;
            if (j > 0) {
                return this.bajados / j;
            }
            return 0.0f;
        }
    }
    public static final /* data */ class Terminada extends EstadoDescarga {
        final File archivo;

        public static /* synthetic */ Terminada copy$default(Terminada terminada, File file, int i, Object obj) {
            if ((i & 1) != 0) {
                file = terminada.archivo;
            }
            return terminada.copy(file);
        }

        public final File component1() {
            return this.archivo;
        }

        public final Terminada copy(File archivo) {
            Intrinsics.checkNotNullParameter(archivo, "archivo");
            return new Terminada(archivo);
        }

        public boolean equals(Object other) {
            if (this == other) {
                return true;
            }
            return (other instanceof Terminada) && Intrinsics.areEqual(this.archivo, ((Terminada) other).archivo);
        }

        public int hashCode() {
            return this.archivo.hashCode();
        }

        public String toString() {
            return "Terminada(archivo=" + this.archivo + ')';
        }

        /* JADX WARN: 'super' call moved to the top of the method (can break code semantics) */
        public Terminada(File archivo) {
            super(null);
            Intrinsics.checkNotNullParameter(archivo, "archivo");
            this.archivo = archivo;
        }

        public final File getArchivo() {
            return this.archivo;
        }
    }
    public static final /* data */ class Fallo extends EstadoDescarga {
        final String motivo;

        public static /* synthetic */ Fallo copy$default(Fallo fallo, String str, int i, Object obj) {
            if ((i & 1) != 0) {
                str = fallo.motivo;
            }
            return fallo.copy(str);
        }

        public final String component1() {
            return this.motivo;
        }

        public final Fallo copy(String motivo) {
            Intrinsics.checkNotNullParameter(motivo, "motivo");
            return new Fallo(motivo);
        }

        public boolean equals(Object other) {
            if (this == other) {
                return true;
            }
            return (other instanceof Fallo) && Intrinsics.areEqual(this.motivo, ((Fallo) other).motivo);
        }

        public int hashCode() {
            return this.motivo.hashCode();
        }

        public String toString() {
            return "Fallo(motivo=" + this.motivo + ')';
        }

        /* JADX WARN: 'super' call moved to the top of the method (can break code semantics) */
        public Fallo(String motivo) {
            super(null);
            Intrinsics.checkNotNullParameter(motivo, "motivo");
            this.motivo = motivo;
        }

        public final String getMotivo() {
            return this.motivo;
        }
    }
}
