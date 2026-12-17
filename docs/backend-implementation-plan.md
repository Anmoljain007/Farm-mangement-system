# SmartFarm 360 backend audit and implementation plan

## Audit scope and findings

The current workspace contains a React/Vite client in `client/`, design-system
materials, and repository prompts. It does not contain an Express server,
MongoDB/Mongoose models, API routes, Docker Compose configuration, a backend
`.env.example`, or application setup documentation. The only `package.json` and
lockfile are under `client/`.

The checked-out client differs from the pasted project description: it uses
React 19 and Vite 8, and the available runtime is Node 24.19.0. There is no
declared Node engine range or Node 22 runtime available in this environment.

### Existing application behavior

- `client/src/App.jsx` defines the landing, authentication, and protected
  application routes. Protected route initialization currently calls
  `initializeWorkspace` and `migrateWorkspaceRelations` against browser storage.
- `client/src/lib/storage.js` stores accounts and workspace records in
  `localStorage` under the `smartfarm360:v6` namespace. It partitions workspace
  data by the locally stored account identity, migrates legacy keys, validates
  v2-v7 backup data, and supports multi-key best-effort rollback.
- `client/src/features/AuthPage.jsx` creates browser-only accounts and derives
  PBKDF2 password hashes in the browser when no backend URL is configured.
  When `VITE_API_URL` is configured, it calls `/api/auth/*`; no corresponding
  server exists in this project. Password recovery is deliberately not
  represented as successful server functionality.
- `client/src/lib/api.js` is a small `fetch` wrapper with cookies enabled. It
  does not yet provide versioned routes, structured validation errors,
  cancellation, or API-backed operational records.
- `client/src/features/config.js` supplies seeded local records and field
  definitions. `ModulePage.jsx` implements much of the operational CRUD and
  cross-ledger behavior in one large component. Records use client-generated
  string IDs and duplicate human-readable relationship labels alongside IDs.
- `ModulePage.jsx` includes useful local safeguards for farm/field relationships,
  stock movement history, employee assignments, and some linked finance rows.
  These checks are client-side only. Coupled updates use local multi-key writes;
  they do not provide cross-request transactions, server authorization, or
  idempotency against retries.
- Reports and dashboard values are derived from locally stored records. Weather
  is explicitly labelled as sample data. No live mail, weather, or other
  external-service integration exists.
- The client test suite uses Node's built-in test runner. The existing 33 tests
  pass under the available Node 24 runtime; there are no backend/API integration
  tests yet.

## Proposed architecture

- Add an isolated `backend/` ESM JavaScript application to match the existing
  JavaScript codebase. Keep the frontend structure and custom CSS unchanged
  apart from deliberate API integration.
- Target Node.js 22 LTS, Express, MongoDB, and Mongoose. Pin compatible
  dependencies in the backend lockfile and validate with Node 22 in CI or a
  Node 22 runtime before claiming runtime compatibility.
- Use versioned `/api/v1` routes, Zod request schemas, centralized error
  handling, structured redacted logs, Helmet, configured-origin CORS, and
  rate limits.
- Use opaque, short-lived, revocable server sessions. Persist only a digest of
  each random session token; set the browser cookie HttpOnly, Secure in
  production, and SameSite=Lax. Protect unsafe cookie-authenticated requests
  with an Origin check and a session-bound CSRF token.
- Derive the farmer owner ID exclusively from the authenticated session. Every
  tenant-owned model and service query must scope by that owner. Validate linked
  farm, field, employee, and operational record ownership inside services.
- Store domain relationships as ObjectId references. Keep local IDs only as
  migration keys, not as authoritative relationships. Use unique compound
  indexes for owner-scoped identities and duplicate-prevention constraints.
- Store financial amounts as integer minor currency units plus an ISO currency
  code. Make operational ledgers the source of truth and use transactions plus
  idempotency keys for linked finance/stock operations.
- Prefer archiving farms, fields, and other parents that have history. Reject
  destructive deletion when dependent records exist unless a tested, explicit
  reassignment or archive workflow handles them.
- Configure real password-reset delivery through environment-provided SMTP
  settings. If delivery is unconfigured or unavailable, return an explicit
  operational error rather than claiming that a reset email was sent.
- Keep existing local workspace data intact during rollout. Build a previewable,
  versioned importer that validates a complete backup, maps local IDs to
  database IDs, runs per-farmer in a transaction, and supports dry-run and
  rollback before any UI switches to server persistence.
