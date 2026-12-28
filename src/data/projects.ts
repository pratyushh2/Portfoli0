export const filingExample = {
  report: 'Apple Inc. / 2024 Form 10-K',
  section: 'Item 7, Fiscal Period, p. 21',
  answer: '52 weeks [1]',
  excerpt: 'The Company’s fiscal years 2024 and 2022 spanned 52 weeks each',
  url: 'https://www.sec.gov/Archives/edgar/data/320193/000032019324000123/aapl-20240928.htm#:~:text=The%20Company%E2%80%99s%20fiscal%20years%202024%20and%202022%20spanned%2052%20weeks%20each',
}

export const projects = [
  {
    id: 'filing',
    title: 'Filing Intelligence Platform',
    description: 'Ask questions about annual reports and trace each answer to its source.',
    overview: 'I built a retrieval-augmented generation (RAG) platform for searching SEC filings and comparing risk disclosures across years.',
    problem: 'An answer about a company’s annual report is hard to check without the passage it comes from. Comparing two years also means finding the relevant disclosure in each filing.',
    contribution: [
      'I developed the ingestion and parsing pipeline for Apple (AAPL), Microsoft (MSFT) and Tesla (TSLA) 10-K filings covering 2024–2025. I processed more than 1,300 document chunks.',
      'I implemented semantic search with metadata filters, built citation-aware question answering and used map-reduce summarization to compare risk disclosures year over year.',
    ],
    architecture: 'Heuristics identify sections in the filings. Sentence embeddings represent the text of each chunk. Metadata filters narrow the search, and semantic retrieval supplies passages for the answer and its citations. For comparisons, the system summarizes individual chunks and combines those summaries across years.',
    stack: ['Python', 'FastAPI', 'ChromaDB', 'Sentence-Transformers', 'Groq API', 'MySQL'],
    links: [
      { title: 'GitHub', url: 'https://github.com/pratyushh2/Filing-Intelligence-Platform' },
    ],
  },
  {
    id: 'synaps',
    title: 'SYNAPS',
    description: 'An AI-powered platform for exploring signal-analysis information through interactive visualizations and a RAG-based chatbot.',
    overview: 'SYNAPS brings interactive signal visualizations and a question-answering chatbot into the same analysis workflow.',
    problem: 'A signal plot can reveal a pattern while leaving the viewer with questions about how to interpret it. SYNAPS gives users a place to explore the visualization and ask about the analysis.',
    contribution: [
      'I developed the frontend and connected the core analysis workflows to backend services.',
      'I built the retrieval-augmented generation (RAG) chatbot, integrated authentication and used Supabase to persist user data.',
    ],
    architecture: 'The React interface connects to backend services for analysis. The chatbot retrieves relevant information to inform its answers. Authentication and persistent storage support returning users.',
    stack: ['React', 'TypeScript', 'Tailwind CSS', 'Vite', 'Supabase', 'RAG'],
    links: [
      { title: 'GitHub', url: 'https://github.com/pratyushh2/SYNAPS' },
      { title: 'Live site', url: 'https://synapsintelligence.netlify.app/' },
    ],
  },
] as const

export type Project = typeof projects[number]
