export const education = [
  {
    city: 'Chennai', state: 'Tamil Nadu', longitude: 80.27, latitude: 13.08,
    institution: 'The Hindu Senior Secondary School',
  },
  {
    city: 'Amaravati', state: 'Andhra Pradesh', longitude: 80.36, latitude: 16.57,
    institution: 'VIT-AP University',
    degree: 'B.Tech in Computer Science and Engineering', years: '2024–2028',
  },
] as const

export type City = typeof education[number]['city']

export const achievements = [
  {
    name: 'Smart India Hackathon 2026',
    description: 'Advanced through the college-level selection round.',
  },
  {
    name: 'AVEVA National AI/ML Hackathon',
    description: 'Selected for Round 2. Contributed to EcoBatch-Sentinel through solution planning, frontend development and backend integration.',
  },
] as const
