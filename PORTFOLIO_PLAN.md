# Pratyush Jha portfolio

Phase 0 mounts an empty React root. The following scenes are planned only. The eight local PNGs guide composition and interaction. Confirm professional details separately before publishing any copy.

## Visual direction

Use the seven palette tokens in `src/styles/index.css`. Keep the black wordmark and navigation near opposite top corners, with the technical cue and scene count along the bottom. Preserve clear space around text as particles cross the viewport. Reserve cyan for active paths, short underlines and selected points. Use dark text for small labels on pale surfaces.

Manrope at 800 with tight tracking gives the large headings the broad shapes of the references and is available locally. Inter Tight is a narrower alternative if the Hero needs a heavier weight. Use IBM Plex Mono for technical labels. Check line breaks and tracking on narrow screens before approval.

## Scene sequence

| Scene | Composition and interaction |
| --- | --- |
| 01 Hero | Set the two-line name on the left. Place the silver vortex on the right. The supplied floating-object version adds individual glass and metal targets to the simpler vortex study. Keep the name readable as its edge disperses. |
| 02 About | Two studies show centered copy framed by neurons and left-aligned copy beside a sculptural network. Keep both options open. Animate a cyan signal along connected nodes. |
| 03 Skills | Pair a compact category list with a glass and graphite node grid. Hover, focus or tap a category to reveal its tools and illuminate the corresponding path. |
| 04 Projects | Pair the selected project with layered report sheets. Connect an answer to a highlighted passage. Provide the same source relationship in accessible text. |
| 05 Education | Link an expandable education list to points on a dotted map of southern India. Selecting a verified entry changes the active location. |
| 06 Contact | Center the invitation and verified links in open space. Sweep a silver particle wave along the bottom and right edge. Include a return to the start. |

## Rendering and animation

- Keep headings, links, lists and controls in semantic HTML. Use native scroll and anchor navigation. Stack text above visuals where space is limited.
- Share one React Three Fiber canvas across scenes. Use Drei for reusable helpers and Three.js buffer geometry with shader uniforms for real-time particles. Lazy-load nearby scenes, dispose unused resources and cap pixel ratio on slower devices.
- Give interactive meshes independent raycast targets and equivalent keyboard and touch controls. Keep all essential content available without WebGL.
- Register GSAP ScrollTrigger once. Scope and revert timelines on unmount. Feed scroll progress to camera and shader refs via the render loop. Use Motion for DOM disclosure and focus feedback. Give each animated property a single owner.
- Respect reduced motion by removing continuous drift and scroll scrubbing. Pause rendering in hidden tabs. Test resizing, keyboard access, touch and WebGL fallback in each UI phase.

## Local setup

Use Node 24 and npm. Run `npm ci`, then `npm run dev`. Run `npm run build` for type checking and bundling, then `npm run preview` for the production output.

The offline cache lacks Fiber, Drei and IBM Plex Mono. With registry access run `npm run setup:remaining` and import `@fontsource/ibm-plex-mono/latin-400.css` in `src/main.tsx`. Recheck the lockfile, peer dependencies and build. The mono stack currently falls back to system fonts.
