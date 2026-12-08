# EasyCV Deployment Notes

EasyCV is a self-hosted Next.js + PostgreSQL + headless Chromium monolith designed to run on a single VPS with Docker Compose behind a TLS reverse proxy. EasyCV has **no AI of its own** and makes no outbound LLM API calls.

---

## 1. Host Requirements

- **Compute:** 2 vCPU / 2 GB RAM minimum (4 GB RAM recommended so Chromium PDF renders and PostgreSQL have headroom).
- **Disk:** 10 GB+ free space (Docker images + Playwright Chromium ~1.2 GB + PostgreSQL data + cached PDFs in `/app/storage`).
- **Docker:** Docker Engine 24+ with BuildKit (`DOCKER_BUILDKIT=1`, default in modern Docker) and Docker Compose v2.

The `app` service sets `init: true` (for reaping Chromium child processes cleanly) and `shm_size: "256mb"` (Chromium stability in containers). PDF rendering enforces an internal concurrency limit of **2 concurrent Chromium renders**.

---

## 2. Environment Configuration

Copy `.env.example` to `.env` on the server and set production values:

```bash
cp .env.example .env
openssl rand -hex 32   # paste into BETTER_AUTH_SECRET
```

| Variable | Required | Production Guidance |
| --- | --- | --- |
| `POSTGRES_USER` / `POSTGRES_PASSWORD` / `POSTGRES_DB` | Yes | Strong random password for PostgreSQL |
| `BETTER_AUTH_SECRET` | Yes | At least 32 random chars (`openssl rand -hex 32`) |
| `BETTER_AUTH_URL` | Yes | Public HTTPS origin, e.g. `https://cv.example.com` |
| `NEXT_PUBLIC_APP_URL` | Yes | Same public HTTPS origin (`https://cv.example.com`) |
| `EASYCV_STORAGE_DIR` | No | `/app/storage` inside Docker (persisted via `easycv_storage` volume) |
| `REQUIRE_EMAIL_VERIFICATION` | No | Set `"true"` once `EMAIL_WEBHOOK_URL` is configured |
| `EMAIL_FROM` | No | Sender address, e.g. `EasyCV <no-reply@example.com>` |
| `EMAIL_WEBHOOK_URL` | No | HTTPS endpoint accepting `{ from, to, subject, text, html }` JSON POSTs to relay verification & password-reset emails |
| `MCP_RATE_LIMIT_MAX` | No | Requests per minute per MCP token (default `120`) |

> **Security note:** Never expose PostgreSQL port `5432` publicly in production. Bind `POSTGRES_PORT` to `127.0.0.1:5432` or remove the `ports:` entry on the `postgres` service.

---

## 3. Build, Migrate, and Start

```bash
# 1. Build the production image (includes self-hosted fonts + Playwright Chromium)
docker compose build

# 2. Start PostgreSQL and the Next.js app
docker compose up -d

# 3. Apply Drizzle database migrations inside the running container
docker compose exec app node scripts/migrate.mjs

# 4. Verify health
curl -fsS http://127.0.0.1:3000/api/health
```

Expected `/api/health` response (`200 OK`):

```json
{"status":"ok","database":"connected","timestamp":"..."}
```

On subsequent upgrades:

```bash
git pull
docker compose build
docker compose up -d
docker compose exec app node scripts/migrate.mjs
```

---

## 4. Reverse Proxy & TLS (Caddy / Nginx)

Terminate TLS at Caddy or Nginx in front of `127.0.0.1:3000`. Two requirements matter:

1. Bind app/PostgreSQL host ports to loopback. Set `TRUST_PROXY=true` only behind your own proxy, which must **overwrite** incoming IP headers. The app reads only a validated `X-Real-IP`; never append untrusted forwarded values. Set `EASYCV_DEPLOYMENT_MODE=production`, strong database/authentication secrets, HTTPS public origins and an HTTPS email relay. Production startup rejects unsafe/missing configuration; image builds need no deployment secrets. For local Docker use explicitly set `EASYCV_DEPLOYMENT_MODE=development`.
2. **Disable proxy response buffering on `/mcp`** so MCP Streamable HTTP / SSE responses flush immediately.

### Caddy example (`Caddyfile`)

```caddyfile
cv.example.com {
    reverse_proxy 127.0.0.1:3000 {
        header_up X-Real-IP {remote_host}
        header_up X-Forwarded-For {remote_host}
        flush_interval -1
    }
}
```

### Nginx example

```nginx
server {
    listen 443 ssl http2;
    server_name cv.example.com;

    client_max_body_size 15m;

    location /mcp {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $remote_addr;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_buffering off;
        proxy_cache off;
        proxy_read_timeout 300s;
    }

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $remote_addr;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

---

## 5. Security & Hardening Defaults

- **Content Security Policy & Security Headers:** Served on all routes via `next.config.ts` (`default-src 'self'`, `font-src 'self'` using bundled `@fontsource/*` fonts, `frame-ancestors 'none'`, `object-src 'none'`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, and `Strict-Transport-Security` in production).
- **Rate Limiting:**
  - `POST /api/auth/*`: 30 requests / min / client IP.
  - `GET` / `POST /api/v1/import`: 20 requests / min / user.
  - PDF export endpoints (`/api/v1/master-cv/pdf`, `/api/versions/*/pdf`, `/api/v1/cover-letters/*/pdf`): 30 requests / min / user.
  - Account export (`/api/v1/account/export`): 10 requests / min / user; account deletion (`/api/v1/account`): 5 requests / min / user.
  - MCP endpoint (`POST /mcp`): 120 requests / min / bearer token hash (configurable via `MCP_RATE_LIMIT_MAX`).
- **Account Portability & Deletion:** Signed-in users can download a full JSON export (excluding passwords, session tokens, and MCP token hashes) or permanently delete their account and cached PDFs from `/settings/account`.
- **Internal Render Routes:** `/render/cv/*` and `/render/cover-letter/*` require a short-lived HMAC-SHA256 signed token derived from `BETTER_AUTH_SECRET` and return `404` for unsigned requests.

---

## 6. Backups & Maintenance

- **Database backups (daily cron):**
  ```bash
  docker compose exec -T postgres pg_dump -U "${POSTGRES_USER:-easycv}" "${POSTGRES_DB:-easycv}" \
    | gzip > "/backups/easycv-$(date +%F).sql.gz"
  ```
- **Cached PDFs (`/app/storage`):** Stored in the `easycv_storage` Docker volume. These are content-addressed caches that regenerate automatically from PostgreSQL data if cleared, so PostgreSQL is the sole source of truth.
- **Restore check:** Periodically test restoring a backup into a staging database and verify `/api/health` and PDF downloads.
