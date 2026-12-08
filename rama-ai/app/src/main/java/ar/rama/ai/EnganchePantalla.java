package ar.rama.ai;

import ar.rama.ai.motor.PasoRama;
import ar.rama.ai.motor.RespuestaRama;
import ar.rama.ai.nucleo.Respuestas;
import kotlin.jvm.internal.Ref;

/**
 * Une una respuesta que corre en segundo plano (Respuestas) con las vistas de la
 * pantalla. Reusa exactamente el pintado de la 4.1 (MainActivity$enviar$oyente$1),
 * pero ya no es dueño de la generación: si la pantalla se va, sólo se desengancha.
 * Todos los métodos corren en el hilo principal.
 */
final class EnganchePantalla implements Respuestas.Vista {
    final MainActivity actividad;
    final String pregunta;
    final VistaRespuesta vista;
    final TarjetaPensar tarjeta;
    final StringBuilder escrito = new StringBuilder();
    final Ref.BooleanRef pintarPendiente = new Ref.BooleanRef();

    EnganchePantalla(MainActivity actividad, String pregunta, VistaRespuesta vista, TarjetaPensar tarjeta) {
        this.actividad = actividad;
        this.pregunta = pregunta;
        this.vista = vista;
        this.tarjeta = tarjeta;
    }

    @Override
    public void paso(PasoRama paso) {
        MainActivity$enviar$oyente$1.paso$lambda$0(tarjeta, paso, actividad);
    }

    @Override
    public void pensamiento(String fragmento) {
        MainActivity$enviar$oyente$1.pensamiento$lambda$1(tarjeta, fragmento);
    }

    @Override
    public void texto(String fragmento) {
        MainActivity$enviar$oyente$1.texto$lambda$3(tarjeta, escrito, actividad, fragmento, pintarPendiente, vista);
    }

    @Override
    public void terminada(RespuestaRama respuesta, Throwable error) {
        if (error != null) {
            MainActivity.enviar$lambda$123$lambda$121(actividad, error);
        }
        actividad.terminarRespuesta(pregunta, vista, tarjeta, respuesta);
    }
}
