# STech CRM Backend

Node.js + Express + TypeScript API for the STech CRM & storefront portal. Uses Supabase for authentication and Postgres storage.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | start the API with tsx watch on `PORT` (default 4000) |
| `npm run build` | compile TypeScript to `dist/` |
| `npm start` | run the compiled server |
| `npm run typecheck` | TypeScript check without emit |
| `npm test` | Vitest unit and route tests |
| `npm run db:migrate` | apply `supabase/migrations/*.sql` through `DATABASE_URL` |
| `npm run db:seed` | insert the demo dataset and create the admin + demo role accounts |
| `npm run db:setup` | migrate then seed |

## Layout

```
src/
├── app.ts                  Express app (helmet, CORS, JSON, routes, error handler)
├── index.ts                HTTP server entry with graceful shutdown
├── config/env.ts           Zod-validated environment
├── lib/
│   ├── http.ts             ApiError, asyncHandler, input parsing helpers
│   ├── supabase.ts         service-role client, token verification, DB error mapping
│   └── mappers.ts          snake_case rows → camelCase API payloads
├── middleware/
│   ├── auth.ts             requireAuth (JWT → profile), requireRole
│   └── error.ts            JSON 404 + error handler
├── modules/                one router per resource
├── services/
│   ├── demoData.ts         seed dataset
│   └── seed.ts             wipe + seed helpers
└── tests/                  Vitest suites
supabase/migrations/        SQL schema, functions and RLS
scripts/                    migrate.mjs and seed.ts
```

## Security model

- Every `/api/*` route except `/api/health` runs `requireAuth`, which verifies the Supabase access token, loads the caller's profile and rejects disabled accounts.
- `requireRole(...)` enforces the permission matrix per route; clients additionally get row-scoped queries (own orders only, own name/phone forced on order creation).
- Database mutations that span tables go through `security definer` functions whose `EXECUTE` is granted to `service_role` only.
- RLS is enabled on every table as a second layer, so even a direct anon-key query could not read another role's data.

## Error format

```json
{ "error": "Human readable message", "details": null }
```

Common statuses: `400` malformed input, `401` missing/expired token, `403` role or disabled account, `404` missing record, `409` duplicate, `422` validation or business rule failure (e.g. insufficient stock), `500` unexpected.
