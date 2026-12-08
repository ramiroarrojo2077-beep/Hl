package ar.rama.ai.motor;

import java.util.List;
import kotlin.jvm.functions.Function1;
public interface ModeloDeLenguaje {
    void cancelar();

    String formatearNativo(List<Mensaje> mensajes);

    int generar(String prompt, int maxTokens, float temperatura, float topP, int topK, Function1<? super String, Boolean> alFragmento);

    int getContexto();

    boolean getEnAhorro();

    boolean getEsChatML();

    /** Usa bloques <think> (Qwen3). Los modelos ChatML sin razonamiento (p. ej. Qwen2.5-Coder) no. */
    default boolean getPiensaConThink() {
        return getEsChatML();
    }

    /** Modelo especializado en programación (RAMA CODE): respuestas largas, muestreo de código. */
    default boolean getEsCodigo() {
        return false;
    }

    String getInfo();

    String getNombre();
}