- Use a MongoDB replica set in Docker Compose because multi-record transaction
  workflows require replica-set transaction support.

## Implementation progress

- **Backend foundation:** complete. Express 5, validated configuration, MongoDB
  lifecycle, security middleware, request IDs, normalized errors, and health
  endpoints are implemented under `backend/`.
- **Authentication:** complete for the API. Registration, login/logout,
  revocable sessions, profile updates, CSRF, password changes, SMTP reset,
  and expiry behavior pass replica-set integration tests.
- **Core farm data:** complete for the first API slice. Owner-scoped CRUD,
  pagination, relationship checks, field/crop activity, irrigation, harvest,
  archival, and minor-unit harvest amounts are implemented and covered by
  integration tests.
- **Frontend API work:** authentication and profile/security flows now use the
  versioned API. Operational records, report calculations, local-data preview
  and import/rollback still use browser storage and are not yet migrated.
- **Remaining:** operations and finance APIs, complete frontend data migration,
  Docker replica-set setup, OpenAPI, deployment/backup guidance, and release
  packaging. Do not treat the application as a complete cloud-backed product
  until these milestones and their gates pass.

## Milestones and quality gates

1. **Audit and plan** — completed by this document. Do not edit away or reseed
   existing local data. Record model/relationship mappings before migrations.
2. **Backend foundation** — implemented in `backend/`: Node 22 ESM package,
   validated environment configuration, MongoDB connection lifecycle, Express
   app/server, request IDs, redacted structured logging, JSON size limits,
   Helmet, allowlisted credentialed CORS, API rate limiting, normalized errors,
   and separate liveness/readiness endpoints. The six foundation tests pass
   on Node 22.24.0, and `npm audit` reports zero vulnerabilities. The API was
   tested without a live MongoDB instance because Docker is unavailable in this
   environment; live database and replica-set transaction verification remains
   a release gate.
3. **Authentication and security — complete** — registration, normalized unique email,
   password hashing, login/logout, session revocation, password change/reset,
   authenticated user profile, CSRF, ownership middleware, and security tests.
    Gate: auth lifecycle and cross-user denial tests pass on Node 22.
4. **Core farm data — complete for the first slice** — schemas and CRUD for
    farms, fields, crops, crop activities, irrigation, and harvest. Gate:
    ownership, relationship, archive, validation, and pagination behavior is
    covered by replica-set integration tests.
5. **Operations** — employee/attendance, tasks/comments/recurrence, inventory
   ledger, purchases, equipment, fuel, and maintenance. Gate: uniqueness,
   recurrence idempotency, stock invariants, safe deletion, and cross-owner
   tests pass.
6. **Finance and reports** — income, expenses, budgets, payments, one-time
   operational reconciliation, and server-calculated reports. Gate: decimal
   conversion, duplicate-prevention, transaction rollback, and report
   calculation tests pass.
7. **Frontend integration — partial** — versioned API client, server session
   restoration, authentication, password recovery, profile, and password
   changes are connected. Operational modules, export/restore APIs, and
   local-data preview/import/rollback remain pending. Gate: existing routes
   remain available; refresh, expiry, retry, and migration behavior are tested.
8. **Release verification** — Node 22 CI, unit/integration/API/security tests,
   frontend lint/build, replica-set Docker setup, OpenAPI documentation,
   deployment and backup guidance, release checklist, final audit, and ZIP
   packaging. A milestone is not complete until its gate passes.

## Initial model mapping

The existing local workspace arrays map to server-owned entities as follows:

| Existing local records | Planned server resources |
| --- | --- |
| `farms`, `fields` | Farm, Field |
| `crops`, `cropActivities` | Crop, CropActivity |
| `irrigation` | IrrigationRecord |
| `harvest`, buyer names, linked income | Harvest, Buyer, Payment, Income |
| `employees`, `attendance` | Employee, Attendance |
| `tasks`, `taskComments` | Task, TaskComment |
| `inventory`, `stockMovements` | InventoryItem, StockMovement, Purchase |
| `equipment`, `equipmentFuel`, `equipmentMaintenance` | Equipment, EquipmentFuel, EquipmentMaintenance |
| `finance`, `budgets` | Expense, Income, Budget |
| `activity` | ActivityLog |
| local account and preference data | User, UserSession, Notification/preferences |

This mapping is a starting point, not permission to discard unrecognised or
legacy fields. The importer must preserve source payloads or report every field
that cannot be mapped before a migration is approved.
