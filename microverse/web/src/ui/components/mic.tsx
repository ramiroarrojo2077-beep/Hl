/**
 * Microphone button: dictation with live partial results. The final transcript is handed to the
 * caller and stays editable in the text box; nothing runs until the user presses "Simular".
 */
import { useEffect, useRef, useState } from "preact/hooks";
import { SpeechInput, type SpeechState } from "../../platform/bridge";
import { Icon } from "./icons";

export interface MicProps {
  onPartial: (text: string) => void;
  onFinal: (text: string) => void;
  small?: boolean;
  onStatus?: (text: string, error: boolean) => void;
}

const STATUS: Record<SpeechState, string> = {
  idle: "",
  starting: "Preparando el micrófono…",
  listening: "Escuchando… hablá con naturalidad. Tocá de nuevo para terminar.",
  processing: "Procesando lo que dijiste…",
  error: "",
};

export function Mic({ onPartial, onFinal, small, onStatus }: MicProps) {
  const [state, setState] = useState<SpeechState>("idle");
  const [level, setLevel] = useState(0);
  const ref = useRef<SpeechInput | null>(null);
  const cbs = useRef({ onPartial, onFinal, onStatus });
  cbs.current = { onPartial, onFinal, onStatus };

  useEffect(() => {
    const s = new SpeechInput({
      onState: (st) => {
        setState(st);
        if (st !== "error") cbs.current.onStatus?.(STATUS[st], false);
        if (st === "idle") setLevel(0);
      },
      onPartial: (t) => cbs.current.onPartial(t),
      onFinal: (t) => cbs.current.onFinal(t),
      onError: (msg, kind) => {
        setState("idle");
        setLevel(0);
        const hint = kind === "permission" ? " Habilitalo en Ajustes del sistema → Apps → MICROVERSE → Permisos." : "";
        cbs.current.onStatus?.(msg + hint, true);
      },
      onLevel: (l) => setLevel(l),
    });
    ref.current = s;
    return () => s.cancel();
  }, []);

  const available = SpeechInput.available();
  const active = state === "listening" || state === "starting" || state === "processing";
  const toggle = () => {
    if (!available) {
      cbs.current.onStatus?.("El dictado por voz no está disponible en este navegador o dispositivo. Podés escribir la pregunta.", true);
      return;
    }
    if (active) ref.current?.stop();
    else ref.current?.start();
  };

  return (
    <button
      class={`mic ${small ? "small" : ""} ${active ? "listening" : ""}`}
      aria-label={active ? "Detener dictado" : "Dictar por voz"}
      aria-pressed={active}
      onClick={toggle}
      style={{ "--lvl": String(1 + Math.min(level, 1) * 0.35) }}
    >
      {active && <span class="ring" />}
      <Icon name={active ? "stop" : "mic"} />
    </button>
  );
}
