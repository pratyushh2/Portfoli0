import type { PerspectiveCamera, WebGLRenderer } from 'three'
import { webglChapters, type ChapterFactory, type VisualChapter, type ChapterScene, type SceneFrame, type SceneView } from '../../scenes/scene'
import { chapterInteractive, type JourneyState } from '../../scenes/journey'
import type { Monitor } from './vortex/performanceMonitor'
import type { NeuralScene } from '../../scenes/About/neuralScene'
import { aboutConfig } from '../../scenes/About/aboutConfig'
import { heroConfig } from '../../scenes/Hero/heroConfig'
import { createSkillsScene } from '../../scenes/Skills/scene'
import { createEducationScene } from '../../scenes/Education/scene'
import { createContactScene } from '../../scenes/Contact/scene'
import { createChapterPointer } from './chapterPointer'
import { createChapterTransition, productAnchors, projectTunnel } from './chapterTransition'

const factories: Record<VisualChapter, ChapterFactory> = {
  skills: createSkillsScene,
  education: createEducationScene, contact: createContactScene,
}
const cameraDepth = -heroConfig.exit.cameraDepth - aboutConfig.transition.cameraAdvance

// A chapter owns local GPU resources, never the renderer, camera or scheduler.
// New views are applied lazily. Re-entering an unchanged view reuses its buffers.
export function createChapterRuntime(stage: HTMLElement, camera: PerspectiveCamera,
  requestFrame: () => void, monitor?: Monitor, build = factories) {
  const controls = createChapterPointer(stage, requestFrame)
  const chapters: Partial<Record<VisualChapter, ChapterScene>> = {}
  const sizes: Partial<Record<VisualChapter, SceneView>> = {}
  const frame: SceneFrame = {
    time: 0, delta: 0, reduced: false, progress: 0, enter: 0, exit: 0,
    opacity: 0, active: false, pointer: controls.pointer, projectBottom: 0,
  }
  let view: SceneView
  let transition: ReturnType<typeof createChapterTransition> | undefined
  let tunnel: Float32Array | undefined
  let homeX = 0
  let homeY = 0
  let handoff: NeuralScene | undefined
  let idle: number | undefined
  let pending: VisualChapter | undefined
  let filing: Float32Array | undefined
  let signal: Float32Array | undefined
  let disposed = false

  function instance(id: VisualChapter) {
    let chapter = chapters[id]
    if (!chapter) {
      const root = stage.querySelector<HTMLElement>(`[data-chapter="${id}"]`)!
      chapter = build[id]({ root, stage, camera, requestFrame })
      chapter.scene.position.z = cameraDepth
      chapters[id] = chapter
    }
    if (sizes[id] !== view) {
      chapter.resize(view)
      sizes[id] = view
    }
    return chapter
  }

  function cancelWarmup() {
    if (idle !== undefined) window.cancelIdleCallback(idle)
    idle = pending = undefined
  }

  function warm(id?: VisualChapter) {
    if (pending === id) return
    cancelWarmup()
    if (!id || chapters[id] || typeof window.requestIdleCallback !== 'function') return
    pending = id
    idle = window.requestIdleCallback(() => {
      idle = pending = undefined
      if (disposed || document.hidden) return
      instance(id)
    })
  }

  stage.addEventListener('scenechange', requestFrame)

  function resize(next: SceneView, x: number, y: number) {
    handoff = undefined
    controls.resize()
    if (view && view.width === next.width && view.height === next.height && view.focal === next.focal
        && view.products === next.products && view.quality === next.quality && view.ratio === next.ratio && homeX === x && homeY === y) return
    homeX = x
    homeY = y
    view = next
    tunnel = filing = signal = undefined
    transition?.resize(view)
  }

  function prepare(state: JourneyState, network: NeuralScene | undefined, reduced: boolean, returning: boolean) {
    const { active, skills, projects, education } = state
    // Warm at most one immediate neighbour, in otherwise idle time.
    const next = reduced || returning ? undefined
      : active === 'about' && state.about > 0.45 ? 'skills'
      : active === 'projects' && projects.progress < 0.32 ? 'skills'
      : active === 'projects' && projects.progress > 0.45 ? 'education'
      : active === 'education' && education.progress > 0.45 ? 'contact' : undefined
    warm(next)
    if (network && skills.enter > 0 && skills.enter < 0.99 && handoff !== network) {
      const model = instance('skills')
      network.setHandoff(view, model.anchors, model.nodeStyle!)
      handoff = network
    }
    if (active === 'hero' || active === 'about' || active === 'projects' || returning || !chapterInteractive(state, active)) {
      controls.select()
    } else {
      controls.select(instance(active))
    }
  }

  function bridge(renderer: WebGLRenderer, from: Float32Array, to: Float32Array, t: number,
    restart: boolean, sourceY = 0, targetY = 0) {
    if (!transition) {
      transition = createChapterTransition()
      transition.resize(view)
    }
    if (transition.update(from, to, t, restart, sourceY, targetY)) {
      renderer.render(transition.scene, camera)
      monitor?.mark('handoff')
    }
  }

  function render(renderer: WebGLRenderer, state: JourneyState, time: number, delta: number, reduced: boolean,
    returning: boolean, paths?: ArrayLike<number>) {
    frame.time = time
    frame.delta = delta
    frame.reduced = reduced
    frame.projectBottom = state.projectBottom
    const { skills, projects, education, contact } = state
    // A fast scroll may have skipped the last frame of About parallax.
    if (camera.position.x || camera.position.y || camera.position.z !== cameraDepth) {
      camera.position.set(0, 0, cameraDepth)
      camera.updateMatrixWorld()
    }
    let depth = skills.opacity > 0 && skills.enter < 0.99
    for (let i = 0; i < webglChapters.length; i++) {
      const id = webglChapters[i]!
      const part = state[id]
      if (part.opacity <= 0) continue
      const chapter = instance(id)
      frame.enter = part.enter
      frame.exit = part.exit
      frame.progress = part.progress
      frame.opacity = part.opacity
      frame.active = !returning && chapterInteractive(state, id)
      chapter.update(frame)
      if (depth) renderer.clearDepth()
      renderer.render(chapter.scene, camera)
      monitor?.mark(id)
      depth = true
    }
    controls.decay(delta)
    if (reduced) return
    if (returning) {
      // A direct Contact load can begin returning before the worker finishes.
      if (!tunnel || (tunnel.length === 3 && paths?.length)) tunnel = projectTunnel(view, homeX, homeY, paths)
      bridge(renderer, instance('contact').anchors, tunnel, state.returnProgress, true)
    } else if (projects.enter > 0 && projects.enter < 1) {
      filing ??= productAnchors(view.products?.[0] ?? { x: 0.52, y: 0.18, width: 0.43, height: 0.64 }, false)
      bridge(renderer, instance('skills').anchors, filing, projects.enter, false, 0, state.firstTop)
    } else if (education.enter > 0 && education.enter < 1) {
      signal ??= productAnchors(view.products?.[1] ?? { x: 0.05, y: 0.18, width: 0.43, height: 0.64 }, true)
      bridge(renderer, signal, instance('education').anchors, education.enter, false, state.secondTop)
    } else if (contact.enter > 0 && contact.enter < 1) {
      bridge(renderer, instance('education').anchors, instance('contact').anchors, contact.enter, false)
    }
  }

  function pause() {
    cancelWarmup()
    controls.select()
  }

  function needsAnimation(state: JourneyState) {
    for (let i = 0; i < webglChapters.length; i++) {
      const id = webglChapters[i]!
      if (state[id].opacity && (chapters[id]?.needsAnimation?.() ?? true)) return true
    }
    return false
  }
  return {
    prepare, render, resize, pause, needsAnimation,
    dispose() {
      if (disposed) return
      disposed = true
      pause()
      stage.removeEventListener('scenechange', requestFrame)
      for (const id of webglChapters) chapters[id]?.dispose()
      transition?.dispose()
    },
  }
}

