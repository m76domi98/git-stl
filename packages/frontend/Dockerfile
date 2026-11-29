# Build context is the repo root (see docker-compose.yml) so the lockfile is used.
FROM node:22-alpine AS base
RUN npm install -g pnpm@11.9.0
WORKDIR /repo
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.base.json ./
COPY packages/frontend/package.json packages/frontend/
RUN pnpm install --frozen-lockfile --filter frontend
COPY packages/frontend packages/frontend
WORKDIR /repo/packages/frontend

FROM base AS dev
CMD ["pnpm", "dev"]

FROM base AS build
# dev or github; github needs the private module in src/features/auth.
ARG AUTH_MODE=github
RUN pnpm build

FROM nginx:alpine AS prod
COPY --from=build /repo/packages/frontend/dist /usr/share/nginx/html
EXPOSE 80
