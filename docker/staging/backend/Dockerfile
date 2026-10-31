FROM node:26.10.0-alpine3.23
WORKDIR /app
COPY backend/package*.json ./
RUN npm ci --omit=dev
COPY backend/ ./
EXPOSE 3001
CMD ["node", "index.js"]
