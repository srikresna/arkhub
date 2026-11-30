FROM oven/bun:1.3-slim AS builder
WORKDIR /app

COPY package.json bun.lock* tsconfig.base.json ./
COPY packages/shared/package.json packages/shared/
COPY packages/db/package.json packages/db/
COPY apps/api/package.json apps/api/
COPY apps/bot/package.json apps/bot/
COPY apps/web/package.json apps/web/
COPY apps/terminal/package.json apps/terminal/

RUN bun install

COPY packages/shared packages/shared
COPY apps/terminal apps/terminal

RUN bun --filter @phark/terminal build

FROM nginx:1.27-alpine
COPY apps/terminal/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /app/apps/terminal/dist /usr/share/nginx/html
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
