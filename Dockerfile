# syntax=docker/dockerfile:1

FROM node:24-alpine AS base
WORKDIR /app

# Compile the application (needs the development dependencies)
FROM base AS build
COPY package.json package-lock.json ./
RUN npm ci
COPY nest-cli.json tsconfig.json tsconfig.build.json ./
COPY src ./src
RUN npm run build

# Production dependencies only
FROM base AS deps
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

FROM base AS runtime
ENV NODE_ENV=production
COPY package.json ./
COPY --from=deps /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
# Demo photos: seed:prod copies them into the uploads volume
COPY seed-images ./seed-images
# The only directory the application writes to. A new named volume inherits its owner.
RUN mkdir -p uploads/cats && chown -R node:node uploads
USER node
EXPOSE 3000
CMD ["node", "dist/main"]
