# T−60 Visual Quality Review & Reference Comparison

**Reference Sources Inspected:**
- `references/gameplay-reference.mp4` (`1280×720`, 24 fps, 30.04 s) and extracted frames `references/frames/t00s.jpg` – `t28s.jpg`.
- Current build captures: `docs/recordings/phase-2-gameplay.mp4` (`1280×720`, 60 fps, 26 s), `docs/screenshots/phase-2/01-fountain.jpg` – `12-performance.jpg`, and Phase 1 gallery (`aerial-city.jpg`, `street-level.jpg`).

**Art Direction Constraint:** Preserve the approved Phase 1 city, golden-hour sunset aesthetic, and existing Meridian protagonist. Do not replace assets with placeholders or alter the established style.

---

## 1. Overall Visual Assessment

The live Three.js build translates the Gemini reference concept into real-time WebGL2 with remarkably strong fidelity: the golden-hour warmth, axial framing from Central Park fountain through the red Comet coupe to the double-tower suspension bridge, stylized adult protagonist silhouette (mustard hoodie, compact black backpack, dark cargos, white sneakers), and clean multi-tier fountain all read unmistakably as the same game.

The most noticeable remaining gaps are **material polish, shadow crispness, framing intimacy, secondary motion, and street-level vibrancy**—none of which require replacing the city or character.

---

## 2. Criterion-by-Criterion Comparison

