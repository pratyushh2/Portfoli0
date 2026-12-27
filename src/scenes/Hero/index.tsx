import { ArrowDown, ArrowUpRight } from 'lucide-react'
import { About } from '../About'
import { HeroVortex } from './HeroVortex'
import './hero.css'

export function Hero() {
  return (
    <div className="hero-track">
      <div id="about" aria-hidden="true" />
      <HeroContent />
    </div>
  )
}

function HeroContent() {
  return (
    <main className="hero">
      <div className="hero-ice" aria-hidden="true" />
      <HeroVortex />
      <header className="hero-header">
        <span className="hero-mark">PJ.</span>
        <nav aria-label="Main">
          <span>Work</span>
          <a href="#about">About</a>
          <span>Contact</span>
        </nav>
      </header>

      <div className="hero-copy">
        <h1 id="hero-name" className="hero-name">
          <span data-mask-line="1">PRA<span className="hero-t">T</span>YUSH</span>{' '}
          <span data-mask-line="2">JHA.</span>
        </h1>
        <p className="hero-role">GenAI &amp; Full-Stack Developer</p>
        <p className="hero-intro">
          I build AI tools that help people trace<br />
          answers back to their sources.
        </p>
        <div className="hero-actions">
          <span className="hero-primary">
            Explore Work <ArrowUpRight aria-hidden="true" />
          </span>
          <span>Resume <ArrowUpRight aria-hidden="true" /></span>
        </div>
      </div>

      <About />

      <footer className="hero-footer">
        <span>Scroll to explore <ArrowDown aria-hidden="true" /></span>
        <span data-scene>01 / 06</span>
      </footer>
    </main>
  )
}
