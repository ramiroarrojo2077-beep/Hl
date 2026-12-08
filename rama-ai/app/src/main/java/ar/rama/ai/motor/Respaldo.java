package ar.rama.ai.motor;

import kotlin.enums.EnumEntries;
import kotlin.enums.EnumEntriesKt;
public enum Respaldo {
    CALCULO("dato calculado", "lo resolvió una habilidad, no el modelo: es exacto"),
    WEB("con fuentes web", "está respaldado por las páginas que consulté"),
    BASE("de mi base", "sale de mi enciclopedia, escrita a mano"),
    SOLO_MODELO("sin respaldo", "sale sólo de la memoria del modelo: puede estar inventado");

    final String etiqueta;
    final String explicacion;
    private static final /* synthetic */ EnumEntries $ENTRIES = EnumEntriesKt.enumEntries(values());

    Respaldo(String etiqueta, String explicacion) {
        this.etiqueta = etiqueta;
        this.explicacion = explicacion;
    }

    public final String getEtiqueta() {
        return this.etiqueta;
    }

    public final String getExplicacion() {
        return this.explicacion;
    }

    public static EnumEntries<Respaldo> getEntries() {
        return $ENTRIES;
    }
}
