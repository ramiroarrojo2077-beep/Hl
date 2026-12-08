package ar.rama.ai.motor;
public final class Llama {
    public static final Llama INSTANCE = new Llama();
    static volatile boolean disponible;
    static String motivoNoDisponible;
    public interface Receptor {
        boolean onToken(String texto);
    }

    final native String nativeFaltantes();

    final native void nativeIniciar();

    public final native long nativeAbrir(String ruta, int nCtx, int nHilos);

    public final native void nativeCancelar(long handle);

    public final native void nativeCerrar(long handle);

    public final native String nativeFormatearChat(long handle, String[] roles, String[] contenidos, boolean agregarAsistente);

    public final native int nativeGenerar(long handle, String prompt, int maxTokens, float temperatura, float topP, int topK, long semilla, Receptor receptor);

    public final native String nativeInfo(long handle);

    Llama() {
    }

    public final boolean getDisponible() {
        return disponible;
    }

    public final String getMotivoNoDisponible() {
        return motivoNoDisponible;
    }

    static {
        try {
            System.loadLibrary("rama_llama");
            String faltan = INSTANCE.nativeFaltantes();
            if (faltan.length() > 0) {
                motivoNoDisponible = "El procesador de este teléfono no tiene " + faltan + ". Rama compila sus modelos con esas instrucciones porque son las que los hacen rápidos, y sin ellas no puede generar.";
            } else {
                INSTANCE.nativeIniciar();
                disponible = true;
            }
        } catch (Throwable e) {
            motivoNoDisponible = e.getClass().getSimpleName() + ": " + e.getMessage();
        }
    }
}
