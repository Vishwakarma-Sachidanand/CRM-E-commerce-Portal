-- STech CRM · triggers and transactional RPC functions
-- Every api_* function is granted to service_role only; the Node backend calls
-- them so that stock, money and audit writes stay atomic.

-- ---------------------------------------------------------------------------
-- Utility triggers
-- ---------------------------------------------------------------------------

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end $$;

do $$
declare
  t text;
begin
  foreach t in array array[
    'profiles', 'app_settings', 'courses', 'batches', 'enquiries',
    'students', 'products', 'orders'
  ]
  loop
    execute format('drop trigger if exists set_updated_at on public.%I', t);
    execute format(
      'create trigger set_updated_at before update on public.%I for each row execute function public.touch_updated_at()',
      t
    );
  end loop;
end $$;

-- New auth user -> profile row. Role always starts as 'client'; an admin
-- promotes the account afterwards, so metadata can never self-escalate.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, email, phone)
  values (
    new.id,
    coalesce(nullif(new.raw_user_meta_data ->> 'full_name', ''), split_part(coalesce(new.email, 'member'), '@', 1)),
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data ->> 'phone', '')
  )
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Audit helper
-- ---------------------------------------------------------------------------

create or replace function public.record_activity(
  p_type public.activity_type,
  p_title text,
  p_meta text default '',
  p_actor uuid default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.activities (type, title, meta, actor_id)
  values (p_type, p_title, coalesce(p_meta, ''), p_actor);
end $$;

-- ---------------------------------------------------------------------------
-- Orders
-- ---------------------------------------------------------------------------

create or replace function public.api_create_order(
  p_customer_name text,
  p_phone text,
  p_product_id uuid,
  p_qty integer,
  p_payment_mode public.payment_mode,
  p_customer_id uuid default null,
  p_actor uuid default null
)
returns public.orders
language plpgsql
security definer
set search_path = public
as $$
declare
  v_product public.products%rowtype;
  v_order public.orders%rowtype;
begin
  if coalesce(p_qty, 0) < 1 then
    raise exception 'Quantity must be at least 1' using errcode = 'check_violation';
  end if;
  if coalesce(trim(p_customer_name), '') = '' then
    raise exception 'Customer name is required' using errcode = 'check_violation';
  end if;

  select * into v_product from public.products where id = p_product_id for update;
  if not found then
    raise exception 'Product not found' using errcode = 'no_data_found';
  end if;
  if not v_product.is_active then
    raise exception 'This product is no longer available' using errcode = 'check_violation';
  end if;
  if v_product.stock < p_qty then
    raise exception 'Only % unit(s) left in stock for %', v_product.stock, v_product.name
      using errcode = 'check_violation';
  end if;

  insert into public.orders (
    customer_name, phone, customer_id, product_id, item_name, qty, unit_price, amount,
    status, payment_mode, created_by
  )
  values (
    trim(p_customer_name), trim(p_phone), p_customer_id, v_product.id, v_product.name, p_qty,
    v_product.price, v_product.price * p_qty, 'Paid', p_payment_mode, p_actor
  )
  returning * into v_order;

  update public.products set stock = stock - p_qty where id = v_product.id;

  insert into public.stock_movements (product_id, delta, reason, order_id, note, created_by)
  values (v_product.id, -p_qty, 'order', v_order.id, 'Order ' || v_order.code, p_actor);

  perform public.record_activity(
    'order',
    'New order ' || v_order.code || ' created',
    v_order.customer_name || ' · ' || v_order.item_name || ' · ₹' || v_order.amount::text,
    p_actor
  );

  return v_order;
end $$;

create or replace function public.api_set_order_status(
  p_order_id uuid,
  p_status public.order_status,
  p_actor uuid default null
)
returns public.orders
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order public.orders%rowtype;
  v_product public.products%rowtype;
begin
  select * into v_order from public.orders where id = p_order_id for update;
  if not found then
    raise exception 'Order not found' using errcode = 'no_data_found';
  end if;
  if v_order.status = p_status then
    return v_order;
  end if;

  if p_status = 'Cancelled' and not v_order.stock_released then
    if v_order.product_id is not null then
      update public.products set stock = stock + v_order.qty where id = v_order.product_id;
      insert into public.stock_movements (product_id, delta, reason, order_id, note, created_by)
      values (v_order.product_id, v_order.qty, 'cancellation', v_order.id, 'Order ' || v_order.code || ' cancelled', p_actor);
    end if;
    update public.orders
      set status = 'Cancelled', stock_released = true
      where id = p_order_id
      returning * into v_order;
  elsif v_order.status = 'Cancelled' and p_status <> 'Cancelled' then
    if v_order.product_id is not null then
      select * into v_product from public.products where id = v_order.product_id for update;
      if found then
        if v_product.stock < v_order.qty then
          raise exception 'Only % unit(s) of % are in stock, cannot reopen this order', v_product.stock, v_product.name
            using errcode = 'check_violation';
        end if;
        update public.products set stock = stock - v_order.qty where id = v_product.id;
        insert into public.stock_movements (product_id, delta, reason, order_id, note, created_by)
        values (v_product.id, -v_order.qty, 'order', v_order.id, 'Order ' || v_order.code || ' reopened', p_actor);
      end if;
    end if;
    update public.orders
      set status = p_status, stock_released = false
      where id = p_order_id
      returning * into v_order;
  else
    update public.orders set status = p_status where id = p_order_id returning * into v_order;
  end if;

  perform public.record_activity(
    'order',
    'Order ' || v_order.code || ' moved to ' || p_status::text,
    v_order.customer_name || ' · ' || v_order.item_name,
    p_actor
  );

  return v_order;
end $$;

-- ---------------------------------------------------------------------------
-- Inventory
-- ---------------------------------------------------------------------------

create or replace function public.api_adjust_stock(
  p_product_id uuid,
  p_mode text,
  p_quantity integer,
  p_note text default '',
  p_actor uuid default null
)
returns public.products
language plpgsql
security definer
set search_path = public
as $$
declare
  v_product public.products%rowtype;
  v_new integer;
  v_delta integer;
begin
  select * into v_product from public.products where id = p_product_id for update;
  if not found then
    raise exception 'Product not found' using errcode = 'no_data_found';
  end if;

  if p_mode = 'add' then
    v_new := greatest(0, v_product.stock + coalesce(p_quantity, 0));
  elsif p_mode = 'set' then
    v_new := greatest(0, coalesce(p_quantity, 0));
  else
    raise exception 'Unsupported stock mode: %', p_mode using errcode = 'check_violation';
  end if;

  v_delta := v_new - v_product.stock;

  update public.products set stock = v_new where id = p_product_id returning * into v_product;

  insert into public.stock_movements (product_id, delta, reason, note, created_by)
  values (
    p_product_id,
    v_delta,
    case when p_mode = 'add' then 'restock'::public.stock_reason else 'adjustment'::public.stock_reason end,
    coalesce(p_note, ''),
    p_actor
  );

  perform public.record_activity(
    'inventory',
    'Stock updated for ' || v_product.name,
    v_product.stock::text || ' units now available',
    p_actor
  );

  return v_product;
end $$;

-- ---------------------------------------------------------------------------
-- Fees
-- ---------------------------------------------------------------------------

create or replace function public.api_record_payment(
  p_student_id uuid,
  p_amount numeric,
  p_mode public.payment_mode,
  p_paid_on date,
  p_note text default '',
  p_actor uuid default null
)
returns public.payments
language plpgsql
security definer
set search_path = public
as $$
declare
  v_student public.students%rowtype;
  v_payment public.payments%rowtype;
begin
  if coalesce(p_amount, 0) <= 0 then
    raise exception 'Payment amount must be greater than zero' using errcode = 'check_violation';
  end if;

  select * into v_student from public.students where id = p_student_id;
  if not found then
    raise exception 'Student not found' using errcode = 'no_data_found';
  end if;

  insert into public.payments (student_id, amount, mode, paid_on, note, recorded_by)
  values (p_student_id, p_amount, p_mode, coalesce(p_paid_on, current_date), coalesce(p_note, ''), p_actor)
  returning * into v_payment;

  perform public.record_activity(
    'payment',
    'Fee payment of ₹' || v_payment.amount::text || ' recorded',
    v_student.name || ' · ' || v_payment.mode::text,
    p_actor
  );

  return v_payment;
end $$;

-- ---------------------------------------------------------------------------
-- Admission pipeline
-- ---------------------------------------------------------------------------

create or replace function public.api_convert_enquiry(
  p_enquiry_id uuid,
  p_batch_id uuid default null,
  p_actor uuid default null
)
returns public.students
language plpgsql
security definer
set search_path = public
as $$
declare
  v_enquiry public.enquiries%rowtype;
  v_course public.courses%rowtype;
  v_batch public.batches%rowtype;
  v_student public.students%rowtype;
begin
  select * into v_enquiry from public.enquiries where id = p_enquiry_id for update;
  if not found then
    raise exception 'Enquiry not found' using errcode = 'no_data_found';
  end if;
  if v_enquiry.status = 'Converted' then
    raise exception 'This enquiry is already converted' using errcode = 'check_violation';
  end if;
  if v_enquiry.course_id is null then
    raise exception 'Assign a course to the enquiry before converting it' using errcode = 'check_violation';
  end if;

  select * into v_course from public.courses where id = v_enquiry.course_id;
  if not found then
    raise exception 'Course not found' using errcode = 'no_data_found';
  end if;

  if p_batch_id is not null then
    select * into v_batch from public.batches where id = p_batch_id and course_id = v_course.id;
  else
    select * into v_batch from public.batches where course_id = v_course.id order by created_at limit 1;
  end if;
  if not found then
    raise exception 'No batch exists for % yet — open a batch first', v_course.name using errcode = 'check_violation';
  end if;

  insert into public.students (name, phone, course_id, batch_id, admission_date, status, total_fee, created_by)
  values (v_enquiry.name, v_enquiry.phone, v_course.id, v_batch.id, current_date, 'Active', v_course.fee, p_actor)
  returning * into v_student;

  update public.enquiries
    set status = 'Converted', follow_up_at = null
    where id = p_enquiry_id;

  perform public.record_activity(
    'student',
    'Enquiry converted: ' || v_student.name || ' is now a student',
    v_course.name || ' · ' || v_batch.name,
    p_actor
  );

  return v_student;
end $$;

-- ---------------------------------------------------------------------------
-- Grants: only the backend service role may execute the api_* functions
-- ---------------------------------------------------------------------------

do $$
declare
  f regprocedure;
begin
  foreach f in array array[
    'public.api_create_order(text,text,uuid,integer,public.payment_mode,uuid,uuid)'::regprocedure,
    'public.api_set_order_status(uuid,public.order_status,uuid)'::regprocedure,
    'public.api_adjust_stock(uuid,text,integer,text,uuid)'::regprocedure,
    'public.api_record_payment(uuid,numeric,public.payment_mode,date,text,uuid)'::regprocedure,
    'public.api_convert_enquiry(uuid,uuid,uuid)'::regprocedure
  ]
  loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
  end loop;
end $$;

revoke all on function public.record_activity(public.activity_type, text, text, uuid) from public, anon, authenticated;
grant execute on function public.record_activity(public.activity_type, text, text, uuid) to service_role;


-- Sequences for demo data resets (orders start at ST-1049, receipts at ST-RCP-2043)
create or replace function public.api_set_sequences(p_order_start integer, p_receipt_start integer)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  perform setval('public.order_code_seq', p_order_start, false);
  perform setval('public.receipt_no_seq', p_receipt_start, false);
end $$;

revoke all on function public.api_set_sequences(integer, integer) from public, anon, authenticated;
grant execute on function public.api_set_sequences(integer, integer) to service_role;
