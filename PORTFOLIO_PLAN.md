# Pratyush Jha portfolio

The six scenes share an icy blue and silver environment. Locally served Manrope sets the headings and body. System monospace handles technical labels. The default palette, gutters, fluid type, easing and motion durations live in `src/styles/index.css`. Shared chapter layout lives in `src/styles/chapters.css`. Bright cyan marks signals and underlines. Darker ink carries interactive text.

## Local workflow

Use Node 24 and npm. Run `npm ci` on a fresh checkout, then `npm run dev` for [localhost](http://localhost:5173/). Run `npm run typecheck`, `npm test`, `npm run build` and then `node tests/built-worker.mjs`. The last check runs the emitted geometry worker in Node with actual buffer transfer.

The owner performs manual visual verification on localhost. Browser control and screenshots require explicit permission. Terminal tests cover geometry, scroll math, interaction state, markup, lifecycle and shader interfaces. Only measurements on the target device can establish frame pacing and GPU behavior. Deployment, commits and remote pushes require approval.

## Scene sequence

| Destination | Content and controls | Handoff |
| --- | --- | --- |
| [01 Hero](http://localhost:5173/#hero) | Live silver particle vortex, selectable name, a glass cube, wireframe form, neural cluster and code brackets. Hover, shockwaves and drag act on existing points. Work and Explore Work reach the first project. | The introduction fades over the first 20%. The name dissolves from 20–45% and the grains move into the opening through 70%. Camera flight runs from 70–85%. The tunnel then starts forming the About nodes. |
| [02 About](http://localhost:5173/#about) | Graphite and frosted nodes with fine connections. Phrases, individual neurons and Follow the signal trigger different paths. | The original network converges on the 16 Skills anchors. Edges follow their endpoints. |
| [03 Skills](http://localhost:5173/#skills) | Hover, focus or tap one category. Escape collapses it. Technologies map to individual instances. Retrieval uses nearby vectors, Frontend uses interface layers, Backend uses storage shells and Languages uses modular blocks. | The shared form mesh relaxes into a grid. A sparse point field aligns with the first article's measured demonstration. |
| [04 Projects](http://localhost:5173/#projects) | Two independent articles in normal vertical document flow. Project discovery never requires hover. Filing Intelligence Platform links an answer to a source passage. SYNAPS reverses the desktop columns. Three selectable regions update a synthetic signal spectrum and contextual reply. | The final example releases particles toward actual projected coastal coordinates. The map emerges below the departing article. |
| [05 Education](http://localhost:5173/#education) | A star travels from Chennai to Amaravati with a short particle tail. City controls highlight both map and institution. Achievements expands on hover or activation. | The same handoff buffer carries geographical samples into the lower wave. |
| [06 Contact](http://localhost:5173/#contact) | Email disclosure, mail, copy, GitHub, LinkedIn and résumé actions. The wave responds to the pointer, clicks and Email me. | Back to start and PJ. return directly to the Hero. Native scrolling can interrupt the return. |

## Scroll and motion

- `src/scenes/journey.ts` maps one native document offset to the six progress values, active scene, navigation anchors and transition weights. All major transitions are reversible. Wheel and touch input remain native.
- Hero and About use 1.88 and 1.32 viewport heights in `Hero/heroConfig.ts` and `About/aboutConfig.ts`. Skills, Education and Contact use 1.13, 1.82 and 0.78 in `journeyConfig`. Entry intervals overlap. Short screens reduce the Skills and Contact distances.
- Project articles each start at 112svh on desktop. Stacked layouts use a 100svh minimum. Their content can increase these sizes freely. `Hero/heroTimeline.ts` measures actual heights and demo offsets on resize, remaps the current reading position and handles hash navigation. `domScenes.ts` paints scroll-driven CSS properties, inert state, focus, navigation and progress. The HTML stories remain readable throughout the scroll.
- A short Web Animations entrance runs once. The shared frame scheduler handles scrolling, camera and decorative motion. There is no additional GSAP ticker, scroll smoothing or project timeline. Reduced motion uses discrete chapters, still graphics, immediate anchors and complete project examples. If WebGL is unavailable, HTML, native controls and the CSS coastline remain usable.

## Rendering and adaptive quality

- `src/components/effects/vortex/vortexRenderer.ts` owns the transparent WebGL2 renderer and perspective camera. `vortexLoop.ts` coalesces native scrolling, resize and input into one requestAnimationFrame schedule. Hidden or offscreen stages pause. Skills sleeps between pulses and schedules one wake-up. Settled articles perform no WebGL drawing. The map sleeps after interaction recovery.
- `geometry.worker.ts` computes tunnel paths, fixed material data and indexed geometry once per mount. Adaptive changes select draw ranges on existing buffers. The surface uses 81,920, 40,960 or 20,480 triangles. Shader motion, the bounded pointer wake and shockwaves need no additional particles.
- `Hero/nameSampling.ts` samples the loaded glyphs with a deterministic balance of outline and fill. The mask is cached in CSS pixels. Hover submits a narrow range of contour samples. Disintegration uses a progressive prefix and releases the budget after the flight. Quality and framebuffer resolution changes alone require no new mask.
- `src/scenes/scene.ts` defines the shared view, frame and lifecycle contract. `chapterRuntime.ts` prepares one nearby scene in idle time when possible. Chapters retain reusable resources between visits. `chapterTransition.ts` uploads endpoints when the shapes change and follows article positions with uniforms. The two project demos use HTML and SVG.
- `vortexConfig.ts` holds point ceilings, motion, interaction and adaptive thresholds. `particleBudget.ts` subtracts simultaneous effects from the primary draw range and caps both DPR and total framebuffer area. `quality.ts` uses sustained 1.2-second windows, two slow windows to step down, five fast windows at the resting Hero to recover and a seven-second cooldown. Idle and suspended time does not count.

| Preset | Resting Hero | Total simultaneous ceiling | Name maximum | Strands | DPR / pixel cap | Handoff | Map maximum | Wave |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| High | 65,420 | 70,000 | 14,000 | 350 | 1.5 / 3.60M | 6,200 | 5,000 | 20,000 |
| Medium | 35,210 | 38,000 | 8,000 | 180 | 1.25 / 2.55M | 3,450 | 3,500 | 11,000 |
| Low | 15,084 | 18,000 | 4,000 | 90 | 1 / 1.74M | 1,750 | 2,300 | 5,400 |

The ceiling covers all simultaneous point draws. Resting counts include foreground dust. Strands and meshes are separate primitives. Mobile glyph sampling is capped at 6,000. The return splits the Hero allocation between wave, handoff and tunnel.

Use the [development monitor](http://localhost:5173/?debug=1) for active scene, rendering status, frame interval, FPS, p95, slow frames, per-system points, draws, resolution, DPR and resources. Force a preset with `&quality=high`, `&quality=medium` or `&quality=low`. Add an optional comma-separated `&disable=name,objects,glow,background,lines,dust` to isolate costs. The glow switch omits the lit tunnel surface. The background switch omits the primary grains. Omit the switches to restore the default effects and adaptive tier.

## Content and provenance

- `src/data/` holds profile, skills, project, academic and approved public contact information. Both résumé actions use the owner's approved URL. Keep original documents, credentials and reference images private.
- Filing Intelligence uses the existing verified example from [Apple's 2024 Form 10-K, Item 7](https://www.sec.gov/Archives/edgar/data/320193/000032019324000123/aapl-20240928.htm). SYNAPS uses local illustrative signal samples and computed spectra in `Projects/signal.ts`. Neither demonstration calls a paid service.
- The local coastline comes from [Natural Earth 1:50m Land](https://www.naturalearthdata.com/downloads/50m-physical-vectors/50m-land/). The [public-domain terms](https://www.naturalearthdata.com/about/terms-of-use/), version and coordinates are documented in `src/assets/geography/peninsula.ts`. `Education/projection.ts` projects the dots and both city markers together.
- Fine-tune computational forms in `Skills/forms.ts`, signal timing in `Skills/signals.ts`, the map in `Education/scene.ts` and the closing ribbon in `Contact/wave.ts`. Each scene keeps its own responsive stylesheet.