| Criterion | Gemini Reference (`00:03–00:19`) | Current WebGL Build (Phase 2) | Gap Assessment |
| --- | --- | --- | --- |
| **1. Character Proportions** | Lean adult male, slightly broader shoulder V-taper, clean neck clearance above backpack, tapered ankles separating clearly from white low-top sneakers (`t04s`, `00:04–00:08`). | Believable `1.776 m` adult proportions (`02-rear`, `03-front`, `04-profile`). Folded hood sits higher/bulkier behind the neck, partially eclipsing the lower hairline from behind; trousers are slightly baggier at mid-thigh/knee. | **Minor–Moderate** |
| **2. Walking Animation** | Relaxed upright posture, natural opposite arm-leg pendulum, soft elbow bend (`00:04–00:06`). | Smooth, believable stride at `1.8 m/s` (`05-walk.jpg`), well-synced footsteps. Wrists and fingers remain rigid. | **Low** |
| **3. Running / Sprint Animation** | Urgent forward torso lean, pumping elbows, high trailing heel kick (`00:11–00:14`). | Good forward athletic lean and high rear kick in `07-sprint.jpg` (`6.8 m/s`). Jog (`06-run.jpg`) has slightly stiffer shoulder counter-roll; sharp 60°–85° turns exhibit subtle foot slip due to yaw turn rate (`12 rad/s`) vs velocity braking (`20 m/s²`). | **Moderate** |
| **4. Jump Animation** | *(Not prominently featured in reference)* | Clean athletic mid-air split (`08-jump.jpg`) and `0.91 m` arc. However, the `147 ms` `JUMP_START` pre-launch crouch creates slight perceived input latency, and jumping over curbs/grass lacks runtime foot IK. | **Low–Moderate** |
| **5. Camera Distance** | Closer over-the-back intimacy at spawn and tighter framing during urgent sprint (`00:04`, `00:11–00:14`). | `3.73 m` boom (`01-fountain.jpg`) feels slightly further back, prioritizing spatial visibility of feet and full plaza. During sprint, FOV widens `56° → 60°` without shortening boom, visually shrinking the character rather than intensifying urgency. | **Moderate** |
| **6. Camera Height** | Slightly lower eye line (~`1.6–1.7 m`), placing the protagonist's head slightly above the fountain rim and framing the bridge towers cleanly behind the shoulders (`00:03–00:05`). | Resting eye at `2.038 m` world (`1.87 m` above path) looking down `-0.105 rad`. Keeps feet cleanly visible (`87%` from top) with skyline headroom, though the tall central fountain bowls partially overlap the bridge base at spawn. | **Low (Trade-off)** |
| **7. Character Screen Occupancy** | ~`50–53%` of vertical frame height at spawn (`00:04`). | `43.2%` of vertical frame height at spawn (`01-fountain.jpg`). Clean full-body readability, slightly less cinematic hero presence. | **Low–Moderate** |
| **8. Character Rotation** | Smooth torso-led turn into travel direction; independent camera orbit while idle. | Smooth `12 rad/s` heading convergence with `TURN_LEFT` / `TURN_RIGHT` clips; orbiting while idle cleanly preserves heading. Rapid 180° inputs brake before accelerating, reducing skate, though 60°–85° turns still skate slightly. | **Low** |
| **9. Clothing Movement** | Soft fabric responsiveness around hoodie hem/hood and compact pack bounce while running (`00:11–00:14`). | Damped spring on the `Pack` bone adds nice pack bounce (`Animation.ts:159`), but hoodie hem, hood, drawcords, and backpack straps are completely rigid with minor close-pose arm/strap proximity (`07-sprint`, `08-jump`). | **Moderate** |
| **10. Lighting** | High-contrast golden-hour sun raking across warm paving, deeper violet-blue shadow fill in street canyons, bright rim glow grazing shoulders and cornices (`00:04–00:08`, `00:14–00:18`). | Warm directional key + cooler hemisphere fill + equirectangular environment + bloom match the palette well (`01-fountain`, `09-comet`). Shadowed street canyons read slightly flatter/brighter than the reference's deeper atmospheric contrast; subtle character rim light is weaker in backlight. | **Moderate** |
| **11. Shadows** | Crisp, long dark-edged character shadow cast cleanly across warm paving (`00:04`, `00:06`), strong grounded contact shadows under cars and benches. | Static city PCF soft shadows (`4096²` on High) look strong. Dynamic protagonist shadow uses a `512²` orthographic depth pass + screen-space contact pass (`contact.glsl`), which reads softer/fainter than the reference shadow and shows slight depth-sample stairstepping up close (`05-walk`, `09-comet`) plus a faint screen-space AO halo around the character silhouette (`09-comet`). | **High (Visible Polish)** |
| **12. Environmental Detail** | Lush low-poly stylized crowns, clean stone walkways, dense crosswalk markings, overhead cables, fire escapes, signage (`00:03–00:18`). | Strong procedural richness: striped awnings, signage atlas, fire escapes, roof water tanks, HVAC units, hydrants, bins, lanterns. Park grass beds sit visually `3.4–4.5 cm` above collider (`BUG-007`), clipping shoes slightly if walked onto; residential blocks repeat more noticeably than downtown. | **Low–Moderate** |
| **13. City Scale** | Broad multi-lane avenue flanking a central plaza with graduated shop-to-tower skyline leading straight to the double-tower bridge (`t00s`, `00:03`). | `300 × 300 m` orthogonal grid with 52 m pitch and graduated heights reproduces the axial composition convincingly (`aerial-city.jpg`, `10-bridge.jpg`). | **Matched** |
| **14. Street-Level Atmosphere** | Subtle glossy/wet specular reflections on asphalt, warm illuminated shop interiors behind glazing, active traffic/pedestrians (`00:14–00:18`). | Streets are currently dry matte asphalt (`roughness: 0.82`), shop windows use a flat procedural reflection texture without interior depth, and streets are naturally quiet before Phase 4/7 traffic and NPCs. | **High (Atmosphere)** |
| **15. Vehicle Quality (Comet)** | Mirror-glossy Ferrari-inspired red mid-engine coupe with smooth flowing fenders, dark cabin glass with subtle seat/steering silhouettes, bright rim highlights (`00:14–00:19`). | `comet.glb` matches proportions, side intake, taillights, and spoked rims very well (`09-comet.jpg`, `street-level.jpg`). Lofted bodywork shows mild polygonal faceting on close inspection, standard paint (`metalness: 0.42, roughness: 0.12`, no clearcoat) looks less glossy than automotive lacquer, and windows are opaque dark glass with no cabin silhouette. | **Moderate–High** |

---

## 3. Prioritized Visual Improvement Roadmap

Ranked by **Visual Impact ÷ (Effort × Performance Cost)** — strictly preserving existing architecture, assets, and golden-hour art direction:

