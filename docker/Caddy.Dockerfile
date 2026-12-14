FROM caddy:2-builder-alpine AS builder
RUN xcaddy build --with github.com/corazawaf/coraza-caddy/v2@v2.7.0

FROM caddy:2-alpine
COPY --from=builder /usr/bin/caddy /usr/bin/caddy
RUN caddy list-modules | grep -q 'http.handlers.waf'

COPY waf-entrypoint.sh /usr/local/bin/waf-entrypoint.sh
ENTRYPOINT ["sh", "/usr/local/bin/waf-entrypoint.sh"]
