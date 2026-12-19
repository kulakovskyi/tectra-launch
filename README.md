# tectra Launch

**The [tectra](https://tectra-ng.com) Angular UI kit, presented as a rocket launch.**

The whole page is one scroll, and the scroll is a countdown. A ring of discs spins on a light page until the paper tears open into space; the launch pad is drawn as a blueprint and fills with colour stage by stage; the Saturn V lights its engines, rolls over and flies sideways past a receipt, the docs and an x-ray card, through a station window and out into orbit, where a broadcast is running live. Then it falls into a black hole that turns face-on, collapses into a ring of light and stretches into the line under the footer — and pushing past the end warps you back to the start.

[![ci](https://github.com/kulakovskyi/tectra-launch/actions/workflows/ci.yml/badge.svg)](https://github.com/kulakovskyi/tectra-launch/actions/workflows/ci.yml) **Live:** <https://launch.tectra-ng.com>

![The white and red Saturn V lifting off its pad inside a red blueprint frame](docs/screens/liftoff.jpg)

## What it does

**Nine scenes**

- **Discs** — fourteen discs on a slow ring, first as line circles, then as real CDs with rainbow highlights that bounce away from your pointer. The tagline blurs every few seconds to ask for sound.
- **Into space** — the light page tears open from the bottom, the front disc turns to show the tectra cover, and two headlines drift past behind it.
- **Blueprint** — a red cut-corner frame around the pad, a running clock and three steps. Each step floods one stage of the rocket: line art turns into the painted model behind a glowing front.
- **Launch** — ignition, billowing smoke lit by the flame, and the frame and its grid roll 90° with the rocket. Rings close in, the stages drop away tumbling, and the flame turns from orange to blue.
- **Track** — a sideways pan past the claim, a receipt of cloth that flutters and lifts in the exhaust, the docs with a line-art engine card, and a red card that shows the rocket as an x-ray.
- **Window** — a station wall with three panes, the soft shadow of a waving astronaut and a quote; the camera pushes through the middle pane into orbit.
- **Live** — a red broadcast frame draws itself, a chat runs on tectra inputs (you can write in it), Hubble drifts past the Earth and the crew camera turns to look at your pointer.
- **Black hole** — a ray-traced hole with a lensed accretion disc rises from below. The rocket spirals in and stretches at the horizon, then the hole turns face-on and collapses into a ring, a figure eight and the line of the footer.
- **Warp** — push past the end: red light columns rise and fold into a tunnel of glowing nebula and speed streaks, a flash, and you are back at the discs.

**Sound and feel**

- **Music** made in the browser: chords and an arpeggio over the discs, a pulsing bass and drum while the rocket climbs, bells in orbit, a darker key at the black hole, plus the engine rumble and the warp. Browsers allow sound only after a click, tap or key press, so it starts with the first one and stays off once you mute it.
- **Real models:** NASA's Saturn V, mobile launcher, Z-2 suit and the ESA Hubble, lit for where they are — a hard sun and the blue glow of the Earth in space, a soft sky on the pad.
- Smooth scroll with Lenis, the 3D in two WebGL layers around the page text, the heavy scenes drawn at an adaptive resolution; everything respects `prefers-reduced-motion`.

| Into space                                                                       | Blueprint                                                                             | The receipt                                                                                       |
| -------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| ![The tectra disc turning in space after the paper tear](docs/screens/space.jpg) | ![The launch pad drawn as a blueprint inside a red frame](docs/screens/blueprint.jpg) | ![The rocket flying sideways under a receipt that lifts in the exhaust](docs/screens/receipt.jpg) |

| Station window                                                                               | Live                                                                                        | Black hole                                                                         |
| -------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| ![A station wall with three windows and the shadow of an astronaut](docs/screens/window.jpg) | ![The live broadcast with Hubble over the Earth and the crew camera](docs/screens/live.jpg) | ![A black hole with a lensed accretion disc of light](docs/screens/black-hole.jpg) |

| Discs                                                                    | The collapse                                                                | The end                                                                           |
| ------------------------------------------------------------------------ | --------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| ![Blue discs on a ring under the tectra wordmark](docs/screens/hero.jpg) | ![The black hole collapsed into a ring of light](docs/screens/collapse.jpg) | ![The footer: the tectra wordmark under a line of light](docs/screens/footer.jpg) |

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

## Built with

Angular 22 (zoneless, signals), Nx, [tectra](https://tectra-ng.com), [three.js](https://threejs.org) and [Lenis](https://lenis.dev). Display type is Michroma, labels are Space Mono, text is Inter. See [ARCHITECTURE.md](ARCHITECTURE.md) for how the code is laid out.

## Credits

3D models: NASA 3D Resources (Saturn V, Mobile Launcher, Z2 Spacesuit) and the Hubble model by NASA & ESA/Hubble (M. Kornmesser), converted from OBJ with `node scripts/convert-obj.mjs`. Rigged astronaut for the wall shadow: Quaternius (CC0). Earth textures: Solar System Scope (CC BY 4.0). Music is generated in the browser, no recordings. See [THIRD_PARTY_LICENSES.md](THIRD_PARTY_LICENSES.md).

## License

MIT — see [LICENSE](LICENSE).
