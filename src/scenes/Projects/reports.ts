import {
  Box3, CanvasTexture, DataTexture, Line, LineBasicMaterial, Matrix4, Mesh,
  PlaneGeometry, Ray, ShaderMaterial, Vector3, BufferGeometry, BufferAttribute,
  type Scene,
} from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { seededRandom } from '../../components/effects/vortex/tunnel'
import { filingExample } from '../../data/projects'
import { screenPoint, type SceneView } from '../scene'
import reportVertex from '../../shaders/projects/report.vert.glsl?raw'
import reportFragment from '../../shaders/projects/report.frag.glsl?raw'

const aspect = 0.67
const thickness = 0.016

// Only typeset ink is rasterized. Glass, lighting, selection and disintegration
// are evaluated on the three rounded solids in the shared WebGL scene.
function typesetReport() {
  const page = typeof document !== 'undefined' && document.createElement('canvas')
  const pen = page && page.getContext('2d')
  if (!page || !pen) return new DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1)
  page.width = 1024
  page.height = 1536
  pen.fillStyle = 'black'
  pen.font = '700 72px Manrope, Arial, sans-serif'
  pen.fillText(filingExample.report, 78, 191, 868)
  pen.fillText('Fiscal year', 78, 421)
  pen.globalAlpha = 0.56
  for (const y of [285, 486, 1404]) pen.fillRect(78, y, 868, 3)
  pen.globalAlpha = 0.22
  const lengths = [815, 868, 726, 553, 868, 805, 717, 550, 865, 829, 765, 357]
  for (let i = 0; i < lengths.length; i++) {
    const top = i < 4 ? 558 : i < 8 ? 1008 : 1218
    pen.fillRect(78, top + 44 * (i % 4), lengths[i]!, 17)
  }
  pen.globalAlpha = 1
  pen.font = '500 55px Manrope, Arial, sans-serif'
  const split = filingExample.excerpt.indexOf(' and ')
  pen.fillText(filingExample.excerpt.slice(0, split), 90, 827, 841)
  pen.fillText(filingExample.excerpt.slice(split + 1), 90, 894, 841)
  const ink = new CanvasTexture(page)
  ink.anisotropy = 4
  return ink
}

export function reportLayout(view: SceneView) {
  const { mobile, width, height, visualTop, visualBottom } = view
  const available = (visualBottom - visualTop) * height
  const font = mobile ? Math.min(24, width * 0.047) : Math.max(13, Math.min(0.017 * width, 0.031 * height))
  const answer = mobile ? 0.055 * width + font * 5.1 : Math.max(width * 0.51, width * 0.438 + 5.1 * font)
  const size = Math.min(0.82 * available, (width * 0.953 - answer) / 1.19)
  const center = (visualTop + visualBottom) / 2 - 0.019 * available / height
  const left = Math.max(answer, (mobile ? 0.51 : 0.71) * width - size * 0.59)
  return { size, font, left, center, x: (left + 0.48 * size) / width, y: center - size * 0.052 / height }
}

function project(target: Vector3, view: SceneView) {
  return target.set(0.5 - target.x / target.z * view.focal / view.width,
    0.5 + target.y / target.z * view.focal / view.height, -target.z)
}

