import { Injectable, signal } from '@angular/core';
import { StageSlot } from '@launch-engine/story';
import { StoryListener, StoryTick } from '../types/story-clock.interface';

/**
 * The heartbeat of the page, provided by the layout: it hands every listener the scroll story
 * once per animation frame, keeps the DOM elements the stage draws into, and the sound switch.
 * Listeners write styles directly, so scrolling never runs change detection.
 */
@Injectable()
export class StoryClockService {
  readonly soundOn = signal(false);
  readonly soundChosen = signal(false);
  readonly loaded = signal(false);
  readonly slots = new Map<StageSlot, HTMLElement>();
  private readonly listeners = new Set<StoryListener>();
  private navigator: ((screens: number, duration?: number) => void) | null = null;
  private last: StoryTick | null = null;

  listen(listener: StoryListener): () => void {
    this.listeners.add(listener);
    if (this.last) listener(this.last);
    return () => this.listeners.delete(listener);
  }

  emit(tick: StoryTick): void {
    this.last = tick;
    for (const listener of this.listeners) listener(tick);
  }

  attachNavigator(navigate: (screens: number, duration?: number) => void): void {
    this.navigator = navigate;
  }

  scrollTo(screens: number, duration = 1.4): void {
    this.navigator?.(screens, duration);
  }

  toggleSound(): void {
    this.soundChosen.set(true);
    this.soundOn.update((on) => !on);
  }
}
