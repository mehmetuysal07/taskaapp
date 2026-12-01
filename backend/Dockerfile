FROM node:22-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends openssl sqlite3 && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package.json package-lock.json ./
COPY backend/package.json backend/
COPY frontend/package.json frontend/
RUN npm ci -w backend
COPY backend/prisma backend/prisma
COPY backend/setup.cjs backend/backup.cjs backend/tsconfig.json backend/
COPY backend/src backend/src
WORKDIR /app/backend
RUN npm exec prisma generate && npm run build
ENV HOST=0.0.0.0
EXPOSE 3001
CMD ["sh", "-c", "npm run setup && npm start"]
