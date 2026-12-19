import { ChangeDetectionStrategy, Component } from '@angular/core';
import { BlueprintSectionComponent } from '../blueprint-section/blueprint-section.component';
import { LiveSectionComponent } from '../live-section/live-section.component';
import { FinaleSectionComponent } from '../finale-section/finale-section.component';
import { HeroSectionComponent } from '../hero-section/hero-section.component';
import { ProblemSectionComponent } from '../problem-section/problem-section.component';
import { TrackSectionComponent } from '../track-section/track-section.component';

@Component({
  selector: 'lx-story-page',
  imports: [
    HeroSectionComponent,
    ProblemSectionComponent,
    BlueprintSectionComponent,
    TrackSectionComponent,
    LiveSectionComponent,
    FinaleSectionComponent,
  ],
  templateUrl: './story-page.component.html',
  styleUrl: './story-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StoryPageComponent {}