| Priority | Improvement | Visual Impact | Effort | Perf Cost | Technical Approach (Non-Destructive) |
| --- | --- | --- | --- | --- | --- |
| **P1** | **Upgraded Automotive Paint (`MeshPhysicalMaterial` Clearcoat) on Hero Comet Coupe** | **High** (Hero Phase 3/4 centerpiece) | Low | Negligible (`~0.02 ms`, 1 mesh) | Swap the hero Comet coupe's `paint` material from `MeshStandardMaterial` to `MeshPhysicalMaterial` with `clearcoat: 1.0`, `clearcoatRoughness: 0.08`, and slightly higher `envMapIntensity: 1.45` (plus smoother station density in `scripts/vehicles.mjs`). |
| **P2** | **Crisper Dynamic Character Shadow (`1024²` on High + Bias/Strength Tune)** | **High** (Always center-screen) | Low | Very Low (`~0.06 ms` GPU on High) | Scale `Renderer.ts`'s `shadow` render target (`512²` Low/Med, `1024²` High) and slightly tighten `contact.glsl`'s `playerShadow` attenuation & PCF texel radius so the character casts a crisp golden-hour shadow matching static props. |
| **P3** | **Sprint Camera Dynamics (Subtle Boom Pull-In + Stronger Rim Contrast)** | **Medium–High** | Low | Zero | During `SPRINT`, gently ease boom from `3.73 m → 3.45 m` alongside a smaller FOV widen (`56° → 58.5°`), keeping screen occupancy closer to `~47%` and adding urgency without shrinking the protagonist (matching reference `00:11–00:14`). |
| **P4** | **Asphalt Roughness Contrast & Subtle Golden-Hour Sheen** | **Medium–High** | Low | Zero | Tune `Surfaces.ts` `road` roughness range (`0.58–0.78`) and `envMapIntensity` so sunset skylight catches subtle reflections along crosswalks and asphalt seams (matching `00:14–00:18`). |
| **P5** | **Fix Grass Bed Shoe Clipping & Sedan Collider Alignment** | **Medium** | Low | Zero | Fix `BUG-007` (align Park grass height with floor collider) and `BUG-006` (match sedan collider height `1.48 m`) so sneakers never clip into grass or roofs. |
| **P6** | **Subtle Shop Interior Glow / Depth Pass** | **Medium** | Medium | Very Low (1 shared texture) | Upgrade `Kit.ts` `glass` window canvas texture (or add a warm emissive night/golden-hour interior layer for ground-floor shops) so downtown shopfronts feel lived-in behind the awnings. |
| **P7** | **Reduce Sharp-Turn Foot Sliding & Trim Jump Anticipation Slightly** | **Medium** | Medium | Zero | Tighten `Explorer.ts` turn-brake angle threshold slightly (e.g., `1.49 → 1.15 rad`) or blend yaw velocity smoothly, and evaluate trimming `JUMP_START` anticipation (`147 ms → ~95–110 ms`) if player feel testing reports jump sluggishness. |
| **P8** | **Hoodie Collar Trim, Idle Blink & Relaxed Hand Pose** | **Medium** | Medium–High (GLB rebuild) | Negligible | In `scripts/character/`, flatten the folded hood slightly behind the neck for a cleaner silhouette from rear camera, add subtle relaxed finger curl, and add an eye-blink morph/UV shift for close-ups (e.g., Phase 3/4 vehicle entry camera). |
| **P9** | **Reduce Screen-Space AO Silhouette Halo on Character** | **Low–Medium** | Medium | Low | Mask or attenuate the 16-sample SSAO pass in `contact.glsl` across depth discontinuities around foreground character pixels (edge-aware depth rejection) to remove the faint dark halo visible in `09-comet.jpg`. |
| **P10** | **Opaque-to-Semi-Glazed Vehicle Cabin Silhouette (Phase 4 Prep)** | **Medium** (High in Phase 4) | Medium | Low | When converting the hero Comet into a standalone driveable vehicle in Phase 4, add a minimal stylized dark interior shell (two bucket seats + dash + steering wheel) visible through the tinted glazing during `[E] Enter Vehicle`. |

