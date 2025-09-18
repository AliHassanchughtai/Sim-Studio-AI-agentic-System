# ---------- Build stage ----------
FROM node:20-alpine AS builder
WORKDIR /app

# Copy manifests (lock file optional)
COPY package.json tsconfig.json ./
# If a lockfile exists, use ci; otherwise use install
RUN if [ -f package-lock.json ]; then \
      echo "Using npm ci" && npm ci --no-audit --no-fund; \
    else \
      echo "No lockfile; using npm install" && npm install --no-audit --no-fund; \
    fi

# Copy source and static assets
COPY src ./src
COPY public ./public

# Build TS -> JS (uses devDependencies like typescript)
RUN npm run build

# ---------- Runtime stage ----------
FROM node:20-alpine
WORKDIR /app

# Only production deps in the final image
COPY package.json ./
RUN if [ -f package-lock.json ]; then \
      npm ci --omit=dev --no-audit --no-fund; \
    else \
      npm install --omit=dev --no-audit --no-fund; \
    fi

# Bring compiled code and static files from the builder image
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/public ./public

EXPOSE 8080
CMD ["npm", "start"]
