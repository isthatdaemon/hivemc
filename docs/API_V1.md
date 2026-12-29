# Hive Modded MC — Launcher & Player REST API (`v1`)

All endpoints return a consistent JSON envelope:

```json
{
  "ok": true,
  "data": { ... },
  "meta": {
    "version": "v1",
    "timestamp": "2026-12-29T18:00:00.000Z"
  }
}
```

Errors return `ok: false` with `error.code`, `error.message`, and appropriate HTTP status codes (`400`, `401`, `403`, `404`, `409`, `429`, `500`, `503`).

---

## Endpoints

| Method | Endpoint | Auth | Purpose |
|---|---|---|---|
| `POST` | `/api/v1/auth/login` | Public | Authenticate by Minecraft nickname OR email + password |
| `POST` | `/api/v1/auth/refresh` | Refresh token | Rotate refresh token & issue new 15-min access JWT |
| `POST` | `/api/v1/auth/logout` | Bearer JWT | Revoke active launcher session & linked game sessions |
| `GET` | `/api/v1/auth/me` | Bearer JWT | Return authenticated account & permanent `playerUuid` |
| `GET` | `/api/v1/player/profile` | Bearer JWT | Return profile + gameplay statistics |
| `GET` | `/api/v1/player/skin` | Bearer JWT | Return active skin PNG URL, SHA-256, and `classic`/`slim` model |
| `GET` | `/api/v1/player/cape` | Bearer JWT | Return active cape PNG URL and category |
| `GET` | `/api/v1/player/rank` | Bearer JWT | Return primary rank and all active rank entitlements |
| `POST` | `/api/v1/session/create` | Bearer JWT | Issue a 120-second single-use `joinToken` for a Minecraft server |
| `POST` | `/api/v1/session/verify` | `x-server-key` | Server-side plugin verification (single-use + ban check) |
| `GET` | `/api/v1/launcher/config` | Public | Public launcher config, modpacks, endpoints, and Ed25519 public key |

---

## Example: Authenticate Launcher (`POST /api/v1/auth/login`)

```bash
curl -X POST https://hivemodded.ge/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "identifier": "HoneyMiner",
    "password": "YourStrongPassword123!",
    "deviceName": "Hive Launcher Windows"
  }'
```

Response (`200 OK`):

```json
{
  "ok": true,
  "data": {
    "accessToken": "eyJhbGciOiJFZERTQSIs...",
    "tokenType": "Bearer",
    "expiresIn": 900,
    "refreshToken": "k9p3...opaque...",
    "refreshExpiresAt": "2027-01-12T18:00:00.000Z",
    "player": {
      "id": "uuid",
      "playerUuid": "3f8c2a1b-94d0-37e1-a5c4-0b8e72d91f44",
      "username": "HoneyMiner",
      "emailVerified": true
    }
  },
  "meta": { "version": "v1", "timestamp": "2026-12-29T18:00:00.000Z" }
}
```

## Example: Create & Verify Game Session

1. Launcher calls `POST /api/v1/session/create` with `Authorization: Bearer <accessToken>` and `{ "serverId": "hive-create" }`.
2. Launcher passes the short-lived `joinToken` (valid 120s) to the Minecraft server during handshake.
3. Minecraft server plugin calls `POST /api/v1/session/verify`:

```bash
curl -X POST https://hivemodded.ge/api/v1/session/verify \
  -H "Content-Type: application/json" \
  -H "x-server-key: $SUPABASE_SECRET_KEY" \
  -d '{ "joinToken": "<token>", "serverId": "hive-create" }'
```

The token is single-use: replaying it returns `409 SESSION_ALREADY_USED`. Banned/suspended players return `403 PLAYER_BANNED`.
