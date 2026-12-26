# syntax=docker/dockerfile:1
# Folio Pro UI image: the production Angular build served by nginx, which also forwards API calls to the backends
# (docker/nginx.conf.template). Used by compose.yaml and k8s/.
FROM node:22-alpine AS build
WORKDIR /build
COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm npm ci --no-audit --no-fund
COPY . .
RUN npx ng build --configuration production,container
# The security policy names the inline scripts of the page just built.
RUN node docker/csp-hashes.mjs dist/folio-pro-ui/browser/index.html docker/nginx.conf.template > nginx.conf.template

FROM nginx:1.30-alpine
# Security fixes of the system packages that are newer than the base image.
RUN apk upgrade --no-cache
# Defaults match the Compose service names and ports; k8s/deployment.yaml overrides them.
ENV PORTFOLIO_API_URL=http://folio-pro-api:8081 \
    MARKET_FEED_URL=http://news-scheduler:8082 \
    ACCOUNTS_API_URL=http://folio-accounts-api:8083 \
    CSP_FRAME_SRC=http://localhost:3000 \
    NGINX_ENTRYPOINT_LOCAL_RESOLVERS=1
COPY --from=build /build/nginx.conf.template /etc/nginx/templates/default.conf.template
COPY --from=build /build/dist/folio-pro-ui/browser /usr/share/nginx/html
# nginx runs as its own user, not root: it writes its settings at the start, and its temporary files, only here.
RUN chown -R nginx:nginx /etc/nginx/conf.d /var/cache/nginx /run
USER 101:101
EXPOSE 8080
HEALTHCHECK --interval=15s --timeout=3s --retries=3 CMD wget -q -O /dev/null http://127.0.0.1:8080/healthz || exit 1
