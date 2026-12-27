# Calma — ciclo DevOps completo

**Calma** è un sito per la meditazione (timer programmabile, guida alle tecniche, suoni, diario) realizzato con React nel corso *React* del Master. In questo progetto lo porto in produzione con un ciclo **DevOps** completo: container Docker, pipeline CI/CD su **GitHub Actions**, deploy automatico su **GitHub Pages**, gestione dei secrets, **error tracking** (Sentry) e **uptime monitoring** (UptimeRobot).

- **Repository**: https://github.com/viangi23/progetto-devops-calma
- **App online**: https://viangi23.github.io/progetto-devops-calma/
- **Pipeline**: https://github.com/viangi23/progetto-devops-calma/actions

## 1. Esplorazione

### L'app in breve
Single Page Application React 19 (Vite), con React Router (`HashRouter`), hook personalizzati e Context API. È un **front end statico**: non esiste un back end, i dati (sessioni, preferenze) sono salvati nel browser (`localStorage`). Cinque pagine: Home, Timer, Guida, Diario, Diagnostica (per verificare il monitoraggio). 96 test automatici (Vitest + Testing Library).

### I tre ambienti

| Ambiente | Dove | Come si avvia | Scopo |
|---|---|---|---|
| **development** | il mio computer | `npm run dev` oppure `docker compose --profile dev up dev` → http://localhost:5173 | sviluppo con hot reload |
| **staging** | container locale e CI | `docker compose --profile staging up --build web` → http://localhost:8080; in CI il job *Build del container* lo avvia e lo prova ad ogni push e pull request | provare **la stessa immagine che andrà in produzione** prima del rilascio |
| **production** | GitHub Pages | automatico a ogni push su `main` con CI verde | sito pubblico |

L'ambiente è visibile nella pagina **Diagnostica** (`/#/diagnostica`) ed è associato agli eventi di Sentry (`environment`).

### Strumenti scelti e perché
- **GitHub Actions** (non GitLab CI): il codice è già su GitHub, quindi pipeline, secrets, ambienti e Pages stanno nello stesso posto, senza servizi da collegare. Il piano gratuito basta e ci sono azioni ufficiali per Node, Docker e Pages.
- **GitHub Pages** (non Vercel/Netlify): l'app è statica e HashRouter non richiede regole di riscrittura; Pages si integra con Actions tramite `deploy-pages` e un *environment* protetto, senza token esterni da gestire.
- **Docker + nginx**: immagine finale piccola (solo file statici serviti da nginx) con build multi-stage.
- **Sentry** (error tracking): SDK ufficiale per React, `ErrorBoundary`, piano gratuito.
- **UptimeRobot** (uptime): controlla l'URL pubblico ogni 5 minuti gratis e avvisa via email.

## 2. Containerizzazione

File: [`Dockerfile`](Dockerfile) (produzione, multi-stage), [`Dockerfile.dev`](Dockerfile.dev), [`docker-compose.yml`](docker-compose.yml), [`docker/nginx.conf`](docker/nginx.conf), [`.dockerignore`](.dockerignore).

- **Stage 1 (node:22-alpine)**: `npm ci` (con cache dei layer: le dipendenze si reinstallano solo se cambia il lockfile) e `npm run build`.
- **Stage 2 (nginx:alpine)**: copia solo `dist/`. Include la configurazione con compressione, cache lunga per `/assets/` (file con hash), `index.html` mai in cache, header di sicurezza e un endpoint **`/health`** usato dal `HEALTHCHECK` di Docker e dallo smoke test della CI.
- **docker-compose**: il progetto non ha un back end, quindi i servizi sono due varianti del front end: `dev` (Vite con codice montato dal computer) e `web` (immagine di produzione, ambiente *staging*).

Comandi:

```bash
cp .env.example .env                                  # poi inserisci i tuoi valori (il file non viene committato)

docker compose --profile dev up dev                   # sviluppo → http://localhost:5173
docker compose --profile staging up --build web       # staging  → http://localhost:8080  (e http://localhost:8080/health)
docker compose --profile staging down                 # ferma tutto

# senza compose
docker build -t calma .
docker run --rm -p 8080:80 calma
```

> Nota: Docker non è installato sul computer su cui ho preparato il progetto, quindi i file Docker vanno provati con `docker compose --profile staging up --build web` prima della consegna (la CI lo fa comunque ad ogni push).

## 3. Sicurezza e gestione dei secrets

- Le variabili stanno in **`.env`** (modello in [`.env.example`](.env.example)). `.env` è in `.gitignore` e in `.dockerignore`: non entra né nel repository né nell'immagine.
- **Verifica che non sia nella history** (da eseguire prima di pubblicare e ogni tanto dopo):
  ```bash
  git log --all --full-history -- .env .env.local        # deve restare vuoto
  git ls-files | grep -E '(^|/)\.env($|\.)' | grep -v '\.env\.example$'   # deve restare vuoto
  ```
  La pipeline ripete il secondo controllo ad ogni esecuzione e **fallisce** se un `.env` viene tracciato.
