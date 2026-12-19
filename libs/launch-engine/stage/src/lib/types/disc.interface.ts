/** What the disc field needs for one frame. */
export interface DiscFrame {
  readonly time: number;
  readonly dt: number;
  readonly width: number;
  readonly height: number;
  readonly pixelRatio: number;
  readonly screens: number;
  readonly tearIn: number;
  readonly tearOut: number;
  readonly revealAt: number;
  readonly pointerX: number;
  readonly pointerY: number;
  readonly pointerActive: boolean;
}
