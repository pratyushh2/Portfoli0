import {
  BufferAttribute, BufferGeometry, MathUtils, Points, Scene, ShaderMaterial, Vector2, Vector3,
} from 'three'
import { seededRandom } from '../../components/effects/vortex/tunnel'
import vertexShader from '../../shaders/education/map.vert.glsl?raw'
import fragmentShader from '../../shaders/education/map.frag.glsl?raw'
import { screenPoint, type ChapterScene, type SceneContext, type SceneView } from '../scene'
import { cities, landIntervals, mapAspect, mapBounds } from './projection'

const maxRows = { high: 80, medium: 68, low: 52 }

export function travel(progress: number) {
  return MathUtils.smoothstep(progress, 0.4, 0.65)
}

function mapGeometry(view: SceneView, bounds: ReturnType<typeof mapBounds>) {
  const random = seededRandom(1731)
  const rows = Math.max(16, Math.min(maxRows[view.quality], Math.floor(bounds.h / 3.4)))
  const spacing = bounds.h / rows
  const columns = rows * mapAspect
  const point = new Vector3()
  const coordinates: number[] = []
  const positions: number[] = []
  const styles: number[] = []
  for (let row = 0; row < rows; row++) {
    const y = (row + 0.43 + 0.14 * random()) / rows
    const cuts = landIntervals(y)
    for (let i = 0; i < cuts.length; i += 2) {
      const left = cuts[i]!
      const right = cuts[i + 1]!
      for (let column = Math.floor(left * columns); column < right * columns; column++) {
        const x = (column + 0.4 + 0.2 * random()) / columns
        if (x < left || x > right) continue
        const u = (bounds.x + x * bounds.w) / view.width
        const v = (bounds.y + y * bounds.h) / view.height
        const relief = Math.sin(x * 9 - y * 4) * Math.sin(y * 12 + x * 5)
        const depth = 4 - 0.16 * relief - 0.2 * random()
        coordinates.push(u, v, depth)
        screenPoint(point, u, v, depth, view).toArray(positions, positions.length)
        const fade = MathUtils.smoothstep(y + 0.06 * random(), 0.03, 0.28)
        styles.push(0.84 + 0.28 * random() + 0.1 * relief, fade * (0.72 + 0.28 * random()), -1)
      }
    }
  }

  // The head and its short spray share a draw call with the map. Only fixed
  // land samples contribute to the coordinator's particle transitions.
  for (let i = 24; i >= 0; i--) {
    const lag = i / 24
    positions.push((random() - 0.5) * lag, (random() - 0.5) * lag, 0)
    styles.push(i === 0 ? 1 : 0.36 + random() * 0.28, (1 - lag) ** 1.5, lag)
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3))
  geometry.setAttribute('aStyle', new BufferAttribute(new Float32Array(styles), 3))
  return { geometry, anchors: new Float32Array(coordinates), spacing }
}

export function createEducationScene({ root }: SceneContext): ChapterScene {
  const scene = new Scene()
  const uniforms = {
    uOpacity: { value: 0 },
    uRatio: { value: 1 },
    uSpacing: { value: 1 },
    uSize: { value: new Vector2() },
    uStart: { value: new Vector2() },
    uEnd: { value: new Vector2() },
    uTravel: { value: 0 },
    uSelection: { value: -1 },
    uPointer: { value: new Vector3() },
  }
  const material = new ShaderMaterial({
    vertexShader, fragmentShader, uniforms, transparent: true, depthWrite: false, depthTest: false,
  })
  const map = new Points(new BufferGeometry(), material)
  map.frustumCulled = false
  scene.add(map)
  let anchors: Float32Array = new Float32Array()
  const pointer = uniforms.uPointer.value
  const size = uniforms.uSize.value
  let settling = false

  return {
    scene,
    get anchors() { return anchors },
    resize(view) {
      const bounds = mapBounds(view)
      const next = mapGeometry(view, bounds)
      map.geometry.dispose()
      map.geometry = next.geometry
      anchors = next.anchors
      uniforms.uSpacing.value = next.spacing
      uniforms.uRatio.value = view.ratio
      size.set(view.width, view.height)
      const { x, y, w, h } = bounds
      for (const [name, value] of Object.entries({ x, y, w, h })) {
        root.style.setProperty('--map-' + name, value + 'px')
      }
      cities.forEach((city, i) => {
        const target = i === 0 ? uniforms.uStart : uniforms.uEnd
        target.value.set(x + city.x * w, y + city.y * h)
      })
    },
    update({ active, progress, reduced, opacity, pointer: input, delta }) {
      uniforms.uOpacity.value = opacity
      uniforms.uTravel.value = reduced ? 0 : travel(progress)
      const city = active ? root.dataset.city : undefined
      uniforms.uSelection.value = city === cities[0]!.city ? 0 : city === cities[1]!.city ? 1 : -1
      const inside = active && !reduced && input.inside
      if (inside) {
        const ease = pointer.z < 0.01 ? 1 : 1 - Math.exp(-delta * 21)
        pointer.x += (input.x * size.x - pointer.x) * ease
        pointer.y += (input.y * size.y - pointer.y) * ease
      }
      const strength = inside ? 0.42 + 0.58 * Math.min(input.speed / 800, 1) : 0
      pointer.z += (strength - pointer.z) * (reduced ? 1 : 1 - Math.exp(-delta * 9))
      settling = Math.abs(pointer.z - strength) > 0.001 || (inside &&
        (input.speed > 1 || Math.abs(pointer.x - input.x * size.x) + Math.abs(pointer.y - input.y * size.y) > 0.1))
      if (!settling) pointer.z = strength
    },
    needsAnimation() { return settling },
    deactivate() {
      settling = false
      pointer.z = 0
      uniforms.uSelection.value = -1
    },
    dispose() {
      scene.clear()
      map.geometry.dispose()
      material.dispose()
      for (const name of ['x', 'y', 'w', 'h']) root.style.removeProperty('--map-' + name)
    },
  }
}
