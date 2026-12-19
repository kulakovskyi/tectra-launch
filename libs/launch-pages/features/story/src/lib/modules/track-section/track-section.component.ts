import { ChangeDetectionStrategy, Component, ElementRef, viewChild } from '@angular/core';
import { clamp, smoothstep } from '@launch-engine/story';
import { StageSlotDirective, StoryListenerDirective, StoryTick } from '@launch-pages/shared/ui';
import { TxButton } from '@tectra-ng/ui/button';
import { TxTag } from '@tectra-ng/ui/tag';
import { RECEIPT_COPY, TRACK_COPY, WALL_COPY } from '../../data/story-copy.data';
import { windowPanes } from '../../functions/window-panes.function';

/** The horizontal stretch while the rocket flies: the claim, the receipt, the docs, the x-ray card and the station wall. */
@Component({
  selector: 'lx-track-section',
  imports: [StageSlotDirective, TxButton, TxTag],
  templateUrl: './track-section.component.html',
  styleUrl: './track-section.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'lx-track-section' },
})
export class TrackSectionComponent extends StoryListenerDirective {
  protected readonly copy = TRACK_COPY;
  protected readonly receipt = RECEIPT_COPY;
  protected readonly wallCopy = WALL_COPY;
  private readonly strip = viewChild.required<ElementRef<HTMLElement>>('strip');
  private readonly curtain = viewChild.required<ElementRef<HTMLElement>>('curtain');
  private readonly wallPanel = viewChild.required<ElementRef<HTMLElement>>('wall');
  private readonly wallShape = viewChild.required<ElementRef<SVGPathElement>>('wallShape');
  private readonly bezel = viewChild.required<ElementRef<SVGGElement>>('bezel');
  private readonly glass = viewChild.required<ElementRef<SVGGElement>>('glass');
  private readonly wallSvg = viewChild.required<ElementRef<SVGSVGElement>>('wallSvg');
  private readonly windows = viewChild.required<ElementRef<HTMLElement>>('windows');
  private readonly replayButton = viewChild.required('replayButton', { read: ElementRef<HTMLElement> });
  private swing = 0;
  private swingVelocity = 0;
  private builtFor = '';

  protected replay(): void {
    this.clock.scrollTo(4.45, 2.4);
  }

  protected onTick({ frame, width, height, time, dt }: StoryTick): void {
    const s = frame.screens;
    const visible = s > 5.6 && s < 10.35;
    this.host.style.visibility = visible ? 'visible' : 'hidden';
    if (!visible) return;
    const pan = clamp((s - 6.15) / (10.063 - 6.15)) * 4.2859 * width;
    this.strip().nativeElement.style.transform = `translate3d(${(-pan).toFixed(1)}px, 0, 0)`;

    const ring = clamp((s - 5.81) / (7 - 5.81));
    const cover = (Math.hypot(width, height) / (height * 0.52)) * 1.15;
    const ringScale = 1 + (cover - 1) * ring * (1 + ring) * 0.5;
    const curtain = this.curtain().nativeElement;
    this.setVar(curtain, '--s', ringScale);
    this.setVar(curtain, '--o', clamp((s - 5.81) / 0.45));

    const receiptX = 1.99 * width - pan;
    const wind = Math.exp(-Math.pow((receiptX + width * 0.135 - width * 0.5) / (width * 0.18), 2));
    const force = wind * 9 * Math.sin(time * 22) + wind * 24 - this.swing * 18 - this.swingVelocity * 2.2;
    this.swingVelocity += force * dt;
    this.swing += this.swingVelocity * dt;
    this.setVar(this.host, '--swing', this.swing);
    this.setVar(this.host, '--flutter', wind);

    this.layoutWall();
    const push = smoothstep(9.62, 10.08, s);
    const panel = this.wallPanel().nativeElement;
    const windows = this.windows().nativeElement;
    const middle = windowPanes(windows.offsetWidth, windows.offsetHeight)[1];
    const localX = windows.offsetLeft + middle.cx;
    const localY = windows.offsetTop + middle.cy;
    const screenX = panel.offsetLeft - pan + localX;
    const screenY = panel.offsetTop + localY;
    const k = Math.max(width / middle.w, height / middle.h) * 1.3;
    const through = smoothstep(9.98, 10.34, s);
    const scale = (1 / (1 - push * (1 - 1 / k))) * (1 + through * through * 5);
    panel.style.transformOrigin = `${localX.toFixed(1)}px ${localY.toFixed(1)}px`;
    panel.style.transform =
      push > 0
        ? `translate(${(push * (width / 2 - screenX)).toFixed(1)}px, ${(push * (height / 2 - screenY)).toFixed(1)}px) scale(${scale.toFixed(4)})`
        : '';
    this.replayButton().nativeElement.style.opacity = (1 - smoothstep(9.6, 9.78, s)).toFixed(3);
    this.glass().nativeElement.style.opacity = (1 - smoothstep(0, 0.5, push)).toFixed(3);
    panel.style.opacity = (1 - smoothstep(10.16, 10.33, s)).toFixed(3);
    this.setVar(this.host, '--wall-left', panel.offsetLeft - pan);
  }

  private layoutWall(): void {
    const svg = this.wallSvg().nativeElement;
    const windows = this.windows().nativeElement;
    const w = windows.offsetWidth;
    const h = windows.offsetHeight;
    const panel = this.wallPanel().nativeElement;
    const key = `${w}x${h}x${panel.offsetWidth}x${panel.offsetHeight}`;
    if (key === this.builtFor) return;
    this.builtFor = key;
    svg.setAttribute('viewBox', `0 0 ${w.toFixed(1)} ${h.toFixed(1)}`);
    const panes = windowPanes(w, h);
    const left = -windows.offsetLeft;
    const top = -windows.offsetTop - h;
    const right = panel.offsetWidth - windows.offsetLeft + w;
    const bottom = panel.offsetHeight - windows.offsetTop + h;
    const outer = `M${left},${top}H${right}V${bottom}H${left}Z`;
    this.wallShape().nativeElement.setAttribute('d', outer + panes.map((pane) => pane.path).join(''));
    const bezel = this.bezel().nativeElement;
    bezel.replaceChildren();
    const glass = this.glass().nativeElement;
    glass.replaceChildren();
    const ns = 'http://www.w3.org/2000/svg';
    for (const pane of panes) {
      for (const [stroke, widthPx, extra] of [
        ['rgb(0 0 0 / 0.07)', h * 0.11, 'lx-wall__shadow'],
        ['#fbfbfb', h * 0.075, 'lx-wall__frame'],
        ['#dcdcdc', h * 0.012, 'lx-wall__frame-edge'],
        ['#2a2a2a', 2, 'lx-wall__frame-inner'],
      ] as const) {
        const path = document.createElementNS(ns, 'path');
        path.setAttribute('d', pane.path);
        path.setAttribute('fill', 'none');
        path.setAttribute('stroke', stroke);
        path.setAttribute('stroke-width', String(widthPx));
        path.setAttribute('stroke-linejoin', 'round');
        path.setAttribute('class', extra);
        bezel.appendChild(path);
      }
      const sheen = document.createElementNS(ns, 'path');
      sheen.setAttribute('d', pane.path);
      sheen.setAttribute('fill', 'url(#lx-glass)');
      glass.appendChild(sheen);
    }
  }
}
