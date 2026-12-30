export const presets = {
  high: {
    total: 70_000, particles: 65_000, foreground: 420, strands: 350, pixelRatio: 1.5, pixels: 3_600_000,
    name: 14_000, hover: 2600, neural: 1250, handoff: 6200, contact: 20_000, map: 5000,
    size: 1.09, opacity: 1.08, lineGain: 1.4, surfaceStep: 1,
  },
  medium: {
    total: 38_000, particles: 35_000, foreground: 210, strands: 180, pixelRatio: 1.25, pixels: 2_550_000,
    name: 8000, hover: 1600, neural: 750, handoff: 3450, contact: 11_000, map: 3500,
    size: 1.24, opacity: 1.2, lineGain: 1.85, surfaceStep: 2,
  },
  low: {
    total: 18_000, particles: 15_000, foreground: 84, strands: 90, pixelRatio: 1, pixels: 1_740_000,
    name: 4000, hover: 900, neural: 360, handoff: 1750, contact: 5400, map: 2300,
    size: 1.48, opacity: 1.38, lineGain: 2.4, surfaceStep: 4,
  },
} as const

export type Preset = keyof typeof presets
export type Quality = typeof presets[Preset]

export const vortexConfig = {
  seed: 41387,
  adaptive: {
    windowSeconds: 1.2, slowMs: 21, fastMs: 17.6, slowWindows: 2, fastWindows: 5,
    cooldownSeconds: 7, warmupSeconds: 1.4,
  },
  camera: { position: [0, 0, 0], fov: 53.13, near: 0.08, far: 48 },
  // Fractions of the hero, measured from the top left.
  center: { x: 0.76, y: 0.45 },
  portraitCenter: { x: 0.71, y: 0.74 },
  leftFalloff: { start: 0.23, end: 0.61 },
  tunnel: {
    entrance: 0.9,
    depth: 25,
    radius: 1.55,
    curvature: 0.5,
    twist: 6.45,
    sections: 160,
    sides: 256,
    // Material angles of the silk folds, in radians at the entrance.
    folds: [-3.73, -3.36, -3.04, -2.49, -1.87, -1.53, -0.97, -0.28, 0.25, 0.89, 1.58, 2.04],
  },
  density: { outer: 0.19, clustered: 0.55, aligned: 0.14, scatter: 0.23 },
  size: { grain: 1.45, foreground: 5.4, max: 18 },
  opacity: { surface: 0.91, strands: 0.145, grain: 0.95, foreground: 0.56 },
  interaction: {
    enabled: true,
    radius: 108, // CSS pixels
    repulsionStrength: 54, // Maximum displacement in CSS pixels
    pointerSmoothing: 32, // Exponential response rate per second
    velocityInfluence: 0.58,
    fullSpeed: 1200, // CSS pixels per second
    wakeStrength: 0.55,
    wakeDuration: 0.55, // Seconds
    wakeSamples: 6,
    swirlStrength: 0.24,
    idleDelay: 0.35, // Seconds
    recoverySpeed: 6.6, // 99% recovery in about 700 ms
    foregroundMultiplier: 1.45,
    backgroundMultiplier: 0.32,
    streamlineMultiplier: 0.15,
    touchMultiplier: 0.38,
    shockwave: { limit: 4, radius: 390, seconds: 1.05, displacement: 43, width: 47 },
    drag: { threshold: 6, radius: 175, attraction: 0.86, spiral: 0.43, inertia: 11 },
  },
  motion: {
    flowSpeed: 1, // Master playback rate. 0 freezes the entire field.
    depthSpeed: 1, // Particle travel only.
    traversalSeconds: { min: 8, max: 14 },
    backgroundFraction: 0.18,
    backgroundSpeed: 0.44,
    foregroundSeconds: 2.6,
    flybyFraction: 0.012,
    strandSpeed: 0.09, // Tunnel lengths per second.
    swirlStrength: 0.028,
    waveAmplitude: 0.018,
    waveSpeed: 0.62,
    turbulence: 0.012,
    particleBrightness: 1.04,
    maxDeltaSeconds: 0.1,
  },
  colors: {
    opening: '#ffffff',
    ice: '#edf8ff',
    silver: '#cbdceb',
    midtone: '#91aabd',
    deep: '#354d63',
    graphite: '#192d40',
  },
} as const
