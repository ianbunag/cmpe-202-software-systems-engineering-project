FROM node:26.10.0-alpine3.23
WORKDIR /app
COPY --chown=node:node backend/package*.json ./
RUN npm ci --omit=dev
COPY --chown=node:node backend/ ./
ARG COMMIT_SHA=development
ARG BUILD_TIME=unknown
ENV COMMIT_SHA=$COMMIT_SHA
ENV BUILD_TIME=$BUILD_TIME
USER node
EXPOSE 3001
CMD ["node", "index.js"]
