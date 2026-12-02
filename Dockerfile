FROM node:20-alpine

WORKDIR /app

# Install production dependencies first for better Docker layer caching
COPY package*.json ./
RUN npm ci --omit=dev

# Copy application source and run the build script
COPY src ./src
COPY public ./public
COPY scripts ./scripts
RUN npm run build

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -qO- http://localhost:3000/health || exit 1

CMD ["npm", "start"]
