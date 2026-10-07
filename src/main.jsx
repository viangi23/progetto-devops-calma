import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { HashRouter } from 'react-router-dom';
import App from './App.jsx';
import { MeditationProvider } from './context/MeditationContext.jsx';
import { initMonitoring, Sentry } from './monitoring.js';
import './styles/base.css';
import './styles/layout.css';
import './styles/components.css';
import './styles/pages.css';

initMonitoring();

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <Sentry.ErrorBoundary fallback={<p role="alert" style={{ padding: '2rem' }}>Qualcosa è andato storto. Ricarica la pagina.</p>}>
      <HashRouter>
        <MeditationProvider>
          <App />
        </MeditationProvider>
      </HashRouter>
    </Sentry.ErrorBoundary>
  </StrictMode>,
);
