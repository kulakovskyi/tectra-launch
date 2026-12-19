import { ApplicationConfig } from '@angular/core';
import { provideLaunchCore } from '@launch-pages/shared/app-core';
import { appRoutes } from './app.routes';

export const appConfig: ApplicationConfig = { providers: [provideLaunchCore({ routes: appRoutes })] };
