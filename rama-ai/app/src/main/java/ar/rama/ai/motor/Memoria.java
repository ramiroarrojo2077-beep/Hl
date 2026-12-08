package ar.rama.ai.motor;

import java.util.ArrayList;
import java.util.Collection;
import java.util.HashMap;
import java.util.Iterator;
import java.util.List;
import kotlin.Pair;
import kotlin.TuplesKt;
import kotlin.collections.ArrayDeque;
import kotlin.collections.MapsKt;
import kotlin.jvm.internal.DefaultConstructorMarker;
import kotlin.jvm.internal.Intrinsics;
import kotlin.text.StringsKt;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;
public final class Memoria {
    public static final int MAX_HISTORIAL = 40;
    final Almacen almacen;
    final List<Hecho> aprendido;
    final ArrayDeque<Pair<String, String>> historial;
    final HashMap<String, String> perfil;
    String ultimaPreguntaSinRespuesta;

    public Memoria() {
        this(null, 1, null);
    }

    public Memoria(Almacen almacen) {
        Intrinsics.checkNotNullParameter(almacen, "almacen");
        this.almacen = almacen;
        this.aprendido = new ArrayList();
        this.perfil = new HashMap<>();
        this.historial = new ArrayDeque<>();
        cargar();
    }

    public /* synthetic */ Memoria(AlmacenEnMemoria almacenEnMemoria, int i, DefaultConstructorMarker defaultConstructorMarker) {
        this((i & 1) != 0 ? new AlmacenEnMemoria(null, 1, null) : almacenEnMemoria);
    }

    public final List<Hecho> getAprendido() {
        return this.aprendido;
    }

    public final ArrayDeque<Pair<String, String>> getHistorial() {
        return this.historial;
    }

    public final String getUltimaPreguntaSinRespuesta() {
        return this.ultimaPreguntaSinRespuesta;
    }

    public final void setUltimaPreguntaSinRespuesta(String str) {
        this.ultimaPreguntaSinRespuesta = str;
    }

    final void cargar() {
        String crudo = this.almacen.leer();
        if (crudo == null) {
            return;
        }
        try {
            JSONObject raiz = new JSONObject(crudo);
            JSONArray hechos = raiz.optJSONArray("aprendido");
            if (hechos == null) {
                hechos = new JSONArray();
            }
            int length = hechos.length();
            for (int i = 0; i < length; i++) {
                JSONObject h = hechos.getJSONObject(i);
                List<Hecho> list = this.aprendido;
                String string = h.getString("pregunta");
                Intrinsics.checkNotNullExpressionValue(string, "getString(...)");
                String string2 = h.getString("respuesta");
                Intrinsics.checkNotNullExpressionValue(string2, "getString(...)");
                list.add(new Hecho(string, string2));
            }
            JSONObject guardado = raiz.optJSONObject("perfil");
            if (guardado != null) {
                Iterator<String> itKeys = guardado.keys();
                Intrinsics.checkNotNullExpressionValue(itKeys, "keys(...)");
                while (itKeys.hasNext()) {
                    String clave = itKeys.next();
                    this.perfil.put(clave, guardado.getString(clave));
                }
            }
        } catch (Exception e) {
            this.aprendido.clear();
            this.perfil.clear();
        }
    }

    final void guardar() {
        JSONArray hechos = new JSONArray();
        for (Hecho h : this.aprendido) {
            hechos.put(new JSONObject().put("pregunta", h.getPregunta()).put("respuesta", h.getRespuesta()));
        }
        JSONObject raiz = new JSONObject().put("aprendido", hechos).put("perfil", new JSONObject(MapsKt.toMap(this.perfil)));
        Almacen almacen = this.almacen;
        String string = raiz.toString(2);
        Intrinsics.checkNotNullExpressionValue(string, "toString(...)");
        almacen.escribir(string);
    }

    public final void aprender(String pregunta, String respuesta) {
        Intrinsics.checkNotNullParameter(pregunta, "pregunta");
        Intrinsics.checkNotNullParameter(respuesta, "respuesta");
        String p = StringsKt.trim((CharSequence) pregunta).toString();
        String r = StringsKt.trim((CharSequence) respuesta).toString();
        List $this$indexOfFirst$iv = this.aprendido;
        int index$iv = 0;
        Iterator<Hecho> it = $this$indexOfFirst$iv.iterator();
        while (true) {
            if (it.hasNext()) {
                Object item$iv = it.next();
                Hecho it2 = (Hecho) item$iv;
                if (StringsKt.equals(it2.getPregunta(), p, true)) {
                    break;
                } else {
                    index$iv++;
                }
            } else {
                index$iv = -1;
                break;
            }
        }
        int indice = index$iv;
        if (indice >= 0) {
            this.aprendido.set(indice, new Hecho(this.aprendido.get(indice).getPregunta(), r));
        } else {
            this.aprendido.add(new Hecho(p, r));
        }
        guardar();
    }

    public final boolean olvidar(String pregunta) {
        Intrinsics.checkNotNullParameter(pregunta, "pregunta");
        String objetivo = StringsKt.trim((CharSequence) pregunta).toString();
        Iterable $this$filterNot$iv = this.aprendido;
        Collection destination$iv$iv = new ArrayList();
        for (Object element$iv$iv : $this$filterNot$iv) {
            Hecho it = (Hecho) element$iv$iv;
            if (!StringsKt.equals(it.getPregunta(), objetivo, true)) {
                destination$iv$iv.add(element$iv$iv);
            }
        }
        List quedaron = (List) destination$iv$iv;
        if (quedaron.size() == this.aprendido.size()) {
            return false;
        }
        this.aprendido.clear();
        this.aprendido.addAll(quedaron);
        guardar();
        return true;
    }

    public final void recordar(String clave, String valor) {
        Intrinsics.checkNotNullParameter(clave, "clave");
        Intrinsics.checkNotNullParameter(valor, "valor");
        this.perfil.put(clave, valor);
        guardar();
    }

    public final String recuerdo(String clave) {
        Intrinsics.checkNotNullParameter(clave, "clave");
        return this.perfil.get(clave);
    }

    public final void registrarTurno(String quien, String texto) {
        Intrinsics.checkNotNullParameter(quien, "quien");
        Intrinsics.checkNotNullParameter(texto, "texto");
        this.historial.addLast(TuplesKt.to(quien, texto));
        while (this.historial.size() > 40) {
            this.historial.removeFirst();
        }
    }
}
