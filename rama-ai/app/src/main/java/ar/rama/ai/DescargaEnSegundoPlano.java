package ar.rama.ai;

import android.app.DownloadManager;
import android.content.Context;
import android.content.SharedPreferences;
import android.database.Cursor;
import android.net.Uri;
import ar.rama.ai.EstadoDescarga;
import ar.rama.ai.motor.Catalogo;
import ar.rama.ai.motor.Edicion;
import ar.rama.ai.motor.Variante;
import java.io.File;
import java.io.IOException;
import java.util.ArrayList;
import java.util.Iterator;
import java.util.List;
import java.util.Set;
import kotlin.collections.CollectionsKt;
import kotlin.collections.SetsKt;
import kotlin.io.CloseableKt;
import kotlin.jvm.internal.DefaultConstructorMarker;
import kotlin.jvm.internal.Intrinsics;
import kotlin.text.StringsKt;
public final class DescargaEnSegundoPlano {
    public static final String CARPETA = "modelos";

    /* renamed from: Companion, reason: from kotlin metadata */
    public static final Companion INSTANCE = new Companion(null);
    final Context contexto;
    final DownloadManager gestor;
    final SharedPreferences preferencias;

    public DescargaEnSegundoPlano(Context contexto) {
        Intrinsics.checkNotNullParameter(contexto, "contexto");
        this.contexto = contexto;
        Object systemService = contexto.getSystemService("download");
        this.gestor = systemService instanceof DownloadManager ? (DownloadManager) systemService : null;
        this.preferencias = contexto.getSharedPreferences("descargas", 0);
        migrarDeDownloadManager();
    }

    /**
     * Descargas que la 4.1 había dejado en el DownloadManager del sistema: se quitan
     * de ahí y, si estaban a medias, lo ya bajado pasa a ".part" y se reanuda con el
     * gestor nuevo (así nunca se toma un archivo incompleto por terminado).
     */
    final void migrarDeDownloadManager() {
        if (this.gestor == null || this.preferencias.getAll().isEmpty()) {
            return;
        }
        for (Edicion edicion : Catalogo.INSTANCE.getEDICIONES()) {
            long id = this.preferencias.getLong(edicion.getId(), -1L);
            if (id < 0) {
                continue;
            }
            int estado = -1;
            try {
                Cursor c = this.gestor.query(new DownloadManager.Query().setFilterById(id));
                if (c != null) {
                    if (c.moveToFirst()) {
                        estado = c.getInt(c.getColumnIndexOrThrow("status"));
                    }
                    c.close();
                }
            } catch (Exception unused) {
            }
            this.preferencias.edit().remove(edicion.getId()).apply();
            if (estado == 8) {
                continue;  // terminada: el archivo queda como está
            }
            File archivo = archivoDe(edicion);
            File parte = new File(archivo.getPath() + ".part");
            try {
                this.gestor.remove(id);
            } catch (Exception unused2) {
            }
            if (estado == 1 || estado == 2 || estado == 4) {
                if (archivo.exists()) {
                    archivo.renameTo(parte);
                }
                ar.rama.ai.descargas.GestorDescargas.encolar(this.contexto, efectiva(edicion, 0), null);
            } else {
                archivo.delete();
            }
        }
    }

    public final File getCarpeta() {
        return ar.rama.ai.descargas.GestorDescargas.carpeta(this.contexto);
    }

    public final Variante variante(Edicion edicion, int ramGb) {
        Intrinsics.checkNotNullParameter(edicion, "edicion");
        Object obj = null;
        if (edicion.getVariantes().isEmpty()) {
            return null;
        }
        String string = this.preferencias.getString("variante-" + edicion.getId(), null);
        Iterator it = edicion.getVariantes().iterator();
        while (true) {
            if (!it.hasNext()) {
                break;
            }
            Object next = it.next();
            if (Intrinsics.areEqual(((Variante) next).getId(), string)) {
                obj = next;
                break;
            }
        }
        Variante variante = (Variante) obj;
        return variante == null ? Catalogo.INSTANCE.varianteRecomendada(edicion, ramGb) : variante;
    }

    public final void elegirVariante(Edicion edicion, Variante variante) {
        Intrinsics.checkNotNullParameter(edicion, "edicion");
        Intrinsics.checkNotNullParameter(variante, "variante");
        this.preferencias.edit().putString("variante-" + edicion.getId(), variante.getId()).apply();
    }

    public final Edicion efectiva(Edicion edicion, int ramGb) {
        Edicion edicionCon;
        Intrinsics.checkNotNullParameter(edicion, "edicion");
        Variante variante = variante(edicion, ramGb);
        return (variante == null || (edicionCon = edicion.con(variante)) == null) ? edicion : edicionCon;
    }

