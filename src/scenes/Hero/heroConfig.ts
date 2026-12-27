export const heroConfig = {
  // Entrance times in seconds, relative to the initial Hero mount.
  entrance: {
    background: [0, 0.5],
    vortex: [0.2, 1.2],
    first: [0.5, 1.3],
    second: [0.7, 1.5],
    role: [1, 1.6],
    intro: [1.1, 1.7],
    interface: [1.2, 1.9],
    objects: [1.3, 2.2],
    rise: 30,
    blur: 10,
  },
  exit: {
    distance: 2.4, // viewport heights
    dissolve: 0.2,
    flight: 0.45,
    light: 0.75,
    cameraDepth: 16,
    flowBoost: 1.35,
    streak: 1.6,
  },
  name: { radius: 74, maxGrains: 54000, mobileGrains: 16000, drift: 0.3 },
  objects: { scale: 0.82, floatPixels: 6, parallax: 10, hoverRate: 8, flipSeconds: 5.5 },
} as const
