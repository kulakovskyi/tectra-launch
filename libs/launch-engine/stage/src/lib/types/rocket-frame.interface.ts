/** What the rocket scene needs for one frame. */
export interface RocketFrame {
  readonly time: number;
  readonly dt: number;
  readonly width: number;
  readonly height: number;
  readonly pixelRatio: number;
  readonly screens: number;
  readonly tower?: DOMRect;
  readonly xray?: DOMRect;
  readonly fall: number;
  readonly swallowed: number;
}
