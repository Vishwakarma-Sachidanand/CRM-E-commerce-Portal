# STech CRM · Coaching Centre & Storefront Portal

A full-stack CRM and e-commerce workspace for **STech AI Coaching Centre**, built for the front desk, accounts team and clients. React frontend, Node.js API, Supabase (Postgres + Auth + Row Level Security).

```
.
├── frontend/   React 18 + TypeScript + Vite (single-page app)
└── Backend/    Node.js + Express + TypeScript API + Supabase SQL migrations
```

## Architecture

```
Browser (React SPA)
   │  1. Supabase Auth sign-in (email + password)  ──────────────► Supabase Auth
   │  2. fetch /api/* with Bearer access token
   ▼
Node.js API (Express)
   │  verifies JWT ─► loads profile + role ─► enforces role per route
   │  service-role Supabase client (server-only key)
   ▼
Supabase Postgres  ── RLS policies as a second layer of protection
```

- Stock, payments and admission conversion run inside Postgres functions (`api_create_order`, `api_record_payment`, `api_adjust_stock`, `api_convert_enquiry`, `api_set_order_status`) so a sale can never oversell stock and every movement is recorded in `stock_movements` plus the `activities` audit trail.
- The browser never receives the service-role key. Only the anon key ships in the frontend bundle, and it is used purely for authentication.

## Roles

| Role | Dashboard | Enquiries / Students / Courses / Attendance | Fees | Products / Orders / Inventory | Reports / Assistant | Users & Roles | Settings |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **admin** | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | organisation settings |
| **counsellor** | ✔ | ✔ | ✔ | — | ✔ | — | own preferences |
| **accounts** | ✔ | students + enquiries read | ✔ | ✔ | ✔ | — | own preferences |
| **client** | storefront + own orders | — | — | storefront orders only | — | — | own profile |

Clients get the **Storefront**: browse courses, view their enrolled course fee summary, buy study material and raise a callback enquiry. Admin and staff see the **Users & Roles** screen to create accounts, switch roles, disable access or reset passwords.

## First-time setup

### 1. Create the Supabase project

