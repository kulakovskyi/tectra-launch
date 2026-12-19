import { DestroyRef, Directive, ElementRef, OnInit, inject } from '@angular/core';
import { StoryClockService } from '../services/story-clock.service';
import { StoryTick } from '../types/story-clock.interface';

/** Base for sections that restyle themselves every frame from the story progress. */
@Directive()
export abstract class StoryListenerDirective implements OnInit {
  protected readonly clock = inject(StoryClockService);
  protected readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly destroyRef = inject(DestroyRef);

  ngOnInit(): void {
    const stop = this.clock.listen((tick) => this.onTick(tick));
    this.destroyRef.onDestroy(stop);
  }

  protected abstract onTick(tick: StoryTick): void;

  protected setVar(element: HTMLElement, name: string, value: number | string): void {
    element.style.setProperty(name, typeof value === 'number' ? value.toFixed(4) : value);
  }
}
