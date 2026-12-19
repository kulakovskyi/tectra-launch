import { ChangeDetectionStrategy, Component, ElementRef, viewChild } from '@angular/core';
import { clamp, smoothstep } from '@launch-engine/story';
import { LogoComponent, NpmPillComponent, StoryListenerDirective, StoryTick } from '@launch-pages/shared/ui';

/** The pinned chrome: the logo pill at the top, the sound switch and the install pill at the bottom. */
@Component({
  selector: 'lx-top-bar',
  imports: [LogoComponent, NpmPillComponent],
  templateUrl: './top-bar.component.html',
  styleUrl: './top-bar.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'lx-top-bar', '[class.lx-top-bar--sound]': 'clock.soundOn()' },
})
export class TopBarComponent extends StoryListenerDirective {
  private readonly bar = viewChild.required<ElementRef<HTMLElement>>('bar');
  private readonly pill = viewChild.required<ElementRef<HTMLElement>>('pill');
  protected readonly bars = Array.from({ length: 9 }, (_, i) => i);

  protected toggleSound(): void {
    this.clock.toggleSound();
  }

  protected onTick({ frame }: StoryTick): void {
    const s = frame.screens;
    const logo = smoothstep(0.25, 0.5, s);
    const night = s < 2.4 ? smoothstep(0.5, 1.1, s) : s < 9.9 ? 0 : 1;
    this.setVar(this.host, '--lx-bar-logo', logo);
    this.setVar(this.host, '--lx-bar-night', night);
    const pillIn =
      smoothstep(0.35, 0.6, s) * (1 - smoothstep(13.7, 14.0, s) * (1 - smoothstep(16.6, 16.9, s))) * (1 - smoothstep(18.9, 19.1, s));
    this.setVar(this.pill().nativeElement, '--lx-pill-in', clamp(pillIn));
    this.bar().nativeElement.dataset['zone'] = night > 0.5 ? 'night' : 'day';
  }
}
