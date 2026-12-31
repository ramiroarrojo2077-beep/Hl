package ar.mirador.vr;

import android.content.Context;
import android.content.Intent;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import java.util.ArrayList;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;
import org.json.JSONException;
import org.json.JSONObject;

/** Dictado con el reconocedor de voz del teléfono. */
final class Voz {
    private final Context contexto;
    private final Handler principal = new Handler(Looper.getMainLooper());
    private SpeechRecognizer reconocedor;

    Voz(Context contexto) {
        this.contexto = contexto;
    }

    boolean disponible() {
        return SpeechRecognizer.isRecognitionAvailable(contexto);
    }

    /** Bloquea hasta que la persona termina de hablar. */
    String escuchar() throws Exception {
        CompletableFuture<JSONObject> futuro = new CompletableFuture<>();
        principal.post(() -> {
            try {
                empezar(futuro);
            } catch (RuntimeException e) {
                futuro.complete(fallo("El dictado no está disponible en este teléfono."));
            }
        });
        try {
            return futuro.get(15, TimeUnit.SECONDS).toString();
        } catch (TimeoutException e) {
            principal.post(this::soltar);
            return fallo("No se escuchó nada.").toString();
        }
    }

    void soltar() {
        if (reconocedor != null) reconocedor.destroy();
        reconocedor = null;
    }

    private static JSONObject fallo(String mensaje) {
        try {
            return new JSONObject().put("error", mensaje);
        } catch (JSONException e) {
            throw new IllegalStateException(e);
        }
    }

    private static String motivo(int codigo) {
        switch (codigo) {
            case SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS:
                return "Falta el permiso de micrófono.";
            case SpeechRecognizer.ERROR_NETWORK:
            case SpeechRecognizer.ERROR_NETWORK_TIMEOUT:
                return "El dictado necesita internet.";
            case SpeechRecognizer.ERROR_NO_MATCH:
            case SpeechRecognizer.ERROR_SPEECH_TIMEOUT:
                return "No se entendió. Probá de nuevo.";
            default:
                return "Falló el dictado. Probá de nuevo.";
        }
    }

    private void empezar(CompletableFuture<JSONObject> futuro) {
        soltar();
        reconocedor = SpeechRecognizer.createSpeechRecognizer(contexto);
        reconocedor.setRecognitionListener(new RecognitionListener() {
            @Override
            public void onResults(Bundle r) {
                ArrayList<String> textos = r.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
                if (textos == null || textos.isEmpty()) {
                    futuro.complete(fallo("No se entendió. Probá de nuevo."));
                } else {
                    try {
                        futuro.complete(new JSONObject().put("texto", textos.get(0)));
                    } catch (JSONException e) {
                        futuro.completeExceptionally(e);
                    }
                }
                soltar();
            }

            @Override
            public void onError(int codigo) {
                futuro.complete(fallo(motivo(codigo)));
                soltar();
            }

            @Override public void onReadyForSpeech(Bundle p) {}
            @Override public void onBeginningOfSpeech() {}
            @Override public void onRmsChanged(float db) {}
            @Override public void onBufferReceived(byte[] b) {}
            @Override public void onEndOfSpeech() {}
            @Override public void onPartialResults(Bundle p) {}
            @Override public void onEvent(int t, Bundle p) {}
        });
        Intent pedido = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH)
                .putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_WEB_SEARCH)
                .putExtra(RecognizerIntent.EXTRA_LANGUAGE, "es-AR");
        reconocedor.startListening(pedido);
    }
}
