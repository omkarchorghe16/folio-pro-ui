# syntax=docker/dockerfile:1
# Folio Pro UI image: the production Angular build served by nginx, which also forwards API calls to the backends
# (docker/nginx.conf.template). Used by compose.yaml and k8s/.
FROM node:22-alpine AS build
WORKDIR /build
COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm npm ci --no-audit --no-fund
COPY . .
RUN npx ng build --configuration production,container

FROM nginx:1.27-alpine
# Defaults match the Compose service names and ports; k8s/deployment.yaml overrides them.
ENV PORTFOLIO_API_URL=http://folio-pro-api:8081 \
    MARKET_FEED_URL=http://news-scheduler:8082 \
    ACCOUNTS_API_URL=http://folio-accounts-api:8083 \
    NGINX_ENTRYPOINT_LOCAL_RESOLVERS=1
COPY docker/nginx.conf.template /etc/nginx/templates/default.conf.template
COPY --from=build /build/dist/folio-pro-ui/browser /usr/share/nginx/html
EXPOSE 80
HEALTHCHECK --interval=15s --timeout=3s --retries=3 CMD wget -q -O /dev/null http://127.0.0.1/healthz || exit 1
