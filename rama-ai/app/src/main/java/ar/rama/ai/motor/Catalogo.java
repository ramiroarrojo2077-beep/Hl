package ar.rama.ai.motor;

import java.util.Collection;
import java.util.Iterator;
import java.util.List;
import kotlin.collections.CollectionsKt;
import kotlin.jvm.internal.Intrinsics;
public final class Catalogo {
    public static final String BASE = "Qwen3";
    static final Edicion COMPLETA;
    static final Edicion CODE;
    static final List<Edicion> EDICIONES;
    public static final Catalogo INSTANCE;
    public static final String LICENCIA = "Apache 2.0";
    static final Edicion LIVIANA;
    static final Edicion ULTRA;
    static final Variante ULTRA_COMPACTA;
    static final Variante ULTRA_EQUILIBRADA;

    Catalogo() {
    }

    static {
        Catalogo catalogo = new Catalogo();
        INSTANCE = catalogo;
        Edicion edicion = new Edicion("rama-liviana", "RAMA LIVIANO", "1.7 B", 1107409472L, 4, "Rápida y liviana: anda bien en casi cualquier teléfono y razona sorprendentemente bien para su tamaño.", catalogo.qwen3("1.7B", false), "Q4_K_M", 57344L, null, null, 1536, null);
        LIVIANA = edicion;
        Edicion edicion2 = new Edicion("rama-completa", "RAMA EQUILIBRADO", "4 B", 2497280256L, 6, "Más conocimiento y mucho mejor razonamiento: se equivoca bastante menos. Pide un teléfono con 6 GB de RAM o más.", catalogo.qwen3("4B", true), "Q4_K_M", 73728L, null, null, 1536, null);
        COMPLETA = edicion2;
        Variante variante = new Variante("compacta", "Compacta", "La que menos RAM usa. Pierde un poco de precisión, pero en general sigue rindiendo más que RAMA EQUILIBRADO.", "IQ3_M", CollectionsKt.listOf(new String[]{"Q3_K_M", "IQ4_XS", "Q4_K_M"}), 3900000000L, CollectionsKt.listOf(new Fuente[]{new Fuente("bartowski/Qwen_Qwen3-8B-GGUF", "Qwen_Qwen3-8B-IQ3_M.gguf"), new Fuente("unsloth/Qwen3-8B-GGUF", "Qwen3-8B-Q3_K_M.gguf"), new Fuente("bartowski/Qwen_Qwen3-8B-GGUF", "Qwen_Qwen3-8B-Q3_K_M.gguf"), new Fuente("unsloth/Qwen3-8B-GGUF", "Qwen3-8B-IQ4_XS.gguf")}));
        ULTRA_COMPACTA = variante;
        Variante variante2 = new Variante("equilibrada", "Equilibrada", "Casi toda la precisión del modelo, con 700 MB más de RAM que la Compacta.", "IQ4_XS", CollectionsKt.listOf(new String[]{"Q4_K_S", "Q4_K_M"}), 4560000000L, CollectionsKt.listOf(new Fuente[]{new Fuente("unsloth/Qwen3-8B-GGUF", "Qwen3-8B-IQ4_XS.gguf"), new Fuente("bartowski/Qwen_Qwen3-8B-GGUF", "Qwen_Qwen3-8B-IQ4_XS.gguf"), new Fuente("Qwen/Qwen3-8B-GGUF", "Qwen3-8B-Q4_K_M.gguf")}));
        ULTRA_EQUILIBRADA = variante2;
        Edicion edicion3 = new Edicion("rama-ultra", "RAMA ULTRA", "8 B", variante.getBytesAproximados(), 10, "La más potente que puede correr un teléfono: el doble de parámetros que RAMA EQUILIBRADO, más conocimiento y el mejor razonamiento. Optimizada para la RAM: pesos de 3 o 4 bits y un contexto que se ajusta a la memoria libre. Es más lenta.", variante.getFuentes(), variante.getCuantizacion(), 73728L, variante.getAlternativas(), CollectionsKt.listOf(new Variante[]{variante, variante2}));
        ULTRA = edicion3;
        // RAMA CODE: Qwen2.5-Coder-3B-Instruct (Apache 2.0), especializado en programación. ChatML sin <think>.
        // KV por token: 36 capas × 2 cabezas KV × 128 × 2 (K y V) = 18432 elementos.
        Edicion edicion4 = new Edicion("rama-code", "RAMA CODE", "3 B", 1929903360L, 4, "Especializada en programación: escribe, explica y corrige código en muchos lenguajes. Para charla general conviene RAMA EQUILIBRADO.", CollectionsKt.listOf(new Fuente[]{new Fuente("bartowski/Qwen2.5-Coder-3B-Instruct-GGUF", "Qwen2.5-Coder-3B-Instruct-Q4_K_M.gguf"), new Fuente("unsloth/Qwen2.5-Coder-3B-Instruct-GGUF", "Qwen2.5-Coder-3B-Instruct-Q4_K_M.gguf"), new Fuente("Qwen/Qwen2.5-Coder-3B-Instruct-GGUF", "qwen2.5-coder-3b-instruct-q4_k_m.gguf")}), "Q4_K_M", 18432L, CollectionsKt.emptyList(), CollectionsKt.emptyList());
        CODE = edicion4;
        EDICIONES = CollectionsKt.listOf(new Edicion[]{edicion, edicion2, edicion3, edicion4});
    }

