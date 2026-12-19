import { ChangeDetectionStrategy, Component, ElementRef, viewChild } from '@angular/core';
import { clamp, smoothstep } from '@launch-engine/story';
import { StoryListenerDirective, StoryTick } from '@launch-pages/shared/ui';
import { PROBLEM_COPY } from '../../data/story-copy.data';

/** Two headlines in space, behind the feature disc. */
@Component({
  selector: 'lx-problem-section',
  templateUrl: './problem-section.component.html',
  styleUrl: './problem-section.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'lx-problem-section' },
})
export class ProblemSectionComponent extends StoryListenerDirective {
  protected readonly copy = PROBLEM_COPY;
  private readonly first = viewChild.required<ElementRef<HTMLElement>>('first');
  private readonly second = viewChild.required<ElementRef<HTMLElement>>('second');
  private readonly note = viewChild.required<ElementRef<HTMLElement>>('note');

  protected onTick({ frame }: StoryTick): void {
    const s = frame.screens;
    this.host.style.visibility = s > 0.8 && s < 3.6 ? 'visible' : 'hidden';
    const drift = smoothstep(0.02, 3.5, s) * 33 + smoothstep(2.0, 3.5, s) * 40;
    this.setVar(this.host, '--drift', drift);
    this.setVar(this.host, '--out', 1 - smoothstep(2.05, 2.45, s));
    this.place(this.first().nativeElement, clamp((s - 1.0) / 0.62));
    this.place(this.second().nativeElement, clamp((s - 1.3) / 0.62));
    this.place(this.note().nativeElement, clamp((s - 1.45) / 0.31), 0.3);
  }

  private place(element: HTMLElement, t: number, rise = 1): void {
    const eased = smoothstep(0, 1, t);
    this.setVar(element, '--o', eased);
    this.setVar(element, '--rise', Math.pow(1 - t, 3) * 8 * rise);
  }
}
