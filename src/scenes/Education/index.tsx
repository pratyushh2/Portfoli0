import { useEffect, useLayoutEffect, useRef, useState, type FocusEvent, type MouseEvent, type PointerEvent } from 'react'
import { achievements, type City } from '../../data/education'
import { notifyScene } from '../scene'
import { cities, coast, mapAspect } from './projection'
import './education.css'

const outline = 'polygon(' + coast.map(({ x, y }) => x * 100 + '% ' + y * 100 + '%').join(',') + ')'

export function Education() {
  const root = useRef<HTMLElement>(null)
  const copy = useRef<HTMLDivElement>(null)
  const disclosure = useRef<HTMLDivElement>(null)
  const closeTimer = useRef<number>(undefined)
  const tapTimer = useRef<number>(undefined)
  const [mode, setMode] = useState<'preview' | 'open' | null>(null)
  const expanded = mode !== null

  function highlight(city?: City) {
    window.clearTimeout(tapTimer.current)
    const section = root.current
    if (!section || section.dataset.city === city) return
    if (city) section.dataset.city = city
    else delete section.dataset.city
    notifyScene(section)
  }

  function cityControls(city: City) {
    return {
      onPointerEnter(event: PointerEvent) {
        if (event.pointerType !== 'touch') highlight(city)
      },
      onPointerLeave(event: PointerEvent) {
        if (event.pointerType !== 'touch' && !event.currentTarget.matches(':focus-visible')) highlight()
      },
      onFocus(event: FocusEvent) {
        if (event.currentTarget.matches(':focus-visible')) highlight(city)
      },
      onBlur() { highlight() },
      onClick(event: MouseEvent) {
        highlight(city)
        // Return touch selection to the scroll narrative without requiring a second tap.
        if (event.detail > 0 && (!('pointerType' in event.nativeEvent) || event.nativeEvent.pointerType !== 'mouse')) {
          tapTimer.current = window.setTimeout(() => highlight(), 2400)
        }
      },
    }
  }

  function revealResults() {
    const panel = copy.current
    const section = disclosure.current
    if (!panel || !section) return
    if (!expanded) {
      panel.scrollTop = 0
      return
    }
    const overflow = section.offsetTop + section.offsetHeight - panel.clientHeight
    panel.scrollTop = Math.max(panel.scrollTop, Math.min(section.offsetTop, overflow))
  }

  // No transitionend is emitted in reduced motion.
  useLayoutEffect(revealResults, [expanded])

  useEffect(() => {
    const section = root.current!
    function reset() {
      window.clearTimeout(closeTimer.current)
      setMode(null)
      highlight()
    }
    function escape(event: KeyboardEvent) {
      if (event.key === 'Escape' && section.hasAttribute('data-active')) reset()
    }
    section.addEventListener('chapterleave', reset)
    window.addEventListener('keydown', escape)
    return () => {
      section.removeEventListener('chapterleave', reset)
      window.removeEventListener('keydown', escape)
      window.clearTimeout(closeTimer.current)
      window.clearTimeout(tapTimer.current)
    }
  }, [])

  return (
    <section ref={root} className="chapter chapter-education" data-chapter="education" aria-labelledby="education-title" inert>
      <div className="chapter-copy" ref={copy}>
        <h2 className="chapter-heading" id="education-title">Education.</h2>
        {cities.map(entry => (
          <div key={entry.city} className="education-entry" data-location={entry.city}>
            <h3>
              <button type="button" {...cityControls(entry.city)}>{entry.institution}</button>
            </h3>
            <p>{entry.city}, {entry.state}</p>
            {'degree' in entry && <><p>{entry.degree}</p><p>{entry.years}</p></>}
          </div>
        ))}
        <div className="education-achievements" ref={disclosure}
          onPointerEnter={event => {
            if (event.pointerType === 'touch') return
            window.clearTimeout(closeTimer.current)
          }}
          onPointerLeave={() => {
            closeTimer.current = window.setTimeout(() => {
              setMode(current => current === 'preview' ? null : current)
            }, 220)
          }}>
          <h3>
            <button type="button" aria-expanded={expanded} aria-controls="education-results"
              onPointerEnter={event => {
                if (event.pointerType !== 'touch') setMode(current => current ?? 'preview')
              }}
              onClick={() => setMode(current => current === 'open' ? null : 'open')}>
              Achievements
            </button>
          </h3>
          <div id="education-results" aria-hidden={!expanded}
            onTransitionEnd={event => {
              if (event.propertyName === 'grid-template-rows') revealResults()
            }}>
            <ul>
              {achievements.map(({ name, description }) => (
                <li key={name}><strong>{name}</strong> — {description}</li>
              ))}
            </ul>
          </div>
        </div>
      </div>
      <div className="education-map" style={{ aspectRatio: mapAspect }}>
        <div className="education-land" aria-hidden="true" style={{ clipPath: outline }} />
        {cities.map(({ city, x, y }) => (
          <button type="button" key={city} className="education-pin" data-location={city} data-hit=""
            style={{ left: x * 100 + '%', top: y * 100 + '%' }} {...cityControls(city)}>
            {city}
          </button>
        ))}
      </div>
    </section>
  )
}
