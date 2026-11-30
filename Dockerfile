FROM oven/bun:1.3 AS deps
WORKDIR /app
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile

# Vite runs on Node, not bun: under bun 1.3 rolldown's worker threads hit an illegal
# instruction inside the bun binary on some virtual CPUs (seen on a QEMU Broadwell VPS).
# bun stays the package manager; both stages are Debian, so native deps match.
FROM node:24-slim AS build
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
ARG PUBLIC_TELEGRAM_BOT_USERNAME=
ENV PUBLIC_API_MOCK=0 \
    PUBLIC_TELEGRAM_BOT_USERNAME=$PUBLIC_TELEGRAM_BOT_USERNAME
RUN node node_modules/vite/bin/vite.js build && rm -f build/mockServiceWorker.js

FROM nginx:1.27-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/build /usr/share/nginx/html
EXPOSE 80
