import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react'
import { ArrowUpRight, X } from 'lucide-react'
import { filingExample, projects, type Project } from '../../data/projects'
import { notifyScene } from '../scene'
import './projects.css'

function CaseStudy({ project }: { project: Project }) {
  return (
    <article>
      <h2 id="case-title">{project.title}</h2>
      <p className="case-overview">{project.overview}</p>
      <h3>Problem</h3>
      <p>{project.problem}</p>
      <h3>My contribution</h3>
      {project.contribution.map(text => <p key={text}>{text}</p>)}
      <h3>Architecture</h3>
      <p>{project.architecture}</p>
      {project.id === 'filing' && <>
        <h3>Tracing a citation</h3>
        <p>How long was Apple’s 2024 fiscal year? {filingExample.answer}</p>
        <blockquote>“{filingExample.excerpt}”</blockquote>
        <a href={filingExample.url} target="_blank" rel="noopener noreferrer">
          [1] {filingExample.report}, {filingExample.section} <ArrowUpRight aria-hidden="true" />
        </a>
      </>}
      <h3>Tech stack</h3>
      <p>{project.stack.join(', ')}</p>
      <footer>
        {project.links.map(({ title, url }) => (
          <a href={url} key={url} target="_blank" rel="noopener noreferrer">
            {title} <ArrowUpRight aria-hidden="true" />
          </a>
        ))}
      </footer>
    </article>
  )
}

// Keep Tab within the reading view, including at the boundary to browser chrome.
function containFocus(event: KeyboardEvent<HTMLDialogElement>) {
  if (event.key !== 'Tab') return
  const links = event.currentTarget.querySelectorAll<HTMLElement>('button, a[href]')
  const first = links[0]
  const last = links[links.length - 1]
  if (event.shiftKey ? event.target === first : event.target === last) {
    event.preventDefault()
    const next = event.shiftKey ? last : first
    next?.focus()
  }
}

export function Projects() {
  const root = useRef<HTMLElement>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const opener = useRef<HTMLButtonElement | null>(null)
  const readingPosition = useRef<{ y: number; height: number; hash: string } | null>(null)
  const hover = useRef<number | undefined>(undefined)
  const [project, setProject] = useState<Project>(projects[0])
  const [focused, setFocused] = useState(-1)
  const [pinned, setPinned] = useState(-1)
  const [tracing, setTracing] = useState(false)
  const filing = project.id === 'filing'
  const preview = focused >= 0 ? focused : tracing ? 0 : -1

  function cancelHover() {
    window.clearTimeout(hover.current)
    hover.current = undefined
  }

  function select(next: Project) {
    cancelHover()
    if (dialog.current?.open || project === next) return
    setProject(next)
    setFocused(-1)
    setTracing(false)
    setPinned(-1)
  }

  function move(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const current = event.key === 'Home' ? 0 : event.key === 'End' ? projects.length - 1
      : event.key === 'ArrowDown' || event.key === 'ArrowRight' ? (index + 1) % projects.length
        : event.key === 'ArrowUp' || event.key === 'ArrowLeft' ? (index + projects.length - 1) % projects.length
          : -1
    if (current < 0) return
    event.preventDefault()
    root.current?.querySelectorAll<HTMLButtonElement>('.project-name')[current]?.focus()
  }

  function toggle(index: number) {
    setPinned(previous => previous === index ? -1 : index)
  }

  useLayoutEffect(() => {
    notifyScene(root.current)
  }, [project, preview, pinned])

  useEffect(() => {
    const section = root.current!
    const reading = dialog.current!
    function leave() {
      cancelHover()
      setFocused(-1)
      setTracing(false)
      if (reading.open) reading.close()
    }
    section.addEventListener('chapterleave', leave)
    return () => {
      section.removeEventListener('chapterleave', leave)
      cancelHover()
    }
  }, [])

  return (
    <section ref={root} className="chapter chapter-projects" data-chapter="projects"
      data-project={project.id} data-preview={preview} data-pinned={pinned}
      aria-labelledby="projects-title" inert>
      <div className="chapter-copy">
        <h2 className="chapter-heading" id="projects-title">Projects.</h2>
        {projects.map((entry, i) => {
          const selected = entry === project
          return (
            <div className="project-entry" key={entry.id}>
              <h3>
                <button type="button" className="project-name" aria-expanded={selected}
                  aria-controls={entry.id + '-details'}
                  onPointerEnter={event => {
                    if (!selected && event.pointerType === 'mouse') {
                      cancelHover()
                      hover.current = window.setTimeout(() => select(entry), 175)
                    }
                  }}
                  onPointerLeave={cancelHover} onPointerCancel={cancelHover}
                  onFocus={() => select(entry)} onClick={() => select(entry)}
                  onKeyDown={event => move(event, i)}>
                  {entry.title}
                </button>
              </h3>
              <div className="project-details" id={entry.id + '-details'} inert={!selected}>
                <div>
                  <p>{entry.description}</p>
                  <button type="button" className="project-view" aria-haspopup="dialog"
                    aria-label={'View Project — ' + entry.title}
                    onClick={event => {
                      cancelHover()
                      opener.current = event.currentTarget
                      readingPosition.current = { y: window.scrollY, height: window.innerHeight, hash: location.hash }
                      const reading = dialog.current!
                      reading.showModal()
                      reading.scrollTop = 0
                      notifyScene(root.current)
                    }}>
                    View Project <ArrowUpRight aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>
          )
        })}
      </div>

      <div className="project-reports" inert={!filing}>
        <button type="button" className="project-citation" data-hit data-report
          onPointerEnter={event => { if (event.pointerType !== 'touch') setTracing(true) }}
          onPointerLeave={() => setTracing(false)} onPointerCancel={() => setTracing(false)}
          onFocus={event => { if (event.currentTarget.matches(':focus-visible')) setFocused(0) }}
          onBlur={() => setFocused(-1)} onClick={() => toggle(0)}
          aria-label="Trace Apple’s 2024 fiscal year to its source, 52 weeks, citation 1"
          aria-describedby="filing-source" aria-pressed={pinned === 0}>
          {filingExample.answer}
        </button>
        <p id="filing-source">
          <span>{filingExample.report}, {filingExample.section}</span>
          “{filingExample.excerpt}”
        </p>
        {['middle', 'back'].map((label, i) => (
          <button className="project-key" type="button" data-report key={label}
            aria-label={'Highlight the ' + label + ' report'} aria-pressed={pinned === i + 1}
            onFocus={() => setFocused(i + 1)} onBlur={() => setFocused(-1)}
            onClick={() => toggle(i + 1)} />
        ))}
      </div>
      <button type="button" className="project-pulse" inert={filing} aria-label="Send a pulse through the illustrative waveform"
        onClick={() => root.current?.dispatchEvent(new Event('projectpulse'))} />

      <dialog ref={dialog} className="project-case" aria-labelledby="case-title" onKeyDown={containFocus}
        onClose={() => {
          const previous = readingPosition.current
          readingPosition.current = null
          if (root.current?.hasAttribute('data-active')) {
            if (previous && previous.height === window.innerHeight && previous.hash === location.hash
                && Math.abs(window.scrollY - previous.y) > 1) {
              window.scrollTo({ top: previous.y, behavior: 'instant' })
            }
            opener.current?.focus({ preventScroll: true })
          }
          notifyScene(root.current)
        }}>
        <div className="case-toolbar">
          <span>Case study</span>
          <button type="button" onClick={() => dialog.current?.close()}>Close <X aria-hidden="true" /></button>
        </div>
        <CaseStudy project={project} />
      </dialog>
    </section>
  )
}
