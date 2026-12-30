import './seed'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { loadRecordedVoice } from './lib/narrator'

void loadRecordedVoice()

// Older versions kept Wikipedia lookups here; photos are now chosen by hand.
try {
  localStorage.removeItem('atlas-photos-v1')
} catch {
  /* storage blocked: nothing to tidy */
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

// Lets the app install on a tablet's home screen and work offline.
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => undefined)
  })
}
