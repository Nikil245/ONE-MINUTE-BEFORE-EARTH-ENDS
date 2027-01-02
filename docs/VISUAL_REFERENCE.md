# T−60 • Art direction

## Source and inspection

The workspace contained one Gemini clip, `references/gemini_generated_video (1).mp4`. The requested `gameplay-reference.mp4` is a relative symlink to that original. FFprobe reports 30.04 seconds, H.264, 1280 × 720 at 24 fps. I extracted and visually inspected the fifteen JPEGs under `references/frames`, from t00s through t28s at even seconds. I also inspected the opening, descent, spawn, crossing and waterfront at full frame. The clip and frames are for comparison only.

## What to carry into the scene

- **00–02 s** • A high, oblique approach looks down a boulevard. The tips of the park, fountain, crossing, car, double tower bridge and distant shore form one axis. The park reads as a diamond with radial walks. Small, brightly awned corner stores give way to medium masonry blocks then slim towers with setbacks, rooftop poles and diagonal bracing. Water glints especially on the right. Rounded mountains fade from ochre into luminous haze.
- **04–06 s** • At shoulder height the view stays level with the bridge near center. A roughly adult-proportioned man in a mustard hooded jacket, black pack, dark trousers and white sneakers fills about half the height, initially seen from behind a few metres away. In front are a pale octagonal stepped basin with turquoise water, thin outward jets, slatted benches, black lanterns, rounded deciduous crowns with visible branching, topiary cones, planted low hedges and warm staggered tiles. Sun from ahead/right rakes across the paving, leaving long soft-edged shadows toward the viewer. Keep gaps between trunks along the view axis.
- **08–12 s** • A short stone gateway reveals a glossy red mid-engine coupe broadside. Billboards turn red. The view tilts skyward to show a molten fractured sphere, debris, a rolling black plume and ballistic fragments with incandescent trails. Peach undersides and gold rims on the clouds deepen to orange and violet. Save this transition for Phase 5.
- **14–16 s** • Thick crosswalk stripes, reflective patches, double yellows, inset windows, fire escapes, poles and overhead lights establish scale. The carriageway reads as several car widths, with space for turning. The coupe has a very low roof, dark glazing, side intake, silver spokes and broad rear haunches.
- **18–22 s** • The chase camera floats close behind paired circular taillights, exhausts and a dark diffuser. The road stays central. Flanking traffic and streetlamps create parallax without obscuring the horizon.
- **24–28 s** • Explosions throw masonry outward. Sharp yellow cores sit inside orange flame and dense smoke. Near the quay, a low rail with stone posts gives a clear view of water and a second hazy skyline. The shot returns to standing height.
- The white time display sits at top center and goes red in the last shot. A translucent objective panel is top left, circular map bottom left, small contextual controls right. The timer and geography jump between shots. Use a continuous, traversable plan and defer gameplay HUD and destruction.

## Real-time translation

Work in metres. Face negative Z at spawn. Keep an uninterrupted sightline through the park and the northern avenue. Use a square street grid with diagonal paths, layered borders, curb cuts and a circular promenade. Flank the bridge with slender towers, leaving low shop roofs nearest the park. Distinguish silhouettes with parapets, setbacks, pitched roofs, roof plant and antennae. Mix matte mineral surfaces, deep reflective glazing and bright fabric stripes. Use scanned tiling maps with measured repeat scales, geometry for important reveals and shared instances for small features.

Use a continuous eight-second descent into a damped camera boom. Allow independent camera orbit around the idle character. Combine warm directional shadows with cool hemispheric fill, environment reflections, local contact darkening, a moving sky and atmospheric extinction. Reserve the brightest highlights for the sky, spray and water. Simulate the fountain at several scales with shaped streams, particles, surface normals and foam. Keep the world visible during the title screen. The reference footage is never sampled by the renderer.

## Browser comparison and revisions

