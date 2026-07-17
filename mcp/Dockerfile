# =========================================================
# Build stage
# =========================================================
FROM node:22-slim AS build

WORKDIR /app

COPY package.json package-lock.json* ./

RUN npm install

COPY tsconfig.json .
COPY src ./src

RUN npm run build


# =========================================================
# Runtime stage
# =========================================================
FROM node:22-slim AS runtime

ENV NODE_ENV=production

WORKDIR /app

# =========================================================
# Install production dependencies
# =========================================================

COPY package.json package-lock.json* ./

RUN npm install --omit=dev \
    && npm cache clean --force

# =========================================================
# Copy compiled app
# =========================================================

COPY --from=build /app/dist ./dist

# =========================================================
# Permissions
# =========================================================

RUN chown -R node:node /app

# =========================================================
# Security: run as non-root user
# The official node image already provides the "node" user.
# =========================================================

USER node

# =========================================================
# Runtime
# =========================================================

EXPOSE 8787

CMD ["node", "dist/index.js"]
