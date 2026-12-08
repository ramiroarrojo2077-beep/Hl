package ar.rama.ai.motor;

import java.util.Iterator;
import java.util.List;
import kotlin.collections.CollectionsKt;
import kotlin.jvm.internal.Intrinsics;
public final class Estilos {
    static final Estilo AL_HUESO;
    static final Estilo CHARLA;
    static final Estilo CREATIVO;
    static final Estilo EXPLICAR;
    public static final Estilos INSTANCE = new Estilos();
    static final Estilo PRECISO;
    static final Estilo PREDETERMINADO;
    static final List<Estilo> TODOS;

    Estilos() {
    }

    static {
        Estilo estilo = new Estilo("charla", "Charla", "Equilibrado. Contesta como en una conversación, sin dar vueltas.", "Contestá en tono de conversación, natural y claro. Dos o tres párrafos cortos como mucho, salvo que el tema pida más.", 0.7f, 0.8f, 20, 420, true);
        CHARLA = estilo;
        Estilo estilo2 = new Estilo("preciso", "Preciso", "Va al dato, sin adornos. Ante la misma pregunta repite la misma respuesta.", "Contestá de forma factual y concreta. No adornes. Si no estás seguro de un dato, decí que no lo sabés en vez de aproximar.", 0.2f, 0.8f, 5, 360, true);
        PRECISO = estilo2;
        Estilo estilo3 = new Estilo("explicar", "Explicar", "Desarrolla con ejemplos y paso a paso. Para entender algo a fondo.", "Explicá con calma y en orden: primero la idea central en una frase, después el desarrollo con un ejemplo concreto. Usá lenguaje llano y listas cuando ayuden.", 0.55f, 0.9f, 20, 800, true);
        EXPLICAR = estilo3;
        Estilo estilo4 = new Estilo("creativo", "Creativo", "Para escribir, imaginar y jugar. Se suelta más y no sale a buscar.", "Escribí con libertad e imaginación: historias, ideas, juegos, textos. En la ficción podés inventar, pero si te preguntan por un hecho real no lo inventes.", 0.95f, 0.95f, 40, 800, false);
        CREATIVO = estilo4;
        Estilo estilo5 = new Estilo("al-hueso", "Al hueso", "Una o dos frases. Nada más.", "Contestá en una o dos oraciones como máximo. Sin introducción, sin cierre, sin repetir la pregunta.", 0.4f, 0.8f, 20, 140, true);
        AL_HUESO = estilo5;
        TODOS = CollectionsKt.listOf(new Estilo[]{estilo, estilo2, estilo3, estilo4, estilo5});
        PREDETERMINADO = estilo;
    }

    public final Estilo getCHARLA() {
        return CHARLA;
    }

    public final Estilo getPRECISO() {
        return PRECISO;
    }

    public final Estilo getEXPLICAR() {
        return EXPLICAR;
    }

    public final Estilo getCREATIVO() {
        return CREATIVO;
    }

    public final Estilo getAL_HUESO() {
        return AL_HUESO;
    }

    public final List<Estilo> getTODOS() {
        return TODOS;
    }

    public final Estilo getPREDETERMINADO() {
        return PREDETERMINADO;
    }

    public final Estilo porId(String id) {
        Object next;
        Iterator it = TODOS.iterator();
        while (true) {
            if (!it.hasNext()) {
                next = null;
                break;
            }
            next = it.next();
            if (Intrinsics.areEqual(((Estilo) next).getId(), id)) {
                break;
            }
        }
        Estilo estilo = (Estilo) next;
        return estilo == null ? PREDETERMINADO : estilo;
    }
}
