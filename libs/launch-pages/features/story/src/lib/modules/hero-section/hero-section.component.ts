import { ChangeDetectionStrategy, Component, ElementRef, viewChild } from '@angular/core';
import { clamp, smoothstep } from '@launch-engine/story';
import { LogoComponent, StoryListenerDirective, StoryTick } from '@launch-pages/shared/ui';
import { HERO_COPY } from '../../data/story-copy.data';

/** The intro: wordmark, tagline and the prompts, sitting above the ring of discs. */
@Component({
  selector: 'lx-hero-section',
  imports: [LogoComponent],
  templateUrl: './hero-section.component.html',
  styleUrl: './hero-section.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'lx-hero-section' },
})
export class HeroSectionComponent extends StoryListenerDirective {
  protected readonly copy = HERO_COPY;
  private readonly intro = viewChild.required<ElementRef<HTMLElement>>('intro');
  private readonly next = viewChild.required<ElementRef<HTMLElement>>('next');
  private readonly prompt = viewChild.required<ElementRef<HTMLElement>>('prompt');

  protected goNext(): void {
    this.clock.scrollTo(1.05, 1.4);
  }

  protected onTick({ frame, time, landing }: StoryTick): void {
    const s = frame.screens;
    const leave = clamp(s / 0.49);
    const intro = this.intro().nativeElement;
    this.setVar(intro, '--leave', leave);
    this.setVar(intro, '--landing', landing);
    this.host.style.visibility = s > 1.2 ? 'hidden' : 'visible';
    const nextIn = smoothstep(0.8, 1.6, time) * (1 - smoothstep(0.05, 0.3, s));
    this.setVar(this.next().nativeElement, '--in', nextIn);

    const promptActive = !this.clock.soundOn() && s < 0.2 && this.clock.loaded();
    const cycle = promptActive ? Math.max(0, time - 3.5) % 7.2 : -1;
    const words = cycle < 0 ? 0 : cycle < 1.2 ? smoothstep(0, 1.2, cycle) : cycle < 3 ? 1 : cycle < 4.2 ? 1 - smoothstep(3, 4.2, cycle) : 0;
    const promptIn =
      cycle < 0
        ? 0
        : cycle < 0.2
          ? 0
          : cycle < 0.8
            ? smoothstep(0.2, 0.8, cycle)
            : cycle < 2.8
              ? 1
              : cycle < 3.6
                ? 1 - smoothstep(2.8, 3.6, cycle)
                : 0;
    this.setVar(intro, '--hush', words);
    this.setVar(this.prompt().nativeElement, '--in', promptIn);
  }

  protected enableSound(): void {
    this.clock.soundOn.set(true);
  }
}
