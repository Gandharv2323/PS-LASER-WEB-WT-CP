# Next.js website (standalone output).
#   docker build -t pslaser/web --build-arg SITE_URL=https://pslaser.online frontend
#
# SITE_URL is a BUILD argument because static pages bake the canonical URLs / sitemap in at build time.
# It must ALSO be set (same value) as a runtime env var, together with NODE_API_URL, INTERNAL_API_KEY and
# TRUSTED_PROXY_HOPS: the server refuses to start in production without them (see frontend/.env.example).

# ---- 1) dependencies (cached until package*.json changes) ----
FROM node:24-slim AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

# ---- 2) build ----
FROM node:24-slim AS build
WORKDIR /app
ARG SITE_URL
RUN test -n "$SITE_URL" || { echo "ERROR: pass --build-arg SITE_URL=https://your-domain (static pages bake it in)"; exit 1; }
ENV SITE_URL=$SITE_URL NEXT_TELEMETRY_DISABLED=1
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build

# ---- 3) runtime: only the traced standalone server + static assets, non-root ----
FROM node:24-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000 HOSTNAME=0.0.0.0
COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static
COPY --from=build --chown=node:node /app/public ./public
USER node
EXPOSE 3000
# Liveness only (/api/health touches no dependency). Node 24 has fetch built in: no curl needed in the image.
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+process.env.PORT+'/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "server.js"]