I compared successive live Chrome captures against the reference montage. See the [review gallery](../README.md#review-gallery).

| Reference | First pass and revision | Remaining difference |
| --- | --- | --- |
| 00–02 s | Heavy fog flattened the skyline, and the first roof masked the park. Lowered and widened the opening camera, adjusted the fog and gave the ridges separate altitude shading. | The road grid stays orthogonal around a square park. Diagonal paths suggest the diamond in the footage. The game has a continuous coastline. |
| 04–06 s | Sunlight initially missed the fountain. Adjusted sun direction, introduced cooler ambient fill and depth-based occlusion, improved foliage silhouettes and reduced the initial camera tilt. | The water jets are taller and more numerous. The warm stone and light turquoise water are prominent. Phase 1 had no visible player or civilians. |
| 08–22 s | Added facade variation, a fire escape, wall signs, roof tanks, more detailed coupe rims, rear trim and grounded contact shadows. | The intact streets are quieter. Vehicles are parked. Windows use stylized reflections and roads lack the reference's extensive wet patches. |
| 24–28 s | Widened the quay view to show both towers, railings, dynamic reflections and a second skyline. | This phase depicts sunset before the event. There is no impact, emergency broadcast, sky fire or chase. |

The earliest browser pass also revealed excessive texture in the title lettering and misplaced silo colliders in the park. Reduced the title mask, corrected the local-to-world transform and repeated both visual and movement checks.


## Phase 2 comparison

I revisited the 4–18 second section, including closer crops of the steps, and sampled the [browser recording](recordings/phase-2-gameplay.mp4) at one frame per second, then seven frames per second around the run and jump. The reference has a relaxed upright walk, opposite arm and leg swings, a forward athletic lean at speed, high returning heels, a raised hood and a compact pack. Its white shoes separate clearly against warm stone. A human head reaches well above the nearby coupe roof. The fountain rim is around waist height and the bridge remains a visible guide between taller buildings.

The [spawn view](screenshots/phase-2/01-fountain.jpg) uses a slightly wider composition than the closest reference frames. The body projects to about 43% of screen height with the feet near 87% from the top. This keeps the shoes in shot while leaving room above the head for the bridge and buildings. Raising the aim and reducing downward pitch brought the player lower in frame. The [car view](screenshots/phase-2/09-comet.jpg) shows the relative scale at the north exit.

The first recording exposed a sideways orbit through the projecting fountain bowls. Two stacked cylindrical proxies now protect that camera path. The second pass also carries some leg separation into running takeoff and landing. Further passes cleaned the trouser hem, shoe seam and laces, added the wrist ribbing and made the pack and hoodie clearer in backlight. The follow camera has no step bob. The player wears a slightly bulkier hood and the reference sometimes crops more tightly during sprints. The recording stays in the intact city throughout.

## Phase 3B comparison

The [live sequence](PHASE_3B_PROGRESS.md#gameplay) follows the approach, low door opening and paired circular taillights seen at 14–22 seconds. The car starts broadside at the north park gate, then turns onto a northbound street. The chase angle shows more pavement for steering. Warm light, the original PBR paint and the existing city are retained. The driver remains visible through smoked glass. Traffic stays parked and there is no event or countdown.

## Phase 4 comparison

I resampled the supplied clip across 30 seconds. The [Phase 4 gallery](PHASE_4_PROGRESS.md#gallery) follows its north-facing bridge composition, bright fracture seams, black plumes, orange cloud undersides and expanding shockwave. The peaceful opening retains the original light. Holding L while standing still lifts the view toward the descending rock. The timer and objective use the existing condensed numerals, ivory lettering and amber accents.

The countdown is continuous during play. At zero the camera moves to a view above the avenue so the destruction and its reversal are visible even from behind buildings or inside the Comet. The six collapses use the real facade instances. The missile, reversal and memory sequence are original extensions to the reference. The streets still have parked traffic only.

## Phase 5 comparison

Rechecked the supplied clip, including the bridge and park approach at six seconds, against the extracted frame sequence. The original golden light, clothing, Comet and north axis remain. The two roof displays now switch to red civil warnings at T−45, with a slow pulse disabled by Reduce flashes. The impact uses a translucent displaced shell, expanding ground dust and rising billows. The [interceptor](screenshots/phase-5/launch.jpg) now clears a split [hatch](screenshots/phase-5/silo.jpg). The smooth radome and welded mountain rings remove the earlier prominent facets and slit.

The [shelter](screenshots/phase-5/shelter.jpg) uses amber inspection lamps, paired extractors and tightly packed shelves. The [B1 console](screenshots/phase-5/anchor.jpg) shifts to blue and cyan before the [rooftop shot](screenshots/phase-5/tomorrow.jpg) returns to the park axis. These are original story scenes outside the Gemini footage. The lifts use shot changes. The Earth projection is a hand-drawn approximation. Late destruction retains the six reversible tower transforms and does not simulate individual floors or falling structures with Rapier.

## Phase 6 comparison

Rechecked the supplied clip from the aerial approach through the waterfront impact, including the 18-second chase view. The [park](screenshots/phase-6/benches.jpg) now has people passing the basin and sitting on the slatted benches. The [north gate](screenshots/phase-6/gate.jpg) keeps the bridge, warning panels and Comet aligned. Walking civilians stop and look up before the rush to the gates. Smoke rises above the roofline and the collapse throws up secondary dust. The opening sunlight, warm stone and cool fountain remain.

The clip cuts between clock readings. The game retains one continuous minute, with the crowd reacting at T−40, T−30 and T−20. Ambient vehicles share the sedan silhouette. There is no dedicated emergency vehicle, and the pavement is less reflective than the wet areas in the reference. The closest civilian faces and garments still share a base mesh. The [chase](screenshots/phase-6/drive.jpg) runs west along Park North in this capture, while the reference heads north.

## Phase 7 comparison

The [opening](screenshots/phase-7/greeting.jpg) keeps the fountain, yellow vest, skyline and warm side light on the park axis from the Gemini clip. The lower-left circular [map](screenshots/phase-7/overview.jpg) shows the street grid and a separate camera direction. The [north gate](screenshots/phase-7/door.jpg) keeps a sightline to the bridge and the warning panel. Asphalt roughness now varies along the street to catch patches of warm light in the [chase view](screenshots/phase-7/drive.jpg).

The reference cuts between locations. The [recording](recordings/phase-7.mp4) stays with the player and heads west after the park. Road glints use the shared environment. They cannot mirror passing people and cars precisely. Civilian faces still share the protagonist rig. Head movement and hand gestures carry the reactions. The speaker housings, conversation captions and Journal notes are additions to the game.

## Phase 8 comparison

[Milo’s bench](screenshots/phase-8/milo.jpg) uses the fountain and park light from the opening. The [family crossing](screenshots/phase-8/crossing.jpg) keeps the existing third-person camera, red shopfronts and late sun. The amber vault lighting and blue B1 light carry over from Phase 5. The [flyby](screenshots/phase-8/arc.jpg) uses the same burning asteroid and skyline as the original impact. The new terminal, memories and ending shots expand the story beyond the reference. The family uses the existing citizen rig, including its limited facial variation and lack of lip sync.

## Phase 13 interception

The supplied reference establishes the low golden sun, mountain haze, city silhouette and Vale’s clothing. The interceptor cameras and breakup are original views of the playable world. During the approach the exposure falls to retain detail in the lava. The same outer rock surface stays in view as the hot interior opens. White exhaust, amber pressure waves and falling sparks give way to the original warm daylight on the terrace. The cloud volumes use textured billboards and the distant meteors use instanced strips. See the [paired frames](PHASE_13_PROGRESS.md#before-and-after). Reference media stays outside the runtime.

## Phase 14 comparison

Eleven matched 1440 × 900 High frames cover the fountain, sprint input, driving, impact, reversal, launch, approach, contact, breakup, meteor shower and terrace. The largest frame-wide mean absolute difference relative to Phase 13 was 0.000205% of the colour range. The shower frame matched exactly. The golden light, haze, street population, camera paths and fragment silhouettes remain intact. This comparison covers the sampled views. It cannot rule out differences at every possible camera position. See the [performance report](PHASE_14_PROGRESS.md) and [live gameplay capture](recordings/phase-14-performance.mp4).
