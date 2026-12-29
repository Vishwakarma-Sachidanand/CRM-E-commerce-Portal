-- STech CRM · row level security
-- The Node backend talks to Postgres with the service-role key and enforces
-- permissions in middleware. RLS is the second layer: if a browser client ever
-- used the anon key directly, it would still only see what its role allows.

create or replace function public.current_role_name()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select role::text from public.profiles where id = auth.uid() and is_active
$$;

create or replace function public.is_staff()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(public.current_role_name() in ('admin', 'counsellor', 'accounts'), false)
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(public.current_role_name() = 'admin', false)
$$;

revoke all on function public.current_role_name() from public;
revoke all on function public.is_staff() from public;
revoke all on function public.is_admin() from public;
grant execute on function public.current_role_name() to authenticated, service_role;
grant execute on function public.is_staff() to authenticated, service_role;
grant execute on function public.is_admin() to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Enable RLS everywhere
-- ---------------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.app_settings enable row level security;
alter table public.courses enable row level security;
alter table public.batches enable row level security;
alter table public.enquiries enable row level security;
alter table public.students enable row level security;
alter table public.payments enable row level security;
alter table public.attendance_records enable row level security;
alter table public.products enable row level security;
alter table public.orders enable row level security;
alter table public.stock_movements enable row level security;
alter table public.activities enable row level security;

-- ---------------------------------------------------------------------------
-- Policies
-- ---------------------------------------------------------------------------

drop policy if exists profiles_read_own_or_admin on public.profiles;
create policy profiles_read_own_or_admin on public.profiles
  for select to authenticated using (id = auth.uid() or public.is_admin());

drop policy if exists profiles_update_own_or_admin on public.profiles;
create policy profiles_update_own_or_admin on public.profiles
  for update to authenticated using (id = auth.uid() or public.is_admin())
  with check (id = auth.uid() or public.is_admin());

drop policy if exists settings_read on public.app_settings;
create policy settings_read on public.app_settings
  for select to authenticated using (true);

drop policy if exists settings_admin_write on public.app_settings;
create policy settings_admin_write on public.app_settings
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Catalogues: every signed-in account may read, staff roles may write.
drop policy if exists courses_read on public.courses;
create policy courses_read on public.courses for select to authenticated using (true);
drop policy if exists courses_write on public.courses;
create policy courses_write on public.courses for all to authenticated
  using (public.current_role_name() in ('admin', 'counsellor'))
  with check (public.current_role_name() in ('admin', 'counsellor'));

drop policy if exists batches_read on public.batches;
create policy batches_read on public.batches for select to authenticated using (true);
drop policy if exists batches_write on public.batches;
create policy batches_write on public.batches for all to authenticated
  using (public.current_role_name() in ('admin', 'counsellor'))
  with check (public.current_role_name() in ('admin', 'counsellor'));

drop policy if exists products_read on public.products;
create policy products_read on public.products for select to authenticated
  using (is_active or public.current_role_name() in ('admin', 'counsellor', 'accounts'));
drop policy if exists products_write on public.products;
create policy products_write on public.products for all to authenticated
  using (public.current_role_name() in ('admin', 'accounts'))
  with check (public.current_role_name() in ('admin', 'accounts'));

-- Admissions data is staff-only at the database level.
drop policy if exists enquiries_staff on public.enquiries;
create policy enquiries_staff on public.enquiries for all to authenticated
  using (public.current_role_name() in ('admin', 'counsellor'))
  with check (public.current_role_name() in ('admin', 'counsellor'));

drop policy if exists students_staff_read on public.students;
create policy students_staff_read on public.students for select to authenticated
  using (public.is_staff() or user_id = auth.uid());
drop policy if exists students_staff_write on public.students;
create policy students_staff_write on public.students for all to authenticated
  using (public.current_role_name() in ('admin', 'counsellor'))
  with check (public.current_role_name() in ('admin', 'counsellor'));

drop policy if exists payments_staff_read on public.payments;
create policy payments_staff_read on public.payments for select to authenticated
  using (public.is_staff() or student_id in (select id from public.students where user_id = auth.uid()));
drop policy if exists payments_staff_write on public.payments;
create policy payments_staff_write on public.payments for all to authenticated
  using (public.current_role_name() in ('admin', 'counsellor', 'accounts'))
  with check (public.current_role_name() in ('admin', 'counsellor', 'accounts'));

drop policy if exists attendance_staff_read on public.attendance_records;
create policy attendance_staff_read on public.attendance_records for select to authenticated
  using (public.is_staff() or student_id in (select id from public.students where user_id = auth.uid()));
drop policy if exists attendance_staff_write on public.attendance_records;
create policy attendance_staff_write on public.attendance_records for all to authenticated
  using (public.current_role_name() in ('admin', 'counsellor'))
  with check (public.current_role_name() in ('admin', 'counsellor'));

drop policy if exists orders_read on public.orders;
create policy orders_read on public.orders for select to authenticated
  using (public.is_staff() or customer_id = auth.uid());
drop policy if exists orders_write on public.orders;
create policy orders_write on public.orders for all to authenticated
  using (public.current_role_name() in ('admin', 'accounts'))
  with check (public.current_role_name() in ('admin', 'accounts'));

drop policy if exists stock_movements_staff on public.stock_movements;
create policy stock_movements_staff on public.stock_movements for select to authenticated
  using (public.is_staff());

drop policy if exists activities_staff on public.activities;
create policy activities_staff on public.activities for select to authenticated
  using (public.is_staff());
