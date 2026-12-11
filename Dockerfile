# syntax=docker/dockerfile:1

# ---- Stage 1: install every dependency and build the React client ----
FROM node:24-alpine AS build
WORKDIR /app

# Copy only the manifests first, so the npm ci layer is cached until dependencies change.
COPY package.json package-lock.json ./
COPY shared/package.json shared/
COPY server/package.json server/
COPY client/package.json client/
RUN npm ci --ignore-scripts

COPY shared shared
COPY client client
RUN npm run build -w client

# ---- Stage 2: a small production image with only what the server needs ----
FROM node:24-alpine AS runtime
ENV NODE_ENV=production
WORKDIR /app

COPY package.json package-lock.json ./
COPY shared/package.json shared/
COPY server/package.json server/
COPY client/package.json client/
RUN npm ci --omit=dev --ignore-scripts -w server -w shared && npm cache clean --force

COPY shared/src shared/src
COPY server/src server/src
COPY --from=build /app/client/dist client/dist

# Reported by /healthz so a pipeline can confirm which commit is live. Left empty when no
# build arg is passed: on Render the app then reports RENDER_GIT_COMMIT instead.
ARG GIT_COMMIT=""
ENV GIT_COMMIT=$GIT_COMMIT

# Never run as root inside the container.
USER node
EXPOSE 4000
HEALTHCHECK --interval=30s --timeout=3s --start-period=15s \
  CMD wget -qO- http://127.0.0.1:4000/healthz || exit 1

CMD ["node", "server/src/server.js"]
