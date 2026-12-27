# ---------- Stage 1: build ----------
FROM node:22-alpine AS build
WORKDIR /app

# Prima solo i file delle dipendenze: Docker riusa la cache finché non cambiano
COPY package.json package-lock.json ./
RUN npm ci

COPY . .

# Variabili lette da Vite durante la build (non sono segreti del server: finiscono nel JavaScript pubblico).
# Il DSN di Sentry è pubblico per sua natura, ma lo passiamo comunque dall'esterno e non lo scriviamo nel repo.
ARG VITE_SENTRY_DSN=""
ARG VITE_APP_ENV="production"
ARG VITE_APP_VERSION="docker"
ENV VITE_SENTRY_DSN=$VITE_SENTRY_DSN \
    VITE_APP_ENV=$VITE_APP_ENV \
    VITE_APP_VERSION=$VITE_APP_VERSION

RUN npm run build

# ---------- Stage 2: runtime ----------
FROM nginx:1.30-alpine AS runtime
COPY docker/security-headers.conf /etc/nginx/security-headers.conf
COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html

EXPOSE 80
# start-interval: all'avvio controlla ogni 2 secondi, così "docker compose up --wait" non aspetta 30 secondi
HEALTHCHECK --interval=30s --timeout=3s --retries=3 --start-period=20s --start-interval=2s \
  CMD wget -qO- http://127.0.0.1/health || exit 1
