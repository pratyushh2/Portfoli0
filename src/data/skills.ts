export const skillCategories = [
  { id: 'ai', label: 'AI & retrieval', technologies: ['RAG', 'ChromaDB', 'Sentence-Transformers', 'LLM APIs'] },
  { id: 'frontend', label: 'Frontend', technologies: ['React', 'TypeScript', 'Tailwind CSS', 'Vite'] },
  { id: 'backend', label: 'Backend & data', technologies: ['FastAPI', 'REST APIs', 'Supabase', 'MySQL'] },
  { id: 'languages', label: 'Languages & tools', technologies: ['Python', 'Java', 'C', 'JavaScript', 'SQL', 'Git', 'GitHub'] },
] as const

export type SkillCategory = typeof skillCategories[number]['id']
