package ar.rama.ai.motor;
public interface OyenteRama {
    void paso(PasoRama paso);

    void pensamiento(String fragmento);

    boolean seguir();

    void texto(String fragmento);
}
