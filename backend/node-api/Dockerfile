# Node/Express enquiry + upload API. The build context is backend/ (it also needs db/migrations):
#   docker build -f backend/node-api/Dockerfile -t pslaser/node-api backend
#
# Required runtime env in production (the process refuses to start without them): see backend/node-api/.env.example.
#   Logs go to stdout/stderr as JSON (LOG_LEVEL).
#   Uploads: STORAGE_DRIVER=s3 (any S3-compatible bucket) keeps the container stateless; the default
#   local driver writes to /app/storage/uploads, so mount a persistent volume there and run ONE instance.
#   Run migrations before/with each release:  docker run --rm --env-file ... pslaser/node-api node scripts/migrate.js up
FROM node:24-slim
WORKDIR /app
ENV NODE_ENV=production MIGRATIONS_DIR=/app/migrations
COPY node-api/package.json node-api/package-lock.json ./
RUN npm ci --omit=dev
COPY node-api/src/ src/
COPY node-api/public/ public/
COPY node-api/scripts/migrate.js scripts/migrate.js
COPY db/migrations/ migrations/
RUN mkdir -p storage/uploads && chown -R node:node /app/storage
USER node
EXPOSE 4000
# Liveness (/healthz touches no dependency, so a database outage does not restart a healthy process).
HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||4000)+'/healthz').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "src/server.js"]