- **Secrets del repository**: *Settings → Secrets and variables → Actions → New repository secret* → `VITE_SENTRY_DSN` (il DSN del progetto Sentry). Il workflow lo legge con `${{ secrets.VITE_SENTRY_DSN }}`; GitHub lo **maschera** nei log (appare come `***`). Nei log non viene mai stampato nessun valore: i comandi non fanno `echo` delle variabili.
- Nota onesta: il DSN di Sentry, per come funziona un SDK nel browser, finisce comunque nel JavaScript pubblico. Non è una chiave segreta (permette solo di *inviare* eventi), ma restare fuori dal repository evita che venga copiato altrove e permette di ruotarlo.
- Permessi minimi nel workflow: `contents: read`; `pages: write` e `id-token: write` solo nel job di deploy.
- Header di sicurezza nginx (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`); Sentry con `sendDefaultPii: false`.

## 4. Pipeline CI — [`.github/workflows/ci-cd.yml`](.github/workflows/ci-cd.yml)

Si attiva a **ogni push su `main`** (e su ogni pull request verso `main`).

| Job | Cosa fa | Fallisce se… |
|---|---|---|
| **Lint e test** | controlla che nessun `.env` sia tracciato → `npm ci` → `npm run lint` (ESLint, `--max-warnings 0`) → `npm test` | c'è un errore o un warning di lint, un test non passa, un `.env` è nel repo |
| **Build del container** | build dell'immagine con Buildx (cache GitHub) → avvia il container → controlla `/health` e che la pagina contenga l'app | il Dockerfile non compila o il container non risponde |

Se il lint non passa la pipeline si ferma con una **✗ rossa visibile** nella scheda *Actions* e sul commit; il deploy non parte.

## 5. Pipeline CD e deploy pubblico

Il job **Deploy su GitHub Pages** dipende dai due job di CI (`needs`) e parte solo su push a `main`: esegue la build di produzione con i secrets, carica `dist/` come artefatto e lo pubblica con `actions/deploy-pages`. Nessun intervento manuale: **push su `main` → CI verde → sito aggiornato in circa un minuto**.

Impostazione una tantum: *Settings → Pages → Build and deployment → Source: **GitHub Actions***.

## 6. Monitoraggio

### Error tracking — Sentry
1. Su sentry.io crea un progetto **React** (piano gratuito) e copia il **DSN**.
2. Aggiungilo come secret `VITE_SENTRY_DSN` (e in `.env` per le prove in locale).
3. Dopo il deploy apri il sito → **Diagnostica** (`/#/diagnostica`) → **Simula un errore**: la pagina mostra l'*ID evento* e l'errore compare in Sentry → *Issues* con ambiente `production`, la versione (SHA del commit) e lo stack trace.

Gli errori **non gestiti** durante il rendering sono catturati da `Sentry.ErrorBoundary` (l'utente vede un messaggio, non una pagina bianca) e inviati automaticamente.

### Uptime — UptimeRobot
Crea un monitor **HTTP(s)** su `https://viangi23.github.io/progetto-devops-calma/` con intervallo 5 minuti e contatto email.

### Come interpretare gli alert
| Segnale | Significato | Cosa faccio |
|---|---|---|
| UptimeRobot: **Down** | il sito non risponde (o risponde con errore) da almeno 2 controlli | guardo la scheda *Actions* (ultimo deploy fallito?) e lo stato di GitHub Pages; faccio rollback rieseguendo l'ultima run verde |
| UptimeRobot: **Up** (dopo un Down) | il sito è tornato raggiungibile; l'email indica la durata dell'interruzione | controllo che sia stato un evento isolato |
| Sentry: **nuova issue** | un errore mai visto prima in produzione | apro l'issue: stack trace, browser, versione del commit; riproduco, correggo e rilascio con un push |
| Sentry: **regressione** | un errore già risolto è tornato | verifico il commit indicato in *release* |
| Sentry: molti eventi/utente | errore diffuso, non isolato | priorità alta: rollback e poi correzione |
| Evento "Errore di prova generato dalla pagina Diagnostica" | è il mio test, non un problema reale | lo marco come risolto |

## Cosa serve fare a mano (una sola volta)
1. Creare il repository GitHub `progetto-devops-calma` e fare il primo push (`git remote add origin …`, `git push -u origin main`).
2. *Settings → Pages → Source: GitHub Actions*.
3. Creare il progetto Sentry e il secret `VITE_SENTRY_DSN`.
4. Creare il monitor UptimeRobot.
5. Simulare l'errore dalla pagina Diagnostica e fare gli screenshot richiesti dalla consegna.

## Struttura

```
.github/workflows/ci-cd.yml   pipeline CI + CD
Dockerfile · Dockerfile.dev   immagini di produzione e sviluppo
docker-compose.yml            ambienti locali (dev, staging)
docker/nginx.conf             server web dell'immagine di produzione
eslint.config.js              regole di lint
.env.example                  modello delle variabili d'ambiente
src/monitoring.js             integrazione Sentry (attiva solo con il DSN)
src/pages/Diagnostics.jsx     pagina per provare il monitoraggio
src/routes.js                 percorsi delle pagine, usati da rotte, menu e link
src/context/                  MeditationContext (sessioni e preferenze), TimerContext (timer condiviso, sopra le pagine)
src/data/                     testi, suoni e nomi degli stati del timer, descritti come dati
src/utils/storage.js          lettura, controllo e scrittura dei dati nel browser
src/ …                        il resto dell'app React (components, pages, hooks, utils, styles)
tests/                        96 test automatici
```

## Sviluppo

```bash
npm install
npm run dev      # sviluppo
npm run lint     # ESLint
npm test         # test
npm run build    # build di produzione in dist/
```

Lint: sono attive tutte le regole consigliate degli hook di React (`eslint-plugin-react-hooks` v7), comprese quelle che vietano di scrivere un ref durante il render e di chiamare `setState` dentro un effetto. Nessuna regola degli hook è disattivata e un commento `eslint-disable` inutile fa fallire il lint.