export function createReports(scene: Scene, root: HTMLElement) {
  const ink = typesetReport()
  const paper = new RoundedBoxGeometry(aspect, 1, thickness, 2, thickness * 0.49)
  const floor = new PlaneGeometry()
  const opacity = { value: 0 }
  const dissolve = { value: 0 }
  const sheets = [0, 1, 2].map(index => {
    const light = { value: 0 }
    const page = new Mesh(paper, new ShaderMaterial({
      uniforms: {
        uInk: { value: ink }, uIndex: { value: index }, uLight: light,
        uOpacity: opacity, uDissolve: dissolve,
      },
      vertexShader: reportVertex, fragmentShader: reportFragment,
      transparent: true, depthWrite: false,
    }))
    const shadow = new Mesh(floor, new ShaderMaterial({
      uniforms: { uOpacity: opacity, uDissolve: dissolve, uIndex: { value: index } },
      transparent: true, depthWrite: false,
      vertexShader: `
        varying vec2 vCoord;
        void main() {
          vCoord = uv - 0.5;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
        }`,
      fragmentShader: `
        varying vec2 vCoord;
        uniform float uOpacity, uDissolve, uIndex;
        void main() {
          float shade = exp(-dot(vCoord, vCoord) * 20.) * (0.32 - uIndex * 0.08);
          gl_FragColor = vec4(0.026, 0.052, 0.092, shade * uOpacity * (1. - uDissolve));
          #include <colorspace_fragment>
        }`,
    }))
    shadow.renderOrder = 1
    page.renderOrder = 5 - index
    scene.add(shadow, page)
    return { page, shadow, light }
  })
  const path = new BufferGeometry()
  const points = new BufferAttribute(new Float32Array(12), 3)
  path.setAttribute('position', points)
  const connector = new Line(path, new LineBasicMaterial({ color: 0x0ebcd7, transparent: true, depthWrite: false }))
  connector.frustumCulled = false
  connector.renderOrder = 6
  scene.add(connector)
  let view: SceneView
  let layout: ReturnType<typeof reportLayout>
  const sample = new Vector3()
  const inverse = new Matrix4()
  const ray = new Ray()
  const half = new Vector3(aspect / 2, 0.5, thickness / 2)
  const bounds = new Box3(half.clone().negate(), half)

  function place(approach: number, tilt: number, pitch: number) {
    const { size, center, x } = layout
    for (let i = 0; i < sheets.length; i++) {
      const { page, shadow, light } = sheets[i]!
      const depth = 5 + i * 0.72 - light.value * 0.18
      const height = size * (1 - i * 0.102 + light.value * 0.028)
      const sx = x + (i * 0.237 + (i - 1) * approach * 0.024) * size / view.width
      const sy = center - light.value * 0.025 * size / view.height
      screenPoint(page.position, sx, sy, depth, view)
      page.scale.setScalar(height * depth / view.focal)
      page.rotation.set(-0.012 + pitch * 0.039, -0.29 + 0.062 * tilt - 0.024 * i, 0.014)
      page.updateMatrix()
      screenPoint(shadow.position, sx, center + height * 0.558 / view.height, depth, view)
      shadow.rotation.z = -0.033
      shadow.scale.set(1.33, 0.202, 1).multiplyScalar(height * depth / view.focal)
    }
    // Attach the elbow to the projected source, even as its page tilts.
    sample.set(-aspect * 0.431, -0.046, thickness / 2).applyMatrix4(sheets[0]!.page.matrix)
    project(sample, view)
    const left = layout.left / view.width
    const end = sample.x
    const y = sample.y
    for (let i = 0; i < 4; i++) {
      const t = i === 0 ? 0 : i === 1 ? 0.34 : i === 2 ? 0.86 : 1
      screenPoint(sample, left + t * (end - left), i < 2 ? layout.y : y, 3, view)
      points.setXYZ(i, sample.x, sample.y, sample.z)
    }
    points.needsUpdate = true
  }

  function resize(next: SceneView, count: number) {
    view = next
    layout = reportLayout(view)
    root.style.setProperty('--answer-x', layout.left + 'px')
    root.style.setProperty('--answer-y', layout.y * view.height + 'px')
    root.style.setProperty('--answer-size', layout.font + 'px')
    for (const sheet of sheets) sheet.light.value = 0
    place(0, 0, 0)
    const random = seededRandom(472)
    const anchors = new Float32Array(count * 3)
    for (let i = 0; i < count; i++) {
      const layer = i % 6 < 3 ? 0 : i % 6 < 5 ? 1 : 2
      const x = random() - 0.5
      const y = random() - 0.5
      // Sample the edges more densely to keep the silhouette during handoffs.
      const factor = random() < 0.38 ? 0.5 / Math.max(Math.abs(x), Math.abs(y), 1e-6) : 1
      sample.set(x * aspect * factor, y * factor, thickness / 2).applyMatrix4(sheets[layer]!.page.matrix)
      project(sample, view).toArray(anchors, i * 3)
    }
    return anchors
  }

  function pick(x: number, y: number) {
    // Work in view coordinates. The coordinator translates the camera and
    // chapter together, so a local ray starts at the origin.
    for (let i = 0; i < sheets.length; i++) {
      inverse.copy(sheets[i]!.page.matrix).invert()
      ray.origin.setScalar(0)
      screenPoint(ray.direction, x, y, 1, view).normalize()
      if (ray.applyMatrix4(inverse).intersectsBox(bounds)) return i
    }
    return -1
  }

  function update(alpha: number, progress: number, selected: number, response: number,
    approach: number, tilt: number, pitch: number) {
    opacity.value = alpha
    dissolve.value = Math.min(1, progress / 0.78)
    const visible = dissolve.value < 1
    let settling = false
    for (let i = 0; i < sheets.length; i++) {
      const { page, shadow, light } = sheets[i]!
      const target = Number(selected === i)
      light.value += (target - light.value) * response
      if (Math.abs(light.value - target) < 0.001) light.value = target
      else settling = true
      page.visible = shadow.visible = visible
    }
    const citation = sheets[0]!.light.value
    connector.visible = progress < 0.4 && citation > 0
    connector.material.opacity = alpha * Math.max(0, 1 - progress / 0.4) * citation
    if (visible) place(approach, tilt, pitch)
    return settling
  }

  return {
    resize, pick, update,
    dispose() {
      for (const name of ['x', 'y', 'size']) root.style.removeProperty('--answer-' + name)
      ink.dispose()
      paper.dispose()
      floor.dispose()
      path.dispose()
      connector.material.dispose()
      for (const { page, shadow } of sheets) {
        page.material.dispose()
        shadow.material.dispose()
      }
    },
  }
}
