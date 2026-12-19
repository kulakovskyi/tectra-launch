import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** A red frame with a bevelled top-right corner and a tab label: the box a WebGL scene is drawn into. */
@Component({
  selector: 'lx-cut-frame',
  templateUrl: './cut-frame.component.html',
  styleUrl: './cut-frame.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'lx-cut-frame', '[style.--lx-cut]': 'cut()' },
})
export class CutFrameComponent {
  readonly label = input('Canvas 01');
  readonly cut = input('3rem');
}
