import { EnvironmentProviders, makeEnvironmentProviders, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter } from '@angular/router';
import { provideTectra } from '@tectra-ng/core/config';
import { provideTxIcons, TX_ICONS } from '@tectra-ng/icons';
import { createTectraPreset, TECTRA_STYLES } from '@tectra-ng/themes';
import { LAUNCH_PRIMARY, LAUNCH_SURFACE } from '../data/app-core.data';
import { LaunchCoreConfig } from '../types/app-core.interface';

/** Everything the app needs: the router, the tectra theme (signal red on neutral grey) and the icons. */
export function provideLaunchCore(config: LaunchCoreConfig): EnvironmentProviders {
  return makeEnvironmentProviders([
    provideBrowserGlobalErrorListeners(),
    provideRouter(config.routes),
    provideTectra({
      preset: createTectraPreset({ style: TECTRA_STYLES.tectra, primary: LAUNCH_PRIMARY, surface: LAUNCH_SURFACE }),
      mode: 'light',
      ripple: true,
    }),
    provideTxIcons(TX_ICONS),
  ]);
}
