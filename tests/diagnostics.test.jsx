import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import App from '../src/App.jsx';
import { MeditationProvider } from '../src/context/MeditationContext.jsx';

const reportError = vi.fn();
let enabled = false;

// Sostituiamo il modulo di monitoraggio: i test non devono mai contattare Sentry.
vi.mock('../src/monitoring.js', () => ({
  get monitoringEnabled() {
    return enabled;
  },
  reportError: (...args) => reportError(...args),
}));

function renderDiagnostics() {
  return render(
    <MemoryRouter initialEntries={['/diagnostica']}>
      <MeditationProvider>
        <App />
      </MeditationProvider>
    </MemoryRouter>,
  );
}

describe('Pagina Diagnostica', () => {
  beforeEach(() => {
    reportError.mockReset();
    enabled = false;
  });

  it('dice che Sentry non è configurato quando manca il DSN e non invia nulla', async () => {
    reportError.mockReturnValue(null);
    renderDiagnostics();

    expect(screen.getByTestId('diag-sentry')).toHaveTextContent('non configurato');
    await userEvent.click(screen.getByRole('button', { name: 'Simula un errore' }));

    expect(reportError).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('status')).toHaveTextContent('Sentry non è configurato');
  });

  it('con Sentry attivo invia l’errore di prova e mostra l’id dell’evento', async () => {
    enabled = true;
    reportError.mockReturnValue('abc123');
    renderDiagnostics();

    expect(screen.getByTestId('diag-sentry')).toHaveTextContent('attivo');
    await userEvent.click(screen.getByRole('button', { name: 'Simula un errore' }));

    expect(reportError.mock.calls[0][0]).toBeInstanceOf(Error);
    expect(screen.getByRole('status')).toHaveTextContent('ID evento: abc123');
  });

  it('è raggiungibile dal link nel footer', async () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <MeditationProvider>
          <App />
        </MeditationProvider>
      </MemoryRouter>,
    );
    await userEvent.click(screen.getByRole('link', { name: 'Diagnostica' }));
    expect(screen.getByRole('heading', { name: 'Diagnostica' })).toBeInTheDocument();
  });
});
