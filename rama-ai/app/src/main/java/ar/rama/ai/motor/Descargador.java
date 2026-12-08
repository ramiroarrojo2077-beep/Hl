package ar.rama.ai.motor;

import ar.rama.ai.KtCompat;
import java.io.File;
import java.io.FileInputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.URLConnection;
import java.util.ArrayList;
import java.util.Iterator;
import java.util.List;
import kotlin.TuplesKt;
import kotlin.collections.CollectionsKt;
import kotlin.collections.IntIterator;
import kotlin.collections.MapsKt;
import kotlin.io.CloseableKt;
import kotlin.jvm.internal.Intrinsics;
import kotlin.ranges.IntRange;
import kotlin.ranges.RangesKt;
import kotlin.text.Charsets;
import kotlin.text.Regex;
import kotlin.text.RegexOption;
import kotlin.text.StringsKt;
import org.json.JSONArray;
import org.json.JSONObject;
public final class Descargador {
    public static final Descargador INSTANCE = new Descargador();

    Descargador() {
    }
    public static final /* data */ class Resolucion {
        final List<String> intentos;
        final String url;

        /* JADX WARN: Multi-variable type inference failed */
        public static /* synthetic */ Resolucion copy$default(Resolucion resolucion, String str, List list, int i, Object obj) {
            if ((i & 1) != 0) {
                str = resolucion.url;
            }
            if ((i & 2) != 0) {
                list = resolucion.intentos;
            }
            return resolucion.copy(str, list);
        }

        public final String component1() {
            return this.url;
        }

        public final List<String> component2() {
            return this.intentos;
        }

        public final Resolucion copy(String url, List<String> intentos) {
            Intrinsics.checkNotNullParameter(intentos, "intentos");
            return new Resolucion(url, intentos);
        }

        public boolean equals(Object other) {
            if (this == other) {
                return true;
            }
            if (!(other instanceof Resolucion)) {
                return false;
            }
            Resolucion resolucion = (Resolucion) other;
            return Intrinsics.areEqual(this.url, resolucion.url) && Intrinsics.areEqual(this.intentos, resolucion.intentos);
        }

        public int hashCode() {
            String str = this.url;
            return ((str == null ? 0 : str.hashCode()) * 31) + this.intentos.hashCode();
        }

        public String toString() {
            return "Resolucion(url=" + this.url + ", intentos=" + this.intentos + ')';
        }

        public Resolucion(String str, List<String> intentos) {
            Intrinsics.checkNotNullParameter(intentos, "intentos");
            this.url = str;
            this.intentos = intentos;
        }

        public final List<String> getIntentos() {
            return this.intentos;
        }

        public final String getUrl() {
            return this.url;
        }
    }

    public final String urlDeArchivo(String repositorio, String archivo) {
        Intrinsics.checkNotNullParameter(repositorio, "repositorio");
        Intrinsics.checkNotNullParameter(archivo, "archivo");
        return "https://huggingface.co/" + repositorio + "/resolve/main/" + archivo + "?download=true";
    }

    public final Resolucion resolver(Edicion edicion) {
        Intrinsics.checkNotNullParameter(edicion, "edicion");
        ArrayList arrayList = new ArrayList();
        for (Fuente fuente : edicion.getFuentes()) {
            String strUrlDeArchivo = urlDeArchivo(fuente.getRepositorio(), fuente.getArchivo());
            if (existe(strUrlDeArchivo)) {
                return new Resolucion(strUrlDeArchivo, arrayList);
            }
            arrayList.add(fuente.getRepositorio() + '/' + fuente.getArchivo() + ": no respondió");
        }
        for (Fuente fuente2 : edicion.getFuentes()) {
            String strBuscarEnRepositorio = buscarEnRepositorio(fuente2.getRepositorio(), edicion.getCuantizaciones());
            if (strBuscarEnRepositorio != null) {
                return new Resolucion(strBuscarEnRepositorio, arrayList);
            }
            arrayList.add(fuente2.getRepositorio() + ": sin un .gguf utilizable");
        }
        return new Resolucion(null, arrayList);
    }

    public final String enlaceManual(Edicion edicion) {
        Intrinsics.checkNotNullParameter(edicion, "edicion");
        Fuente fuente = (Fuente) CollectionsKt.first((List) edicion.getFuentes());
        return urlDeArchivo(fuente.getRepositorio(), fuente.getArchivo());
    }

    public final boolean existe(String url) {
        HttpURLConnection conexion = null;
        try {
            conexion = (HttpURLConnection) new URL(url).openConnection();
            conexion.setRequestMethod("HEAD");
            conexion.setConnectTimeout(15000);
            conexion.setReadTimeout(15000);
            conexion.setInstanceFollowRedirects(true);
            conexion.setRequestProperty("User-Agent", "RamaAI/4.1");
            int codigo = conexion.getResponseCode();
            return 200 <= codigo && codigo < 300;
        } catch (Exception e) {
            return false;
        } finally {
            if (conexion != null) {
                conexion.disconnect();
            }
        }
    }

