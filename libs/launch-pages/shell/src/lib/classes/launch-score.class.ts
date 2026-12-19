import { clamp, mix, smoothstep } from '@launch-engine/story';
import { SCORE_ARPEGGIO, SCORE_BEAT, SCORE_BRIGHT, SCORE_DARK } from '../data/score.data';

const midi = (note: number): number => 440 * Math.pow(2, (note - 69) / 12);

/**
 * The music under the story: a slow chord progression on a warm pad, a plucked arpeggio through a delay,
 * a pulsing bass and a low drum while the rocket climbs, bells in orbit and a darker key near the black hole.
 * Notes are scheduled a little ahead of the audio clock from the page's own frame loop.
 */
export class LaunchScore {
  private readonly bus: GainNode;
  private readonly wet: GainNode;
  private readonly echo: DelayNode;
  private readonly tone: BiquadFilterNode;
  private nextTime = 0;
  private step = 0;

  constructor(
    private readonly context: AudioContext,
    output: AudioNode,
  ) {
    this.bus = context.createGain();
    this.bus.gain.value = 0.55;
    this.tone = context.createBiquadFilter();
    this.tone.type = 'lowpass';
    this.tone.frequency.value = 2400;
    this.tone.Q.value = 0.4;
    const reverb = context.createConvolver();
    reverb.buffer = this.impulse(3.8);
    this.wet = context.createGain();
    this.wet.gain.value = 0.42;
    this.echo = context.createDelay(2);
    this.echo.delayTime.value = SCORE_BEAT * 0.75;
    const feedback = context.createGain();
    feedback.gain.value = 0.38;
    const echoTone = context.createBiquadFilter();
    echoTone.type = 'lowpass';
    echoTone.frequency.value = 1800;
    this.echo.connect(echoTone).connect(feedback).connect(this.echo);
    echoTone.connect(this.wet);
    this.bus.connect(this.tone);
    this.tone.connect(output);
    this.tone.connect(reverb).connect(this.wet).connect(output);
    this.nextTime = context.currentTime + 0.1;
  }

  update(s: number): void {
    const context = this.context;
    if (this.nextTime < context.currentTime - 0.5) this.nextTime = context.currentTime + 0.05;
    const space = smoothstep(9.9, 10.4, s);
    const hole = smoothstep(13.0, 14.0, s);
    this.tone.frequency.setTargetAtTime(
      mix(2400, 5200, smoothstep(4.4, 6, s) * (1 - space * 0.5)) * mix(1, 0.35, hole),
      context.currentTime,
      0.4,
    );
    this.wet.gain.setTargetAtTime(0.42 + space * 0.2 + hole * 0.15, context.currentTime, 0.5);
    while (this.nextTime < context.currentTime + 0.18) {
      this.play(this.step, this.nextTime, s);
      this.step++;
      this.nextTime += SCORE_BEAT / 2;
    }
  }

  private play(step: number, at: number, s: number): void {
    const dark = s > 13.0 && s < 18.4;
    const chords = dark ? SCORE_DARK : SCORE_BRIGHT;
    const chordIndex = Math.floor(step / 16) % chords.length;
    const chord = chords[chordIndex];
    const inBar = step % 16;
    const launch = smoothstep(4.4, 4.7, s) * (1 - smoothstep(9.4, 10.0, s));
    const orbit = s > 10 && s < 13;
    const intro = 1 - smoothstep(0.2, 1.2, s);

    if (inBar === 0) {
      this.pad(chord, at, SCORE_BEAT * 8.4, dark ? 0.75 : 1);
      if (orbit || s > 18.3) this.bell(chord[chord.length - 1] + 12, at);
    }
    const arpLevel = (1 - intro * 0.7) * (dark ? 0.55 : 1) * (1 + launch * 0.3);
    const every = launch > 0.5 ? 1 : orbit || dark ? 2 : 1;
    if (step % every === 0) {
      const note =
        chord[SCORE_ARPEGGIO[inBar % SCORE_ARPEGGIO.length] % chord.length] +
        12 * (1 + Math.floor(SCORE_ARPEGGIO[inBar % SCORE_ARPEGGIO.length] / chord.length));
      this.pluck(note, at, 0.07 * arpLevel);
    }
    const root = chord[0] - 12;
    if (launch > 0.05) {
      this.bass(root, at, 0.2 * launch, SCORE_BEAT * 0.42);
      if (inBar % 4 === 0) this.drum(at, 0.55 * launch);
      if (inBar % 8 === 4) this.snare(at, 0.12 * launch);
    } else if (inBar === 0) {
      this.bass(root, at, dark ? 0.2 : 0.12, SCORE_BEAT * 7.5);
    }
  }

