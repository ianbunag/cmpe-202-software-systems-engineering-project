FROM node:26.10.0-alpine3.23 AS build
WORKDIR /app
COPY frontend/package*.json ./
RUN npm ci
COPY frontend/ ./
ARG COMMIT_SHA=development
ARG BUILD_TIME=unknown
RUN echo "{\"service\":\"frontend\",\"version\":\"1.0.0\",\"commitSha\":\"${COMMIT_SHA}\",\"buildTime\":\"${BUILD_TIME}\"}" > public/version.json
RUN npm run build

FROM nginx:alpine
COPY --from=build /app/dist /usr/share/nginx/html
COPY docker/staging/frontend/nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
