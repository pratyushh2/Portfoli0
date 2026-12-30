import { useEffect, useRef, useState } from 'react'
import type { PointerEvent } from 'react'
import { contact } from '../../data/contact'
import { notifyScene } from '../scene'
import './contact.css'

const links = [
  ['GitHub', contact.github],
  ['LinkedIn', contact.linkedin],
  ['Resume', contact.resume],
] as const

const actionBounds = new WeakMap<HTMLElement, DOMRect>()

function steer(event: PointerEvent<HTMLElement>) {
  if (event.pointerType !== 'mouse') return
  const target = event.currentTarget
  let bounds = actionBounds.get(target)
  if (!bounds) {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    bounds = target.getBoundingClientRect()
    actionBounds.set(target, bounds)
  }
  target.style.setProperty('--magnet-x', (6 * ((event.clientX - bounds.left) / bounds.width - 0.5)) + 'px')
  target.style.setProperty('--magnet-y', (4 * ((event.clientY - bounds.top) / bounds.height - 0.5)) + 'px')
}

function release(event: PointerEvent<HTMLElement>) {
  actionBounds.delete(event.currentTarget)
  event.currentTarget.style.removeProperty('--magnet-x')
  event.currentTarget.style.removeProperty('--magnet-y')
}

function OutwardArrow() {
  return <span className="contact-arrow" aria-hidden="true">↗</span>
}

export function Contact() {
  const section = useRef<HTMLElement>(null)
  const disclosure = useRef<HTMLButtonElement>(null)
  const address = useRef<HTMLAnchorElement>(null)
  const clipboardRequest = useRef(0)
  const confirmation = useRef<number | undefined>(undefined)
  const [showEmail, setShowEmail] = useState(false)
  const [status, setStatus] = useState('')

  useEffect(() => {
    const root = section.current
    function leave() {
      clipboardRequest.current++
      window.clearTimeout(confirmation.current)
      setShowEmail(false)
      setStatus('')
    }
    root?.addEventListener('chapterleave', leave)
    return () => {
      root?.removeEventListener('chapterleave', leave)
      clipboardRequest.current++
      window.clearTimeout(confirmation.current)
    }
  }, [])

  function toggleEmail() {
    clipboardRequest.current++
    window.clearTimeout(confirmation.current)
    setStatus('')
    setShowEmail(open => !open)
    if (!showEmail) section.current?.dispatchEvent(new Event('emailsignal'))
    notifyScene(section.current)
  }

  async function copyEmail() {
    const request = ++clipboardRequest.current
    window.clearTimeout(confirmation.current)
    setStatus('')
    try {
      await navigator.clipboard.writeText(contact.email)
      if (request !== clipboardRequest.current) return
      setStatus('Copied')
      confirmation.current = window.setTimeout(() => setStatus(''), 1800)
    } catch {
      if (request !== clipboardRequest.current || !address.current) return
      const choice = window.getSelection()
      if (choice) {
        const range = document.createRange()
        range.selectNodeContents(address.current)
        choice.removeAllRanges()
        choice.addRange(range)
      }
      setStatus('Copy the address manually.')
      confirmation.current = window.setTimeout(() => setStatus(''), 3500)
    }
  }

  return (
    <section ref={section} className="chapter chapter-contact" data-chapter="contact"
      aria-labelledby="contact-title" inert>
      <div className="contact-copy">
        <h2 id="contact-title" className="chapter-heading">Let's build{' '}<br />something.</h2>
        <div className="contact-email" onKeyDown={event => {
          if (event.key !== 'Escape' || !showEmail) return
          event.stopPropagation()
          toggleEmail()
          disclosure.current?.focus({ preventScroll: true })
        }}>
          <button ref={disclosure} className="contact-action contact-email-toggle" type="button" data-hit=""
            aria-expanded={showEmail} aria-controls="contact-email-address"
            onClick={toggleEmail} onPointerMove={steer} onPointerLeave={release}>
            <span className="contact-action-label">Email me <OutwardArrow /></span>
          </button>
          <div id="contact-email-address" className="contact-address" hidden={!showEmail}>
            <a href={'mailto:' + contact.email} ref={address} data-hit="">{contact.email}</a>
            <button className="contact-copy-button" type="button" aria-label="Copy email address"
              data-hit="" onClick={copyEmail}>Copy</button>
          </div>
          <span role="status" className="contact-status">
            {status}
          </span>
        </div>
        <ul className="contact-links">
          {links.map(([label, href]) => (
            <li key={label}>
              <a className="contact-action" href={href} target="_blank" rel="noopener noreferrer"
                data-hit="" onPointerMove={steer} onPointerLeave={release}>
                <span className="contact-action-label">{label} <OutwardArrow /></span>
              </a>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
