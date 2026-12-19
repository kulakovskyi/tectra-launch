# Contributing to Launch

Thanks for wanting to make Launch better — new scenes, smoother effects, accessibility and fixes are all welcome.

## Run it

```bash
git clone https://github.com/kulakovskyi/tectra-launch.git
cd tectra-launch
npm install
npm start
```

The dev server runs on http://127.0.0.1:4740.

## Before you open a pull request

```bash
npm run check
```

runs the structure check, lint (module boundaries, Angular rules, Prettier) and a production build. CI runs the same.

## Where things go

- **`libs/launch-engine/story`** — the timeline: chapters in screens of scroll, launch numbers, pure functions. No three.js, no Angular.
- **`libs/launch-engine/stage`** — everything drawn in WebGL (three.js), loaded lazily: sky, discs, rocket, receipt cloth, black hole, warp.
- **`libs/launch-pages/*`** — Angular. The shell (scroll, sound, top bar), the story sections and shared UI. A feature never imports another feature.
- Read [ARCHITECTURE.md](ARCHITECTURE.md) for the library rules.

## Scenes

A scene is a section component in `libs/launch-pages/features/story` that listens to the story clock and writes CSS variables; its timing goes into `STORY_CHAPTERS`. New third-party code, models, fonts or textures need a line in `THIRD_PARTY_LICENSES.md` and their license in `licenses/`.

## Commits

Conventional commits (`feat: …`, `fix: …`), signed off with `git commit --signoff`.
