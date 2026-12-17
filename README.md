# searchaggragatorengine-frontend

A management UI for the **reev-engine** search aggregator, implemented from the
`Search Aggregator Portal.dc.html` design concept. Vite + React + TypeScript.

This is a standalone frontend. It lives alongside the engine:

```
nodejs/
├── reev-engine/                     # backend + admin API (src/admin)
└── searchaggragatorengine-frontend/ # this project
```

It talks to the engine's **admin API** (in `reev-engine/src/admin`) over HTTP,
so the two run independently.

It manages four areas, all wired to the engine's real artifacts:

| View | Backed by |
| --- | --- |
| **Saved Items** | the `reevitems` MongoDB collection (falls back to a bundled sample set when Mongo is unreachable) |
| **Plugins** | the YAML manifests under `reev-engine/plugins/*/plugin.yaml` (+ transformer `.mjs` files) — a full Form/YAML builder that reads and writes them |
| **Environment** | the engine's `.env` file |
| **Run Search** | proxies to the engine's `GET /api/search` when it's running, otherwise simulates results per enabled plugin |

## Architecture

```
portal (Vite/React, :5180)  ──/api/*──▶  admin API (Express, :3100)  ──▶  Mongo / plugins/*.yaml / .env / engine
```

The admin API lives in the engine repo at `src/admin/` and boots **without**
RabbitMQ/Redis, so the portal is usable on its own.

## Running

```bash
# 1. start the admin API — from the reev-engine directory (port 3100)
cd ../reev-engine
npm run admin

# 2. start the frontend — from this directory (port 5180)
cd ../searchaggragatorengine-frontend
npm install      # first time only
npm run dev
```

Then open http://localhost:5180.

### Configuration (env vars for the admin API)

| Var | Default | Purpose |
| --- | --- | --- |
| `ADMIN_PORT` | `3100` | port the admin API listens on |
| `PLUGINS_DIR` | `./plugins` | plugin manifest directory |
| `ADMIN_ENV_FILE` | `.env` | env file to read/write |
| `ENGINE_URL` | `http://localhost:3000` | engine base URL for Run Search proxy |
| `ADMIN_MONGO_TIMEOUT_MS` | `3000` | how long to wait for Mongo before using the sample fallback |

The portal proxies `/api` to `ADMIN_TARGET` (default `http://localhost:3100`) —
override for a non-default admin port.

## Note on secrets

This is a **local developer tool**. The Environment view reads real `.env`
values (the UI masks secrets by default but the values are sent to the browser
over localhost). Don't expose the admin API on a public interface.
