import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'

// HashRouter uses the URL fragment for routing, so ordinary in-page links such
// as `#platform` must not replace the router's route (for example, `#/`).
document.addEventListener('click', (event) => {
  if (!(event.target instanceof Element)) return

  const link = event.target.closest<HTMLAnchorElement>('a[href^="#"]')
  if (!link) return

  event.preventDefault()
  const targetId = link.getAttribute('href')?.slice(1)
  if (targetId) {
    document.getElementById(decodeURIComponent(targetId))?.scrollIntoView({ behavior: 'smooth' })
  }
})

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  void navigator.serviceWorker.register('/sw.js').catch((error: unknown) => {
    console.error('Lecture IQ service worker registration failed:', error)
  })
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
