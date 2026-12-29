# T−60

**One Minute. Infinite Possibilities.**

[![T−60 live title screen](docs/screenshots/title.jpg)](docs/screenshots/title.jpg)

Phase 1 is a playable, intact coastal city. Enter at sunset, watch the fly-in, then walk around the fountain or use free flight to inspect the waterfront. The desktop prototype has an invisible player pivot. Character production, driving, moving traffic, destruction, countdown, time-loop mechanics, NPCs and missions are scheduled for later reviews.

## Run locally

Use a modern WebGL2 desktop browser. The development tools were tested with Node 20.20.2 and npm 10.8.2. Dependencies are installed in the current workspace. From a fresh checkout run `npm ci` once.

```sh
npm run dev
```

Open [localhost on port 5173](http://localhost:5173/) and select **Enter City**. The browser loads every game asset from the local origin. There are no sign-ins or paid services. If another process uses 5173, follow the URL printed by Vite.

| Control | Action |
| --- | --- |
| Enter | Start from title or skip intro |
| Space | Skip intro or jump when grounded |
| W A S D | Move relative to the camera |
| Shift | Sprint or fly faster |
| Mouse | Rotate. Click to recapture after Escape, or drag if pointer lock is unavailable. |
| F2 | Toggle flight and return to the player position |
| E or Space / Q | Ascend / descend in flight |
| F3 | Show FPS, draw calls, triangles, camera XYZ, preset and loaded resource count |
| R | Return to the Central Park spawn |
| Tab | Open settings for graphics, mouse sensitivity and sound |

Follow the north walk past the coupe to Bridge Avenue. Go east on Park North for Meridian Research or west for Coastal Defense. Find houses in the south and the promenade around the perimeter. Buildings have exterior geometry only. The far shore is scenery, and the playable bridge ends at a road closure.

## Build and verify

```sh
npm run typecheck
npm run build
npm run preview
```

Preview serves `dist/` at [port 4173](http://localhost:4173/). Use an HTTP server for modules and assets. The game needs no browser extension or installation. The production files exclude reference media, screenshots and QA hooks.

With the dev server running, the following commands use Playwright Core and a local Chrome binary. Set `CHROME` to your browser path if it differs from `/usr/bin/google-chrome`. The default QA URL is `http://127.0.0.1:5173/`. The browser suite refreshes the gallery.

```sh
npm run test:browser
npm run test:traverse
```

With the production preview running, use `PREVIEW=1 T60_URL=http://127.0.0.1:4173/ npm run test:browser` for a smoke test. `npm run vehicles` regenerates the included GLBs and is only needed after editing their generator.

## Review gallery

| Opening | Exploration | Districts |
| --- | --- | --- |
| [Aerial city](docs/screenshots/aerial-city.jpg) | [Fountain at spawn](docs/screenshots/central-park.jpg) | [Meridian Research](docs/screenshots/research-facility.jpg) |
| [Park descent](docs/screenshots/park-descent.jpg) | [Street and coupe](docs/screenshots/street-level.jpg) | [Coastal Defense](docs/screenshots/military.jpg) |
| [Golden-hour skyline](docs/screenshots/golden-hour-skyline.jpg) | [Downtown](docs/screenshots/downtown.jpg) | [Residential](docs/screenshots/residential.jpg) |
| [Title](docs/screenshots/title.jpg) | [Waterfront and bridge](docs/screenshots/waterfront-bridge.jpg) | [Reference comparison](docs/VISUAL_REFERENCE.md) |

## Project guide

- [Architecture and coordinates](docs/ARCHITECTURE.md)
- [Frame study and visual revisions](docs/VISUAL_REFERENCE.md)
- [Local assets, authors and licenses](docs/ASSET_LICENSES.md)
- [Verification and measurements](docs/TESTING.md)
- [Open Phase 1 work and future milestones](docs/DEVELOPMENT_ROADMAP.md)
- [Contributor instructions](AGENTS.md)

The runtime uses Three.js 0.180.0, Rapier 0.20.0, GSAP 3.15.1 and local Fontsource packages for Manrope and Barlow Condensed. Vite 7.3.8, TypeScript 5.9.3 in strict mode, Three.js type definitions and Playwright Core 1.66.1 support development. The lockfile records exact versions.
