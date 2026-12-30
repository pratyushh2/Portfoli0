import { ArrowDown, ArrowUp, ArrowUpRight } from 'lucide-react'
import { About } from '../About'
import { Skills } from '../Skills'
import { Projects } from '../Projects'
import { Education } from '../Education'
import { Contact } from '../Contact'
import { profile } from '../../data/profile'
import { contact } from '../../data/contact'
import { sceneIds } from '../journey'
import { HeroVortex } from './HeroVortex'
import './hero.css'

export function Hero() {
  return (
    <main className="hero-track">
      {sceneIds.map(id => <div className="scene-anchor" id={id} key={id} aria-hidden="true" />)}
      <a className="scene-skip" href="#skills">Skip to Skills</a>
      <a className="scene-skip" href="#education">Skip to Education</a>
      <header className="hero-header">
        <a href="#hero" className="hero-mark" aria-label="Pratyush Jha, home">PJ.</a>
        <nav aria-label="Main">
          <a href="#projects">Work</a>
          <a href="#about">About</a>
          <a href="#contact">Contact</a>
        </nav>
      </header>

      <div className="hero">
        <div className="hero-ice" aria-hidden="true" />
        <HeroVortex />
        <HeroContent />
        <About />
        <Skills />
        <Education />
        <Contact />
      </div>
      <Projects />
      <footer className="hero-footer">
        <span data-scroll-cue>Scroll to explore <ArrowDown aria-hidden="true" /></span>
        <span data-progress hidden aria-hidden="true"><i /></span>
        <a href="#hero" data-restart hidden>Back to start <ArrowUp aria-hidden="true" /></a>
        <span data-scene>01 / 06</span>
      </footer>
    </main>
  )
}

function HeroContent() {
  const [first, last] = profile.name
  const split = first.indexOf('T')
  return (
    <div className="hero-copy">
      <h1 id="hero-name" className="hero-name">
        <span data-mask-line="1">{first.slice(0, split)}<span className="hero-t">{first[split]}</span>{first.slice(split + 1)}</span>{' '}
        <span data-mask-line="2">{last}</span>
      </h1>
      <p className="hero-role">{profile.role}</p>
      <p className="hero-intro">
        {profile.introduction[0]}<br />
        {profile.introduction[1]}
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
  )
}
