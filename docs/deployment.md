# EasyCV Deployment Notes

EasyCV runs Next.js, PostgreSQL and one private document worker on a single VPS with Docker Compose behind a TLS reverse proxy. EasyCV has **no AI of its own** and makes no outbound LLM API calls.

---

## 1. Host Requirements

- **Compute:** 2 vCPU / 2 GB RAM minimum (4 GB RAM recommended so Chromium PDF renders and PostgreSQL have headroom).
- **Disk:** 10 GB+ free space (Docker images + Playwright Chromium ~1.2 GB + PostgreSQL data + cached PDFs in `/app/storage`).
- **Docker:** Docker Engine 24+ with BuildKit (`DOCKER_BUILDKIT=1`, default in modern Docker) and Docker Compose v2.

The private worker has a 512 MiB memory limit, one CPU and no database credentials or application authentication secret. It has no published ports and shares only an internal network with the app. Each document runs in a fresh process (128 MiB Node heap); import/PDF deadlines are 15/35 seconds, and failed process groups are terminated. The app admits **one active job, eight queued jobs, two queued jobs per account**, with a 30-second waiting deadline and cancellation. Queue saturation returns 429; missing workers return 503. Run one app replica per VPS with this in-memory queue.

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
| `WORKER_AUTH_SECRET` | Yes | Separate random credential of at least 32 characters; never reuse the auth secret |
| `EASYCV_DEPLOYMENT_MODE` | Yes | `production` on the VPS; explicitly `development` only for local HTTP Docker use |
| `TRUST_PROXY` | Yes | `true` only when a trusted proxy overwrites IP headers and app host ports remain loopback bound |
| `BETTER_AUTH_URL` | Yes | Public HTTPS origin, e.g. `https://cv.example.com` |
| `NEXT_PUBLIC_APP_URL` | Yes | Same public HTTPS origin (`https://cv.example.com`) |
| `EASYCV_STORAGE_DIR` | No | `/app/storage` inside Docker (persisted via `easycv_storage` volume) |
| `REQUIRE_EMAIL_VERIFICATION` | No | Set `"true"` once `EMAIL_WEBHOOK_URL` is configured |
| `EMAIL_FROM` | No | Sender address, e.g. `EasyCV <no-reply@example.com>` |
| `EMAIL_WEBHOOK_URL` | Yes | HTTPS endpoint accepting `{ from, to, subject, text, html }` JSON POSTs; failures/timeouts are reported, never acknowledged as delivery |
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
curl -fsS http://127.0.0.1:3000/api/ready
```

Expected `/api/health` response (`200 OK`):

```json
{"status":"ok","database":"connected","worker":"available","app":"easycv"}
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

    client_max_body_size 6m;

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

- **Content Security Policy & Security Headers:** Middleware issues a fresh script nonce per request; dynamic HTML and framework scripts use that nonce. Production scripts have no `unsafe-inline` allowance. Styles retain inline styling for the shared CV renderer. Self-hosted fonts, anti-framing/nosniff headers and production HSTS remain enabled. Sensitive responses use `no-store`. Browser API writes reject foreign origins; originless REST and bearer MCP clients remain compatible. Internal errors are redacted.
- **Rate Limiting:**
  - `POST /api/auth/*`: 30 requests / min / client IP.
  - `GET` / `POST /api/v1/import`: 20 requests / min / user.
  - PDF export endpoints (`/api/v1/master-cv/pdf`, `/api/versions/*/pdf`, `/api/v1/cover-letters/*/pdf`): 30 requests / min / user.
  - Account export (`/api/v1/account/export`): 10 requests / min / user; account deletion (`/api/v1/account`): 5 requests / min / user.
  - MCP endpoint (`POST /mcp`): 120 requests / min / bearer token hash (configurable via `MCP_RATE_LIMIT_MAX`).
  - MCP authentication: 240 requests / min / trusted IP before database lookup. Invalid tokens do not allocate token buckets. Both limiter maps stop at 10,000 entries.
  - PDF limits share the account bucket between REST and MCP.
