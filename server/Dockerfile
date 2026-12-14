
FROM node:22-slim

# Install OpenSSL required by Prisma
RUN apt-get update && apt-get install -y openssl ca-certificates \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Install dependencies
COPY package*.json ./
RUN npm ci

# Copy application files
COPY prisma ./prisma
COPY prisma.config.ts ./
COPY tsconfig.json ./
COPY src ./src

# Generate Prisma Client
RUN DATABASE_URL="postgresql://virallens_user:placeholder@localhost:5432/virallens" npx prisma generate

# Create uploads directory
RUN mkdir -p uploads

EXPOSE 5000

# Apply migrations and start backend
CMD ["sh", "-c", "npx prisma migrate deploy && npm run dev"]
