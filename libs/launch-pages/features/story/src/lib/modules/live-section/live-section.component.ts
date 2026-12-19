import { DOCUMENT } from '@angular/common';
import { ChangeDetectionStrategy, Component, ElementRef, inject, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { clamp, hash, smoothstep } from '@launch-engine/story';
import { StageSlotDirective, StoryListenerDirective, StoryTick } from '@launch-pages/shared/ui';
import { TxButton } from '@tectra-ng/ui/button';
import { TxInput } from '@tectra-ng/ui/input';
import { LIVE_COPY, LIVE_MESSAGES, LIVE_NAMES } from '../../data/story-copy.data';
import { ChatMessage } from '../../types/chat-message.interface';
import { liveFramePath } from '../../functions/live-frame.function';

/** The broadcast overlay in orbit: a red frame that draws itself, the live badge, a chat and the crew camera. */
@Component({
  selector: 'lx-live-section',
  imports: [FormsModule, StageSlotDirective, TxButton, TxInput],
  templateUrl: './live-section.component.html',
  styleUrl: './live-section.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'lx-live-section' },
})
export class LiveSectionComponent extends StoryListenerDirective {
  protected readonly copy = LIVE_COPY;
  protected readonly me = LIVE_NAMES[Math.floor(Math.random() * LIVE_NAMES.length)];
  protected readonly messages = signal<ChatMessage[]>([]);
  protected draft = '';
  private readonly document = inject(DOCUMENT);
  private readonly frameLine = viewChild.required<ElementRef<SVGPathElement>>('frameLine');
  private readonly frameSvg = viewChild.required<ElementRef<SVGSVGElement>>('frameSvg');
  private readonly overlay = viewChild.required<ElementRef<HTMLElement>>('overlay');
  private clockStart = -1;
  private closeStart = -1;
  private nextMessage = 0;
  private messageIndex = 0;
  private sized = '';
  private length = 1;

  protected send(): void {
    const text = this.draft.trim();
    if (!text) return;
    this.push({ id: Date.now(), name: this.me.name, flag: this.me.flag, color: this.me.color, text: text.slice(0, 120) });
    this.draft = '';
  }

  protected onTick({ frame, time, width, height }: StoryTick): void {
    const s = frame.screens;
    const on = s >= 10.4 && s < 12.7;
    if (on && this.clockStart < 0) {
      this.clockStart = time;
      this.closeStart = -1;
    }
    if (!on && this.clockStart >= 0 && this.closeStart < 0) this.closeStart = time;
    if (s < 10.3) {
      this.clockStart = -1;
      this.closeStart = -1;
    }
    const t = this.clockStart < 0 ? 0 : (time - this.clockStart) * 1000;
    const closing = this.closeStart < 0 ? 0 : clamp((time - this.closeStart) / 0.5);
    const visible = this.clockStart >= 0 && closing < 1;
    this.host.style.visibility = visible ? 'visible' : 'hidden';
    if (!visible) return;

    this.layout(width, height);
    const draw = smoothstep(0, 1, t / 900) * (1 - closing);
    const line = this.frameLine().nativeElement;
    const d = (this.length / 2) * draw;
    line.style.strokeDasharray = `${d.toFixed(1)} ${Math.max(0, this.length - 2 * d).toFixed(1)} ${d.toFixed(1)} 0`;
    const overlay = this.overlay().nativeElement;
    this.setVar(overlay, '--badge', smoothstep(0, 1, (t - 300) / 350) * (1 - closing));
    this.setVar(overlay, '--signal', smoothstep(0, 1, (t - 450) / 400) * (1 - closing));
    this.setVar(overlay, '--camera', smoothstep(0, 1, (t - 600) / 600) * (1 - closing));
    this.setVar(overlay, '--head', draw > 0 && draw < 1 ? 1 : 0);

    if (on && time > this.nextMessage) {
      const who = LIVE_NAMES[this.messageIndex % LIVE_NAMES.length];
      const text = LIVE_MESSAGES[Math.floor(hash(this.messageIndex * 7.3) * LIVE_MESSAGES.length)];
      this.push({ id: this.messageIndex, name: who.name, flag: who.flag, color: who.color, text });
      this.messageIndex++;
      this.nextMessage = time + 0.9 + hash(this.messageIndex * 3.1) * 1.6;
    }
  }

  private push(message: ChatMessage): void {
    this.messages.update((list) => [...list.slice(-13), message]);
  }

  private layout(width: number, height: number): void {
    const key = `${width}x${height}`;
    if (key === this.sized) return;
    this.sized = key;
    const svg = this.frameSvg().nativeElement;
    svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
    const rem = parseFloat(getComputedStyle(this.document.documentElement).fontSize) || 16;
    const path = liveFramePath(width, height, rem);
    const line = this.frameLine().nativeElement;
    line.setAttribute('d', path);
    this.length = line.getTotalLength();
  }
}
