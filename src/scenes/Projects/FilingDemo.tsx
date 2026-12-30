import { useState } from 'react'
import { ArrowUpRight, FileText, ScanText, Search } from 'lucide-react'
import { filingExample } from '../../data/projects'

export function FilingDemo() {
  const [traced, setTraced] = useState(false)
  const { report, section, question, answer, excerpt, url } = filingExample
  const split = answer.lastIndexOf('[')
  const citation = answer.slice(split)
  return (
    <figure className="product-example filing-example" data-demo="" data-traced={traced}>
      <figcaption>
        <FileText aria-hidden="true" />
        {report}
      </figcaption>
      <p className="filing-question">
        <Search aria-hidden="true" />{question}
      </p>
      <div className="filing-match">
        <blockquote id="filing-passage" cite={url}>
          “<mark>{excerpt}</mark>”
        </blockquote>
        <a className="filing-source" href={url} target="_blank" rel="noopener noreferrer"
          aria-label={citation + ' ' + section + ' in ' + report}>
          {citation} {section} <ArrowUpRight aria-hidden="true" />
        </a>
      </div>
      <div className="filing-result">
        <p>
          <span className="demo-label">Answer</span>
          <strong>{answer.slice(0, split)}<sup>{citation}</sup></strong>
        </p>
        <button type="button" aria-pressed={traced} aria-controls="filing-passage"
          aria-describedby="filing-passage" onClick={() => setTraced(value => !value)}>
          <ScanText aria-hidden="true" />Trace source
        </button>
      </div>
    </figure>
  )
}
