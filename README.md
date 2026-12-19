# tectra Launch

**The [tectra](https://tectra-ng.com) Angular UI kit, presented as a rocket launch.**

[![ci](https://github.com/kulakovskyi/tectra-launch/actions/workflows/ci.yml/badge.svg)](https://github.com/kulakovskyi/tectra-launch/actions/workflows/ci.yml) · **Live:** <https://launch.tectra-ng.com>

![A white and red Saturn V lifting off inside a red blueprint frame](docs/screens/liftoff.jpg)

One scroll takes you from a ring of spinning discs, through a paper tear into space, to a launch pad drawn as a blueprint. The Saturn V floods with colour stage by stage, ignites, rolls over and flies sideways through a receipt, the docs and an x-ray card, into a station window and out to orbit, where a live broadcast is running. Then it falls into a black hole that collapses into a line of light, and a warp at the bottom of the page sends you back to the start.

## Scenes

- **Discs** — fourteen discs on a slow ring, drawn first as line circles, then as real CDs with radial rainbow highlights. The tagline blurs every few seconds to ask for sound.
- **Space** — the light page tears open from the bottom; the front disc turns to show the tectra cover while two headlines drift behind it.
- **Blueprint** — a red cut-corner frame around the pad, a countdown, and three steps. Each step reveals one part of the rocket: line art turns into the textured model behind a glowing front.
- **Launch** — ignition, smoke, the frame and grid roll 90° with the rocket, rings close in, the stages drop away.
- **Track** — a sideways pan past the claim, a receipt that flutters in the exhaust, the docs with a line-art engine card, and a red card that shows the rocket as an x-ray.
- **Window** — a station wall with three panes, a waving astronaut shadow and a quote; the camera pushes through the middle pane into orbit.
- **Live** — a red broadcast frame draws itself, a chat runs on tectra inputs, Hubble passes, the crew camera looks at your pointer.
- **Black hole** — a ray-traced hole with a lensed accretion disc rises from below, turns face-on, collapses into a ring, a figure eight and a line that becomes the footer's wave.
- **Loop** — push past the end: red bars rise into a warp tunnel, a white flash, back to the top.

Music and sound are synthesised in the browser: chords and an arpeggio, a bass and drum while the rocket climbs, bells in orbit, a darker key at the black hole, the engine rumble and the warp. Browsers only allow sound after a click, tap or key press, so it starts with the first one (or the sound switch) and stays off once you mute it. Everything respects `prefers-reduced-motion`.

## A look

|                                                                                         |                                                                                               |
| --------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| ![Blue discs on a ring under the tectra wordmark](docs/screens/hero.jpg)                | ![The tectra disc in space after the paper tear](docs/screens/space.jpg)                      |
| ![The launch pad drawn as a blueprint inside a red frame](docs/screens/blueprint.jpg)   | ![The rocket flying sideways under a fluttering receipt](docs/screens/receipt.jpg)            |
| ![A station wall with three windows and an astronaut's shadow](docs/screens/window.jpg) | ![The live broadcast frame with Hubble, the Earth and the crew camera](docs/screens/live.jpg) |
| ![A ray-traced black hole with a lensed accretion disc](docs/screens/black-hole.jpg)    | ![The black hole collapsed into a ring of light](docs/screens/collapse.jpg)                   |

![The footer: the tectra wordmark under a line of light](docs/screens/footer.jpg)

On a phone the scenes keep their order and are laid out for a narrow screen:

![Three phone screens: the launch, the live broadcast and the black hole](docs/screens/phone.jpg)

## Run it

```bash
npm install
npm start
```

Open <http://127.0.0.1:4740>. Node 22.12 or later.

| Command          | What it does                                                             |
| ---------------- | ------------------------------------------------------------------------ |
| `npm start`      | dev server on port 4740                                                  |
| `npm run build`  | production build into `dist/apps/launch/browser`, with the license files |
| `npm run check`  | structure check, lint, production build                                  |
| `npm run models` | re-compress the NASA models from a folder of downloads                   |
| `npm run format` | Prettier on the whole repository                                         |

## Make it yours

- **Copy:** every text lives in `libs/launch-pages/features/story/src/lib/data/story-copy.data.ts`.
- **Timing:** the chapters are in `libs/launch-engine/story/src/lib/data/story.data.ts` (in screens of scroll); the launch numbers in `launch.data.ts` next to it.
- **Brand:** the tectra accent and surface are in `libs/launch-pages/shared/app-core/src/lib/data/app-core.data.ts`; the page colours are CSS variables at the top of `apps/launch/src/styles.scss`.

## Deploy

Every push to `main` runs CI (structure check, lint, production build) and deploys `dist/apps/launch/browser` as a static-assets Cloudflare Worker (`wrangler.jsonc`) on <https://launch.tectra-ng.com>. The deploy needs two repository secrets: `CLOUDFLARE_API_TOKEN` (a token from the _Edit Cloudflare Workers_ template, limited to the zone) and `CLOUDFLARE_ACCOUNT_ID`. Without them CI still checks and builds, and skips the deploy.

## Credits

3D models: NASA 3D Resources (Saturn V, Mobile Launcher, Z2 Spacesuit) and the Hubble model by NASA & ESA/Hubble (M. Kornmesser), converted from OBJ with `node scripts/convert-obj.mjs`. Rigged astronaut for the wall shadow: Quaternius (CC0). Earth textures: Solar System Scope (CC BY 4.0). Music is generated in the browser, no recordings. See [THIRD_PARTY_LICENSES.md](THIRD_PARTY_LICENSES.md).

## License

MIT
