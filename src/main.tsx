import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './theme/css/app.min.css'
import './theme/css/icons.min.css'
import './theme/app.css'
import { App } from './App'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
