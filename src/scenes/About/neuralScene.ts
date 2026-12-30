import {
  BufferAttribute, BufferGeometry, Color, DoubleSide, DynamicDrawUsage, Group,
  InstancedBufferAttribute, InstancedBufferGeometry, InstancedMesh, MathUtils,
  Matrix4, Mesh, Points, Raycaster, Scene, ShaderMaterial, Sphere, SphereGeometry,
  Vector2, Vector3, type PerspectiveCamera,
} from 'three'
import neuronVertex from '../../shaders/about/neuron.vert.glsl?raw'
import neuronFragment from '../../shaders/about/neuron.frag.glsl?raw'
import connectionVertex from '../../shaders/about/connection.vert.glsl?raw'
import connectionFragment from '../../shaders/about/connection.frag.glsl?raw'
import inputVertex from '../../shaders/about/input.vert.glsl?raw'
import inputFragment from '../../shaders/about/input.frag.glsl?raw'
import { seededRandom } from '../../components/effects/vortex/tunnel'
import { presets } from '../../components/effects/vortex/vortexConfig'
import { heroConfig } from '../Hero/heroConfig'
import { ramp } from '../Hero/heroTimeline'
import { aboutConfig } from './aboutConfig'
import { createGraph, layoutGraph } from './network'
import { matchNeurons } from './networkMorph'
import type { SceneView } from '../scene'
import { createSignals } from './signals'

const { network, scroll, signal, transition } = aboutConfig

