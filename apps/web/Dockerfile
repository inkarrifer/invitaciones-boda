# syntax=docker/dockerfile:1

FROM node:22-slim AS builder
WORKDIR /app

ARG VITE_API_URL=
ARG VITE_SHOW_THEME_SWITCHER=false
ENV VITE_API_URL=$VITE_API_URL
ENV VITE_SHOW_THEME_SWITCHER=$VITE_SHOW_THEME_SWITCHER

RUN npm install -g pnpm@12

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.base.json ./
COPY apps/api/package.json ./apps/api/package.json
COPY apps/web/package.json ./apps/web/package.json

RUN pnpm install --frozen-lockfile

COPY apps/web ./apps/web

RUN pnpm --filter @invitaciones-boda/web build

FROM nginx:1.27-alpine AS runner

COPY apps/web/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /app/apps/web/dist /usr/share/nginx/html

EXPOSE 80

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -qO- http://127.0.0.1:80/ || exit 1

CMD ["nginx", "-g", "daemon off;"]