- **Upload limits:** Streaming caps before parsing: JSON 5 MiB, multipart 6 MiB, files 5 MiB. DOCX expansion is verified against a 20 MiB total/2,000-entry cap; extracted text is capped at 200,000 characters.
- **Account Portability & Deletion:** Signed-in users can download a full JSON export (excluding passwords, session tokens, and MCP token hashes) or permanently delete their account and cached PDFs from `/settings/account`.
- **Internal Render Routes:** `/render/cv/*` and `/render/cover-letter/*` require a short-lived HMAC-SHA256 signed token derived from `BETTER_AUTH_SECRET` and return `404` for unsigned requests.

---

## 6. Backups & Maintenance

- **Database backups (daily cron):**
  ```bash
  docker compose exec -T postgres pg_dump -U "${POSTGRES_USER:-easycv}" "${POSTGRES_DB:-easycv}" \
    | gzip > "/backups/easycv-$(date +%F).sql.gz"
  ```
- **Cached PDFs (`/app/storage`):** Tenant-scoped derived caches in `easycv_storage`, with a 24-hour retention default and 1 GiB total disk budget. Cleanup runs at startup and daily; publication also enforces the disk budget. Renderer v2 invalidates legacy caches without touching CV documents. Account deletion and cache publication take the same database user-row lock so late worker results cannot leave files behind. Backups are outside cleanup directories. PostgreSQL is the sole source of truth.
- **Restore check:** Periodically test restoring a backup into a staging database and verify `/api/health` and PDF downloads.

## 7. Readiness and local development

`/api/live` checks only the process. `/api/ready` and the compatible `/api/health` check PostgreSQL and the authenticated worker, returning 503 when either is unavailable. Container health uses readiness. Build images without production credentials; the runtime entry point validates configuration before starting Next.js. Verify real email delivery/password recovery before exposing the deployment.

For native development, set the separate worker credential and origins in `.env`, run `npm run worker` in one terminal and `npm run dev` in another. The native worker binds to loopback; Docker gives it an internal network address with no published port. `WORKER_APP_ORIGIN` must match the app's internal render origin exactly. Do not scale app replicas with this in-memory queue.

Docker uses `http://easycv-web.internal:3000` for internal rendering. Keep this alias in sync with the worker origin. The bare hostname `app` triggers Chromium's HTTPS upgrade for the preloaded [`.app` domain](https://www.registry.google/domains/app/) and breaks an HTTP-only internal render connection. Runtime images use supported Node 24 / Debian 13, apply available distro updates and omit unused npm/corepack/yarn tooling. Image scanners can still report distribution advisories without an available fix; retain raw severities and deployment review separately from application dependency results.

E2E runs create/migrate an isolated database ending in `_test` and use `storage/e2e`; `EASYCV_TEST_DATABASE_URL` can override the connection. Production data is excluded. Release verification includes `npm run check`, production build, complete E2E, npm audit and scans of both built images. Base-image advisories, VPS firewall/TLS and external penetration testing require deployment review; passing application tests alone does not certify a public launch.


## 8. Local verification — 2026-12-09

Check PASS (52 files / 183 tests); production build PASS; complete E2E PASS (42/42, zero skipped), including all 144 sample/template checks; final Docker images build PASS; visual smoke 12/12 with zero browser errors/overflow; Docker PDF 200/import 201; real worker and PostgreSQL outages: readiness 503, liveness 200, recovered readiness 200; npm audit zero vulnerabilities.

Both final image archives were scanned with Trivy. Counts below are raw OS package entries, not demonstrated application exploits; no high/critical fix is listed by the scanner for these remaining entries.

| Image | Critical | High | Medium | Low | Node package findings |
|---|---:|---:|---:|---:|---:|
| app-final | 0 | 46 | 53 | 66 | 0 |
| worker-final | 1 | 85 | 184 | 144 | 0 |

Raw JSON reports are in ignored `storage/scans/reports/`. Keep these advisories under deployment review, re-scan current images before launch, and apply future vendor fixes. Application tests passing does not close VPS firewall/TLS, email-delivery or external penetration-test validation. No public production release was performed.

The worker still includes scanner-rated critical **CVE-2026-6653** in libxml2. [Debian classifies it as a minor issue and lists the current Trixie package as vulnerable](https://security-tracker.debian.org/tracker/CVE-2026-6653); no stable-distribution fix was available in this scan. This is not claimed fixed, and exploitability through EasyCV was not demonstrated. Keep public-launch sign-off pending review of this and the other OS advisories.
