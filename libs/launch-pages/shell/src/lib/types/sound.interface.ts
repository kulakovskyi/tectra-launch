/** One continuous layer of the soundtrack and the level it is heading to. */
export interface SoundVoice {
  readonly gain: GainNode;
  readonly filter?: BiquadFilterNode;
  level: number;
}