export function createNeuralScene(mobile: boolean, camera: PerspectiveCamera, targets: Float32Array) {
  const scene = new Scene()
  const group = new Group()
  group.position.z = -heroConfig.exit.cameraDepth - transition.cameraAdvance
  scene.add(group)
  const graph = createGraph(mobile)
  const { nodes, edges, columns } = graph
  const signals = createSignals(graph)
  const viewport = new Vector2()
  const uniforms = {
    uCyan: { value: new Color(signal.color) },
    uViewport: { value: viewport },
    uWidth: { value: mobile ? signal.width * 0.72 : signal.width },
  }
  const nodeOpacity = { value: 0 }
  const surface = new InstancedBufferAttribute(new Float32Array(nodes.length * 3), 3)
    .setUsage(DynamicDrawUsage)
  const spheres = new InstancedMesh(new SphereGeometry(1, mobile ? 16 : 24, mobile ? 12 : 16), new ShaderMaterial({
    vertexShader: neuronVertex, fragmentShader: neuronFragment,
    uniforms: { ...uniforms, uOpacity: nodeOpacity }, transparent: true,
  }), nodes.length)
  spheres.geometry.setAttribute('aSurface', surface)
  spheres.instanceMatrix.setUsage(DynamicDrawUsage)
  spheres.frustumCulled = false
  spheres.renderOrder = 3

  // Each silver wire and its travelling cyan core share a single instanced quad.
  const links = new InstancedBufferGeometry()
  links.instanceCount = edges.length
  links.setIndex([0, 1, 2, 2, 1, 3])
  links.setAttribute('position', new BufferAttribute(new Float32Array([
    0, -1, 0, 1, -1, 0, 0, 1, 0, 1, 1, 0,
  ]), 3))
  const starts = new InstancedBufferAttribute(new Float32Array(edges.length * 3), 3)
  const ends = new InstancedBufferAttribute(new Float32Array(edges.length * 3), 3)
  const light = new InstancedBufferAttribute(new Float32Array(edges.length * 4), 4)
    .setUsage(DynamicDrawUsage)
  links.setAttribute('aStart', starts)
  links.setAttribute('aEnd', ends)
  links.setAttribute('aSignal', light)
  const edgeOpacity = { value: 0 }
  const wires = new Mesh(links, new ShaderMaterial({
    vertexShader: connectionVertex, fragmentShader: connectionFragment,
    uniforms: { ...uniforms, uOpacity: edgeOpacity }, side: DoubleSide,
    transparent: true, depthWrite: false, forceSinglePass: true,
  }))
  wires.frustumCulled = false
  wires.renderOrder = 1

  const random = seededRandom(network.seed)
  const grains = new BufferGeometry()
  grains.setAttribute('position', new BufferAttribute(Float32Array.from({ length: mobile ? 0 : presets.high.neural * 3 }, random), 3))
  const feed = nodes[columns[0]![columns[0]!.length - 2]!]!
  const source = new Vector3()
  const clock = { value: 0 }
  const dpr = { value: 1 }
  const stream = new Points(grains, new ShaderMaterial({
    vertexShader: inputVertex, fragmentShader: inputFragment,
    uniforms: { uSource: { value: source }, uInput: { value: feed.position },
      uTime: clock, uRatio: dpr, uOpacity: edgeOpacity },
    transparent: true, depthWrite: false,
  }))
  stream.visible = !mobile
  stream.frustumCulled = false
  stream.renderOrder = 2
  group.add(wires, stream, spheres)

  const ray = new Raycaster()
  const sphere = new Sphere()
  const point = new Vector3()
  const matrix = new Matrix4()
  const view = new Matrix4()
  const hover = new Float32Array(nodes.length)
  const parallax = new Vector2()
  const lastPick = new Vector2()
  let picked = -1
  let needsPick = true
  let matricesDirty = true
  let lastProgress = -1
  let focus = 0
  const displayed = nodes.map(() => new Vector3())
  let destinations: ReturnType<typeof matchNeurons> | undefined
  let lastMorph = -1

  function setHandoff(view: SceneView, anchors: Float32Array, style: Float32Array) {
    destinations = matchNeurons(graph, view, anchors, style)
    lastMorph = -1
  }

  function positionNodes(t: number) {
    for (let i = 0; i < nodes.length; i++) {
      displayed[i]!.copy(nodes[i]!.position)
      if (t && destinations) displayed[i]!.lerp(destinations[i]!.position, t)
    }
    for (let i = 0; i < edges.length; i++) {
      const { from, to } = edges[i]!
      displayed[from]!.toArray(starts.array, i * 3)
      displayed[to]!.toArray(ends.array, i * 3)
    }
    starts.needsUpdate = ends.needsUpdate = true
    matricesDirty = true
    lastMorph = t
  }

  function resize(width: number, height: number, focal: number, ratio: number,
    copyRight: number, copyBottom: number) {
    viewport.set(width, height)
    matricesDirty = needsPick = true
    dpr.value = ratio
    layoutGraph(graph, width, height, focal, copyRight, copyBottom)
    source.set(-0.31 * width / focal, -0.545 * height / focal, -1).multiplyScalar(network.nearDepth)
    destinations = undefined
    positionNodes(0)
  }

  // Intersect the actual world-space spheres and choose the closest surface.
  // Avoids testing thousands of triangles on every pointer move.
  function pick(pointer: Vector2) {
    ray.setFromCamera(pointer, camera)
    let nearest = Infinity
    let selected = -1
    for (let i = 0; i < nodes.length; i++) {
      const node = nodes[i]!
      sphere.center.copy(node.position).applyMatrix4(group.matrixWorld)
      sphere.radius = node.radius * (1 + network.hoverScale * hover[i]!)
      if (!ray.ray.intersectSphere(sphere, point)) continue
      const distance = point.distanceToSquared(ray.ray.origin)
      if (distance < nearest) {
        nearest = distance
        selected = i
      }
    }
    return selected
  }

  function nextVisible(index: number, step: number) {
    for (let i = 0; i < nodes.length; i++) {
      index = (index + step + nodes.length) % nodes.length
      point.copy(nodes[index]!.position).applyMatrix4(group.matrixWorld).project(camera)
      if (Math.abs(point.x) < 0.97 && Math.abs(point.y) < 0.96) return index
    }
    return 0
  }

  function update(progress: number, dt: number, reduced: boolean, pointer: Vector2,
    inside: boolean, keyboard: number, handoff = 0) {
    const assembly = Math.min(1, progress / scroll.assembly)
    const morph = destinations ? ramp(handoff, 0, 0.78) : 0
    if (lastMorph !== morph) positionNodes(morph)
    const settle = reduced ? 0 : ramp(progress, scroll.prepare, 1) * (1 - morph)
    const speed = reduced ? 1 : 1 - Math.exp(-dt * network.hoverRate)
    const interactive = progress >= scroll.action[1] && handoff < 0.12
    // A stationary pointer and settled camera have the same hit every frame.
    const moving = !reduced && interactive && parallax.distanceToSquared(pointer) > 0.000001
    if (reduced) parallax.set(0, 0)
    else if (!interactive) parallax.multiplyScalar(handoff > 0 && morph < 1 ? 1 - speed : 0)
    else if (moving) parallax.lerp(pointer, speed)
    else parallax.copy(pointer)
    const scale = (mobile ? 0.45 : 1) * (1 - morph)
    // Counter the camera translation slightly so the near neurons stay under
    // the pointer while the more distant layers shift behind them.
    group.rotation.set(parallax.y * network.tilt * scale,
      -parallax.x * network.tilt * scale - 0.065 * (1 - ramp(assembly, 0, 1)) + 0.012 * settle,
      0.008 * settle)
    if (assembly === 1) {
      // The flight ends on the optical axis, so parallax never accumulates.
      camera.position.x = parallax.x * network.parallax * scale
      camera.position.y = parallax.y * network.parallax * scale
      camera.position.z = group.position.z - 0.19 * Math.sin(Math.PI * morph)
      camera.updateMatrixWorld()
    }
    group.updateMatrixWorld()
    if (inside && interactive && keyboard < 0) {
      if (needsPick || moving || progress !== lastProgress || !lastPick.equals(pointer)) {
        picked = pick(pointer)
        lastPick.copy(pointer)
        needsPick = false
      }
    } else needsPick = true
    const selected = keyboard >= 0 ? keyboard : inside && interactive ? picked : -1
    if (assembly < 1 && lastProgress === progress && !matricesDirty) return selected
    matricesDirty ||= lastProgress < scroll.assembly || assembly < 1
    lastProgress = progress
    focus += (Number(selected >= 0) - focus) * speed
    if (assembly < 1) view.multiplyMatrices(camera.matrixWorldInverse, group.matrixWorld)
    nodeOpacity.value = ramp(assembly, 0.35, 0.93) * (1 - ramp(handoff, 0.7, 0.99))
    edgeOpacity.value = ramp(assembly, 0.5, 1) * (1 - ramp(handoff, 0.3, 0.9))
    wires.visible = edgeOpacity.value > 0
    stream.visible = !mobile && wires.visible
    if (interactive) {
      signals.update(dt, reduced)
      if (!reduced) clock.value += dt
    }
    const charge = ramp(progress, scroll.assembly, scroll.action[1]) * (1 - morph)
    let changed = matricesDirty
    let surfaceChanged = false
    for (let i = 0; i < nodes.length; i++) {
      const node = nodes[i]!
      if (assembly < 1) point.copy(node.position).applyMatrix4(view).toArray(targets, i * 3)
      const previous = hover[i]!
      const goal = Number(i === selected)
      hover[i] = interactive && Math.abs(goal - previous) > 0.001 ? MathUtils.lerp(previous, goal, speed) : goal
      if (matricesDirty || previous !== hover[i]) {
        const grow = ramp(assembly, 0.28 + 0.16 * node.jitter, 0.94 + 0.09 * node.jitter)
        const radius = MathUtils.lerp(node.radius, destinations?.[i]?.radius ?? node.radius, morph)
        const size = radius * (0.15 + 0.85 * grow) * (1 + hover[i]! * network.hoverScale)
        matrix.makeScale(size, size, size).setPosition(displayed[i]!)
        spheres.setMatrixAt(i, matrix)
        changed = true
      }
      const glass = Number(node.glass)
      const finish = Math.fround(MathUtils.lerp(glass, destinations?.[i]?.glass ?? glass, morph))
      const energy = Math.fround(signals.nodes[i]! * charge)
      if (surface.getX(i) !== finish || surface.getY(i) !== energy || surface.getZ(i) !== hover[i]) {
        surface.setXYZ(i, finish, energy, hover[i]!)
        surfaceChanged = true
      }
    }
    if (changed) spheres.instanceMatrix.needsUpdate = true
    matricesDirty = false
    if (surfaceChanged) surface.needsUpdate = true
    if (!wires.visible) return selected
    let linksChanged = false
    for (let i = 0; i < edges.length; i++) {
      const edge = edges[i]!
      const adjacent = Math.max(hover[edge.from]!, hover[edge.to]!)
      const dim = Math.fround(1 - 0.56 * focus * (1 - adjacent))
      const energy = Math.fround(Math.max(signals.light[i]! * charge * dim, adjacent * 0.79))
      const strength = Math.fround(signals.strength[i]! * charge)
      const head = strength ? signals.head[i]! : 0
      if (light.getX(i) === energy && light.getY(i) === head
          && light.getZ(i) === strength && light.getW(i) === dim) continue
      light.setXYZW(i, energy, head, strength, dim)
      linksChanged = true
    }
    if (linksChanged) light.needsUpdate = true
    return selected
  }

  signals.update(0, false)
  return {
    scene, graph, update, resize, pick, nextVisible, setHandoff, send: signals.send,
    get pointCount() { return stream.visible ? grains.drawRange.count : 0 },
    setRatio(ratio: number, quality: SceneView['quality'] = 'high') {
      dpr.value = ratio
      grains.setDrawRange(0, mobile ? 0 : presets[quality].neural)
    },
    dispose() {
      spheres.dispose()
      for (const mesh of [spheres, wires, stream]) {
        mesh.geometry.dispose()
        mesh.material.dispose()
      }
      group.clear()
      scene.clear()
    },
  }
}

export type NeuralScene = ReturnType<typeof createNeuralScene>

