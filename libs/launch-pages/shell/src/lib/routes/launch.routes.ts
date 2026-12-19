import { Routes } from '@angular/router';
import { LaunchLayoutComponent } from '../modules/launch-layout/launch-layout.component';

export const LAUNCH_ROUTES: Routes = [
  {
    path: '',
    component: LaunchLayoutComponent,
    children: [{ path: '', loadChildren: () => import('@launch-pages/story').then((m) => m.STORY_ROUTES) }],
  },
  { path: '**', redirectTo: '' },
];
