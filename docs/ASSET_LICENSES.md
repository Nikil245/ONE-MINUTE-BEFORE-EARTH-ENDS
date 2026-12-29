# Asset ledger

## Local texture maps

Each row links to the original asset. I checked the [Poly Haven asset license](https://polyhaven.com/license) and the [texture catalog](https://api.polyhaven.com/assets?t=textures) for provenance. All five sets are covered by the [CC0 1.0 dedication](https://creativecommons.org/publicdomain/zero/1.0/). Attribution is optional. The eight files are local 1024² JPEG maps in `public/textures/`. Base names below are diffuse maps. The suffixes `_nor_gl` and `_rough` identify OpenGL normals and roughness.

| Asset and source | Artist | Local file names | License |
| --- | --- | --- | --- |
| [Asphalt 02](https://polyhaven.com/a/asphalt_02) | Rob Tuytel | `asphalt_02.jpg`, `asphalt_02_nor_gl.jpg`, `asphalt_02_rough.jpg` | CC0 |
| [Concrete Pavement](https://polyhaven.com/a/concrete_pavement) | Charlotte Baglioni | `concrete_pavement.jpg`, `concrete_pavement_nor_gl.jpg` | CC0 |
| [Grass Ground](https://polyhaven.com/a/grass_ground) | Charlotte Baglioni | `grass_ground.jpg` | CC0 |
| [Large Floor Tiles 02](https://polyhaven.com/a/large_floor_tiles_02) | Rob Tuytel | `large_floor_tiles_02.jpg` | CC0 |
| [White Plaster 02](https://polyhaven.com/a/white_plaster_02) | Rob Tuytel | `white_plaster_02.jpg` | CC0 |

## Typography

| Family and source | Author | Local delivery | License and requirement |
| --- | --- | --- | --- |
| [Manrope](https://github.com/googlefonts/manrope) | Manrope Project Authors | `node_modules/@fontsource-variable/manrope/files/manrope-latin-wght-normal.woff2` | SIL OFL 1.1. Retain notices in `public/licenses/Manrope.txt`. |
| [Barlow Condensed](https://github.com/jpt/barlow) | Barlow Project Authors | `node_modules/@fontsource/barlow-condensed/files/barlow-condensed-latin-800-normal.woff2` plus WOFF fallback | SIL OFL 1.1. Retain notices in `public/licenses/BarlowCondensed.txt`. |

Vite copies font binaries into hashed local build assets. No font CDN is used.

## Project originals and reference

- The T−60 project created the unbranded Comet coupe and sedan in [scripts/vehicles.mjs](../scripts/vehicles.mjs). Run `npm run vehicles` to rebuild `public/models/vehicles/comet.glb` and `sedan.glb`. They use original section profiles, panel meshes, glazing, wheels, lights and trim.
- The T−60 project also created the wordmark and icons in `index.html`, canvas advertisements, signs, environment map, water normals, vegetation, buildings, street props and remaining models in `src/world/`. The noise-based ambience is generated in `src/core/Ambience.ts`. These are project originals with no third-party asset attribution requirement. No standalone redistribution license is specified.
- The owner supplied the Gemini reference clip in `references/`. Its frames are study material. Ownership and external redistribution rights are unverified. Neither video nor frames ship in `dist/`.
- Screenshots in `docs/screenshots/` are captures of this WebGL prototype.

## Runtime software

The npm lockfile pins library versions. [Three.js and its addons](https://github.com/mrdoob/three.js) use MIT and [Rapier](https://github.com/dimforge/rapier.js) uses Apache 2.0. Copies are in `public/licenses/three.txt` and `public/licenses/Apache-2.0.txt`. [GSAP](https://gsap.com/standard-license/) ships under its own standard license. Preserve package notices and review the applicable terms before distribution.