  private pad(chord: readonly number[], at: number, length: number, level: number): void {
    const context = this.context;
    const gain = context.createGain();
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(0.045 * level, at + 1.6);
    gain.gain.setValueAtTime(0.045 * level, at + length - 0.4);
    gain.gain.linearRampToValueAtTime(0, at + length + 2.4);
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(500, at);
    filter.frequency.linearRampToValueAtTime(1400, at + length * 0.5);
    filter.frequency.linearRampToValueAtTime(700, at + length + 2);
    filter.connect(gain).connect(this.bus);
    for (const note of chord) {
      for (const detune of [-7, 7]) {
        const oscillator = context.createOscillator();
        oscillator.type = 'sawtooth';
        oscillator.frequency.value = midi(note);
        oscillator.detune.value = detune;
        oscillator.connect(filter);
        oscillator.start(at);
        oscillator.stop(at + length + 2.6);
      }
    }
  }

  private pluck(note: number, at: number, level: number): void {
    const context = this.context;
    const oscillator = context.createOscillator();
    oscillator.type = 'triangle';
    oscillator.frequency.value = midi(note);
    const overtone = context.createOscillator();
    overtone.type = 'sine';
    overtone.frequency.value = midi(note) * 2;
    const gain = context.createGain();
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(level, at + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.55);
    const overtoneGain = context.createGain();
    overtoneGain.gain.value = 0.25;
    oscillator.connect(gain);
    overtone.connect(overtoneGain).connect(gain);
    gain.connect(this.bus);
    gain.connect(this.echo);
    for (const source of [oscillator, overtone]) {
      source.start(at);
      source.stop(at + 0.6);
    }
  }

  private bell(note: number, at: number): void {
    const context = this.context;
    const gain = context.createGain();
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(0.05, at + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 4);
    gain.connect(this.bus);
    gain.connect(this.echo);
    for (const [ratio, part] of [
      [1, 1],
      [2.76, 0.35],
      [5.4, 0.12],
    ]) {
      const oscillator = context.createOscillator();
      oscillator.type = 'sine';
      oscillator.frequency.value = midi(note) * ratio;
      const partial = context.createGain();
      partial.gain.value = part;
      oscillator.connect(partial).connect(gain);
      oscillator.start(at);
      oscillator.stop(at + 4.1);
    }
  }

  private bass(note: number, at: number, level: number, length: number): void {
    const context = this.context;
    const oscillator = context.createOscillator();
    oscillator.type = 'sine';
    oscillator.frequency.value = midi(note);
    const grit = context.createOscillator();
    grit.type = 'triangle';
    grit.frequency.value = midi(note) * 2;
    const gritGain = context.createGain();
    gritGain.gain.value = 0.18;
    const gain = context.createGain();
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(level, at + Math.min(0.02, length * 0.1));
    gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
    oscillator.connect(gain);
    grit.connect(gritGain).connect(gain);
    gain.connect(this.bus);
    for (const source of [oscillator, grit]) {
      source.start(at);
      source.stop(at + length + 0.05);
    }
  }

  private drum(at: number, level: number): void {
    const context = this.context;
    const oscillator = context.createOscillator();
    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(110, at);
    oscillator.frequency.exponentialRampToValueAtTime(38, at + 0.35);
    const gain = context.createGain();
    gain.gain.setValueAtTime(level, at);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.6);
    oscillator.connect(gain).connect(this.bus);
    oscillator.start(at);
    oscillator.stop(at + 0.65);
  }

  private snare(at: number, level: number): void {
    const context = this.context;
    const length = 0.4;
    const buffer = context.createBuffer(1, Math.ceil(context.sampleRate * length), context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / data.length, 3);
    const source = context.createBufferSource();
    source.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1700;
    filter.Q.value = 0.8;
    const gain = context.createGain();
    gain.gain.value = level;
    source.connect(filter).connect(gain);
    gain.connect(this.bus);
    gain.connect(this.echo);
    source.start(at);
  }

  private impulse(seconds: number): AudioBuffer {
    const context = this.context;
    const length = Math.ceil(context.sampleRate * seconds);
    const buffer = context.createBuffer(2, length, context.sampleRate);
    for (let channel = 0; channel < 2; channel++) {
      const data = buffer.getChannelData(channel);
      for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - clamp(i / length), 2.6);
    }
    return buffer;
  }
}
