FROM node:24-slim AS base
WORKDIR /app

# Install backend dependencies
COPY package*.json ./
RUN npm install --omit=dev

# Install and build frontend
COPY client/package*.json ./client/
RUN npm --prefix client install
COPY client ./client
RUN npm --prefix client run build

# Copy server source
COPY server ./server

# Ensure persistent directory exists for optional SQLite fallback
RUN mkdir -p /app/data

ENV NODE_ENV=production
ENV PORT=4000
EXPOSE 4000

CMD ["node", "server/index.js"]
