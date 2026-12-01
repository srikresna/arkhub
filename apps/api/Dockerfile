FROM oven/bun:1.3-slim AS base
WORKDIR /app

RUN apt-get update && apt-get install -y --no-install-recommends fontconfig fonts-dejavu-core && rm -rf /var/lib/apt/lists/*

COPY package.json bun.lock* tsconfig.base.json ./
COPY packages/shared/package.json packages/shared/
COPY packages/db/package.json packages/db/
COPY apps/api/package.json apps/api/
COPY apps/bot/package.json apps/bot/
COPY apps/web/package.json apps/web/
COPY apps/terminal/package.json apps/terminal/

RUN bun install

COPY packages/shared packages/shared
COPY packages/db packages/db
COPY apps/api apps/api

EXPOSE 3001
CMD ["bun", "run", "apps/api/src/index.ts"]
