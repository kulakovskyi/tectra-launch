import { ChangeDetectionStrategy, Component, ElementRef, viewChild, viewChildren } from '@angular/core';
import { clamp, launchPose, smoothstep } from '@launch-engine/story';
import { CutFrameComponent, StageSlotDirective, StoryListenerDirective, StoryTick } from '@launch-pages/shared/ui';
import { BLUEPRINT_COPY } from '../../data/story-copy.data';

/** The launch pad on a blueprint grid: the red frame around the tower, the countdown and the three steps. */
@Component({
  selector: 'lx-blueprint-section',
  imports: [CutFrameComponent, StageSlotDirective],
  templateUrl: './blueprint-section.component.html',
  styleUrl: './blueprint-section.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'lx-blueprint-section' },
})
export class BlueprintSectionComponent extends StoryListenerDirective {
  protected readonly copy = BLUEPRINT_COPY;
  protected readonly date = new Date().toISOString().slice(0, 10);
  private readonly slot = viewChild.required<ElementRef<HTMLElement>>('slot');
  private readonly frame = viewChild.required<ElementRef<HTMLElement>>('frame');
  private readonly grid = viewChild.required<ElementRef<HTMLElement>>('grid');
  private readonly clockText = viewChild.required<ElementRef<HTMLElement>>('countdown');
  private readonly steps = viewChildren<ElementRef<HTMLElement>>('step');
  private readonly markers = viewChildren<ElementRef<HTMLElement>>('marker');
  private shownClock = '';

  protected onTick({ frame, time, width, height }: StoryTick): void {
    const s = frame.screens;
    const visible = s > 2.0 && s < 10.3;
    this.host.style.visibility = visible ? 'visible' : 'hidden';
    if (!visible) return;
    const rect = this.slot().nativeElement.getBoundingClientRect();
    const pose = launchPose(s, rect, width, height, time);
    const transform = `translate(${(pose.offsetX - pose.pan).toFixed(2)}px, ${pose.offsetY.toFixed(2)}px) rotate(${pose.angle.toFixed(3)}deg)`;
    const frameElement = this.frame().nativeElement;
    frameElement.style.transformOrigin = `${(pose.originX - rect.left).toFixed(2)}px ${(pose.originY - rect.top).toFixed(2)}px`;
    frameElement.style.transform = transform;
    const grid = this.grid().nativeElement;
    grid.style.transformOrigin = `${pose.originX.toFixed(2)}px ${pose.originY.toFixed(2)}px`;
    grid.style.transform = transform;
    this.setVar(grid, '--o', 1 - clamp((s - 5.3) / (7 - 5.3)));
    this.setVar(frameElement, '--in', smoothstep(2.35, 2.7, s) * (1 - smoothstep(6.2, 6.8, s)));

    const strip = Math.min(1.5, s - 3.15);
    const stepPos = strip / 0.5;
    const after = s > 4.6 ? 0.12 + (s - 4.6) / 0.5 : 0;
    this.steps().forEach((step, k) => {
      const distance = Math.max(Math.abs(stepPos - k), after);
      const focus = 1 - smoothstep(0, 1, clamp((distance - 0.12) / 0.5));
      const element = step.nativeElement;
      this.setVar(element, '--focus', focus);
      this.setVar(element, '--y', (k - stepPos) * 0.36);
      this.setVar(element, '--tilt', pose.roll);
      this.setVar(element, '--gone', 1 - smoothstep(2.2, 2.6, s) + smoothstep(5.0, 5.6, s));
    });
    this.markers().forEach((marker, k) => {
      const active = Math.abs(stepPos - (2 - k)) < 0.5 || (s > 4.6 && k === 0);
      marker.nativeElement.classList.toggle('lx-blueprint__marker--on', active);
    });

    const seconds = Math.round(10 * (4.6 - s));
    const sign = seconds >= 0 ? '-' : '+';
    const value = Math.abs(seconds);
    const text = `T${sign}00:00:${String(Math.min(99, value)).padStart(2, '0')}`;
    if (text !== this.shownClock) {
      this.shownClock = text;
      this.clockText().nativeElement.textContent = text;
    }
  }
}
