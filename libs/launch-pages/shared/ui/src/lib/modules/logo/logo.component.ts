import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** The tectra launch mark (a disc with a notch) and, when asked, the wide wordmark. */
@Component({
  selector: 'lx-logo',
  templateUrl: './logo.component.html',
  styleUrl: './logo.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'lx-logo', '[class.lx-logo--compact]': 'compact()' },
})
export class LogoComponent {
  readonly compact = input(false);
  readonly wordmark = input(true);
}
