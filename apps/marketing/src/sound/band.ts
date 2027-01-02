/** The instruments of the page's radio, made of nothing but tones and noise. */

/** A sound that has faded to this is over. An exponential fade never gets to nothing. */
const SILENCE = 0.0001;

export interface Tone {
  readonly wave: OscillatorType;
  /** In semitones from the A at 440 Hz. */
  readonly note: number;
  readonly at: number;
  readonly lasts: number;
  readonly loud: number;
  /** Seconds until it is as loud as it gets. */
  readonly swells?: number;
  /** Nothing higher than this comes through, in Hz. */
  readonly dulled?: number;
}

const hertz = (note: number): number => 440 * 2 ** (note / 12);

export class Band {
  readonly #context: BaseAudioContext;
  readonly #out: AudioNode;
  readonly #noise: AudioBuffer;

  constructor(context: BaseAudioContext, out: AudioNode) {
    this.#context = context;
    this.#out = out;
    this.#noise = context.createBuffer(1, context.sampleRate / 2, context.sampleRate);
    this.#noise.getChannelData(0).forEach((_, i, samples) => (samples[i] = Math.random() * 2 - 1));
  }

  tone({ wave, note, at, lasts, loud, swells = 0.004, dulled = 12000 }: Tone): void {
    const voice = this.#context.createOscillator();
    voice.type = wave;
    voice.frequency.value = hertz(note);
    this.#through(voice, { at, lasts, loud, swells }, "lowpass", dulled);
  }

  kick(at: number, loud = 0.9): void {
    const drum = this.#context.createOscillator();
    drum.frequency.setValueAtTime(150, at);
    drum.frequency.exponentialRampToValueAtTime(45, at + 0.11);
    this.#through(drum, { at, lasts: 0.28, loud, swells: 0.002 }, "lowpass", 2000);
  }

  hat(at: number, loud = 0.16): void {
    this.#hiss(at, 0.05, loud, 8000);
  }

  clap(at: number, loud = 0.35): void {
    this.#hiss(at, 0.16, loud, 1400);
  }

  #hiss(at: number, lasts: number, loud: number, above: number): void {
    const noise = this.#context.createBufferSource();
    noise.buffer = this.#noise;
    this.#through(noise, { at, lasts, loud, swells: 0.001 }, "highpass", above);
  }

  #through(source: AudioScheduledSourceNode, { at, lasts, loud, swells }: Required<Pick<Tone, "at" | "lasts" | "loud" | "swells">>, kind: BiquadFilterType, edge: number): void {
    const [filter, volume] = [this.#context.createBiquadFilter(), this.#context.createGain()];
    filter.type = kind;
    filter.frequency.value = edge;
    volume.gain.setValueAtTime(SILENCE, at);
    volume.gain.linearRampToValueAtTime(loud, at + swells);
    volume.gain.exponentialRampToValueAtTime(SILENCE, at + swells + lasts);
    source.connect(filter).connect(volume).connect(this.#out);
    source.start(at);
    source.stop(at + swells + lasts);
  }
}
