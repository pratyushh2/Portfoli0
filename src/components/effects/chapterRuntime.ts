import type { PerspectiveCamera, WebGLRenderer } from 'three'
import { chapterIds, type ChapterFactory, type ChapterId, type ChapterScene, type SceneFrame, type SceneView } from '../../scenes/scene'
import { chapterInteractive, type JourneyState } from '../../scenes/journey'
import type { NeuralScene } from '../../scenes/About/neuralScene'
import { aboutConfig } from '../../scenes/About/aboutConfig'
import { heroConfig } from '../../scenes/Hero/heroConfig'
import { createSkillsScene } from '../../scenes/Skills/scene'
import { createProjectsScene } from '../../scenes/Projects/scene'
import { createEducationScene } from '../../scenes/Education/scene'
import { createContactScene } from '../../scenes/Contact/scene'
import { createChapterPointer } from './chapterPointer'
import { createChapterTransition, projectTunnel } from './chapterTransition'

const factories: Record<ChapterId, ChapterFactory> = {
  skills: createSkillsScene, projects: createProjectsScene,
  education: createEducationScene, contact: createContactScene,
}
const cameraDepth = -heroConfig.exit.cameraDepth - aboutConfig.transition.cameraAdvance

// A chapter owns local GPU resources, never the renderer, camera or scheduler.
// New views are applied lazily. Re-entering an unchanged view reuses its buffers.
export function createChapterRuntime(stage: HTMLElement, camera: PerspectiveCamera,
  requestFrame: () => void, setSuspended: (value: boolean) => void, build = factories) {
  const controls = createChapterPointer(stage, requestFrame)
  const chapters: Partial<Record<ChapterId, ChapterScene>> = {}
  const sizes: Partial<Record<ChapterId, SceneView>> = {}
  const frame: SceneFrame = {
    time: 0, delta: 0, reduced: false, progress: 0, enter: 0, exit: 0,
    opacity: 0, active: false, pointer: controls.pointer,
  }
  let view: SceneView
  let transition: ReturnType<typeof createChapterTransition> | undefined
  let tunnel: Float32Array | undefined
  let homeX = 0
  let homeY = 0
  let handoff: NeuralScene | undefined
  let idle: number | undefined
  let pending: ChapterId | undefined
  let suspended = false
  let disposed = false

  function instance(id: ChapterId) {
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

  function warm(id?: ChapterId) {
    if (pending === id) return
    cancelWarmup()
    if (!id || chapters[id] || typeof window.requestIdleCallback !== 'function') return
    pending = id
    idle = window.requestIdleCallback(() => {
      idle = pending = undefined
      if (disposed || suspended || document.hidden) return
      instance(id)
    })
  }

  function change() {
    const open = !!stage.querySelector('dialog[open]')
    if (suspended !== open) {
      suspended = open
      setSuspended(open)
    }
    if (!open) requestFrame()
  }
  stage.addEventListener('scenechange', change)

  function resize(next: SceneView, x: number, y: number) {
    handoff = undefined
    controls.resize()
    if (view && view.width === next.width && view.height === next.height && view.focal === next.focal
        && view.quality === next.quality && view.ratio === next.ratio && homeX === x && homeY === y) return
    homeX = x
    homeY = y
    view = next
    tunnel = undefined
    transition?.resize(view)
  }

  function prepare(state: JourneyState, network: NeuralScene, reduced: boolean, returning: boolean) {
    const { active, skills, projects, education } = state
    // Warm at most one immediate neighbour, in otherwise idle time.
    const next = reduced || returning ? undefined
      : active === 'about' && state.about > 0.45 ? 'skills'
      : active === 'skills' && skills.progress > 0.45 ? 'projects'
      : active === 'projects' && projects.progress > 0.45 ? 'education'
      : active === 'education' && education.progress > 0.45 ? 'contact' : undefined
    warm(next)
    if (skills.enter > 0 && skills.enter < 0.99 && handoff !== network) {
      const model = instance('skills')
      network.setHandoff(view, model.anchors, model.nodeStyle!)
      handoff = network
    }
    if (active === 'hero' || active === 'about' || returning || !chapterInteractive(state, active)) {
      controls.select()
    } else {
      controls.select(instance(active))
    }
  }

  function bridge(renderer: WebGLRenderer, from: Float32Array, to: Float32Array, t: number, restart: boolean) {
    if (!transition) {
      transition = createChapterTransition()
      transition.resize(view)
    }
    if (transition.update(from, to, t, restart)) renderer.render(transition.scene, camera)
  }

  function render(renderer: WebGLRenderer, state: JourneyState, time: number, delta: number, reduced: boolean,
    returning: boolean, paths?: ArrayLike<number>) {
    frame.time = time
    frame.delta = delta
    frame.reduced = reduced
    const { skills, projects, education, contact } = state
    // A fast scroll may have skipped the last frame of About parallax.
    if (camera.position.x || camera.position.y || camera.position.z !== cameraDepth) {
      camera.position.set(0, 0, cameraDepth)
      camera.updateMatrixWorld()
    }
    let depth = skills.opacity > 0 && skills.enter < 0.99
    for (let i = 0; i < chapterIds.length; i++) {
      const id = chapterIds[i]!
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
      depth = true
    }
    controls.decay(delta)
    if (reduced) return
    if (returning) {
      tunnel ??= projectTunnel(view, homeX, homeY, paths)
      bridge(renderer, instance('contact').anchors, tunnel, state.returnProgress, true)
    } else if (projects.enter > 0 && projects.enter < 1) {
      bridge(renderer, instance('skills').anchors, instance('projects').anchors, projects.enter, false)
    } else if (education.enter > 0 && education.enter < 1) {
      bridge(renderer, instance('projects').anchors, instance('education').anchors, education.enter, false)
    } else if (contact.enter > 0 && contact.enter < 1) {
      bridge(renderer, instance('education').anchors, instance('contact').anchors, contact.enter, false)
    }
  }

  function pause() {
    cancelWarmup()
    controls.select()
  }

  function needsAnimation(state: JourneyState) {
    for (let i = 0; i < chapterIds.length; i++) {
      const id = chapterIds[i]!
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
      stage.removeEventListener('scenechange', change)
      for (const id of chapterIds) chapters[id]?.dispose()
      transition?.dispose()
    },
  }
}

