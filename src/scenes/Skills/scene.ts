import {
  BufferAttribute, Color, DoubleSide, DynamicDrawUsage, InstancedBufferAttribute,
  InstancedBufferGeometry, InstancedMesh, Matrix4, Mesh, PlaneGeometry, Scene,
  ShaderMaterial, SphereGeometry, Vector2, Vector3,
} from 'three'
import type { Preset } from '../../components/effects/vortex/vortexConfig'
import connectionFragment from '../../shaders/about/connection.frag.glsl?raw'
import connectionVertex from '../../shaders/about/connection.vert.glsl?raw'
import sphereVertex from '../../shaders/about/neuron.vert.glsl?raw'
import sphereFragment from '../../shaders/skills/sphere.frag.glsl?raw'
import shadowFragment from '../../shaders/skills/shadow.frag.glsl?raw'
import shadowVertex from '../../shaders/skills/shadow.vert.glsl?raw'
import { screenPoint, type ChapterScene, type SceneContext, type SceneFrame, type SceneView } from '../scene'
import { columns, edges, layoutSkills, nodeCount, pickSkillNode, rows } from './network'
import { createSkillSignals, isSkillCategory } from './signals'

const segments = { low: [16, 10], medium: [23, 15], high: [32, 22] } as const
const exitNodes = new Set([1, 6, 10, 15])

