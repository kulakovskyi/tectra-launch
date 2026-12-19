import { StoryFrame } from './story.interface';

/** Named DOM elements whose boxes the stage draws into. */
export type StageSlot = 'tower' | 'miniDisc' | 'miniSat' | 'engineCard' | 'xrayCard' | 'pip' | 'wall' | 'receipt' | 'shadow';

/** What the stage needs to draw one frame. */
export interface StageInput {
  readonly story: StoryFrame;
  readonly time: number;
  readonly dt: number;
  readonly pointerX: number;
  readonly pointerY: number;
  readonly pointerActive: boolean;
  readonly revealAt: number;
  readonly slots: Partial<Record<StageSlot, DOMRect>>;
  readonly slotOpacity: Partial<Record<StageSlot, number>>;
  readonly warp: number;
  readonly landing: number;
  readonly overscroll: number;
}
