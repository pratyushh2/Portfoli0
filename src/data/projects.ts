export const filingExample = {
  report: 'Apple Inc. / 2024 Form 10-K',
  section: 'Item 7, Fiscal Period, p. 21',
  question: 'How long was Apple’s 2024 fiscal year?',
  answer: '52 weeks [1]',
  excerpt: 'The Company’s fiscal years 2024 and 2022 spanned 52 weeks each',
  url: 'https://www.sec.gov/Archives/edgar/data/320193/000032019324000123/aapl-20240928.htm#:~:text=The%20Company%E2%80%99s%20fiscal%20years%202024%20and%202022%20spanned%2052%20weeks%20each',
} as const

export const projects = [
  {
    id: 'filing',
    title: 'Filing Intelligence Platform',
    description: 'Ask questions about financial filings in plain English and trace each AI-generated answer to the original report.',
    contribution: 'I built a RAG pipeline that parsed 2024–2025 Apple, Microsoft and Tesla 10-K filings into over 1,300 chunks. I used metadata filters and semantic search to trace answers to sources, and map-reduce summaries to compare risk disclosures across years.',
    stack: ['Python', 'FastAPI', 'ChromaDB', 'Sentence-Transformers', 'Groq API', 'MySQL'],
    links: [
      { title: 'GitHub', url: 'https://github.com/pratyushh2/Filing-Intelligence-Platform' },
    ],
  },
  {
    id: 'synaps',
    title: 'SYNAPS',
    description: 'Explore signals in interactive plots and ask a retrieval-augmented chatbot for help interpreting the analysis.',
    contribution: 'I developed the frontend, connected analysis workflows to backend services and built the RAG chatbot. I also integrated authentication and used Supabase to save user data between sessions.',
    stack: ['React', 'TypeScript', 'Tailwind CSS', 'Vite', 'Supabase', 'RAG'],
    links: [
      { title: 'GitHub', url: 'https://github.com/pratyushh2/SYNAPS' },
      { title: 'Live site', url: 'https://synapsintelligence.netlify.app/' },
    ],
  },
] as const

export type Project = typeof projects[number]
