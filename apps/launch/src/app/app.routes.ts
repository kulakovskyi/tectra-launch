import { Routes } from '@angular/router';

export const appRoutes: Routes = [{ path: '', loadChildren: () => import('@launch-pages/shell').then((m) => m.LAUNCH_ROUTES) }];
