import { DOCUMENT, DestroyRef, Injectable, afterNextRender, effect, inject } from '@angular/core';
import { clamp, smoothstep } from '@launch-engine/story';
import { StoryClockService, StoryTick } from '@launch-pages/shared/ui';
import { LaunchScore } from '../classes/launch-score.class';
import { SoundVoice } from '../types/sound.interface';

/**
 * The soundtrack, synthesised in the browser: the music, the engine rumble, the rush through the window,
 * the broadcast blips, the hum of the black hole and the warp at the end. It starts with the reader's first click, tap or key press, unless they chose silence.
 */
@Injectable()
export class LaunchSoundService {
  private readonly clock = inject(StoryClockService);
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private score: LaunchScore | null = null;
  private readonly voices = new Map<string, SoundVoice>();
  private liveWasOn = false;
  private collapseFired = false;
  private warpFired = false;

  constructor() {
    effect(() => {
      const on = this.clock.soundOn();
      if (on) this.start();
      else if (this.master && this.context) this.master.gain.setTargetAtTime(0, this.context.currentTime, 0.2);
    });
    const stop = this.clock.listen((tick) => this.update(tick));
    const document = inject(DOCUMENT);
    const gestures = ['pointerdown', 'keydown', 'touchend'] as const;
    const wake = (event: Event): void => {
      const target = event.target as Element | null;
      if (target?.closest?.('[data-sound-switch]')) return;
      for (const name of gestures) document.removeEventListener(name, wake, true);
      if (!this.clock.soundChosen() && !this.clock.soundOn()) this.clock.soundOn.set(true);
    };
    afterNextRender(() => {
      for (const name of gestures) document.addEventListener(name, wake, true);
    });
    inject(DestroyRef).onDestroy(() => {
      stop();
      for (const name of gestures) document.removeEventListener(name, wake, true);
      void this.context?.close();
    });
  }

  private start(): void {
    if (!this.context) {
      const context = new AudioContext();
      this.context = context;
      this.master = context.createGain();
      this.master.gain.value = 0;
      this.master.connect(context.destination);
      this.score = new LaunchScore(context, this.master);
      this.createNoiseVoice(context, 'rumble', 'lowpass', 160, 0.7, true);
      this.createNoiseVoice(context, 'rush', 'bandpass', 900, 1.2, false);
      this.createHum(context);
      this.createNoiseVoice(context, 'warp', 'bandpass', 400, 2.5, false);
    }
    void this.context.resume();
    this.master?.gain.setTargetAtTime(0.32, this.context.currentTime, 0.4);
  }

  private update({ frame, warp }: StoryTick): void {
    const context = this.context;
    if (!context || !this.clock.soundOn()) return;
    const s = frame.screens;
    const p = frame.p;
    const ignite = smoothstep(4.45, 4.62, s) * (1 - smoothstep(9.6, 10.2, s));
    const climb = 1 - smoothstep(6.4, 8.4, s) * 0.7;
    this.level('rumble', ignite * climb * 0.9);
    this.level('rush', Math.sin(Math.PI * p.windowPush) * 0.5 + p.superSpeed * (1 - p.superSpeed) * 0.6);
    const k = clamp((s - 13.163) / 2);
    this.level('hum', s > 13.163 ? (0.2 + 0.8 * k * k) * (1 - p.collapse) * 0.5 : 0);
    this.score?.update(s);
    this.level('warp', warp > 0 ? Math.min(1, warp * 2) * (1 - smoothstep(0.85, 1, warp)) : 0);
    this.voices.get('warp')?.filter?.frequency.setTargetAtTime(300 + warp * 3200, context.currentTime, 0.05);

    const liveOn = s >= 10.4 && s < 12.7;
    if (liveOn && !this.liveWasOn) {
      this.blip(880, 0);
      this.blip(1320, 0.3);
      this.blip(1760, 0.45);
    }
    if (!liveOn && this.liveWasOn) this.blip(440, 0, 0.4);
    this.liveWasOn = liveOn;
    if (p.collapse > 0.85 && !this.collapseFired) this.impact();
    if (p.collapse < 0.5) this.collapseFired = false;
    if (warp > 0 && !this.warpFired) {
      this.warpFired = true;
      this.sweep();
    }
    if (warp === 0) this.warpFired = false;
  }

  private level(name: string, value: number): void {
    const voice = this.voices.get(name);
    if (!voice || !this.context || Math.abs(voice.level - value) < 0.002) return;
    voice.level = value;
    voice.gain.gain.setTargetAtTime(value, this.context.currentTime, 0.12);
  }

  private createHum(context: AudioContext): void {
    const gain = context.createGain();
    gain.gain.value = 0;
    for (const frequency of [41.2, 61.7, 82.4]) {
      const oscillator = context.createOscillator();
      oscillator.type = 'sine';
      oscillator.frequency.value = frequency;
      const part = context.createGain();
      part.gain.value = 0.35;
      oscillator.connect(part).connect(gain);
      oscillator.start();
    }
    gain.connect(this.master as GainNode);
    this.voices.set('hum', { gain, level: 0 });
  }

  private createNoiseVoice(
    context: AudioContext,
    name: string,
    type: BiquadFilterType,
    frequency: number,
    q: number,
    brown: boolean,
  ): void {
    const length = context.sampleRate * 2;
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      last = brown ? (last + 0.02 * white) / 1.02 : white;
      data[i] = brown ? last * 3.5 : white * 0.5;
    }
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const filter = context.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = frequency;
    filter.Q.value = q;
    const gain = context.createGain();
    gain.gain.value = 0;
    source
      .connect(filter)
      .connect(gain)
      .connect(this.master as GainNode);
    source.start();
    const voice = { gain, level: 0, filter };
    this.voices.set(name, voice);
  }

  private blip(frequency: number, delay: number, length = 0.18): void {
    const context = this.context;
    if (!context || !this.master) return;
    const at = context.currentTime + delay;
    const oscillator = context.createOscillator();
    oscillator.type = 'triangle';
    oscillator.frequency.setValueAtTime(frequency, at);
    oscillator.frequency.exponentialRampToValueAtTime(frequency * 1.5, at + length);
    const gain = context.createGain();
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(0.12, at + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
    oscillator.connect(gain).connect(this.master);
    oscillator.start(at);
    oscillator.stop(at + length + 0.05);
  }

  private impact(): void {
    const context = this.context;
    if (!context || !this.master) return;
    this.collapseFired = true;
    const at = context.currentTime;
    const oscillator = context.createOscillator();
    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(120, at);
    oscillator.frequency.exponentialRampToValueAtTime(28, at + 1.4);
    const gain = context.createGain();
    gain.gain.setValueAtTime(0.5, at);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 1.6);
    oscillator.connect(gain).connect(this.master);
    oscillator.start(at);
    oscillator.stop(at + 1.7);
  }

  private sweep(): void {
    const context = this.context;
    if (!context || !this.master) return;
    const at = context.currentTime;
    const oscillator = context.createOscillator();
    oscillator.type = 'sawtooth';
    oscillator.frequency.setValueAtTime(80, at);
    oscillator.frequency.exponentialRampToValueAtTime(1200, at + 1.8);
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(400, at);
    filter.frequency.exponentialRampToValueAtTime(5000, at + 1.8);
    const gain = context.createGain();
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(0.18, at + 1.2);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 2.2);
    oscillator.connect(filter).connect(gain).connect(this.master);
    oscillator.start(at);
    oscillator.stop(at + 2.3);
  }
}