    public final File archivoDe(Edicion edicion) {
        Intrinsics.checkNotNullParameter(edicion, "edicion");
        File carpeta = getCarpeta();
        if (carpeta == null) {
            carpeta = new File(this.contexto.getFilesDir(), CARPETA);
        }
        return new File(carpeta, edicion.getArchivoLocal());
    }

    /*
     * Desde la 4.2 las descargas las hace GestorDescargas (reanudables, verificadas con
     * SHA-256, con cola, pausa y opción sólo Wi-Fi). Esta clase queda como fachada para
     * la pantalla Modelo, con la misma API que tenía sobre el DownloadManager.
     */
    public final boolean encolar(Edicion edicion, String url) {
        try {
            return ar.rama.ai.descargas.GestorDescargas.encolar(this.contexto, edicion, url);
        } catch (Exception unused) {
            return false;
        }
    }

    public final void cancelar(Edicion edicion) {
        ar.rama.ai.descargas.GestorDescargas.cancelar(this.contexto, edicion.getId());
    }

    public final EstadoDescarga estado(Edicion edicion) {
        File archivo = archivoDe(edicion);
        ar.rama.ai.descargas.Descarga d = ar.rama.ai.descargas.GestorDescargas.obtener(this.contexto, edicion.getId());
        if (d != null) {
            switch (d.getEstado()) {
                case EN_COLA:
                case DESCARGANDO:
                case VERIFICANDO:
                    return new EstadoDescarga.EnCurso(d.getBajados(), d.getTotal(), false);
                case PAUSADA:
                case ESPERANDO_RED:
                case ESPERANDO_WIFI:
                    return new EstadoDescarga.EnCurso(d.getBajados(), d.getTotal(), true);
                case ERROR:
                    if (!archivo.exists()) {
                        return new EstadoDescarga.Fallo(d.getError() != null ? d.getError() : "error desconocido");
                    }
                    break;
                default:
                    break;
            }
        }
        return (!archivo.exists() || archivo.length() <= 0) ? EstadoDescarga.Ninguna.INSTANCE : new EstadoDescarga.Terminada(archivo);
    }

    public final List<File> huerfanos() {
        File[] fileArrListFiles;
        List<Edicion> ediciones = Catalogo.INSTANCE.getEDICIONES();
        ArrayList arrayList = new ArrayList(CollectionsKt.collectionSizeOrDefault(ediciones, 10));
        Iterator it = ediciones.iterator();
        while (it.hasNext()) {
            arrayList.add(((Edicion) it.next()).getArchivoLocal());
        }
        Set setPlus = SetsKt.plus((Set<? extends String>) CollectionsKt.toSet(arrayList), "importado.gguf");
        File carpeta = getCarpeta();
        if (carpeta != null && (fileArrListFiles = carpeta.listFiles()) != null) {
            ArrayList arrayList2 = new ArrayList();
            for (File file : fileArrListFiles) {
                if (file.isFile()) {
                    String name = file.getName();
                    Intrinsics.checkNotNullExpressionValue(name, "getName(...)");
                    if (KtCompat.endsWith$default(name, ".gguf", false, 2, (Object) null) && !setPlus.contains(file.getName()) && !ar.rama.ai.vision.VisionRama.esArchivoDeVision(name)) {
                        arrayList2.add(file);
                    }
                }
            }
            List<File> listSortedWith = CollectionsKt.sortedWith(arrayList2, new DescargaEnSegundoPlano$huerfanos$$inlined$sortedByDescending$1());
            if (listSortedWith != null) {
                return listSortedWith;
            }
        }
        return CollectionsKt.emptyList();
    }
    public static final class Companion {
        public /* synthetic */ Companion(DefaultConstructorMarker defaultConstructorMarker) {
            this();
        }

        Companion() {
        }

        public final String explicar(int razon) {
            if (razon == 1006) {
                return "no hay espacio suficiente en el teléfono";
            }
            if (razon == 1007) {
                return "no encuentro dónde guardarlo";
            }
            if (razon == 1008) {
                return "se cortó y no se pudo reanudar";
            }
            if (razon == 1004) {
                return "se cortó la transferencia";
            }
            if (razon == 1005) {
                return "el enlace da demasiadas vueltas";
            }
            if (razon == 1001) {
                return "hubo un problema con el archivo";
            }
            if (razon == 1002) {
                return "el servidor respondió algo inesperado";
            }
            if (400 <= razon && razon < 600) {
                return "el servidor respondió " + razon;
            }
            return "error " + razon;
        }
    }
}
