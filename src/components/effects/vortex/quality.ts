import { presets, vortexConfig, type Preset } from './vortexConfig'

const levels: Preset[] = ['low', 'medium', 'high']
const config = vortexConfig.adaptive

export function createQuality(requested: string | null, constrained: boolean, narrow: boolean) {
  const fixed = levels.findIndex(level => level === requested)
  const ceiling = fixed >= 0 ? fixed : constrained || narrow ? 1 : 2
  let level = fixed < 0 && constrained && narrow ? 0 : ceiling
  let cooldown: number = config.warmupSeconds
  let seconds = 0
  let frames = 0
  let fast = 0
  let slow = 0

  function reset() {
    seconds = frames = fast = slow = 0
  }

  // Sample visible frame intervals only. A fast About frame is not evidence
  // that a device can handle a denser vortex.
  function observe(dt: number, allowUpgrade: boolean, sampling = true) {
    if (fixed >= 0) return false
    if (!sampling || !(dt > 0) || dt > 0.25) {
      reset()
      return false
    }
    if (cooldown > 0) {
      cooldown -= dt
      return false
    }
    if (!allowUpgrade) fast = 0
    seconds += Math.min(dt, vortexConfig.motion.maxDeltaSeconds)
    frames++
    if (seconds < config.windowSeconds) return false

    const ms = 1000 * seconds / frames
    seconds = frames = 0
    slow = ms > config.slowMs && level > 0 ? slow + 1 : 0
    fast = allowUpgrade && ms < config.fastMs && level < ceiling ? fast + 1 : 0
    if (slow < config.slowWindows && fast < config.fastWindows) return false
    level += slow >= config.slowWindows ? -1 : 1
    reset()
    cooldown = config.cooldownSeconds
    return true
  }

  return {
    get label() { return levels[level]! },
    get current() { return presets[levels[level]!] },
    capacity: presets[levels[ceiling]!],
    observe, reset,
  }
}

