# ops/web.Dockerfile
FROM node:20 as build
WORKDIR /app
COPY web/package.json web/package-lock.json ./
RUN npm ci
COPY web/ .
RUN npm run build

FROM nginx:1.25-alpine
COPY ops/nginx.conf /etc/nginx/nginx.conf
COPY --from=build /app/dist /var/www/web
