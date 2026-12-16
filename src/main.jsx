import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import { AppLanguageProvider } from '../shared/AppLanguageProvider.jsx';
import '@fontsource/inter/400.css';
import '@fontsource/inter/500.css';
import '@fontsource/inter/600.css';
import '@fontsource/inter/700.css';
import '@fontsource/open-runde/400.css';
import '@fontsource/open-runde/500.css';
import '@fontsource/open-runde/600.css';
import '@fontsource/open-runde/700.css';
import './styles.css';
import '../shared/scrollbars.css';

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <AppLanguageProvider>
      <App />
    </AppLanguageProvider>
  </React.StrictMode>
);
