import {
  CylinderGeometry, DoubleSide, ExtrudeGeometry, FrontSide, Group, InstancedMesh,
  IcosahedronGeometry, Mesh, MeshBasicMaterial, Object3D, ShaderMaterial, Shape, SphereGeometry, TorusGeometry, Vector3,
} from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import vertexShader from '../../shaders/vortex/studio.vert.glsl?raw'
import fragmentShader from '../../shaders/vortex/studio.frag.glsl?raw'
import { heroConfig } from './heroConfig'

export type Kind = 'cube' | 'ico' | 'network' | 'code' | 'ring' | 'bit'

function solid(paths: number[][]) {
  const shapes = paths.map(path => {
    const s = new Shape()
    s.moveTo(path[0]!, path[1]!)
    for (let i = 2; i < path.length; i += 2) s.lineTo(path[i]!, path[i + 1]!)
    s.closePath()
    return s
  })
  return new ExtrudeGeometry(shapes, {
    depth: 0.07, bevelThickness: 0.016, bevelSize: 0.014, bevelSegments: 4,
  }).translate(0, 0, -0.035)
}

function brackets() {
  const left = [-0.49, 0.028, -0.22, 0.19, -0.22, 0.12, -0.42, 0,
    -0.22, -0.12, -0.22, -0.19, -0.49, -0.028]
  return solid([left, left.map((v, i) => i % 2 ? v : -v),
    [-0.137, -0.31, -0.066, -0.31, 0.137, 0.31, 0.066, 0.31]])
}

function lattice(root: Group, material: ShaderMaterial, neural: boolean) {
  const base: Vector3[] = []
  const edges: [number, number][] = []
  if (neural) {
    base.push(new Vector3(-0.39, -0.05, 0.02), new Vector3(0, 0.23, 0.03),
      new Vector3(0.41, 0.035, -0.08), new Vector3(0.01, -0.24, 0.22))
    edges.push([0, 1], [1, 2], [2, 3], [3, 0], [1, 3])
  } else {
    const phi = (1 + Math.sqrt(5)) / 2
    for (const a of [-1, 1]) for (const b of [-phi, phi]) {
      base.push(new Vector3(0, a, b), new Vector3(a, b, 0), new Vector3(b, 0, a))
    }
    base.forEach((v, i) => {
      for (let j = 0; j < i; j++) if (v.distanceToSquared(base[j]!) < 4.01) edges.push([j, i])
    })
    base.forEach(v => v.setLength(0.49))
  }

  const nodes = new InstancedMesh(new SphereGeometry(1, neural ? 16 : 10, neural ? 12 : 8), material, base.length)
  const rods = new InstancedMesh(new CylinderGeometry(1, 1, 1, 10), material, edges.length)
  const pulseMaterial = new MeshBasicMaterial({ color: 0x36d9f2, transparent: true })
  const pulse = new Mesh(new SphereGeometry(0.036, 14, 10), pulseMaterial)
  pulse.visible = false
  root.add(nodes, rods, pulse)
  if (!neural) {
    // Pick the volume of the open cage, including gaps between its thin struts.
    root.add(new Mesh(new IcosahedronGeometry(0.49), new MeshBasicMaterial({ visible: false })))
  }

  const points = base.map(v => v.clone())
  const fixture = new Object3D()
  const direction = new Vector3()
  const up = new Vector3(0, 1, 0)
  function positionLinks(time: number, hover: number) {
    fixture.quaternion.identity()
    for (let i = 0; i < points.length; i++) {
      const scale = 1 + hover * 0.095 * Math.sin(i * 4.2 + time * 2.4)
      fixture.position.copy(points[i]!.copy(base[i]!).multiplyScalar(scale))
      fixture.scale.setScalar(neural ? (i === 1 ? 0.126 : 0.105) : 0.038)
      fixture.updateMatrix()
      nodes.setMatrixAt(i, fixture.matrix)
    }
    for (let i = 0; i < edges.length; i++) {
      const [from, to] = edges[i]!
      const a = points[from]!
      const b = points[to]!
      direction.subVectors(b, a)
      const r = neural ? 0.009 : 0.012
      fixture.position.lerpVectors(a, b, 0.5)
      fixture.scale.set(r, direction.length(), r)
      fixture.quaternion.setFromUnitVectors(up, direction.normalize())
      fixture.updateMatrix()
      rods.setMatrixAt(i, fixture.matrix)
    }
    nodes.instanceMatrix.needsUpdate = rods.instanceMatrix.needsUpdate = true
  }
  positionLinks(0, 0)
  let expanded = false
  return (time: number, hover: number, alpha: number) => {
    if (!neural) {
      if (hover > 0.002 || expanded) positionLinks(time, hover)
      expanded = hover > 0.002
      return
    }
    pulse.visible = hover > 0.01
    if (pulse.visible) {
      const path = (time * 1.75) % 4
      const [from, to] = edges[Math.floor(path)]!
      pulse.position.lerpVectors(points[from]!, points[to]!, path % 1)
      pulseMaterial.opacity = alpha * hover
    }
  }
}

export function createSculpture(kind: Kind, phase: number) {
  const root = new Group()
  const glass = kind === 'cube' ? 1 : kind === 'ring' ? 2 : 0
  const material = new ShaderMaterial({
    vertexShader, fragmentShader, transparent: true,
    side: glass ? DoubleSide : FrontSide, depthWrite: !glass,
    uniforms: { uGlass: { value: glass }, uHighlight: { value: 0 }, uOpacity: { value: 1 } },
  })
  const digit = new MeshBasicMaterial({ color: 0xedf8ff, transparent: true })
  let animate: ((time: number, hover: number, alpha: number) => void) | undefined
  if (kind === 'cube') root.add(new Mesh(new RoundedBoxGeometry(0.7, 0.7, 0.7, 3, 0.047), material))
  if (kind === 'ring') root.add(new Mesh(new TorusGeometry(0.435, 0.059, 20, 80), material))
  if (kind === 'code') root.add(new Mesh(brackets(), material))
  if (kind === 'ico' || kind === 'network') animate = lattice(root, material, kind === 'network')
  if (kind === 'bit') {
    const zero = new Mesh(new TorusGeometry(0.405, 0.094, 10, 32), digit)
    const one = new Mesh(solid([[-0.19, 0.33, 0.02, 0.48, 0.105, 0.48, 0.105, -0.48,
      -0.07, -0.48, -0.07, 0.26, -0.19, 0.17]]), digit)
    root.add(zero, one)
    animate = (time, hover, alpha) => {
      const cycle = time / (heroConfig.objects.flipSeconds + phase * 0.17) + phase
      const flip = Math.max(0, (cycle % 1 - 0.91) / 0.09)
      const bit = Math.floor(cycle + 0.045) % 2
      zero.visible = bit === 0
      one.visible = !zero.visible
      one.scale.x = Math.abs(Math.cos(Math.PI * flip))
      zero.scale.x = 0.76 * one.scale.x
      digit.opacity = (0.88 + 0.12 * hover) * alpha
    }
  }

  return {
    root,
    update(time: number, hover: number, alpha: number) {
      material.uniforms.uHighlight!.value = hover
      material.uniforms.uOpacity!.value = alpha
      animate?.(time, hover, alpha)
    },
    dispose() {
      root.traverse(node => {
        if (node instanceof InstancedMesh) node.dispose()
        if (node instanceof Mesh) {
          node.geometry.dispose()
          if (node.material !== material && node.material !== digit) node.material.dispose()
        }
      })
      material.dispose()
      digit.dispose()
    },
  }
}
