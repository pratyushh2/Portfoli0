# Pratyush Jha portfolio

## Local review

Use Node 24 and npm. Run `npm ci` for a fresh checkout, then `npm run dev`. The default preview is [localhost](http://localhost:5173/). Use `npm test` for the terminal suite, `npm run typecheck` for TypeScript and `npm run build` for the production bundle.

The owner reviews the experience on localhost. Terminal tests cover math, geometry, state, markup and lifecycle. Shader compilation on the target GPU, frame pacing, text fit and touch behavior still need device review.

## Six scenes

| Destination | Settled content and interaction | Transition |
| --- | --- | --- |
| [01 Hero](http://localhost:5173/#hero) | Interactive silver tunnel, name grains and individual floating objects. Work and Explore Work lead to Projects. | The name disintegrates as the camera enters the opening. Grains gather at About's neuron positions. |
| [02 About](http://localhost:5173/#about) | Left-aligned introduction and a perspective network of glass and graphite neurons. Phrases, individual neurons and Follow the signal drive electrical pulses. | Neurons converge on the Skills grid. The wires follow their endpoints while the camera settles. |
| [03 Skills](http://localhost:5173/#skills) | Hover, focus or tap one of four categories. Each category has its own signal pattern. The 19 technologies map to 16 visible nodes with distinct targets within each category. | A shared grain field takes the network into the selected project's report layers or waveform. |
| [04 Projects](http://localhost:5173/#projects) | Filing Intelligence Platform has three report layers and a source-linked answer. SYNAPS has an illustrative signal waveform. View Project opens a keyboard-accessible case study. | The selected shape releases particles into positions sampled from the peninsula. |
| [05 Education](http://localhost:5173/#education) | A scroll-driven pulse travels from Chennai to Amaravati. The two markers and their matching text highlight each other. Achievements expands on hover or activation. | Map points disperse into the lower silver ribbon. |
| [06 Contact](http://localhost:5173/#contact) | Email disclosure, mail and clipboard actions, GitHub, LinkedIn, résumé and a flowing silver wave. | Back to start and PJ. return directly to the Hero. Native scrolling can interrupt the return. |

## Rendering and motion

- `src/scenes/journey.ts` maps one native scroll offset to all six local progress values. Desktop distances are 240, 165, 140, 150, 175 and 105 viewport-height units. Entries overlap the previous scene. Hash targets are settled reading positions. Compact layouts shorten the later intervals.
- `src/scenes/Hero/heroTimeline.ts` measures the sticky stage, manages fragment navigation and plays the one-time entrance. `src/scenes/domScenes.ts` updates heading reveals, inert state, active navigation and the scene indicator. No scroll smoothing library runs alongside native scrolling.
- `src/scenes/scene.ts` defines the shared view, input, frame and resource contract. Chapters supply a Three.js scene and normalized screen anchors with positive depth. Their local objects face the same perspective camera. The coordinator owns camera placement and render order.
- `src/components/effects/vortex/vortexRenderer.ts` owns one WebGL context. `vortexLoop.ts` coalesces scroll, resize and input in a single animation scheduler. The original geometry worker remains responsible for the tunnel buffers.
- `chapterRuntime.ts` initializes geometry on demand and prepares one nearby chapter in idle time when supported. Visible chapters reuse their buffers on return. The settled report stack and map render on demand. Inactive scenes, hidden tabs and the background behind an open case study suspend updates.
- `About/networkMorph.ts` assigns the existing neurons to the 4×4 Skills grid without overwriting their source positions. `chapterTransition.ts` reuses one GPU point cloud for later handoffs. Progress drives the shader in either direction. The closing wave, transition and Hero share the active preset during return.
- Native controls, readable HTML and the two case studies remain available when WebGL is unavailable. Reduced motion uses discrete scenes and still illustrations. The canvas is decorative and never captures gestures.

## Performance settings

Use [the development monitor](http://localhost:5173/?debug=1) to see the current scene, measured frame interval, FPS, preset, draw calls, point count, resolution and allocated geometry and texture counts. Combine the flag with `&quality=low`, `&quality=medium` or `&quality=high` to force a tier. Omit the quality override to restore sustained frame-time sampling and cooldowns.

| Preset | Vortex grains | Strands | DPR cap | SYNAPS grains | Contact grains | Handoff ceiling |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| High | 65,600 | 350 | 1.5 | 21,600 | 24,000 | 8,192 |
| Medium | 35,300 | 180 | 1.25 | 12,400 | 12,000 | 4,096 |
| Low | 15,120 | 90 | 1 | 6,400 | 6,000 | 2,048 |

Adjust the vortex and adaptive thresholds in `vortexConfig.ts`. Scene-specific controls live in `Skills/network.ts`, `Skills/signals.ts`, `Projects/reports.ts`, `Projects/waveform.ts`, `Education/projection.ts`, `Education/scene.ts` and `Contact/wave.ts`.

## Content and source material

- Keep public information in `src/data/`. Both résumé actions use the owner's approved public link in `contact.ts`. Keep the private PDFs and reference images outside the public bundle.
- The report demonstration links to [Apple's 2024 Form 10-K, Item 7](https://www.sec.gov/Archives/edgar/data/320193/000032019324000123/aapl-20240928.htm). The page textures are procedural illustrations. SYNAPS uses a synthetic waveform. No live retrieval or paid API is required.
- The coastline is a local crop of [Natural Earth 1:50m Land](https://www.naturalearthdata.com/downloads/50m-physical-vectors/50m-land/). The [public-domain terms](https://www.naturalearthdata.com/about/terms-of-use/), data version and original coordinates are documented in `src/assets/geography/peninsula.ts`. Both city markers use the land projection.
- Preserve the icy silver and graphite palette in `src/styles/index.css`, the shared layout in `src/styles/chapters.css`, local Manrope headings and the existing system monospace fallback. Cyan marks interactive paths, active links and selected points.
