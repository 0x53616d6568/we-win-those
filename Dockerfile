# Athar — one image for the web application and its maintenance scripts (migrations, seed, import).

# ---- 1. dependencies (cached while package-lock.json does not change) ----
FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
# package-lock.json is written by npm 11 (lockfileVersion 3 with optional peer entries that npm 10,
# bundled with node:22, rejects). npm ci runs inside the image so the Linux builds of native modules
# (sharp) are fetched.
RUN npm install -g npm@11.11.0 --no-audit --no-fund \
 && npm ci --no-audit --no-fund

# ---- 2. build ----
FROM node:22-alpine AS build
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# The map tile address is compiled into the pages and into the Content-Security-Policy.
# Empty = the default (OpenStreetMap). No database and no secret is needed to build.
ARG NEXT_PUBLIC_TILE_URL=""
RUN if [ -z "$NEXT_PUBLIC_TILE_URL" ]; then unset NEXT_PUBLIC_TILE_URL; fi; npm run build

# ---- 3. runtime ----
FROM node:22-alpine AS runtime
RUN apk add --no-cache ffmpeg
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0 \
    UPLOAD_DIR=/data/uploads
# unprivileged user; it owns the application directory (Next.js cache) and the uploads volume
RUN addgroup -S athar && adduser -S -G athar athar \
 && mkdir -p /data/uploads && chown -R athar:athar /data
# node_modules and the sources stay in the image: the migration, seed and import scripts run with tsx
COPY --from=build --chown=athar:athar /app ./
USER athar
VOLUME ["/data/uploads"]
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=90s --retries=5 \
  CMD wget -qO- http://127.0.0.1:3000/api/health >/dev/null || exit 1
ENTRYPOINT ["npm", "run", "--silent", "start"]
