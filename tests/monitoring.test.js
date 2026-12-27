import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const FAKE_DSN = 'https://chiave@o0.ingest.example.invalid/0';

/** Avvia Sentry con un DSN finto e restituisce il primo evento che verrebbe spedito. */
async function sendTestError() {
  const { initMonitoring, reportError, Sentry } = await import('../src/monitoring.js');
  initMonitoring();
  const envelopes = [];
  Sentry.getClient().on('beforeEnvelope', (envelope) => envelopes.push(envelope));
  const eventId = reportError(new Error('prova'), { page: 'test' });
  await Sentry.flush(1000);
  const events = envelopes.flatMap(([, items]) => items).filter(([header]) => header.type === 'event');
  await Sentry.close(1000);
  return { eventId, event: events[0]?.[1] };
}

describe('monitoraggio degli errori', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{}', { status: 200 })));
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('senza DSN non invia nulla', async () => {
    vi.stubEnv('VITE_SENTRY_DSN', '');
    const { initMonitoring, monitoringEnabled, reportError } = await import('../src/monitoring.js');
    initMonitoring();
    expect(monitoringEnabled).toBe(false);
    expect(reportError(new Error('prova'))).toBeNull();
    expect(fetch).not.toHaveBeenCalled();
  });

  it("con il DSN invia l'errore con ambiente e versione", async () => {
    vi.stubEnv('VITE_SENTRY_DSN', FAKE_DSN);
    vi.stubEnv('VITE_APP_ENV', 'production');
    vi.stubEnv('VITE_APP_VERSION', 'abc123');
    const { eventId, event } = await sendTestError();
    expect(event).toMatchObject({ event_id: eventId, environment: 'production', release: 'abc123' });
    expect(event.exception.values[0].value).toBe('prova');
  });

  it("chiede a Sentry di non registrare l'indirizzo IP e non invia dati dell'utente", async () => {
    vi.stubEnv('VITE_SENTRY_DSN', FAKE_DSN);
    const { event } = await sendTestError();
    expect(event.sdk.settings.infer_ip).toBe('never');
    expect(event.user).toBeUndefined();
    expect(event.request?.cookies).toBeUndefined();
  });
});
