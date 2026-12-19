# Third-party licenses

tectra Launch is MIT licensed (see [LICENSE](LICENSE)). It ships or builds on the following third-party work.

## Bundled into the site

| Project                                                                                                           | License                          | Notice                                                                                         |
| ----------------------------------------------------------------------------------------------------------------- | -------------------------------- | ---------------------------------------------------------------------------------------------- |
| [tectra](https://tectra-ng.com) (`@tectra-ng/*`)                                                                  | MIT                              | [github.com/kulakovskyi/tectra-ng](https://github.com/kulakovskyi/tectra-ng/blob/main/LICENSE) |
| [three.js](https://threejs.org)                                                                                   | MIT                              | [licenses/three-MIT.txt](licenses/three-MIT.txt)                                               |
| [Lenis](https://lenis.dev)                                                                                        | MIT                              | [licenses/lenis-MIT.txt](licenses/lenis-MIT.txt)                                               |
| NASA 3D Resources: Saturn V, Mobile Launcher, Z2 Spacesuit                                                        | NASA media usage guidelines      | [licenses/nasa-3d-resources.txt](licenses/nasa-3d-resources.txt)                               |
| Rigged astronaut for the wall shadow — Quaternius                                                                 | CC0 1.0                          | [licenses/quaternius-astronaut.txt](licenses/quaternius-astronaut.txt)                         |
| Hubble Space Telescope model — NASA & ESA/Hubble (M. Kornmesser)                                                  | ESA/Hubble media use with credit | [licenses/esa-hubble.txt](licenses/esa-hubble.txt)                                             |
| [Solar System Scope](https://www.solarsystemscope.com/textures/) Earth day map and clouds (based on NASA imagery) | CC BY 4.0                        | [licenses/earth-textures.txt](licenses/earth-textures.txt)                                     |
| [Michroma](https://github.com/googlefonts/michroma-font) (via `@fontsource/michroma`)                             | SIL Open Font License 1.1        | [licenses/michroma-OFL.txt](licenses/michroma-OFL.txt)                                         |
| [Space Mono](https://github.com/googlefonts/spacemono) (via `@fontsource/space-mono`)                             | SIL Open Font License 1.1        | [licenses/space-mono-OFL.txt](licenses/space-mono-OFL.txt)                                     |
| [Inter](https://rsms.me/inter/) (via `@fontsource-variable/inter`)                                                | SIL Open Font License 1.1        | [licenses/inter-OFL.txt](licenses/inter-OFL.txt)                                               |
| [Angular](https://angular.dev) (`@angular/*`)                                                                     | MIT                              | [angular.dev/license](https://angular.dev/license)                                             |
| [RxJS](https://rxjs.dev)                                                                                          | Apache 2.0                       | [github.com/ReactiveX/rxjs](https://github.com/ReactiveX/rxjs/blob/master/LICENSE.txt)         |
| [tslib](https://github.com/microsoft/tslib)                                                                       | 0BSD                             | [github.com/microsoft/tslib](https://github.com/microsoft/tslib/blob/main/LICENSE.txt)         |

The quote on the station wall is from a 1911 letter by Konstantin Tsiolkovsky, which is in the public domain.
The sounds are synthesised in the browser; no audio files ship with the site.

`npm run build` also writes `3rdpartylicenses.txt` with the license text of every JavaScript package in the bundle. It and the files in `licenses/` are published with the site.

## Development tools

Nx, ESLint, Prettier, TypeScript and gltf-transform build and check the project and are not shipped to visitors.
