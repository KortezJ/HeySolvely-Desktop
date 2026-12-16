import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import { AppLanguageProvider } from '../shared/AppLanguageProvider.jsx'
import '@fontsource/open-runde/400.css'
import '@fontsource/open-runde/500.css'
import '@fontsource/open-runde/600.css'
import '@fontsource/open-runde/700.css'
import './assets/index.css'
import '../shared/scrollbars.css'

ReactDOM.createRoot(document.getElementById('root') as HTMLElement).render(
  <React.StrictMode>
    <AppLanguageProvider>
      <App />
    </AppLanguageProvider>
  </React.StrictMode>
)