export function createSkillsScene({ root, requestFrame }: SceneContext): ChapterScene {
  const scene = new Scene()
  const anchors = new Float32Array(nodeCount * 3)
  const nodeStyle = new Float32Array(nodeCount * 2)
  const positions = Array.from({ length: nodeCount }, () => new Vector3())
  const signals = createSkillSignals()
  const palette = root.ownerDocument?.defaultView?.getComputedStyle(root)
  const uCyan = { value: new Color(palette?.getPropertyValue('--color-accent').trim() || '#36d9f2') }
  const uIce = { value: new Color(palette?.getPropertyValue('--color-background').trim() || '#e5eff7') }
  const uGraphite = { value: new Color(palette?.getPropertyValue('--color-graphite').trim() || '#101419') }
  const sphereOpacity = { value: 0 }
  const wireOpacity = { value: 0 }
  const shadowOpacity = { value: 0 }
  const viewport = new Vector2()
  const wireWidth = { value: 1 }

  const surface = new InstancedBufferAttribute(new Float32Array(nodeCount * 3), 3).setUsage(DynamicDrawUsage)
  const geometries: Partial<Record<Preset, SphereGeometry>> = {}
  function sphereGeometry(quality: Preset) {
    const existing = geometries[quality]
    if (existing) return existing
    const geometry = new SphereGeometry(1, ...segments[quality])
    geometry.setAttribute('aSurface', surface)
    geometries[quality] = geometry
    return geometry
  }
  const spheres = new InstancedMesh(sphereGeometry('low'), new ShaderMaterial({
    vertexShader: sphereVertex,
    fragmentShader: sphereFragment,
    uniforms: { uCyan, uIce, uOpacity: sphereOpacity },
    transparent: true, depthWrite: false,
  }), nodeCount)
  spheres.frustumCulled = false
  spheres.renderOrder = 3

  const links = new InstancedBufferGeometry()
  links.instanceCount = edges.length
  links.setIndex([0, 1, 2, 2, 1, 3])
  links.setAttribute('position', new BufferAttribute(new Float32Array([
    0, -1, 0, 1, -1, 0, 0, 1, 0, 1, 1, 0,
  ]), 3))
  const starts = new InstancedBufferAttribute(new Float32Array(edges.length * 3), 3)
  const ends = new InstancedBufferAttribute(new Float32Array(edges.length * 3), 3)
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
  scene.add(shadows, wires, spheres)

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

  function setOver(node: number) {
    if (over === node) return
    over = node
    root.toggleAttribute('data-skills-over-node', node >= 0)
  }

  function resize(next: SceneView) {
    view = next
    viewport.set(next.width, next.height)
    lastPointer.set(-1, -1)
    spheres.geometry = sphereGeometry(next.mobile && next.quality === 'high' ? 'medium' : next.quality)
    wireWidth.value = next.mobile ? 0.75 : 0.98
    layoutSkills(next, anchors, nodeStyle)

    for (let id = 0; id < nodeCount; id++) {
      const x = anchors[id * 3]!
      const y = anchors[id * 3 + 1]!
      const depth = anchors[id * 3 + 2]!
      const radius = nodeStyle[id * 2]!
      const size = radius * depth / next.focal
      const point = screenPoint(positions[id]!, x, y, depth, next)
      matrix.makeScale(size, size, size).setPosition(point)
      spheres.setMatrixAt(id, matrix)

      if (id % rows !== rows - 1) continue
      screenPoint(shadow, x + 0.92 * radius / next.width, y + 1.09 * radius / next.height, depth + 0.05, next)
      matrix.makeRotationZ(-0.12).scale(shadowScale.set(3.8 * size, 0.96 * size, 1)).setPosition(shadow)
      const column = Math.floor(id / rows)
      shadows.setMatrixAt(column, matrix)
      shadowGlass.setX(column, nodeStyle[id * 2 + 1]!)
    }
    spheres.instanceMatrix.needsUpdate = shadows.instanceMatrix.needsUpdate = shadowGlass.needsUpdate = true

    edges.forEach(({ from, to }, id) => {
      positions[from]!.toArray(starts.array, id * 3)
      positions[to]!.toArray(ends.array, id * 3)
    })
    starts.needsUpdate = ends.needsUpdate = true
  }

  function update(frame: SceneFrame) {
    if (active && !frame.active) deactivate()
    active = frame.active
    scene.visible = frame.opacity > 0
    const exit = frame.reduced ? 0 : frame.exit
    sphereOpacity.value = frame.opacity
    wireOpacity.value = frame.opacity * (1 - 0.83 * exit)
    shadowOpacity.value = frame.opacity * (1 - 0.65 * exit)
    if (!view || !scene.visible) return
    if (active && frame.pointer.inside) {
      const { x, y } = frame.pointer
      if (x !== lastPointer.x || y !== lastPointer.y) {
        setOver(pickSkillNode(view, anchors, nodeStyle, x, y))
        lastPointer.set(x, y)
        if (over >= 0) preferTool = false
      }
    } else {
      setOver(-1)
      lastPointer.set(-1, -1)
    }

    const category = root.dataset.skillsCategory
    const tool = Number(root.dataset.skillsNode)
    const nextTool = Number.isInteger(tool) && tool >= 0 && tool < nodeCount ? tool : -1
    const nextPulse = root.dataset.skillsPulse ?? ''
    // A keyboard choice wins over a stationary pointer until it moves again.
    if (nextTool !== toolNode || nextPulse !== pulse) preferTool = nextTool >= 0
    toolNode = nextTool
    const node = active ? (preferTool || over < 0 ? toolNode : over) : -1
    signals.update(active ? frame.delta : 0, frame.reduced || !active,
      active && isSkillCategory(category) ? category : undefined, node, pulse !== nextPulse)
    pulse = nextPulse

    if (node !== current) {
      current = node
      selection = 0
    }
    selection = frame.reduced ? 1 : Math.min(1, selection + frame.delta * 8)

    let nodesChanged = false
    for (let id = 0; id < nodeCount; id++) {
      const glass = nodeStyle[id * 2 + 1]!
      const glow = Math.fround(Math.max(signals.nodes[id]! * 0.76, exitNodes.has(id) ? 0.82 * exit : 0))
      const highlight = id === current ? Math.fround(selection) : 0
      if (surface.getX(id) === glass && surface.getY(id) === glow && surface.getZ(id) === highlight) continue
      surface.setXYZ(id, glass, glow, highlight)
      nodesChanged = true
    }
    if (nodesChanged) surface.needsUpdate = true

    let edgesChanged = false
    for (let id = 0; id < edges.length; id++) {
      const gain = Math.fround(signals.light[id]! * (1 - 0.7 * exit))
      const head = signals.head[id]!
      const strength = Math.fround(signals.strength[id]! * (1 - exit))
      const silver = Math.fround(0.82 - 0.49 * exit)
      if (light.getX(id) === gain && light.getY(id) === head && light.getZ(id) === strength && light.getW(id) === silver) continue
      light.setXYZW(id, gain, head, strength, silver)
      edgesChanged = true
    }
    if (edgesChanged) light.needsUpdate = true
  }

  function deactivate() {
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
    click(x, y) {
      if (!view || !active || !scene.visible) return
      const selected = pickSkillNode(view, anchors, nodeStyle, x, y)
      if (selected < 0) return
      signals.strike(selected)
      requestFrame()
    },
    dispose() {
      deactivate()
      spheres.dispose()
      shadows.dispose()
      for (const geometry of Object.values(geometries)) geometry.dispose()
      links.dispose()
      floor.dispose()
      for (const mesh of [spheres, wires, shadows]) mesh.material.dispose()
      scene.clear()
    },
  }
}
