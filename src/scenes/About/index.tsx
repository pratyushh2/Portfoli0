import { ArrowUpRight } from 'lucide-react'
import { profile } from '../../data/profile'
import './about.css'

export function About() {
  return (
    <>
      <div className="about-ice" aria-hidden="true" />
      <section className="about-copy" aria-labelledby="about-title" inert>
        <h2 id="about-title">About me.</h2>
        <p>
          {profile.about.map(part => 'signal' in part
            ? <button key={part.signal} type="button" data-signal={part.signal}>{part.text}</button>
            : part.text)}
        </p>
        <button type="button" data-signal="guided" className="about-action">
          Follow the signal <ArrowUpRight aria-hidden="true" />
        </button>
        <button type="button" className="about-neuron" aria-label="Neural network"
          aria-description="Use the arrow keys to select a neuron and press Enter or Space to send a signal." />
      </section>
    </>
  )
}