    /* JADX WARN: Multi-variable type inference failed */
    public static /* synthetic */ String buscarEnRepositorio$default(Descargador descargador, String str, List list, int i, Object obj) {
        if ((i & 2) != 0) {
            list = CollectionsKt.listOf("Q4_K_M");
        }
        return descargador.buscarEnRepositorio(str, list);
    }

    public final String buscarEnRepositorio(String repositorio, List<String> preferidas) {
        Intrinsics.checkNotNullParameter(repositorio, "repositorio");
        Intrinsics.checkNotNullParameter(preferidas, "preferidas");
        String str = Red.get$default(Red.INSTANCE, "https://huggingface.co/api/models/" + repositorio, 0, 15000, MapsKt.mapOf(TuplesKt.to("User-Agent", "RamaAI/4.1")), 2, null);
        if (str == null) {
            return null;
        }
        try {
            JSONArray jSONArrayOptJSONArray = new JSONObject(str).optJSONArray("siblings");
            if (jSONArrayOptJSONArray == null) {
                return null;
            }
            IntRange intRangeUntil = RangesKt.until(0, jSONArrayOptJSONArray.length());
            ArrayList arrayList = new ArrayList();
            Iterator<Integer> it = intRangeUntil.iterator();
            while (it.hasNext()) {
                JSONObject jSONObjectOptJSONObject = jSONArrayOptJSONArray.optJSONObject(((IntIterator) it).nextInt());
                String strOptString = jSONObjectOptJSONObject != null ? jSONObjectOptJSONObject.optString("rfilename") : null;
                if (strOptString != null) {
                    arrayList.add(strOptString);
                }
            }
            ArrayList arrayList2 = new ArrayList();
            for (Object obj : arrayList) {
                String str2 = (String) obj;
                if (StringsKt.endsWith(str2, ".gguf", true) && !KtCompat.contains$default((CharSequence) str2, (CharSequence) "-of-", false, 2, (Object) null) && !StringsKt.contains((CharSequence) str2, (CharSequence) "mmproj", true)) {
                    arrayList2.add(obj);
                }
            }
            String strElegirArchivo = elegirArchivo(arrayList2, preferidas);
            if (strElegirArchivo == null) {
                return null;
            }
            return urlDeArchivo(repositorio, strElegirArchivo);
        } catch (Exception unused) {
            return null;
        }
    }

    static final String elegirArchivo$con(List<String> list, String str) {
        Object next;
        Iterator it = list.iterator();
        while (true) {
            if (!it.hasNext()) {
                next = null;
                break;
            }
            next = it.next();
            String str2 = (String) next;
            if (!StringsKt.contains((CharSequence) str2, (CharSequence) "UD-", true)) {
                if (new Regex("(^|[-_.])" + Regex.Companion.escape(str) + "([-_.]|$)", RegexOption.IGNORE_CASE).containsMatchIn(str2)) {
                    break;
                }
            }
        }
        return (String) next;
    }

    public final String elegirArchivo(List<String> nombres, List<String> preferidas) {
        Object obj;
        Object next;
        Intrinsics.checkNotNullParameter(nombres, "nombres");
        Intrinsics.checkNotNullParameter(preferidas, "preferidas");
        Iterator<String> it = preferidas.iterator();
        while (it.hasNext()) {
            String strElegirArchivo$con = elegirArchivo$con(nombres, it.next());
            if (strElegirArchivo$con != null) {
                return strElegirArchivo$con;
            }
        }
        String strElegirArchivo$con2 = elegirArchivo$con(nombres, "Q4_K_M");
        if (strElegirArchivo$con2 != null) {
            return strElegirArchivo$con2;
        }
        List<String> list = nombres;
        Iterator it2 = list.iterator();
        while (true) {
            obj = null;
            if (!it2.hasNext()) {
                next = null;
                break;
            }
            next = it2.next();
            String str = (String) next;
            if (StringsKt.contains((CharSequence) str, (CharSequence) "Q4", true) && !StringsKt.contains((CharSequence) str, (CharSequence) "UD-", true)) {
                break;
            }
        }
        String str2 = (String) next;
        if (str2 != null) {
            return str2;
        }
        Iterator it3 = list.iterator();
        while (true) {
            if (!it3.hasNext()) {
                break;
            }
            Object next2 = it3.next();
            if (StringsKt.contains((CharSequence) next2, (CharSequence) "Q5", true)) {
                obj = next2;
                break;
            }
        }
        String str3 = (String) obj;
        return str3 == null ? (String) CollectionsKt.firstOrNull((List) nombres) : str3;
    }

    /* JADX WARN: Removed duplicated region for block: B:9:0x002a  */
    /*
        Code decompiled incorrectly, please refer to instructions dump.
    */
    public final boolean esGguf(File archivo) {
        Intrinsics.checkNotNullParameter(archivo, "archivo");
        try (FileInputStream entrada = new FileInputStream(archivo)) {
            byte[] cabecera = new byte[4];
            return entrada.read(cabecera) == 4 && "GGUF".equals(new String(cabecera, Charsets.US_ASCII));
        } catch (Exception e) {
            return false;
        }
    }
}
