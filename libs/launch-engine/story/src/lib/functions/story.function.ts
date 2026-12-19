import { STORY_CHAPTERS, STORY_SCREENS } from '../data/story.data';
import { StoryChapterId, StoryFrame } from '../types/story.interface';
import { range } from './math.function';

/** Progress of every chapter at a scroll position given in screens. */
export function storyAt(screens: number): StoryFrame {
  const p = {} as Record<StoryChapterId, number>;
  for (const chapter of STORY_CHAPTERS) p[chapter.id] = range(screens, chapter.start, chapter.end);
  return { screens, total: STORY_SCREENS, p };
}

/** Start of a chapter in screens. */
export function chapterStart(id: StoryChapterId): number {
  return STORY_CHAPTERS.find((chapter) => chapter.id === id)?.start ?? 0;
}
