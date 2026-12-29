-- STech CRM · brand refresh to STech AI
-- The institute brand is "STech AI Coaching Centre" across the portal.

alter table public.app_settings
  alter column institute_name set default 'STech AI Coaching Centre';

update public.app_settings
  set institute_name = 'STech AI Coaching Centre'
  where id = 1 and institute_name = 'STech Coaching Centre';
