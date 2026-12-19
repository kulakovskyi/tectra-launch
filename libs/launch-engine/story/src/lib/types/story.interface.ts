/** One stretch of the scroll story, measured in screens (1 = one viewport height of scroll). */
export interface StoryChapter {
  readonly id: StoryChapterId;
  readonly start: number;
  readonly end: number;
}

/** Every named stretch of the story. */
export type StoryChapterId =
  | 'heroOut'
  | 'toSpace'
  | 'problem'
  | 'problemA'
  | 'problemB'
  | 'toBlueprint'
  | 'blueprint'
  | 'steps'
  | 'ignition'
  | 'climb'
  | 'follow'
  | 'roll'
  | 'gridFade'
  | 'curtain'
  | 'staging'
  | 'pan'
  | 'wave'
  | 'windowPush'
  | 'superSpeed'
  | 'live'
  | 'hubble'
  | 'drop'
  | 'fall'
  | 'headline'
  | 'absorb'
  | 'collapse'
  | 'stretch';

/** Progress 0…1 of every chapter for one scroll position, plus the raw position. */
export interface StoryFrame {
  readonly screens: number;
  readonly total: number;
  readonly p: Readonly<Record<StoryChapterId, number>>;
}
