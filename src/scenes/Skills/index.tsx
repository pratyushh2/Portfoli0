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
  const lastPointer = useRef<{ x: number; y: number } | null>(null)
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
      lastPointer.current = null
      commit(closedSkills)
      if (section) delete section.dataset.skillsPulse
    }
    section?.addEventListener('chapterleave', leave)
    return () => {
      cancelClose()
      section?.removeEventListener('chapterleave', leave)
    }
  }, [])

  function closeSoon(list: HTMLElement) {
    cancelClose()
    closeTimer.current = setTimeout(() => {
      closeTimer.current = null
      if (!pointerInList.current && !list.querySelector(':focus-visible')) commit(closedSkills)
    }, leaveDelay)
  }

  function move(event: PointerEvent<HTMLLIElement>, category: SkillCategory) {
    if (event.pointerType === 'touch' || !event.isPrimary) return
    const previous = lastPointer.current
    const { clientX: x, clientY: y } = event
    if (previous?.x === x && previous.y === y) return
    lastPointer.current = { x, y }
    if (current.current.focused !== null && current.current.open !== category) return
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
            lastPointer.current = null
            closeSoon(event.currentTarget)
          }}
          onBlur={listBlur}
          onKeyDown={event => {
            if (event.key !== 'Escape' || !current.current.open) return
            event.preventDefault()
            const button = event.currentTarget.querySelector<HTMLButtonElement>(`#skills-trigger-${current.current.open}`)
            button?.focus()
            cancelClose()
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
                  onClick={() => {
                    cancelClose()
                    commit(toggleCategory(current.current, id))
                  }}>
                  <span>{label}</span>
                </button>
                <div className="skills-disclosure" id={`skills-technologies-${id}`} inert={!expanded} aria-hidden={!expanded}>
                  <div className="skills-disclosure-inner">
                    <ul className="skills-technologies">
                      {technologies.map((technology, index) => (
                        <li className="skills-technology" key={technology} style={{ '--skills-order': index } as CSSProperties}>
                          {index > 0 && <span aria-hidden="true">·</span>}
                          <button type="button" className="skills-technology-button"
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
                            onClick={() => commit(setTechnology(current.current, id, 'selected', index), true)}>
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