1. Create a project at [supabase.com](https://supabase.com) (the free tier is enough).
2. Open **Project Settings → API** and copy the project URL, `anon` key and `service_role` key.
3. Open **Project Settings → Database → Connection string → URI** and copy the Postgres connection string (replace the password placeholder with your database password).

> Authentication uses **email + password** with public sign-ups disabled — accounts are created by an admin from Users & Roles (and by the seed script). Under **Authentication → Providers → Email**, keep "Enable sign ups" off.

### 2. Configure environment variables

`Backend/.env` (copy from `Backend/.env.example`):

```bash
SUPABASE_URL=https://<project-ref>.supabase.co
SUPABASE_ANON_KEY=<anon-key>
SUPABASE_SERVICE_ROLE_KEY=<service-role-key>
DATABASE_URL=postgresql://postgres.<ref>:<password>@<host>:5432/postgres
PORT=4000
CORS_ORIGINS=http://127.0.0.1:5173,http://localhost:5173
SEED_ADMIN_EMAIL=admin@stechcoaching.in
SEED_ADMIN_PASSWORD=change-this-password
```

`frontend/.env` (copy from `frontend/.env.example`):

```bash
VITE_API_URL=/api
VITE_SUPABASE_URL=https://<project-ref>.supabase.co
VITE_SUPABASE_ANON_KEY=<anon-key>
```

In development the Vite server proxies `/api` to `http://127.0.0.1:4000`, so no CORS is needed. For a production build set `VITE_API_URL` to the deployed API origin and add that origin to `CORS_ORIGINS`.

### 3. Create the schema and seed demo data

```bash
cd Backend
npm install
npm run db:migrate   # applies supabase/migrations/*.sql
npm run db:seed      # demo courses, students, fees, products, orders + accounts
```

The seed creates these accounts (change the passwords afterwards):

| Role | Email | Password |
| --- | --- | --- |
| Admin — Shailesh Sharma | `SEED_ADMIN_EMAIL` (default `admin@stechcoaching.in`) | `SEED_ADMIN_PASSWORD` |
| Counsellor | `counsellor@stechcoaching.in` | `SEED_DEMO_PASSWORD` (default `Stech@2026`) |
| Accounts | `accounts@stechcoaching.in` | `SEED_DEMO_PASSWORD` |
| Client (student) | `student@stechcoaching.in` | `SEED_DEMO_PASSWORD` |

### 4. Run both servers

```bash
# terminal 1 — API on http://127.0.0.1:4000
cd Backend
npm run dev

# terminal 2 — app on http://127.0.0.1:5173
cd frontend
npm install
npm run dev
```

Open `http://127.0.0.1:5173` and sign in.

## Modules

- **Dashboard** — student, admission, collection and storefront metrics, a six-month chart, fee health, follow-ups, course occupancy and the audit feed.
- **Enquiries** — five-stage admission pipeline with search, filters, follow-up dates, notes, CSV export and one-click conversion into a student (creates the student + logs the conversion in one transaction).
- **Students** — admission register with fee health, attendance, filtering, CSV export and a detailed student record.
- **Courses & Batches** — course catalogue, occupancy, batch chips; adding a course automatically opens a starter batch.
- **Attendance** — batch and date roll call with present/late/absent marking, session summary and saved-state checks.
- **Fees & Payments** — receipts ledger, outstanding balances, payment collection with auto-numbered receipts, printable receipts and WhatsApp-ready reminders.
- **Products** — storefront catalogue with category tiles, stock states, category/price controls and editing.
- **Orders & Sales** — order register, revenue summary, status/payment filters and fulfilment updates. Cancelling an order returns the stock; reopening re-reserves it.
- **Inventory** — stock levels, stock value, low-stock alerts, filtering and stock adjustments with a movement ledger.
- **Reports** — 3M/6M revenue trend, revenue mix, enquiry funnel, course enrolments, payment modes, best-selling products and export.
- **Assistant** — a local, rule-based helper that answers from the loaded CRM data. No external AI service is called.
- **Users & Roles** (admin) — create accounts, change roles, disable access, reset passwords, delete accounts.
- **Storefront** (client) — course catalogue, enrolled-course fee summary, product checkout and callback requests.
- **Settings** — institute profile, sidebar tab visibility, compact sidebar, notification preferences, JSON backup export/restore and workspace reset.

## API surface

All routes require `Authorization: Bearer <supabase access token>` except `GET /api/health`.

| Method & path | Access | Purpose |
| --- | --- | --- |
| `GET /api/health` | public | liveness probe |
| `GET /api/auth/me` | any signed-in | current profile + role |
| `GET /api/bootstrap` | any signed-in | role-scoped dataset for the app |
| `GET /api/courses`, `POST /api/courses`, `PATCH /api/courses/:id`, `DELETE /api/courses/:id` | read: all, write: admin/counsellor (delete admin) | course catalogue |
| `POST /api/courses/:id/batches`, `GET/POST /api/batches`, `PATCH/DELETE /api/batches/:id` | write: admin/counsellor | batches |
| `GET/POST /api/enquiries`, `PATCH /api/enquiries/:id`, `POST /api/enquiries/:id/convert`, `DELETE /api/enquiries/:id` | staff (clients may POST a callback) | admission pipeline |
| `GET/POST /api/students`, `PATCH/DELETE /api/students/:id` | read: staff, write: admin/counsellor | student register |
| `GET/PUT /api/attendance` | admin/counsellor | roll call upsert |
| `GET/POST /api/payments`, `DELETE /api/payments/:id` | admin/counsellor/accounts | fee receipts |
| `GET/POST /api/products`, `PATCH/DELETE /api/products/:id`, `POST /api/products/:id/stock` | write: admin/accounts | catalogue + stock |
| `GET/POST /api/orders`, `GET /api/orders/:id`, `PATCH /api/orders/:id/status` | staff see all, clients see their own | orders |
| `GET/PUT /api/settings` | read: all, org fields: admin | institute + preferences |
| `GET/POST /api/users`, `PATCH/DELETE /api/users/:id` | admin | user management |
| `GET/PUT /api/backup`, `POST /api/maintenance/reset` | admin | backup, restore, demo reset |

## Database

Migrations live in `Backend/supabase/migrations`:

1. `0001_schema.sql` — enums, tables (`profiles`, `app_settings`, `courses`, `batches`, `enquiries`, `students`, `payments`, `attendance_records`, `products`, `orders`, `stock_movements`, `activities`), sequences and indexes.
2. `0002_functions.sql` — `updated_at` triggers, `auth.users → profiles` trigger, audit helper and transactional RPC functions (`api_create_order`, `api_set_order_status`, `api_adjust_stock`, `api_record_payment`, `api_convert_enquiry`, `api_set_sequences`).
3. `0003_rls.sql` — row level security policies per role.

`schema_migrations` tracks applied files, so `npm run db:migrate` is safe to re-run.

## Verification

```bash
cd Backend && npm run typecheck && npm test && npm run build
cd frontend && npm run check && npm run build
```

## Notes

- There is no payment gateway integration; fee collection and order payment modes are recorded manually (UPI / Cash / Card / Bank Transfer).
- The Assistant is a deterministic keyword helper over the loaded data, not a connected language model.
- Email delivery for notification preferences is not wired to a provider yet.
