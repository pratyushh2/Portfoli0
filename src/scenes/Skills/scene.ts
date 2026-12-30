import {
  BoxGeometry, BufferAttribute, Color, DoubleSide, DynamicDrawUsage, InstancedBufferAttribute,
  InstancedBufferGeometry, InstancedMesh, Matrix4, Mesh, PlaneGeometry, Scene,
  ShaderMaterial, Vector2, Vector3,
} from 'three'
import type { Preset } from '../../components/effects/vortex/vortexConfig'
import connectionFragment from '../../shaders/about/connection.frag.glsl?raw'
import connectionVertex from '../../shaders/about/connection.vert.glsl?raw'
import formVertex from '../../shaders/skills/form.vert.glsl?raw'
import formFragment from '../../shaders/skills/form.frag.glsl?raw'
import shadowFragment from '../../shaders/skills/shadow.frag.glsl?raw'
import shadowVertex from '../../shaders/skills/shadow.vert.glsl?raw'
import { screenPoint, type ChapterScene, type SceneContext, type SceneFrame, type SceneView } from '../scene'
import { retrievalEdges } from './forms'
import { columns, edges, layoutSkills, nodeCount, rows } from './network'
import { createSkillPose } from './pose'
import { createSkillSignals, isSkillCategory } from './signals'

const segments = { low: 4, medium: 6, high: 10 } as const
const exitNodes = new Set([1, 6, 10, 15])

