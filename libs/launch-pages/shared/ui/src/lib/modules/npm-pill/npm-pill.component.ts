import { ChangeDetectionStrategy, Component, input, signal } from '@angular/core';
import { TxButton } from '@tectra-ng/ui/button';

/** The install command with a red copy button, as on the launch pad console. */
@Component({
  selector: 'lx-npm-pill',
  imports: [TxButton],
  templateUrl: './npm-pill.component.html',
  styleUrl: './npm-pill.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'lx-npm-pill', '[class.lx-npm-pill--copied]': 'copied()', '[attr.data-tone]': 'tone()' },
})
export class NpmPillComponent {
  readonly command = input('npm i tectra-ng');
  readonly tone = input<'light' | 'dark'>('light');
  protected readonly copied = signal(false);
  private timer: ReturnType<typeof setTimeout> | undefined;

  protected copy(): void {
    void navigator.clipboard?.writeText(this.command()).catch(() => undefined);
    this.copied.set(true);
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.copied.set(false), 1600);
  }
}
