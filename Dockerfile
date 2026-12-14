# OCI-Image für server2 (verspielte Oberfläche aus src/frontend-witzig)
#
# Bauen:    docker build -t spanish-learning-app:server2 .
# Starten:  docker run -p 3001:3001 -v spanisch-daten:/data spanish-learning-app:server2
#
# Der Lernfortschritt (fortschritt.json) liegt in /data – als Volume einhängen,
# sonst ist er nach dem Löschen des Containers weg.

# --- Stufe 1: nur die Produktions-Abhängigkeiten installieren ---
FROM node:24-alpine AS abhaengigkeiten
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

# --- Stufe 2: schlankes Laufzeit-Image ---
FROM node:24-alpine
ENV NODE_ENV=production \
    PORT=3001 \
    DATEN_ORDNER=/data

WORKDIR /app
COPY --from=abhaengigkeiten /app/node_modules ./node_modules
COPY package.json ./
# Nur was server2 braucht: Backend-Module und die witzige Oberfläche
COPY src/backend/server2.js src/backend/speicher.js src/backend/lernlogik.js src/backend/konto.js \
     src/backend/woerter.js src/backend/woerter-extra.js ./src/backend/
COPY src/frontend-witzig ./src/frontend-witzig

# Datenordner anlegen und dem unprivilegierten Benutzer „node“ geben
RUN mkdir -p /data && chown node:node /data
VOLUME ["/data"]

# Als Zahl statt „node“: Kubernetes kann so mit runAsNonRoot prüfen, dass es nicht root ist
USER 1000
EXPOSE 3001

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -qO- "http://127.0.0.1:${PORT}/" > /dev/null || exit 1

CMD ["node", "src/backend/server2.js"]
