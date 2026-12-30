import type { PerspectiveCamera, Scene, Vector3 } from 'three'
import type { Preset } from '../components/effects/vortex/vortexConfig'

export const chapterIds = ['skills', 'projects', 'education', 'contact'] as const
export const webglChapters = ['skills', 'education', 'contact'] as const
export type VisualChapter = typeof webglChapters[number]
export type ChapterId = typeof chapterIds[number]
export type SceneId = 'hero' | 'about' | ChapterId

export interface SceneView {
  width: number
  height: number
  focal: number // CSS pixels, same projection as the centered end of the Hero flight
  ratio: number
  quality: Preset
  mobile: boolean // portrait/square or width <= 480
  visualTop: number // normalized Y, available illustration region below stacked copy
  visualBottom: number
  products?: readonly [ProductBounds, ProductBounds]
}

// Demo offsets relative to each article, normalized by the stage dimensions.
export interface ProductBounds {
  x: number
  y: number
  width: number
  height: number
}

export interface ScenePointer {
  x: number // 0..1 from the left
  y: number // 0..1 from the top
  inside: boolean // over the WebGL region of the interactive scene
  speed: number // CSS pixels/second, decays after motion
  vx: number
  vy: number
}

export interface SceneFrame {
  time: number // seconds, paused in hidden tabs
  delta: number // seconds, clamped to 0.1
  reduced: boolean
  progress: number // 0..1 over this chapter's own native scroll distance
  projectBottom: number // normalized bottom of the last article, for the map reveal
  enter: number // eased 0..1 over the chapter's configured entry interval
  exit: number // eased 0..1 during the next chapter's entry
  opacity: number // multiply all visible WebGL materials by this envelope once
  active: boolean // only one chapter accepts input
  pointer: ScenePointer
}

export interface SceneContext {
  root: HTMLElement // the chapter's section, rendered with or without WebGL
  stage: HTMLElement // shared sticky main element
  camera: PerspectiveCamera
  requestFrame: () => void
}

export interface ChapterScene {
  // The coordinator aligns scene.position.z to camera.position.z. Child geometry
  // lives in view coordinates, looking along -Z. Do not move the shared camera.
  scene: Scene
  // Normalized screen X/Y, positive depth triples, stable until resize or
  // selection. Provide the current shape, used for adjacent particle morphs.
  readonly anchors: Float32Array
  // Skills only. Parallel pairs of radius in CSS pixels and glass fraction.
  readonly nodeStyle?: Float32Array
  resize(view: SceneView): void // also called on preset or ratio changes
  update(frame: SceneFrame): void // only visible chapters, no per-frame React state
  click?(x: number, y: number): void // same normalized coordinates as pointer
  needsAnimation?(): boolean // omit for scenes with continuous ambient motion
  deactivate?(): void // clear transient hover, leave persistent choices in place
  dispose(): void
}

export type ChapterFactory = (context: SceneContext) => ChapterScene

export function stackedVisualTop(height: number) {
  return height < 620 ? 0.64 : height < 740 ? 0.60 : 0.56
}

export function screenPoint(out: Vector3, x: number, y: number, depth: number, view: SceneView) {
  return out.set((x - 0.5) * view.width * depth / view.focal,
    (0.5 - y) * view.height * depth / view.focal, -depth)
}

// Wake the same frame scheduler for UI changes, including reduced motion.
// Components own local event state. They can expose the selection on their
// section's dataset for the corresponding WebGL layer to read.
export function notifyScene(element: Element | null) {
  element?.dispatchEvent(new Event('scenechange', { bubbles: true }))
}

