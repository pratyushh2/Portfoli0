export const aboutConfig = {
  scroll: {
    distance: 1.65, // heights of the sticky viewport
    assembly: 0.25,
    heading: [0.25, 0.34],
    lines: [0.29, 0.43],
    action: [0.38, 0.45],
    anchor: 0.5,
    prepare: 0.85,
  },
  transition: { cameraAdvance: 0.86, acceleration: 1.6, rise: 30, blur: 12 },
  network: {
    topology: [6, 7, 7, 7, 7, 6, 5],
    mobile: [3, 4, 5, 4, 3],
    seed: 3945,
    neighbors: 4,
    mobileNeighbors: 2,
    nearDepth: 3.6,
    farDepth: 10.8,
    radius: 0.037, // fraction of the shorter side, nearest layer
    parallax: 0.052,
    tilt: 0.012,
    hoverScale: 0.125,
    hoverRate: 10,
  },
  signal: {
    color: '#36D9F2',
    stepSeconds: 0.37,
    guidedSeconds: 0.49,
    restSeconds: 0.85,
    afterglow: 0.72,
    width: 2.35,
  },
} as const

export const nodeCapacity = Math.max(...[aboutConfig.network.topology, aboutConfig.network.mobile]
  .map(layers => layers.reduce<number>((total, count) => total + count, 0)))

