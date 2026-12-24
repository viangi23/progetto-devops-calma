# Cosa resta da fare a mano (richiede account e servizi esterni)

Tutto il codice, i file Docker, la pipeline e la documentazione sono pronti e verificati in locale
(lint, 96 test e build di produzione passano). Restano i passi che richiedono i tuoi account:

1. **Docker** (non installato su questo PC): installa Docker Desktop e prova
   `docker compose --profile staging up --build web` → http://localhost:8080 e http://localhost:8080/health
2. **GitHub**: crea il repository `progetto-devops-calma` (verifica che lo username sia giusto: nei README e nel PDF
   ho usato `viangi23`). Il codice corretto è sul ramo `revisione`: prima del push uniscilo a `main` con
   `git switch main` e `git merge revisione`, poi
   `git remote add origin https://github.com/<tuo-username>/progetto-devops-calma.git` e `git push -u origin main`.
3. **Pages**: Settings → Pages → Source: **GitHub Actions**.
4. **Sentry**: crea un progetto React (piano gratuito), copia il DSN, aggiungilo come secret `VITE_SENTRY_DSN`
   (Settings → Secrets and variables → Actions) e, per le prove locali, in `.env`.
5. **Push su main** → la pipeline parte da sola: controlla che sia verde e che il deploy pubblichi il sito.
6. **UptimeRobot**: monitor HTTP(s) sull'URL pubblico (ogni 5 minuti).
7. Apri il sito → `/#/diagnostica` → **Simula un errore** → verifica l'evento in Sentry.
8. **Screenshot** da inserire nel PDF: pipeline CI verde, run CD, UptimeRobot, Sentry con un evento
   (+ link alla run CD). Sorgente del PDF in `docs/presentazione/presentazione.html`: sostituisci i riquadri
   tratteggiati "DA INSERIRE" con `<img class="shot" src="...">` e ristampa in PDF (Chrome → Stampa → Salva come PDF,
   formato A4 orizzontale, margini nessuno) oppure rifai le pagine con il tuo strumento preferito.
9. Rinomina il PDF in **"Progetto DevOps di Andrea Viani"** e caricalo.
10. Facoltativo ma utile: mostra la pipeline che **fallisce** (introduci un errore di lint in un branch/PR) e poi torna verde.
