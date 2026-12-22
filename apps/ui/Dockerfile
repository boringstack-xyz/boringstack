FROM oven/bun:1.5.0-alpine@sha256:7e147893b5d516a55e86dddb9e2613c9ff255533f43d88ae870f5fc86e897645

WORKDIR /app

COPY package.json bun.lock* ./

RUN bun install --frozen-lockfile

COPY . .

EXPOSE 7331

# nosemgrep: dockerfile.security.missing-user.missing-user
CMD ["bun", "--no-install", "./node_modules/.bin/vite"]
