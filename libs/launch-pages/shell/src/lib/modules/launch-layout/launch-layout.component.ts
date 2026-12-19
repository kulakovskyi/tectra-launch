import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, afterNextRender, inject, viewChild } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { STORY_SCREENS, StageSlot, clamp, storyAt } from '@launch-engine/story';
import { StoryClockService } from '@launch-pages/shared/ui';
import { LAUNCH_SCROLL_EASE, LOOP_BURN_SECONDS, LOOP_LAND_SECONDS, LOOP_PUSH } from '../../data/shell.data';
import { spinFavicon } from '../../functions/favicon.function';
import { LaunchSoundService } from '../../services/launch-sound.service';
import { TopBarComponent } from '../top-bar/top-bar.component';
import { renderedOpacity } from '../../functions/rendered-opacity.function';

@Component({
  selector: 'lx-launch-layout',
  imports: [RouterOutlet, TopBarComponent],
  templateUrl: './launch-layout.component.html',
  styleUrl: './launch-layout.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [StoryClockService, LaunchSoundService],
  host: { class: 'lx-launch-layout' },
})
export class LaunchLayoutComponent {
  private readonly clock = inject(StoryClockService);
  private readonly sound = inject(LaunchSoundService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly backCanvas = viewChild.required<ElementRef<HTMLCanvasElement>>('back');
  private readonly frontCanvas = viewChild.required<ElementRef<HTMLCanvasElement>>('front');
  private readonly veil = viewChild.required<ElementRef<HTMLElement>>('veil');

  constructor() {
    afterNextRender(() => void this.start());
  }

  private async start(): Promise<void> {
    const [{ default: Lenis }, { LaunchStage }] = await Promise.all([import('lenis'), import('@launch-engine/stage')]);
    const view = window;
    const reduced = view.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const coarse = view.matchMedia('(pointer: coarse)').matches;
    const stage = new LaunchStage(this.backCanvas().nativeElement, this.frontCanvas().nativeElement);
    const lenis = new Lenis({ autoRaf: false, lerp: reduced ? 1 : 0.1 });
    let width = 0;
    let height = 0;
    const resize = () => {
      width = view.innerWidth;
      height = view.innerHeight;
      this.host.style.setProperty('--lx-vh', `${height}px`);
      this.host.style.setProperty('--lx-story-height', `${(STORY_SCREENS + 1) * height}px`);
      stage.resize(width, height, view.devicePixelRatio || 1);
      lenis.resize();
    };
    resize();
    view.addEventListener('resize', resize);

    const pointer = { x: 0, y: 0, active: false };
    const onLeave = () => (pointer.active = false);
    view.document.addEventListener('pointerleave', onLeave);
    const onPointer = (event: PointerEvent) => {
      pointer.active = true;
      pointer.x = (event.clientX / width) * 2 - 1;
      pointer.y = -((event.clientY / height) * 2 - 1);
    };
    view.addEventListener('pointermove', onPointer, { passive: true });

    let over = 0;
    let warpStart = -1;
    let landStart = -1;
    let clockTime = 0;
    const atEnd = () => lenis.scroll >= lenis.limit - 2;
    const onWheel = (event: WheelEvent) => {
      if (coarse || warpStart >= 0 || landStart >= 0) return;
      if (atEnd() && event.deltaY > 0) over = Math.min(1, over + event.deltaY / (LOOP_PUSH * height * 1.25));
      else if (event.deltaY < 0) over = Math.max(0, over + event.deltaY / (LOOP_PUSH * height));
      if (over >= 1) {
        warpStart = clockTime;
        over = 0;
        lenis.stop();
      }
    };
    view.addEventListener('wheel', onWheel, { passive: true });

    this.clock.attachNavigator((screens, duration = 1.4) => lenis.scrollTo(screens * height, { duration, easing: LAUNCH_SCROLL_EASE }));

    const revealAt = 0.25;
    const slots: Partial<Record<StageSlot, DOMRect>> = {};
    const slotOpacity: Partial<Record<StageSlot, number>> = {};
    let last = performance.now();
    let frameId = 0;
    const loop = (now: number) => {
      frameId = view.requestAnimationFrame(loop);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      clockTime += dt;
      lenis.raf(now);
      if (!atEnd()) over = Math.max(0, over - dt * 1.5);
      let warp = 0;
      if (warpStart >= 0) {
        warp = clamp((clockTime - warpStart) / (reduced ? 0.25 : LOOP_BURN_SECONDS));
        if (warp >= 1) {
          warpStart = -1;
          landStart = clockTime;
          lenis.scrollTo(0, { immediate: true, force: true });
          view.scrollTo(0, 0);
          lenis.start();
        }
      }
      let landing = 0;
      if (landStart >= 0) {
        const e = clamp((clockTime - landStart) / (reduced ? 0.2 : LOOP_LAND_SECONDS));
        landing = Math.pow(1 - e, 3);
        if (e >= 1) landStart = -1;
      }
      const white = warp > 0 ? Math.pow(clamp((warp - 0.9) / 0.1), 3) : landing > 0 ? 1 - clamp((1 - Math.cbrt(landing)) / 0.85) : 0;
      this.veil().nativeElement.style.opacity = white.toFixed(3);

      const screens = clamp(lenis.scroll / height, 0, STORY_SCREENS);
      const story = storyAt(screens);
      for (const name of Object.keys(slots) as StageSlot[]) {
        delete slots[name];
        delete slotOpacity[name];
      }
      for (const [name, element] of this.clock.slots) {
        const shown =
          typeof element.checkVisibility === 'function'
            ? element.checkVisibility({ opacityProperty: true, visibilityProperty: true })
            : true;
        if (shown) {
          slots[name] = element.getBoundingClientRect();
          slotOpacity[name] = renderedOpacity(element);
        }
      }
      stage.render({
        story,
        time: clockTime,
        dt,
        pointerX: pointer.x,
        pointerY: pointer.y,
        pointerActive: pointer.active,
        revealAt,
        slots,
        slotOpacity,
        warp,
        landing,
        overscroll: over,
      });
      this.clock.emit({
        frame: story,
        time: clockTime,
        dt,
        width,
        height,
        pointerX: pointer.x,
        pointerY: pointer.y,
        warp,
        landing,
        overscroll: over,
      });
    };
    frameId = view.requestAnimationFrame(loop);
    const icon = view.document.getElementById('lx-favicon');
    const stopFavicon = icon instanceof HTMLLinkElement && !reduced ? spinFavicon(icon, view) : () => undefined;
    void stage.load().then(() => {
      this.clock.loaded.set(true);
      const receipt = this.clock.slots.get('receipt');
      if (receipt) {
        const lines = Array.from(receipt.querySelectorAll('p')).map((line) => {
          const parts = Array.from(line.querySelectorAll('span')).map((span) => span.textContent?.trim() ?? '');
          return parts.length === 2 ? `${parts[0]}\t${parts[1]}` : (line.textContent?.trim() ?? '');
        });
        stage.setReceiptText(lines.filter((line) => line.length && line !== 'MIT'));
      }
    });

    this.destroyRef.onDestroy(() => {
      view.cancelAnimationFrame(frameId);
      stopFavicon();
      view.removeEventListener('resize', resize);
      view.removeEventListener('pointermove', onPointer);
      view.document.removeEventListener('pointerleave', onLeave);
      view.removeEventListener('wheel', onWheel);
      lenis.destroy();
      stage.dispose();
    });
  }
}
