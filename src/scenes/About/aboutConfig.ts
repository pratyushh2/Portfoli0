export const aboutConfig = {
  scroll: {
    distance: 1.32, // heights of the sticky viewport
    assembly: 0.14,
    heading: [0.14, 0.27],
    lines: [0.19, 0.34],
    action: [0.30, 0.39],
    anchor: 0.48,
    prepare: 0.85,
  },
  transition: { cameraAdvance: 0.86, acceleration: 1.6, rise: 22, blur: 3, earlyAssembly: 0.67 },
  network: {
    topology: [6, 7, 7, 7, 7, 6, 5],
    mobile: [3, 4, 5, 4, 3],
    seed: 3945,
    neighbors: 3,
    mobileNeighbors: 2,
    nearDepth: 3.6,
    farDepth: 10.8,
    radius: 0.031, // fraction of the shorter side, nearest layer
    parallax: 0.042,
    tilt: 0.009,
    hoverScale: 0.125,
    hoverRate: 10,
  },
  signal: {
    color: '#36D9F2',
    stepSeconds: 0.37,
    guidedSeconds: 0.49,
    restSeconds: 0.85,
    afterglow: 0.72,
    width: 1.8,
  },
} as const

export const nodeCapacity = Math.max(...[aboutConfig.network.topology, aboutConfig.network.mobile]
  .map(layers => layers.reduce<number>((total, count) => total + count, 0)))

