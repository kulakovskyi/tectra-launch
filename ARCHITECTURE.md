# Architecture

An Nx workspace with one app and six libraries. Every project has one `type:*` tag and one `scope:*` tag; `eslint.config.mjs` enforces which may import which, and `scripts/check-structure.mjs` checks the layout below.

```
apps/launch                          type:app      bootstrap, global styles, fonts, public files and models
libs/launch-engine/story             type:util     the scroll story: chapters in screens, storyAt, the launch pose, math
libs/launch-engine/stage             type:util     everything in WebGL (three.js, loaded lazily): sky, discs, rocket, black hole, warp
libs/launch-pages/shell              type:shell    routes; the layout with the two canvases, Lenis, the frame loop, the end-of-page loop,
                                                   the top bar, the synthesised soundtrack, the spinning favicon
libs/launch-pages/features/story     type:feature  the DOM of every scene: hero, problem, blueprint, track, live, finale
libs/launch-pages/shared/ui          type:shared   StoryClockService, the slot directive, the cut frame, the logo, the npm pill
libs/launch-pages/shared/app-core    type:shared   provideLaunchCore: router, tectra theme, icons
```

Dependencies only point down: app → shell → feature → shared → util.

## How it fits together

- **The story is one number.** Scroll position in screens (scrollY / viewport height) runs from 0 to 19.45. `STORY_CHAPTERS` names every stretch of it — the tear into space, the three steps, ignition, the roll, staging, the pan, the window push, the live broadcast, the drop, the collapse — and `storyAt` gives the progress of each one. Nothing on the page keeps its own scroll state.
- **One clock.** The layout runs Lenis and a single `requestAnimationFrame` loop. Each frame it computes the story, hands it to the stage and to `StoryClockService`; every section listens and writes CSS variables and transforms straight onto its elements, so scrolling never runs change detection.
- **Two canvases around the text.** The back canvas sits under the page text and draws the sky (stars, the paper-tear mask, the Earth limb, warp streaks), the black hole, its collapse and the end warp. The front canvas sits above the text and draws the discs, the rocket and pad, Hubble and the small framed views. A headline can sit behind a disc and in front of the stars at the same time.
- **Scenes go where the div goes.** Elements marked with `lxSlot` (the tower frame, the cards, the crew camera) report their boxes every frame; the stage renders a scene into each box with a viewport and scissor. The launch frame and the WebGL tower share one `launchPose`, so the red DOM frame and the 3D pad rotate and slide as one piece.
- **The rocket is NASA's Saturn V,** split at load into its stages by triangle height. Each part starts as line art on paper and floods with colour from the bottom when its step comes up (a noisy front with a lavender glow and drips); the stages drop off one by one in flight. Inside the red card the same materials turn into an x-ray.
- **The loop.** At the end of the page a push past the bottom starts a 1.9 s warp (bars rise, fold into a tunnel, white from the centre), then the page jumps to the top and lands with a short blur.
