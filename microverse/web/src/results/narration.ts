/**
 * Narration synchronised with the simulation clock. Cues are the engine's own events (title,
 * detail and narration text). When the playback crosses a cue's time going forward, it is spoken;
 * pausing playback pauses the narration (the current cue is repeated on resume).
 */
import type { SimOutput } from "../engines/types";
import { Speaker } from "../platform/bridge";

export interface Cue { t: number; text: string; title: string }

export function buildCues(out: SimOutput): Cue[] {
  return out.events
    .filter((e) => e.importance >= 2 || e.kind === "start" || e.kind === "end")
    .map((e) => ({ t: e.t, title: e.title, text: e.narration ?? `${e.title}. ${e.detail}` }))
    .sort((a, b) => a.t - b.t);
}

export class Narrator {
  private speaker = new Speaker();
  private lastT = -Infinity;
  private queue: Cue[] = [];
  private speaking: Cue | null = null;
  enabled = false;
  onCue?: (c: Cue | null) => void;

  constructor(private cues: Cue[], rate = 1) {
    this.speaker.rate = rate;
  }

  static available() {
    return Speaker.available();
  }

  /** Call every frame with the current simulation time and whether playback is running. */
  tick(t: number, playing: boolean) {
    if (!this.enabled) { this.lastT = t; return; }
    if (t < this.lastT - 1e-9) {
      // user scrubbed backwards: forget queued cues
      this.queue = [];
      this.speaker.stop();
      this.speaking = null;
    } else if (playing) {
      for (const c of this.cues) if (c.t > this.lastT && c.t <= t) this.queue.push(c);
    }
    this.lastT = t;
    if (playing && !this.speaking && this.queue.length) this.next();
  }

  private async next() {
    const c = this.queue.shift();
    if (!c) return;
    this.speaking = c;
    this.onCue?.(c);
    await this.speaker.speak(c.text);
    if (this.speaking === c) {
      this.speaking = null;
      this.onCue?.(null);
    }
  }

  pause() {
    if (this.speaking) this.queue.unshift(this.speaking);
    this.speaking = null;
    this.speaker.stop();
  }

  setEnabled(on: boolean, t: number) {
    this.enabled = on;
    this.lastT = t;
    if (!on) { this.queue = []; this.pause(); this.queue = []; }
  }

  setRate(r: number) { this.speaker.rate = r; }

  dispose() {
    this.speaker.dispose();
  }
}
