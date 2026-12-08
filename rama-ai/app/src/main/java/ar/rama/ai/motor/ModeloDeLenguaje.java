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

    String getInfo();

    String getNombre();
}
