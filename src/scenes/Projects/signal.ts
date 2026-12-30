// The plot and Fourier amplitudes describe the same illustrative signal.
// Construct each small SVG path once. Input only changes which result is shown.
export const windows = ['First third', 'Middle third', 'Last third'] as const
export const windowSize = 96
const periods = [4, 9, 14] as const
const tau = 2 * Math.PI
const samples = windows.length * windowSize

export function sampleSignal(index: number) {
  const frequency = periods[Math.min(periods.length - 1, Math.floor(index / windowSize))]!
  const phase = tau * index / windowSize
  const carrier = Math.sin(frequency * phase) * (0.52 - 0.19 * Math.cos(phase))
  return carrier + 0.21 * Math.sin((frequency + 6) * phase) + 0.09 * Math.sin(2 * phase)
}

export function spectrum(values: ArrayLike<number>) {
  // The demonstration needs only the first 24 positive frequency bins.
  const levels = new Float64Array(24)
  for (let k = 1; k <= levels.length; k++) {
    let re = 0
    let im = 0
    const step = tau * k / values.length
    for (let i = 0; i < values.length; i++) {
      re += values[i]! * Math.cos(step * i)
      im -= values[i]! * Math.sin(step * i)
    }
    levels[k - 1] = 2 * Math.hypot(re, im) / values.length
  }
  return levels
}

const signal = Float64Array.from({ length: samples + 1 }, (_, i) => sampleSignal(i))
export const waveform = 'M' + Array.from(signal, (value, i) =>
  i * 2 + ',' + (80 - value * 75).toFixed(1)).join(' ')

export const regions = windows.map((label, index) => {
  const start = windowSize * index
  const levels = spectrum(signal.subarray(start, start + windowSize))
  const peak = levels.indexOf(Math.max(...levels))
  const bars = Array.from(levels, (level, i) => {
    const height = Math.max(1.5, level * 146)
    return 'M' + (i * 10 + 5) + ',80v-' + height.toFixed(2)
  })
  return {
    label,
    bars: bars.join(''),
    strongest: bars[peak]!,
    explanation: 'The strongest wave completes ' + (peak + 1) + ' cycles in the ' + label.toLowerCase() + '.',
  }
})
