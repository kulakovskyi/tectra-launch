import { StoryFrame } from '@launch-engine/story';

/** One tick of the story: scroll progress and the clock. */
export interface StoryTick {
  readonly frame: StoryFrame;
  readonly time: number;
  readonly dt: number;
  readonly width: number;
  readonly height: number;
  readonly pointerX: number;
  readonly pointerY: number;
  /** Forward warp at the end of the page, 0…1 over its 1.9 s burn. */
  readonly warp: number;
  /** Landing back at the top after the warp, 1 → 0 over 0.9 s. */
  readonly landing: number;
  /** How far the reader pushes past the end of the page, 0…1. */
  readonly overscroll: number;
}

/** A callback that runs every animation frame with the current tick. */
export type StoryListener = (tick: StoryTick) => void;
