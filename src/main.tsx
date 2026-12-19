import '@fontsource-variable/inter'
import '@fontsource-variable/outfit'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import App from './App'
import { ToursProvider } from './data/tours/ToursProvider'
import { LanguageProvider } from './i18n/LanguageProvider'
import './styles/global.css'

const rootElement = document.getElementById('root')

if (!rootElement) {
  throw new Error('Root element not found')
}

createRoot(rootElement).render(
  <StrictMode>
    <BrowserRouter basename={import.meta.env.BASE_URL}>
      <LanguageProvider>
        <ToursProvider>
          <App />
        </ToursProvider>
      </LanguageProvider>
    </BrowserRouter>
  </StrictMode>,
)
