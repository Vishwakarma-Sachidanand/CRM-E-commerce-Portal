-- STech CRM · core schema
-- Run order: 0001_schema.sql -> 0002_functions.sql -> 0003_rls.sql

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Enumerated domains
-- ---------------------------------------------------------------------------

do $$ begin
  create type public.user_role as enum ('admin', 'counsellor', 'accounts', 'client');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.enquiry_status as enum ('New', 'Contacted', 'Follow-up', 'Converted', 'Lost');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.enquiry_source as enum ('Instagram', 'Referral', 'Website', 'Walk-in', 'WhatsApp', 'Google Ads');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.student_status as enum ('Active', 'On Hold', 'Completed');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.attendance_status as enum ('Present', 'Absent', 'Late');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.payment_mode as enum ('UPI', 'Cash', 'Card', 'Bank Transfer');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.order_status as enum ('Paid', 'Processing', 'Shipped', 'Delivered', 'Cancelled');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.course_status as enum ('Active', 'Archived');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.product_category as enum (
    'Online Course', 'Recorded Course', 'Study Material', 'Books', 'Accessories', 'Digital Product'
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.accent_tone as enum ('cyan', 'blue', 'mint', 'violet', 'amber', 'rose');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.activity_type as enum ('enquiry', 'student', 'payment', 'order', 'inventory', 'course');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.stock_reason as enum ('order', 'restock', 'adjustment', 'return', 'cancellation');
exception when duplicate_object then null; end $$;

-- ---------------------------------------------------------------------------
-- Identity: profiles mirror auth.users, one row per account
-- ---------------------------------------------------------------------------

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  email text not null default '',
  phone text not null default '',
  role public.user_role not null default 'client',
  is_active boolean not null default true,
  preferences jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on column public.profiles.preferences is 'Per-user UI state: { "hiddenTabs": [...], "sidebarCompact": bool }';

-- ---------------------------------------------------------------------------
-- Institute settings: single row (id = 1)
-- ---------------------------------------------------------------------------

create table if not exists public.app_settings (
  id smallint primary key default 1 check (id = 1),
  institute_name text not null default 'STech Coaching Centre',
  institute_phone text not null default '+91 99683 99778',
  institute_email text not null default 'hello@stechcoaching.in',
  address text not null default 'Yamuna Vihar, Delhi - 110053',
  admin_name text not null default 'Shailesh Sharma',
  admin_role text not null default 'Administrator',
  email_notifications boolean not null default true,
  payment_alerts boolean not null default true,
  low_stock_alerts boolean not null default true,
  weekly_digest boolean not null default false,
  low_stock_threshold integer not null default 10 check (low_stock_threshold >= 0),
  updated_at timestamptz not null default now()
);

insert into public.app_settings (id) values (1) on conflict (id) do nothing;

-- ---------------------------------------------------------------------------
-- Academy
-- ---------------------------------------------------------------------------

create table if not exists public.courses (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  code text not null unique,
  category text not null default 'Online Course',
  duration text not null default '',
  fee numeric(12, 2) not null default 0 check (fee >= 0),
  seats integer not null default 30 check (seats > 0),
  trainer text not null default '',
  schedule text not null default '',
  description text not null default '',
  status public.course_status not null default 'Active',
  accent public.accent_tone not null default 'blue',
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.batches (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses(id) on delete cascade,
  name text not null,
  days text not null default '',
  time text not null default '',
  trainer text not null default '',
  capacity integer not null default 30 check (capacity > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists batches_course_idx on public.batches (course_id);

create table if not exists public.enquiries (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  phone text not null,
  course_id uuid references public.courses(id) on delete set null,
  source public.enquiry_source not null default 'Website',
  status public.enquiry_status not null default 'New',
  follow_up_at date,
  notes text not null default '',
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists enquiries_status_idx on public.enquiries (status);
create index if not exists enquiries_created_idx on public.enquiries (created_at desc);

create table if not exists public.students (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  phone text not null,
  email text not null default '',
  course_id uuid references public.courses(id) on delete set null,
  batch_id uuid references public.batches(id) on delete set null,
  admission_date date not null default current_date,
  status public.student_status not null default 'Active',
  total_fee numeric(12, 2) not null default 0 check (total_fee >= 0),
  user_id uuid unique references public.profiles(id) on delete set null,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists students_batch_idx on public.students (batch_id);
create index if not exists students_course_idx on public.students (course_id);
create index if not exists students_user_idx on public.students (user_id);

create sequence if not exists public.receipt_no_seq start with 2043;

create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete cascade,
  amount numeric(12, 2) not null check (amount > 0),
  paid_on date not null default current_date,
  mode public.payment_mode not null default 'UPI',
  receipt_no text not null unique default ('ST-RCP-' || nextval('public.receipt_no_seq')::text),
  note text not null default '',
  recorded_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists payments_student_idx on public.payments (student_id);
create index if not exists payments_paid_on_idx on public.payments (paid_on desc);

create table if not exists public.attendance_records (
  id uuid primary key default gen_random_uuid(),
  batch_id uuid not null references public.batches(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  session_date date not null,
  status public.attendance_status not null,
  marked_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now(),
  unique (batch_id, student_id, session_date)
);

create index if not exists attendance_session_idx on public.attendance_records (session_date, batch_id);

-- ---------------------------------------------------------------------------
-- Commerce
-- ---------------------------------------------------------------------------

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  category public.product_category not null default 'Study Material',
  price numeric(12, 2) not null check (price >= 0),
  stock integer not null default 0 check (stock >= 0),
  sku text not null unique,
  accent public.accent_tone not null default 'blue',
  icon text not null default 'book',
  description text not null default '',
  is_active boolean not null default true,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create sequence if not exists public.order_code_seq start with 1049;

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  code text not null unique default ('ST-' || nextval('public.order_code_seq')::text),
  customer_name text not null,
  phone text not null,
  customer_id uuid references public.profiles(id) on delete set null,
  product_id uuid references public.products(id) on delete set null,
  item_name text not null,
  qty integer not null check (qty > 0),
  unit_price numeric(12, 2) not null check (unit_price >= 0),
  amount numeric(12, 2) not null check (amount >= 0),
  status public.order_status not null default 'Paid',
  payment_mode public.payment_mode not null default 'UPI',
  ordered_on date not null default current_date,
  stock_released boolean not null default false,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists orders_customer_idx on public.orders (customer_id);
create index if not exists orders_ordered_on_idx on public.orders (ordered_on desc);

create table if not exists public.stock_movements (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  delta integer not null,
  reason public.stock_reason not null,
  order_id uuid references public.orders(id) on delete set null,
  note text not null default '',
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists stock_movements_product_idx on public.stock_movements (product_id, created_at desc);

-- ---------------------------------------------------------------------------
-- Audit trail
-- ---------------------------------------------------------------------------

create table if not exists public.activities (
  id uuid primary key default gen_random_uuid(),
  type public.activity_type not null,
  title text not null,
  meta text not null default '',
  actor_id uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists activities_created_idx on public.activities (created_at desc);
