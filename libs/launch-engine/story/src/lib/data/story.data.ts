import { StoryChapter } from '../types/story.interface';

export const STORY_SCREENS = 19.45;

export const STORY_CHAPTERS: readonly StoryChapter[] = [
  { id: 'heroOut', start: 0, end: 0.49 },
  { id: 'toSpace', start: 0.33, end: 1.37 },
  { id: 'problem', start: 0.02, end: 3.5 },
  { id: 'problemA', start: 1.0, end: 2.9 },
  { id: 'problemB', start: 1.3, end: 3.2 },
  { id: 'toBlueprint', start: 2.05, end: 2.64 },
  { id: 'blueprint', start: 2.3, end: 4.6 },
  { id: 'steps', start: 3.15, end: 4.15 },
  { id: 'ignition', start: 4.3, end: 4.6 },
  { id: 'climb', start: 4.6, end: 6.15 },
  { id: 'follow', start: 4.84, end: 6.04 },
  { id: 'roll', start: 5.0, end: 6.15 },
  { id: 'gridFade', start: 5.3, end: 7.0 },
  { id: 'curtain', start: 5.81, end: 7.0 },
  { id: 'staging', start: 6.21, end: 8.25 },
  { id: 'pan', start: 6.15, end: 10.063 },
  { id: 'wave', start: 9.3, end: 9.31 },
  { id: 'windowPush', start: 9.65, end: 10.2 },
  { id: 'superSpeed', start: 10.063, end: 12.7 },
  { id: 'live', start: 10.4, end: 12.7 },
  { id: 'hubble', start: 10.11, end: 11.61 },
  { id: 'drop', start: 13.163, end: 15.163 },
  { id: 'fall', start: 13.163, end: 19.45 },
  { id: 'headline', start: 14.163, end: 16.4 },
  { id: 'absorb', start: 17.083, end: 18.343 },
  { id: 'collapse', start: 18.343, end: 19.003 },
  { id: 'stretch', start: 19.003, end: 19.45 },
];
