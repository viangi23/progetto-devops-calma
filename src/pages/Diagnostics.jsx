import { useState } from 'react';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { monitoringEnabled, reportError } from '../monitoring.js';

const env = import.meta.env.VITE_APP_ENV || import.meta.env.MODE;
const version = import.meta.env.VITE_APP_VERSION || 'locale';

/**
 * Pagina tecnica per verificare il monitoraggio: il pulsante genera un errore di prova
 * e lo invia a Sentry, così si può controllare che l'error tracking funzioni davvero.
 */
export default function Diagnostics() {
  useDocumentTitle('Diagnostica');
  const [result, setResult] = useState(null);

  function simulateError() {
    const error = new Error('Errore di prova generato dalla pagina Diagnostica');
    const eventId = reportError(error, { page: 'diagnostica', triggeredBy: 'utente' });
    setResult(eventId ? { sent: true, eventId } : { sent: false });
  }

  return (
    <section className="container page">
      <h1>Diagnostica</h1>
      <p>Pagina tecnica per controllare che il monitoraggio degli errori sia attivo.</p>

      <dl className="diag">
        <dt>Ambiente</dt>
        <dd data-testid="diag-env">{env}</dd>
        <dt>Versione</dt>
        <dd>{version}</dd>
        <dt>Error tracking (Sentry)</dt>
        <dd data-testid="diag-sentry">{monitoringEnabled ? 'attivo' : 'non configurato (manca VITE_SENTRY_DSN)'}</dd>
      </dl>

      <button type="button" className="btn btn--primary" onClick={simulateError}>
        Simula un errore
      </button>

      <p role="status" className="diag__result">
        {result?.sent && `Errore inviato a Sentry. ID evento: ${result.eventId}`}
        {result && !result.sent && 'Errore generato, ma Sentry non è configurato: nessun invio.'}
      </p>
    </section>
  );
}
