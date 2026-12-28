import { ArrowDown, ArrowUp, ArrowUpRight } from 'lucide-react'
import { About } from '../About'
import { Skills } from '../Skills'
import { Projects } from '../Projects'
import { Education } from '../Education'
import { Contact } from '../Contact'
import { contact } from '../../data/contact'
import { sceneIds } from '../journey'
import { HeroVortex } from './HeroVortex'
import './hero.css'

export function Hero() {
  return (
    <div className="hero-track">
      {sceneIds.map(id => <div className="scene-anchor" id={id} key={id} aria-hidden="true" />)}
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
        <a href="#hero" className="hero-mark" aria-label="Pratyush Jha, home">PJ.</a>
        <nav aria-label="Main">
          <a href="#projects">Work</a>
          <a href="#about">About</a>
          <a href="#contact">Contact</a>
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
          <a className="hero-primary" href="#projects">
            Explore Work <ArrowUpRight aria-hidden="true" />
          </a>
          {contact.resume && <a href={contact.resume} rel="noopener noreferrer" target="_blank">
            Resume <ArrowUpRight aria-hidden="true" />
          </a>}
        </div>
      </div>

      <About />
      <Skills />
      <Projects />
      <Education />
      <Contact />

      <footer className="hero-footer">
        <span data-scroll-cue>Scroll to explore <ArrowDown aria-hidden="true" /></span>
        <a href="#hero" data-restart hidden>Back to start <ArrowUp aria-hidden="true" /></a>
        <span data-scene>01 / 06</span>
      </footer>
    </main>
  )
}
