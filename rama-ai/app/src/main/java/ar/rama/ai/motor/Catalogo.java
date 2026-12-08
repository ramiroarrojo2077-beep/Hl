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
    static final Variante CODE_LIVIANA;
    static final Variante CODE_COMPACTA;
    static final Variante CODE_EQUILIBRADA;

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
        // RAMA CODE: Mellum2.1-12B-A2.5B-Instruct de JetBrains (Apache 2.0), el mejor modelo de
        // programación que entra en un teléfono de 12 GB: MoE de 12 B parámetros con sólo 2.5 B
        // activos por token (genera a la velocidad de un modelo de 3 B), 64 expertos, ChatML sin
        // <think>. Supera a Qwen3.5-9B en HumanEval+ (89.1), MBPP+ (74.3) y MultiPL-E (73.7).
        // KV por token: 28 capas × 4 cabezas KV × 128 × 2 = 28672 elementos (cota superior: 21 de
        // las 28 capas usan ventana deslizante de 1024 y guardan mucho menos).
        // La variante Liviana conserva Qwen2.5-Coder-3B para teléfonos con menos RAM.
        Variante codeLiviana = new Variante("liviana", "Liviana", "Qwen2.5-Coder 3B: para teléfonos con menos de 10 GB de RAM. Rápida, pero bastante menos capaz que Mellum.", "Q4_K_M", CollectionsKt.listOf(new String[]{"IQ4_XS", "Q3_K_M"}), 1929903360L, CollectionsKt.listOf(new Fuente[]{new Fuente("bartowski/Qwen2.5-Coder-3B-Instruct-GGUF", "Qwen2.5-Coder-3B-Instruct-Q4_K_M.gguf"), new Fuente("unsloth/Qwen2.5-Coder-3B-Instruct-GGUF", "Qwen2.5-Coder-3B-Instruct-Q4_K_M.gguf"), new Fuente("Qwen/Qwen2.5-Coder-3B-Instruct-GGUF", "qwen2.5-coder-3b-instruct-q4_k_m.gguf")}));
        CODE_LIVIANA = codeLiviana;
        Variante codeCompacta = new Variante("compacta", "Compacta", "Mellum2.1 con pesos de 3 bits: 700 MB menos que la Equilibrada, para teléfonos de 10 GB. Pierde algo de precisión.", "IQ3_XS", CollectionsKt.listOf(new String[]{"Q3_K_M", "Q3_K_S"}), 6292919648L, CollectionsKt.listOf(new Fuente[]{new Fuente("bartowski/Mellum2.1-12B-A2.5B-Instruct-GGUF", "Mellum2.1-12B-A2.5B-Instruct-IQ3_XS.gguf"), new Fuente("bartowski/Mellum2.1-12B-A2.5B-Instruct-GGUF", "Mellum2.1-12B-A2.5B-Instruct-Q3_K_M.gguf")}));
        CODE_COMPACTA = codeCompacta;
        Variante codeEquilibrada = new Variante("equilibrada", "Equilibrada", "Mellum2.1 con pesos de 4 bits: casi toda la precisión del modelo. La recomendada para teléfonos de 12 GB o más.", "IQ4_XS", CollectionsKt.listOf(new String[]{"Q4_0", "MXFP4_MOE", "Q4_K_S"}), 6971364704L, CollectionsKt.listOf(new Fuente[]{new Fuente("bartowski/Mellum2.1-12B-A2.5B-Instruct-GGUF", "Mellum2.1-12B-A2.5B-Instruct-IQ4_XS.gguf"), new Fuente("JetBrains/Mellum2.1-12B-A2.5B-Instruct-GGUF", "Mellum2.1-12B-A2.5B-Instruct-MXFP4_MOE.gguf"), new Fuente("bartowski/Mellum2.1-12B-A2.5B-Instruct-GGUF", "Mellum2.1-12B-A2.5B-Instruct-Q4_0.gguf")}));
        CODE_EQUILIBRADA = codeEquilibrada;
        Edicion edicion4 = new Edicion("rama-code", "RAMA CODE", "12 B (2.5 B activos)", codeEquilibrada.getBytesAproximados(), 12, "El mejor modelo de programación que entra en un teléfono de 12 GB: Mellum2.1 de JetBrains. Escribe, explica y corrige código en muchos lenguajes, y como usa sólo 2.5 B de sus 12 B parámetros por palabra, responde rápido. Para charla general conviene RAMA EQUILIBRADO.", codeEquilibrada.getFuentes(), codeEquilibrada.getCuantizacion(), 28672L, codeEquilibrada.getAlternativas(), CollectionsKt.listOf(new Variante[]{codeEquilibrada, codeCompacta, codeLiviana}));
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
        if (Intrinsics.areEqual(edicion.getId(), CODE.getId())) {
            return ramGb <= 0 || ramGb >= 11 ? CODE_EQUILIBRADA : ramGb >= 9 ? CODE_COMPACTA : CODE_LIVIANA;
        }
        return (Variante) CollectionsKt.first((List) edicion.getVariantes());
    }

    public final Variante getCODE_LIVIANA() {
        return CODE_LIVIANA;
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
