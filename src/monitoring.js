import * as Sentry from '@sentry/react';

/**
 * Error tracking con Sentry.
 * Si attiva solo se è definito VITE_SENTRY_DSN (in .env in locale, tra i secrets della pipeline in produzione):
 * senza DSN l'app funziona uguale e non invia nulla.
 */
const dsn = import.meta.env.VITE_SENTRY_DSN;

export const monitoringEnabled = Boolean(dsn);

export function initMonitoring() {
  if (!monitoringEnabled) return;

  Sentry.init({
    dsn,
    environment: import.meta.env.VITE_APP_ENV || import.meta.env.MODE,
    release: import.meta.env.VITE_APP_VERSION || undefined,
    // L'app non raccoglie dati personali: niente indirizzo IP, dati dell'utente o cookie.
    // Dalla versione 11 dell'SDK si decide qui: sendDefaultPii non esiste più e verrebbe ignorato.
    dataCollection: { userInfo: false, cookies: false },
    tracesSampleRate: 0,
  });
}

/** Invia un errore a Sentry (se attivo) e restituisce l'id dell'evento, utile per ritrovarlo nella dashboard. */
export function reportError(error, context = {}) {
  if (!monitoringEnabled) return null;
  return Sentry.captureException(error, { extra: context });
}

export { Sentry };
