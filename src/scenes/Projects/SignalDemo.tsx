import { useState, type CSSProperties } from 'react'
import { Activity } from 'lucide-react'
import { regions, waveform } from './signal'

export function SignalDemo() {
  const [selectedIndex, selectWindow] = useState(1)
  const selected = regions[selectedIndex]!
  return (
    <figure className="product-example signal-example" data-demo="">
      <figcaption>
        <Activity aria-hidden="true" />
        Illustrative signal
      </figcaption>
      <fieldset className="signal-windows" style={{ '--signal-region': selectedIndex } as CSSProperties}>
        <legend className="sr-only">Select a region of the example signal</legend>
        <svg viewBox="0 0 576 160" preserveAspectRatio="none" aria-hidden="true">
          <path className="signal-axis" d="M0,80H576" vectorEffect="non-scaling-stroke" />
          <path className="signal-wave" d={waveform} vectorEffect="non-scaling-stroke" />
        </svg>
        {regions.map(({ label }, index) => (
          <label key={label}>
            <input type="radio" name="synaps-region" value={index} checked={selectedIndex === index}
              aria-controls="signal-analysis" onChange={() => selectWindow(index)} />
            <span>{label}</span>
          </label>
        ))}
      </fieldset>
      <div className="signal-analysis" id="signal-analysis">
        <div className="signal-spectrum">
          <p className="demo-label">Spectrum</p>
          <svg viewBox="0 0 240 82" preserveAspectRatio="none" role="img"
            aria-label={'Frequency strength for the ' + selected.label.toLowerCase() + ', low to high'}>
            <path d={selected.bars} />
            <path d={selected.strongest} />
          </svg>
        </div>
        <div className="signal-chat">
          <p className="demo-label">Ask SYNAPS</p>
          <p>What does the tallest bar show?</p>
          <p aria-live="polite" aria-atomic="true">{selected.explanation}</p>
        </div>
      </div>
    </figure>
  )
}
