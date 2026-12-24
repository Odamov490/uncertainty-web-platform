FROM node:20-alpine
RUN apk add --no-cache openssl libc6-compat
WORKDIR /app

# Copy backend manifest & install dependencies
COPY backend/package*.json ./backend/
WORKDIR /app/backend
RUN npm ci

# Copy Prisma schema & generate client
COPY backend/prisma ./prisma
RUN npx prisma generate

# Copy shared module and backend source
COPY shared /app/shared
COPY backend/tsconfig.json ./tsconfig.json
COPY backend/src ./src

# Build backend (outputs dist/backend/src/index.js and dist/shared/src/*)
RUN npm run build

EXPOSE 4000
CMD ["sh", "-c", "npx prisma migrate deploy && node dist/backend/src/index.js"]
