/** The launch pose at one scroll position, in page pixels and degrees (clockwise, like CSS). */
export interface LaunchPose {
  readonly seatX: number;
  readonly seatY: number;
  readonly padBase: number;
  readonly towerHeight: number;
  readonly originX: number;
  readonly originY: number;
  readonly offsetX: number;
  readonly offsetY: number;
  readonly angle: number;
  readonly roll: number;
  readonly climb: number;
  readonly ignition: number;
  readonly pan: number;
}

/** A piece of the rocket that can be revealed and dropped on its own. */
export interface RocketPart {
  readonly index: number;
  readonly minY: number;
  readonly maxY: number;
}
