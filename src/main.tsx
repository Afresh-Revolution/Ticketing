import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { openSharedEventInApp } from './utils/eventAppLink'
import { capturePaystackReturn } from './utils/paystackReturn'

capturePaystackReturn()
openSharedEventInApp()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
