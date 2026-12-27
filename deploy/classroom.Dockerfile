# Original classroom packaging, not a replacement front end.
FROM node:22-bookworm-slim AS build
WORKDIR /source
COPY . .
RUN node local/prepare-classroom.cjs /classroom
WORKDIR /classroom
RUN npm ci --legacy-peer-deps --ignore-scripts --no-audit --no-fund
ENV LOCAL_MODE=true LOCAL_API_URL=http://127.0.0.1:8083 basePath=/app assetPrefix=/app distDir=.next-classroom NEXT_TELEMETRY_DISABLED=1 NODE_ENV=production
RUN node node_modules/next/dist/bin/next build next --webpack

FROM node:22-bookworm-slim AS production
WORKDIR /classroom
ENV NODE_ENV=production LOCAL_MODE=true LOCAL_API_URL=http://127.0.0.1:8083 basePath=/app assetPrefix=/app distDir=.next-classroom NEXT_TELEMETRY_DISABLED=1 PORT=8080 FJCJ_DATA_DIR=/data
COPY --from=build /classroom /classroom
RUN mkdir -p /data
EXPOSE 8080
# Persist /data and the separate MariaDB service volume; never expose port 8083.
HEALTHCHECK --interval=30s --timeout=5s --start-period=150s --retries=3 CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||8080)+'/app/local-api/health').then(r=>{if(!r.ok)process.exit(1)}).catch(()=>process.exit(1))"
CMD ["node","local/cloud-start.cjs"]
