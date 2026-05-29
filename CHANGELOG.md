# Changelog

All notable changes to `n8n-nodes-strety` will be documented here.

## 0.1.1 — 2026-05-29

- Use the official Strety brand logo as the node icon.

## 0.1.0 — 2026-05-29

Initial release.

### Added

- **Strety node** (`usableAsTool: true`) — connects n8n to the Strety EOS/Traction platform via its JSON:API (`https://2.strety.com/api/v1`).
- **12 resources**: Todo, Goal (Rock), Headline, Issue, Meeting (read), Message, Metric, Person (read), Playbook, Playbook Folder, Project (read), Team (read).
- **Generic CRUD operations** (Get Many / Get / Create / Update / Delete) driven by a shared JSON:API engine; read-only resources expose Get Many / Get only.
- **Goal (Rock) special operations**: Backlog, Unbacklog, and a full check-in sub-resource (List / Get / Create / Update / Delete Check-In).
- **Metric special operations**: full check-in sub-resource (List / Get / Create / Update / Delete Check-In).
- **Automatic ETag handling** on all Update and Update Check-In operations — the node fetches the current `ETag` via a prior `GET` and sends it as `If-Match` without requiring user input.
- **Pagination**: Return All (auto-paginate) and Limit options on all list operations, including check-in sub-lists.
- **Filter support**: resource-specific filter parameters sent as JSON:API `filter[x]` query params.
- **Include support**: request related resources inline (e.g. `assignee`, `team`, `owner`).
- **429 backoff-and-retry** built into the transport layer.
- **OAuth2 credential** (`stretyOAuth2Api`) — authorization-code flow; user registers a Strety OAuth app, sets n8n's redirect URI, enables `read` + `write` scopes, and pastes Client ID/Secret into n8n.
- **189 unit tests** across 12 test suites (engine, registry, special handlers, transport).

### Notes

- Non-Todo field schemas and write-body wrapping were built from the public Strety endpoint map. Named fields (Title, Description, Owner, Team, etc.) are provided for each resource; use the **"Fields (JSON)"** passthrough input for any attribute not covered. Exact schemas will be tightened once validated against a live account.
