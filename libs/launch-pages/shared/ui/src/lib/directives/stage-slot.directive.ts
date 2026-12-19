import { DestroyRef, Directive, ElementRef, OnInit, inject, input } from '@angular/core';
import { StageSlot } from '@launch-engine/story';
import { StoryClockService } from '../services/story-clock.service';

/** Marks an element as a box the WebGL stage draws a scene into; the scene follows the element. */
@Directive({ selector: '[lxSlot]' })
export class StageSlotDirective implements OnInit {
  readonly lxSlot = input.required<StageSlot>();
  private readonly clock = inject(StoryClockService);
  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly destroyRef = inject(DestroyRef);

  ngOnInit(): void {
    const slot = this.lxSlot();
    this.clock.slots.set(slot, this.element.nativeElement);
    this.destroyRef.onDestroy(() => {
      if (this.clock.slots.get(slot) === this.element.nativeElement) this.clock.slots.delete(slot);
    });
  }
}
