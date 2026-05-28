# Strety n8n Node — API Design Reference

> This document records API facts for use by later build tasks. Keep it updated
> as more is confirmed from the live API or OpenAPI spec.

---

## Base URL

```
https://2.strety.com
```

All endpoints live under `/api/v1/...`.

---

## Authentication

- **Protocol**: OAuth 2.0 Authorization Code flow
- **Authorize endpoint**: `https://2.strety.com/api/v1/oauth/authorize`
- **Token endpoint**: `https://2.strety.com/api/v1/oauth/token`
- **Scopes**: `read write`
- **Token delivery**: Bearer token in `Authorization: Bearer <token>` header
- **Client credentials**: sent in the request **body** (`authentication: 'body'`) — not
  via HTTP Basic auth. (Strety's token endpoint expects `client_id`/`client_secret`
  as form fields.)

### n8n OAuth2 app setup

1. In Strety: My Integrations → My Apps → Create a new OAuth app.
2. Set **Redirect URI** to `https://<n8n-host>/rest/oauth2-credential/callback`.
3. Copy Client ID and Client Secret into n8n's Strety OAuth2 credential.

---

## OpenAPI Spec

The machine-readable spec lives at:

```
GET https://2.strety.com/api/docs/v1/openapi.yaml
```

**AUTH-GATED** — unauthenticated requests receive `302 → /login`. Fetching the spec
requires a valid access token. Retrieve it by:

```
curl -H "Authorization: Bearer <token>" https://2.strety.com/api/docs/v1/openapi.yaml
```

---

## Response Format — JSON:API

All responses follow the [JSON:API](https://jsonapi.org/) specification.

### Resource object shape

```json
{
  "id": "123",
  "type": "todos",
  "attributes": { "title": "...", "due_date": "..." },
  "relationships": {
    "assignee": { "data": { "id": "456", "type": "people" } }
  }
}
```

### Envelope shapes

| Response type | Shape |
|---|---|
| Single resource | `{ "data": { ...resource object } }` |
| List | `{ "data": [ ...resource objects ], "included"?: [...], "meta": {...}, "links": {...} }` |

### List filtering

Use URL-encoded bracket notation:

```
GET /api/v1/todos?filter[completed]=false&filter[assignee_id]=456
```

### Pagination

- Page-based, controlled via `meta` and `links` in the response.
- `links.next` contains the URL for the next page (or `null` when exhausted).
- TODO: implement a `returnAll` pagination helper that follows `links.next`.

---

## ETag on PATCH

Strety requires an optimistic-concurrency check for updates:

1. `GET /api/v1/<resource>/<id>` with `returnFullResponse: true` to capture the
   `etag` response header.
2. Include `If-Match: <etag>` on the subsequent `PATCH` request.
3. If the resource changed between GET and PATCH, the server returns `412
   Precondition Failed` — handle by re-fetching and retrying.

---

## Rate Limits

- **Limit**: 10 requests per 10 seconds per OAuth app.
- **Error**: HTTP `429 Too Many Requests` with `Retry-After: <seconds>` header.
- **Strategy**: Exponential backoff respecting `Retry-After`.
- TODO: implement retry wrapper in `shared/transport.ts`.

---

## Resource → Endpoint Map

Unless noted, each resource supports full CRUD:
- `GET /api/v1/<resource>` — list (filterable, paginated)
- `GET /api/v1/<resource>/:id` — get one
- `POST /api/v1/<resource>` — create
- `PATCH /api/v1/<resource>/:id` — update (ETag required)
- `DELETE /api/v1/<resource>/:id` — delete

| Resource | Endpoint base | Notes |
|---|---|---|
| Goals | `/goals` | Full CRUD + `POST /goals/:id/backlog` (add to backlog), `DELETE /goals/:id/backlog` (remove from backlog), check-ins: `/goals/:goal_id/check_ins` (full CRUD) |
| Headlines | `/headlines` | Full CRUD |
| Issues | `/issues` | Full CRUD |
| Meetings | `/meetings` | **Read-only**: GET list + GET by ID |
| Messages | `/messages` | Full CRUD |
| Metrics | `/metrics` | Full CRUD + check-ins: `/metrics/:metric_id/check_ins` (full CRUD) |
| People | `/people` | **Read-only**: GET list + GET by ID. Use for `assignee_id` loadOptions. |
| Playbooks | `/playbooks` | Full CRUD + folders: `/playbooks/folders` (full CRUD) |
| Projects | `/projects` | **Read-only**: GET list + GET by ID |
| Teams | `/teams` | **Read-only**: GET list + GET by ID |
| Todos | `/todos` | Full CRUD — see field details below |

### Todo field details

| Field | Type | Notes |
|---|---|---|
| `title` | string | **Required** on create |
| `description` | string | Optional |
| `assignee_id` | relationship | References a `people` record; use loadOptions from `/people` |
| `due_date` | string (ISO 8601) | Optional |
| `priority` | string/number | Optional |
| `completed_at` | string (ISO 8601) / null | Set to complete; clear (null) to uncomplete |

---

## Open Questions

> Confirm these via the gated OpenAPI spec (requires a user access token) or live testing.

1. **Write body format**: Are `POST`/`PATCH` bodies JSON:API-wrapped
   (`{ "data": { "type": "todos", "attributes": {...}, "relationships": {...} } }`)
   or flat JSON? Most JSON:API servers require the wrapped format — likely true here
   but not yet confirmed.

2. **Exact field schemas**: Which attributes are required vs optional for each resource
   on create vs update? The OpenAPI spec will have the authoritative answer.

3. **Relationship format**: Does `assignee_id` go in `attributes` or `relationships`?
   JSON:API convention is `relationships`, but some implementations flatten IDs into
   attributes.

4. **Filter operators**: Are range/comparison filters supported (e.g.,
   `filter[due_date][lt]=2024-12-31`)?

5. **Token expiry / refresh**: Does Strety issue refresh tokens? What is the access
   token TTL?
