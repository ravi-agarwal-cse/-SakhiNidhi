# Production Dockerfile for SakhiNidhi Standalone Backend
FROM node:20-alpine AS runner

WORKDIR /app

# Install dependencies
COPY package.json ./
RUN npm install --omit=dev

# Copy application source
COPY server.js ./

# Set environment
ENV NODE_ENV=production
ENV PORT=5000

EXPOSE 5000

# Run server
CMD ["node", "server.js"]

