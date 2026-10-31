FROM node:26.10.0-alpine3.23
WORKDIR /app
COPY --chown=node:node backend/package*.json ./
RUN npm ci --omit=dev
COPY --chown=node:node backend/ ./
USER node
EXPOSE 3001
CMD ["node", "index.js"]
