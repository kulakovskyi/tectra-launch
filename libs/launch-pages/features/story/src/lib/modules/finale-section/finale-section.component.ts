import { ChangeDetectionStrategy, Component, ElementRef, viewChild } from '@angular/core';
import { clamp, smoothstep } from '@launch-engine/story';
import { LogoComponent, NpmPillComponent, StoryListenerDirective, StoryTick } from '@launch-pages/shared/ui';
import { FINALE_COPY } from '../../data/story-copy.data';

/** The fall into the black hole with the last headline, and the footer with the wordmark and the links. */
@Component({
  selector: 'lx-finale-section',
  imports: [LogoComponent, NpmPillComponent],
  templateUrl: './finale-section.component.html',
  styleUrl: './finale-section.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'lx-finale-section' },
})
export class FinaleSectionComponent extends StoryListenerDirective {
  protected readonly copy = FINALE_COPY;
  private readonly headline = viewChild.required<ElementRef<HTMLElement>>('headline');
  private readonly footer = viewChild.required<ElementRef<HTMLElement>>('footer');

  protected onTick({ frame, warp, height }: StoryTick): void {
    const s = frame.screens;
    const visible = s > 13.6;
    this.host.style.visibility = visible ? 'visible' : 'hidden';
    if (!visible) return;
    const l = (s - 13.163) / 2;
    const lift = 0.32 - clamp((s - 14.2) / 2.4) * 0.5;
    const clearOfBar = smoothstep(0.03, 0.15, lift);
    const reveal = smoothstep(0, 1, (l - 0.5) / 0.35) * (1 - smoothstep(16.0, 16.6, s)) * clearOfBar;
    const headline = this.headline().nativeElement;
    this.setVar(headline, '--o', reveal);
    this.setVar(headline, '--y', lift * height);
    const footer = this.footer().nativeElement;
    const show = smoothstep(19.15, 19.45, s);
    const a = smoothstep(0, 1, warp / 0.6);
    this.setVar(footer, '--o', show * (1 - a));
    this.setVar(footer, '--a', a);
    footer.style.pointerEvents = show > 0.5 && warp === 0 ? 'auto' : 'none';
  }
}
