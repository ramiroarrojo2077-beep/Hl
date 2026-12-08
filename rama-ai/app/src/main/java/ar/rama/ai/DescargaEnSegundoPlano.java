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
    }

    public final File getCarpeta() {
        return this.contexto.getExternalFilesDir(CARPETA);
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

    final long idDe(Edicion edicion) {
        return this.preferencias.getLong(edicion.getId(), -1L);
    }

    public final boolean encolar(Edicion edicion, String url) {
        Intrinsics.checkNotNullParameter(edicion, "edicion");
        Intrinsics.checkNotNullParameter(url, "url");
        DownloadManager downloadManager = this.gestor;
        if (downloadManager == null) {
            return false;
        }
        cancelar(edicion);
        archivoDe(edicion).delete();
        try {
            this.preferencias.edit().putLong(edicion.getId(), downloadManager.enqueue(new DownloadManager.Request(Uri.parse(url)).setTitle("Rama AI · " + edicion.getNombre()).setDescription("Descargando el modelo Rama (" + edicion.getParametros() + ')').setNotificationVisibility(1).setDestinationInExternalFilesDir(this.contexto, CARPETA, edicion.getArchivoLocal()).setAllowedOverMetered(true).setAllowedOverRoaming(true).addRequestHeader("User-Agent", "RamaAI/4.1"))).apply();
            return true;
        } catch (Exception unused) {
            return false;
        }
    }

    public final void cancelar(Edicion edicion) {
        Intrinsics.checkNotNullParameter(edicion, "edicion");
        long jIdDe = idDe(edicion);
        if (jIdDe >= 0) {
            try {
                DownloadManager downloadManager = this.gestor;
                if (downloadManager != null) {
                    downloadManager.remove(jIdDe);
                }
            } catch (Exception unused) {
            }
            this.preferencias.edit().remove(edicion.getId()).apply();
        }
    }

    public final EstadoDescarga estado(Edicion edicion) {
        Cursor cursorQuery;
        EstadoDescarga enCurso;
        Intrinsics.checkNotNullParameter(edicion, "edicion");
        File fileArchivoDe = archivoDe(edicion);
        long jIdDe = idDe(edicion);
        if (jIdDe < 0) {
            return (!fileArchivoDe.exists() || fileArchivoDe.length() <= 0) ? EstadoDescarga.Ninguna.INSTANCE : new EstadoDescarga.Terminada(fileArchivoDe);
        }
        DownloadManager downloadManager = this.gestor;
        if (downloadManager == null) {
            return EstadoDescarga.Ninguna.INSTANCE;
        }
        try {
            cursorQuery = downloadManager.query(new DownloadManager.Query().setFilterById(jIdDe));
        } catch (Exception unused) {
            cursorQuery = null;
        }
        if (cursorQuery == null) {
            return EstadoDescarga.Ninguna.INSTANCE;
        }
        Cursor cursor = cursorQuery;
        try {
            Cursor cursor2 = cursor;
            if (!cursor2.moveToFirst()) {
                this.preferencias.edit().remove(edicion.getId()).apply();
                EstadoDescarga terminada = fileArchivoDe.exists() ? new EstadoDescarga.Terminada(fileArchivoDe) : EstadoDescarga.Ninguna.INSTANCE;
                CloseableKt.closeFinally(cursor, null);
                return terminada;
            }
            int i = cursor2.getInt(cursor2.getColumnIndexOrThrow("status"));
            long j = cursor2.getLong(cursor2.getColumnIndexOrThrow("bytes_so_far"));
            long j2 = cursor2.getLong(cursor2.getColumnIndexOrThrow("total_size"));
            int i2 = cursor2.getInt(cursor2.getColumnIndexOrThrow("reason"));
            if (i == 4) {
                enCurso = new EstadoDescarga.EnCurso(j, j2, true);
            } else if (i == 8) {
                this.preferencias.edit().remove(edicion.getId()).apply();
                enCurso = new EstadoDescarga.Terminada(fileArchivoDe);
            } else if (i == 16) {
                this.preferencias.edit().remove(edicion.getId()).apply();
                enCurso = new EstadoDescarga.Fallo(INSTANCE.explicar(i2));
            } else {
                enCurso = new EstadoDescarga.EnCurso(j, j2, false);
            }
            CloseableKt.closeFinally(cursor, null);
            return enCurso;
        } finally {
        }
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
                    if (KtCompat.endsWith$default(name, ".gguf", false, 2, (Object) null) && !setPlus.contains(file.getName())) {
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
