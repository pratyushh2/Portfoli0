import { ArrowUpRight } from 'lucide-react'
import { projects, type Project } from '../../data/projects'
import { FilingDemo } from './FilingDemo'
import { SignalDemo } from './SignalDemo'
import './projects.css'

function ProjectStory({ project, number }: { project: Project; number: number }) {
  const boundary = project.title.lastIndexOf(' ')
  const titleId = project.id + '-title'
  return (
    <article className="featured-project" data-project={project.id} aria-labelledby={titleId}>
      <div className="project-story">
        <p className="project-index">{String(number).padStart(2, '0')} / FEATURED PROJECT</p>
        <h3 id={titleId}>
          {boundary > 0
            ? <>{project.title.slice(0, boundary)}{' '}<br />{project.title.slice(boundary + 1)}</>
            : project.title}.
        </h3>
        <p className="project-description">{project.description}</p>
        <h4>My contribution</h4>
        <p className="project-contribution">{project.contribution}</p>
        <ul className="project-stack" role="list" aria-label="Technologies">
          {project.stack.map(technology => <li key={technology}>{technology}</li>)}
        </ul>
        <div className="project-links">
          {project.links.map(({ title, url }) => (
            <a key={url} href={url} target="_blank" rel="noopener noreferrer"
              aria-label={title + ' for ' + project.title}>
              {title} <ArrowUpRight aria-hidden="true" />
            </a>
          ))}
        </div>
      </div>
      {project.id === 'filing' ? <FilingDemo /> : <SignalDemo />}
    </article>
  )
}

export function Projects() {
  return (
    <section className="projects" data-chapter="projects" aria-labelledby="projects-title">
      <h2 className="sr-only" id="projects-title">Projects.</h2>
      {projects.map((project, index) => <ProjectStory key={project.id} project={project} number={index + 1} />)}
    </section>
  )
}