export function createSkillsScene({ root, requestFrame }: SceneContext): ChapterScene {
  const scene = new Scene()
  const anchors = new Float32Array(nodeCount * 3)
  const nodeStyle = new Float32Array(nodeCount * 2)
  const signals = createSkillSignals()
  const host = root.ownerDocument?.defaultView
  const palette = host?.getComputedStyle(root)
  const uCyan = { value: new Color(palette?.getPropertyValue('--color-accent').trim() || '#36d9f2') }
  const uIce = { value: new Color(palette?.getPropertyValue('--color-background').trim() || '#e5eff7') }
  const uGraphite = { value: new Color(palette?.getPropertyValue('--color-graphite').trim() || '#263440') }
  const uShape = { value: new Vector3() }
  const formOpacity = { value: 0 }
  const wireOpacity = { value: 0 }
  const shadowOpacity = { value: 0 }
  const viewport = new Vector2()
  const wireWidth = { value: 1 }

  const surface = new InstancedBufferAttribute(new Float32Array(nodeCount * 3), 3).setUsage(DynamicDrawUsage)
  const geometries: Partial<Record<Preset, BoxGeometry>> = {}
  function formGeometry(quality: Preset) {
    const existing = geometries[quality]
    if (existing) return existing
    const n = segments[quality]
    const geometry = new BoxGeometry(2, 2, 2, n, n, n)
    // Reserve the outermost row on each face for a small continuous bevel.
    const edge = geometry.getAttribute('position').clone()
    for (let i = 0; i < edge.array.length; i++) {
      const p = edge.array[i]!
      if (Math.abs(p) < 1) edge.array[i] = p * 0.92 / (1 - 2 / n)
    }
    geometry.setAttribute('aEdge', edge)
    geometry.setAttribute('aSurface', surface)
    geometries[quality] = geometry
    return geometry
  }
  const forms = new InstancedMesh(formGeometry('low'), new ShaderMaterial({
    vertexShader: formVertex,
    fragmentShader: formFragment,
    uniforms: { uCyan, uIce, uShape, uGraphite, uOpacity: formOpacity },
    transparent: true, depthWrite: false,
  }), nodeCount)
  forms.instanceMatrix.setUsage(DynamicDrawUsage)
  forms.frustumCulled = false
  forms.renderOrder = 3
  const pose = createSkillPose(forms, anchors, nodeStyle, uShape.value)

  const links = new InstancedBufferGeometry()
  links.instanceCount = edges.length
  links.setIndex([0, 1, 2, 2, 1, 3])
  links.setAttribute('position', new BufferAttribute(new Float32Array([
    0, -1, 0, 1, -1, 0, 0, 1, 0, 1, 1, 0,
  ]), 3))
  const starts = new InstancedBufferAttribute(new Float32Array(edges.length * 3), 3).setUsage(DynamicDrawUsage)
  const ends = new InstancedBufferAttribute(new Float32Array(edges.length * 3), 3).setUsage(DynamicDrawUsage)
  const light = new InstancedBufferAttribute(new Float32Array(edges.length * 4), 4).setUsage(DynamicDrawUsage)
  links.setAttribute('aStart', starts)
  links.setAttribute('aEnd', ends)
  links.setAttribute('aSignal', light)
  const wires = new Mesh(links, new ShaderMaterial({
    vertexShader: connectionVertex,
    fragmentShader: connectionFragment,
    uniforms: { uCyan, uViewport: { value: viewport }, uWidth: wireWidth, uOpacity: wireOpacity },
    side: DoubleSide, transparent: true, depthWrite: false, forceSinglePass: true,
  }))
  wires.frustumCulled = false
  wires.renderOrder = 2

  const floor = new PlaneGeometry(2, 2)
  const shadowGlass = new InstancedBufferAttribute(new Float32Array(columns), 1)
  floor.setAttribute('aGlass', shadowGlass)
  const shadows = new InstancedMesh(floor, new ShaderMaterial({
    vertexShader: shadowVertex,
    fragmentShader: shadowFragment,
    uniforms: { uGraphite, uIce, uOpacity: shadowOpacity },
    transparent: true, depthWrite: false,
  }), columns)
  shadows.frustumCulled = false
  shadows.renderOrder = 1
  scene.add(shadows, wires, forms)

  const matrix = new Matrix4()
  const shadow = new Vector3()
  const shadowScale = new Vector3()
  const lastPointer = new Vector2(-1, -1)
  let view: SceneView | undefined
  let active = false
  let over = -1
  let toolNode = -1
  let preferTool = false
  let current = -1
  let pulse = ''
  let selection = 0
  let sleeping = false
  let timer: number | undefined
  let nextStep = 0

  function cancelRest() {
    if (timer !== undefined) host?.clearTimeout(timer)
    timer = undefined
    nextStep = 0
    sleeping = false
  }

  // Wake the existing scheduler once at the next pulse. Only the signal
  // clock advances across a rest. Camera motion and quality sampling do not.
  function rest(reduced: boolean) {
    const delay = host && active && !reduced && !pose.changing && (current < 0 || selection === 1)
      ? signals.restSeconds() : 0
    if (!delay) return cancelRest()
    if (timer !== undefined) return
    sleeping = true
    if (Number.isFinite(delay)) {
      timer = host!.setTimeout(() => {
        timer = undefined
        sleeping = false
        nextStep = delay + 0.00001
        requestFrame()
      }, delay * 1000)
    }
  }

  function setOver(node: number) {
    if (over === node) return
    over = node
    root.toggleAttribute('data-skills-over-node', node >= 0)
  }

  function placeEdges() {
    for (let i = 0; i < edges.length; i++) {
      const edge = edges[i]!
      pose.points[edge.from]!.toArray(starts.array, i * 3)
      pose.points[edge.to]!.toArray(ends.array, i * 3)
    }
    starts.needsUpdate = ends.needsUpdate = true
  }

  function resize(next: SceneView) {
    view = next
    viewport.set(next.width, next.height)
    lastPointer.set(-1, -1)
    forms.geometry = formGeometry(next.mobile && next.quality === 'high' ? 'medium' : next.quality)
    wireWidth.value = next.mobile ? 0.75 : 0.98
    layoutSkills(next, anchors, nodeStyle)

    pose.resize(next)
    placeEdges()
    for (let id = rows - 1; id < nodeCount; id += rows) {
      const x = anchors[id * 3]!
      const y = anchors[id * 3 + 1]!
      const depth = anchors[id * 3 + 2]!
      const radius = nodeStyle[id * 2]!
      const size = radius * depth / next.focal
      screenPoint(shadow, x + 0.92 * radius / next.width, y + 1.09 * radius / next.height, depth + 0.05, next)
      matrix.makeRotationZ(-0.12).scale(shadowScale.set(3.8 * size, 0.96 * size, 1)).setPosition(shadow)
      const column = Math.floor(id / rows)
      shadows.setMatrixAt(column, matrix)
      shadowGlass.setX(column, nodeStyle[id * 2 + 1]!)
    }
    shadows.instanceMatrix.needsUpdate = shadowGlass.needsUpdate = true
  }

  function update(frame: SceneFrame) {
    if (active && !frame.active) deactivate()
    active = frame.active
    scene.visible = frame.opacity > 0
    const exit = frame.reduced ? 0 : frame.exit
    formOpacity.value = frame.opacity
    wireOpacity.value = frame.opacity * (1 - 0.83 * exit)
    shadowOpacity.value = frame.opacity * (1 - 0.65 * exit)
    if (!view || !scene.visible) return
    const category = root.dataset.skillsCategory
    const mode = active && !exit && isSkillCategory(category) ? category : undefined
    const departing = Math.max(exit, 1 - (frame.enter ?? 1))
    const changed = pose.update(view, mode, frame.delta, frame.reduced, departing)
    const { ai, frontend, backend, languages } = pose.weights
    const network = Math.max(0, 1 - frontend - backend - languages)
    const grid = Math.max(0, network - ai)
    wires.visible = network > 0.01
    shadows.visible = grid > 0.01
    if (changed && wires.visible) placeEdges()
    if (active && frame.pointer.inside) {
      const { x, y } = frame.pointer
      const moved = x !== lastPointer.x || y !== lastPointer.y
      if (moved || changed) {
        setOver(pose.pick(view, x, y))
        lastPointer.set(x, y)
        if (moved && over >= 0) preferTool = false
      }
    } else {
      setOver(-1)
      lastPointer.set(-1, -1)
    }

    const tool = Number(root.dataset.skillsNode)
    const nextTool = Number.isInteger(tool) && tool >= 0 && tool < nodeCount ? tool : -1
    const nextPulse = root.dataset.skillsPulse ?? ''
    // A keyboard choice wins over a stationary pointer until it moves again.
    if (nextTool !== toolNode || nextPulse !== pulse) preferTool = nextTool >= 0
    toolNode = nextTool
    const node = active ? (preferTool || over < 0 ? toolNode : over) : -1
    signals.update(active ? frame.delta + nextStep : 0, frame.reduced || !active, mode, node, pulse !== nextPulse)
    nextStep = 0
    pulse = nextPulse

    if (node !== current) {
      current = node
      selection = 0
    }
    selection = frame.reduced ? 1 : Math.min(1, selection + frame.delta * 8)
    rest(frame.reduced)

    let nodesChanged = false
    for (let id = 0; id < nodeCount; id++) {
      const glass = pose.surface[id * 2 + 1]!
      const glow = Math.fround(Math.max(signals.nodes[id]! * 0.76, exitNodes.has(id) ? 0.82 * exit : 0))
      const highlight = id === current ? Math.fround(selection) : 0
      if (surface.getX(id) === glass && surface.getY(id) === glow && surface.getZ(id) === highlight) continue
      surface.setXYZ(id, glass, glow, highlight)
      nodesChanged = true
    }
    if (nodesChanged) surface.needsUpdate = true

    if (shadows.visible) shadowOpacity.value *= grid
    if (!wires.visible) return
    let edgesChanged = false
    for (let id = 0; id < edges.length; id++) {
      const visible = grid + ai * retrievalEdges[id]!
      const gain = Math.fround(signals.light[id]! * (1 - 0.7 * exit) * visible)
      const head = signals.head[id]!
      const strength = Math.fround(signals.strength[id]! * (1 - exit) * visible)
      const silver = Math.fround((0.82 - 0.49 * exit) * visible)
      if (light.getX(id) === gain && light.getY(id) === head && light.getZ(id) === strength && light.getW(id) === silver) continue
      light.setXYZW(id, gain, head, strength, silver)
      edgesChanged = true
    }
    if (edgesChanged) light.needsUpdate = true
  }

  function deactivate() {
    cancelRest()
    active = false
    setOver(-1)
    lastPointer.set(-1, -1)
    signals.reset()
    current = -1
    toolNode = -1
    preferTool = false
    selection = 0
  }

  return {
    scene, anchors, nodeStyle, resize, update, deactivate,
    needsAnimation() { return (active && !sleeping) || pose.changing },
    click(x, y) {
      if (!view || !active || !scene.visible) return
      const selected = pose.pick(view, x, y)
      if (selected < 0) return
      cancelRest()
      signals.strike(selected)
      requestFrame()
    },
    dispose() {
      deactivate()
      forms.dispose()
      shadows.dispose()
      for (const geometry of Object.values(geometries)) geometry.dispose()
      links.dispose()
      floor.dispose()
      for (const mesh of [forms, wires, shadows]) mesh.material.dispose()
      scene.clear()
    },
  }
}
