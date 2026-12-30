import { useEffect, useRef, useState, type CSSProperties, type FocusEvent, type PointerEvent } from 'react'
import { skillCategories, type SkillCategory } from '../../data/skills'
import { notifyScene } from '../scene'
import {
  closedSkills, highlightedTechnology, revealCategory, setTechnology, toggleCategory, type SkillDisclosure,
} from './interaction'
import { technologyNodes } from './network'
import './skills.css'

const leaveDelay = 170

export function Skills() {
  const root = useRef<HTMLElement>(null)
  const [disclosure, setDisclosure] = useState(closedSkills)
  const current = useRef(closedSkills)
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const pointerInList = useRef(false)
  const pointer = useRef({ x: NaN, y: NaN, changedAt: 0, dismissed: null as SkillCategory | null })
  const pulse = useRef(0)

  function commit(next: SkillDisclosure, replay = false) {
    const section = root.current
    if (!section || (next === current.current && !replay)) return
    current.current = next
    setDisclosure(next)
    const technology = highlightedTechnology(next)
    if (next.open) section.dataset.skillsCategory = next.open
    else delete section.dataset.skillsCategory
    if (next.open !== null && technology !== null) section.dataset.skillsNode = String(technologyNodes[next.open][technology])
    else delete section.dataset.skillsNode
    if (replay) section.dataset.skillsPulse = String(++pulse.current)
    notifyScene(section)
  }

  function cancelClose() {
    if (closeTimer.current !== null) clearTimeout(closeTimer.current)
    closeTimer.current = null
  }

  useEffect(() => {
    const section = root.current
    function leave() {
      cancelClose()
      pointerInList.current = false
      pointer.current.x = NaN
      pointer.current.dismissed = null
      commit(closedSkills)
      if (section) delete section.dataset.skillsPulse
    }
    section?.addEventListener('chapterleave', leave)
    return () => {
      cancelClose()
      section?.removeEventListener('chapterleave', leave)
    }
  }, [])

  // Only scroll a constrained copy column, never the page or the scene track.
  function keepVisible() {
    const holder = root.current?.querySelector<HTMLElement>('.chapter-copy')
    const panel = holder?.querySelector<HTMLElement>('.skills-disclosure[aria-hidden="false"]')
    if (!holder || !panel || holder.scrollHeight <= holder.clientHeight) return
    const bottom = panel.offsetTop + panel.offsetHeight
    if (bottom > holder.scrollTop + holder.clientHeight) holder.scrollTop = bottom - holder.clientHeight
  }

  useEffect(() => {
    if (disclosure.open && window.matchMedia('(prefers-reduced-motion: reduce)').matches) keepVisible()
  }, [disclosure.open])

  function closeSoon(list: HTMLElement) {
    cancelClose()
    closeTimer.current = setTimeout(() => {
      closeTimer.current = null
      if (!pointerInList.current && !list.querySelector(':focus-visible')) commit(closedSkills)
    }, leaveDelay)
  }

  function move(event: PointerEvent<HTMLLIElement>, category: SkillCategory) {
    if (event.pointerType === 'touch' || !event.isPrimary) return
    const previous = pointer.current
    const { clientX: x, clientY: y } = event
    if (previous.dismissed === category) return
    // Ignore the fractional motion caused by expanding rows crossing a pointer.
    if (event.timeStamp - previous.changedAt < 360 && Math.abs(x - previous.x) + Math.abs(y - previous.y) < 6) return
    previous.x = x
    previous.y = y
    previous.dismissed = null
    if (current.current.open === category || current.current.focused !== null) return
    previous.changedAt = event.timeStamp
    commit(revealCategory(current.current, category))
  }

  function listBlur(event: FocusEvent<HTMLUListElement>) {
    if (event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget)) return
    if (!pointerInList.current) closeSoon(event.currentTarget)
  }

  const highlighted = highlightedTechnology(disclosure)

  return (
    <section ref={root} className="chapter chapter-skills" data-chapter="skills" aria-labelledby="skills-title" inert>
      <div className="chapter-copy">
        <h2 className="chapter-heading" id="skills-title">Skills.</h2>
        <ul className="skills-categories"
          onPointerEnter={event => {
            if (event.pointerType === 'touch') return
            pointerInList.current = true
            cancelClose()
          }}
          onPointerLeave={event => {
            if (event.pointerType === 'touch') return
            pointerInList.current = false
            pointer.current.x = NaN
            pointer.current.dismissed = null
            closeSoon(event.currentTarget)
          }}
          onBlur={listBlur}
          onKeyDown={event => {
            if (event.key !== 'Escape' || !current.current.open) return
            event.preventDefault()
            const button = event.currentTarget.querySelector<HTMLButtonElement>(`#skills-trigger-${current.current.open}`)
            button?.focus()
            cancelClose()
            pointer.current.dismissed = current.current.open
            commit(closedSkills)
          }}>
          {skillCategories.map(({ id, label, technologies }) => {
            const expanded = disclosure.open === id
            return (
              <li className="skills-category" key={id} onPointerMove={event => move(event, id)}>
                <button type="button" className="skills-category-toggle" id={`skills-trigger-${id}`}
                  aria-controls={`skills-technologies-${id}`} aria-expanded={expanded}
                  onFocus={event => {
                    cancelClose()
                    if (event.currentTarget.matches(':focus-visible')) commit(revealCategory(current.current, id))
                  }}
                  onClick={event => {
                    cancelClose()
                    pointer.current.dismissed = expanded ? id : null
                    pointer.current.changedAt = event.timeStamp
                    commit(toggleCategory(current.current, id))
                  }}>
                  <span>{label}</span>
                </button>
                <div className="skills-disclosure" id={`skills-technologies-${id}`} inert={!expanded} aria-hidden={!expanded}
                  onTransitionEnd={event => {
                    if (expanded && event.target === event.currentTarget) keepVisible()
                  }}>
                  <div className="skills-disclosure-inner">
                    <ul className="skills-technologies">
                      {technologies.map((technology, index) => (
                        <li className="skills-technology" key={technology} style={{ '--skills-order': index } as CSSProperties}>
                          {index > 0 && <span aria-hidden="true">·</span>}
                          <button type="button" className="skills-technology-button"
                            aria-pressed={expanded && disclosure.selected === index}
                            data-highlighted={expanded && highlighted === index ? '' : undefined}
                            onPointerEnter={event => {
                              if (event.pointerType !== 'touch') commit(setTechnology(current.current, id, 'hovered', index))
                            }}
                            onPointerLeave={() => commit(setTechnology(current.current, id, 'hovered', null))}
                            onFocus={event => {
                              if (!event.currentTarget.matches(':focus-visible')) return
                              const state = setTechnology(current.current, id, 'hovered', null)
                              commit(setTechnology(state, id, 'focused', index))
                            }}
                            onBlur={() => commit(setTechnology(current.current, id, 'focused', null))}
                            onClick={() => {
                              const selected = current.current.selected === index ? null : index
                              commit(setTechnology(current.current, id, 'selected', selected), selected !== null)
                            }}>
                            {technology}
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </li>
            )
          })}
        </ul>
      </div>
    </section>
  )
}
