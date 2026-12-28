import { createRoot } from 'react-dom/client'
import './styles/index.css'
import './styles/chapters.css'
import { Hero } from './scenes/Hero'

const root = document.getElementById('root')
if (!root) throw new Error('Missing React root')

createRoot(root).render(<Hero />)
