-- STech CRM · enquiry topic + institute identity refresh
-- Adds the "what is this enquiry about" field used by the enquiry insights board.

alter table public.enquiries
  add column if not exists topic text not null default 'Course details';

create index if not exists enquiries_topic_idx on public.enquiries (topic);

comment on column public.enquiries.topic is 'What the enquiry is about, e.g. Course details, Fee structure, Batch timing, Demo class';

-- Branding + contact details for the institute profile row
update public.app_settings
  set institute_name = 'STech Coaching Centre',
      institute_phone = '+91 99683 99778',
      address = 'Yamuna Vihar, Delhi - 110053',
      admin_name = 'Shailesh Sharma'
  where id = 1;
