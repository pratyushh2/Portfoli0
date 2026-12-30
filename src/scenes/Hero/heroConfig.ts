export const heroConfig = {
  // Seconds from first mount. Links are available throughout the entrance.
  entrance: {
    background: [0, 0.34],
    vortex: [0.08, 0.86],
    first: [0.17, 0.79],
    second: [0.29, 0.91],
    role: [0.48, 1.01],
    intro: [0.57, 1.12],
    interface: [0.35, 0.94],
    objects: [0.72, 1.58],
    rise: 21,
    blur: 3,
  },
  exit: {
    distance: 1.88, // viewport heights
    dissolve: 0.2,
    wipeEnd: 0.45,
    flight: 0.70,
    light: 0.85,
    cameraDepth: 16,
    flowBoost: 1.28,
    streak: 1.12,
  },
  name: { radius: 66, maxGrains: 14_000, mobileGrains: 6_000, drift: 0.28 },
  objects: { scale: 0.82, floatPixels: 5, parallax: 9, hoverRate: 9 },
} as const