    public final Edicion getLIVIANA() {
        return LIVIANA;
    }

    public final Edicion getCOMPLETA() {
        return COMPLETA;
    }

    public final Variante getULTRA_COMPACTA() {
        return ULTRA_COMPACTA;
    }

    public final Variante getULTRA_EQUILIBRADA() {
        return ULTRA_EQUILIBRADA;
    }

    public final Edicion getULTRA() {
        return ULTRA;
    }

    public final Variante varianteRecomendada(Edicion edicion, int ramGb) {
        Intrinsics.checkNotNullParameter(edicion, "edicion");
        if (edicion.getVariantes().isEmpty()) {
            return null;
        }
        if (Intrinsics.areEqual(edicion.getId(), ULTRA.getId())) {
            return ramGb >= 16 ? ULTRA_EQUILIBRADA : ULTRA_COMPACTA;
        }
        return (Variante) CollectionsKt.first((List) edicion.getVariantes());
    }

    public final Edicion getCODE() {
        return CODE;
    }

    public final List<Edicion> getEDICIONES() {
        return EDICIONES;
    }

    public final Edicion recomendada(int ramGb) {
        Edicion edicion = ULTRA;
        if (ramGb >= edicion.getRamRecomendadaGb()) {
            return edicion;
        }
        Edicion edicion2 = COMPLETA;
        return ramGb >= edicion2.getRamRecomendadaGb() ? edicion2 : LIVIANA;
    }

    public final Edicion porId(String id) {
        Object next;
        Iterator it = EDICIONES.iterator();
        while (true) {
            if (!it.hasNext()) {
                next = null;
                break;
            }
            next = it.next();
            if (Intrinsics.areEqual(((Edicion) next).getId(), id)) {
                break;
            }
        }
        return (Edicion) next;
    }

    public final Edicion deArchivo(String nombre) {
        Object next;
        Intrinsics.checkNotNullParameter(nombre, "nombre");
        Iterator it = EDICIONES.iterator();
        while (true) {
            if (!it.hasNext()) {
                next = null;
                break;
            }
            next = it.next();
            if (Intrinsics.areEqual(((Edicion) next).getArchivoLocal(), nombre)) {
                break;
            }
        }
        return (Edicion) next;
    }

    final List<Fuente> qwen3(String tamanio, boolean primeroOficial) {
        String str = "Qwen3-" + tamanio + "-Q4_K_M.gguf";
        Fuente fuente = new Fuente("Qwen/Qwen3-" + tamanio + "-GGUF", str);
        List listListOf = CollectionsKt.listOf(new Fuente[]{new Fuente("unsloth/Qwen3-" + tamanio + "-GGUF", str), new Fuente("bartowski/Qwen_Qwen3-" + tamanio + "-GGUF", "Qwen_Qwen3-" + tamanio + "-Q4_K_M.gguf"), new Fuente("ggml-org/Qwen3-" + tamanio + "-GGUF", str)});
        // Qwen/Qwen3-1.7B-GGUF sólo publica Q8_0 (la Q4_K_M da 404): el repositorio oficial se usa sólo donde existe.
        return primeroOficial ? CollectionsKt.plus((Collection) CollectionsKt.listOf(fuente), (Iterable) listListOf) : listListOf;
    }
}
