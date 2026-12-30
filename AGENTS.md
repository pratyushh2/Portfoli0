# Pratyush Jha portfolio

## Working rules

- Execute only the requested scope. Inspect the existing implementation and working tree first. Preserve approved sections, reference files and unrelated changes.
- The owner performs manual visual verification on localhost. Use terminal checks. Do not open, automate or control a browser or desktop, perform visual verification or take screenshots without explicit permission.
- Run `npm run typecheck`, `npm test` and `npm run build`. Check the emitted worker with `node tests/built-worker.mjs` after a build when rendering or bundling changes.
- Keep the local development server available after implementation and provide the localhost URL. Distinguish numerical and source checks from actual GPU execution, device performance and visual review.
- Never deploy, push remotely or commit without explicit approval. Keep references, private documents, credentials and dependencies out of Git and public assets.

## Design and content

- Follow the approved references and the current directions in `PORTFOLIO_PLAN.md`. The default theme is light icy blue and silver. Use the shared color, typography and motion tokens in `src/styles/index.css`.
- Keep the composition minimal and intentional. No avatars, characters, gold theme, decorative clutter or unrequested objects.
- Reference screenshots are design targets only. Never ship them or use them as website backgrounds, scene textures or substitutes for live rendering.
- Render all particle effects in real time. Preserve individual interactions on the specified 3D objects.
- Projects use normal vertical scroll for discovery. Never require hover, a carousel or a project selector to reveal content. Keep each article, contribution, stack, links and example accessible in the DOM.
- Skills retains hover, keyboard focus and tap interactions. Keep touch scrolling native and provide keyboard controls, visible focus, reduced motion and readable content without WebGL.
- Never invent professional or personal information. Keep verified copy, timelines, achievements and approved public links in `src/data/`. Omit unverified destinations. Do not publish private résumé files.

## Performance

- Preserve the single renderer, camera, animation scheduler and authoritative native scroll position. Only update visible scenes and the necessary overlap. Release listeners, timers and GPU resources on teardown.
- Performance budgets include all simultaneous effects. Allocate name, foreground, neural, transition, map and wave particles within the active tier. Use deterministic sampling and reusable buffers.
- Preserve the development monitor and quality overrides. Do not claim frame rates without measuring them on a real device.
