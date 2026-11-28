FROM node:24.22.2-bookworm-slim@sha256:c86ecead9e55a5210ac1727de38a4ca840bf03dcaf34dc9749addbf383b1920c
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts && npm cache clean --force
COPY --chown=node:node src ./src
ARG BUILD_SHA=local
ARG APP_PHASE=infraestructura
ENV NODE_ENV=production HOST=0.0.0.0 PORT=3000 BUILD_SHA=$BUILD_SHA APP_PHASE=$APP_PHASE
LABEL org.opencontainers.image.revision=$BUILD_SHA ug.gcs.phase=$APP_PHASE
USER node
EXPOSE 3000
CMD ["node", "src/server.js"]
