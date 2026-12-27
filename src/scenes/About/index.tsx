import { ArrowUpRight } from 'lucide-react'
import './about.css'

export function About() {
  return (
    <>
      <div className="about-ice" aria-hidden="true" />
      <section className="about-copy" aria-labelledby="about-title" inert>
        <h2 id="about-title">About me.</h2>
        <p>
          I'm Pratyush, a computer science student at VIT-AP focused on{' '}
          <button type="button" data-signal="layers">generative AI</button> and{' '}
          <button type="button" data-signal="path">full-stack development</button>.{' '}
          I build applications that help people explore complex information and{' '}
          <button type="button" data-signal="reverse">trace answers</button> back to their sources.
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

