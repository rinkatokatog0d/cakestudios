create extension if not exists pgcrypto;

create table if not exists public.staff_members (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

-- Discord-like role & department permissions + notification email columns
alter table public.staff_members
  add column if not exists role text not null default 'admin' check (role in ('admin', 'staff')),
  add column if not exists departments text[] not null default array['Cake Developments','Cake Graphics','Cake Motion','Cake Digital','General']::text[],
  add column if not exists display_name text,
  add column if not exists notification_email text;

create table if not exists public.studio_settings (
  key text primary key,
  value text not null,
  updated_at timestamptz not null default now()
);

create table if not exists public.tickets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  department text not null check (department in ('Cake Developments','Cake Graphics','Cake Motion','Cake Digital','General')),
  subject text not null check (char_length(subject) between 3 and 120),
  status text not null default 'open' check (status in ('open','in_progress','closed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.ticket_messages (
  id uuid primary key default gen_random_uuid(),
  ticket_id uuid not null references public.tickets(id) on delete cascade,
  author_id uuid not null references auth.users(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 5000),
  created_at timestamptz not null default now()
);

-- Attachments & Official Quote Cards support on ticket_messages
alter table public.ticket_messages
  add column if not exists attachments jsonb not null default '[]'::jsonb,
  add column if not exists msg_type text not null default 'message' check (msg_type in ('message', 'quote')),
  add column if not exists quote_data jsonb;

create index if not exists tickets_user_updated_idx on public.tickets(user_id, updated_at desc);
create index if not exists ticket_messages_ticket_created_idx on public.ticket_messages(ticket_id, created_at);

create or replace function public.touch_ticket_from_message()
returns trigger language plpgsql set search_path = '' as $$
begin
  update public.tickets set updated_at = now() where id = new.ticket_id;
  return new;
end;
$$;

drop trigger if exists ticket_message_updates_ticket on public.ticket_messages;
create trigger ticket_message_updates_ticket after insert on public.ticket_messages
for each row execute function public.touch_ticket_from_message();

create schema if not exists private;

create or replace function private.is_cake_staff()
returns boolean language sql security definer set search_path = '' stable as $$
  select exists(select 1 from public.staff_members where user_id = (select auth.uid()));
$$;

create or replace function private.is_cake_admin()
returns boolean language sql security definer set search_path = '' stable as $$
  select exists(
    select 1 from public.staff_members
    where user_id = (select auth.uid()) and role = 'admin'
  );
$$;

create or replace function private.can_access_ticket_dept(dept text)
returns boolean language sql security definer set search_path = '' stable as $$
  select exists(
    select 1 from public.staff_members
    where user_id = (select auth.uid())
      and (role = 'admin' or dept = any(departments))
  );
$$;

create or replace function private.can_access_ticket(ticket_uuid uuid)
returns boolean language sql security definer set search_path = '' stable as $$
  select exists(
    select 1 from public.tickets t
    where t.id = ticket_uuid
      and (t.user_id = (select auth.uid()) or private.can_access_ticket_dept(t.department))
  );
$$;

create or replace function public.is_cake_staff()
returns boolean language sql security definer set search_path = '' stable as $$
  select private.is_cake_staff();
$$;

create or replace function public.get_my_staff_profile()
returns jsonb language sql security definer set search_path = '' stable as $$
  select coalesce(
    (
      select jsonb_build_object(
        'is_staff', true,
        'role', s.role,
        'departments', s.departments,
        'display_name', coalesce(s.display_name, ''),
        'notification_email', coalesce(s.notification_email, '')
      )
      from public.staff_members s
      where s.user_id = (select auth.uid())
    ),
    jsonb_build_object(
      'is_staff', false,
      'role', 'client',
      'departments', '[]'::jsonb,
      'display_name', '',
      'notification_email', ''
    )
  );
$$;

-- Allows a ticket owner to Approve or Request Changes on a studio quote card
create or replace function public.respond_to_quote(p_message_id uuid, p_decision text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_ticket_id uuid;
  v_owner_id uuid;
begin
  if p_decision not in ('approved', 'changes_requested') then
    raise exception 'Invalid quote decision';
  end if;

  select m.ticket_id, t.user_id
  into v_ticket_id, v_owner_id
  from public.ticket_messages m
  join public.tickets t on t.id = m.ticket_id
  where m.id = p_message_id and m.msg_type = 'quote';

  if v_ticket_id is null then
    raise exception 'Quote not found';
  end if;

  if v_owner_id <> (select auth.uid()) and not private.is_cake_admin() then
    raise exception 'Not authorized to respond to this quote';
  end if;

  update public.ticket_messages
  set quote_data = jsonb_set(coalesce(quote_data, '{}'::jsonb), '{status}', to_jsonb(p_decision), true)
  where id = p_message_id;

  update public.tickets set updated_at = now() where id = v_ticket_id;
end;
$$;

revoke all on function private.is_cake_staff() from public, anon;
revoke all on function private.is_cake_admin() from public, anon;
revoke all on function private.can_access_ticket_dept(text) from public, anon;
revoke all on function private.can_access_ticket(uuid) from public, anon;
revoke all on function public.is_cake_staff() from public, anon;
revoke all on function public.get_my_staff_profile() from public, anon;
revoke all on function public.respond_to_quote(uuid, text) from public, anon;

grant usage on schema private to authenticated;
grant execute on function private.is_cake_staff() to authenticated;
grant execute on function private.is_cake_admin() to authenticated;
grant execute on function private.can_access_ticket_dept(text) to authenticated;
grant execute on function private.can_access_ticket(uuid) to authenticated;
grant execute on function public.is_cake_staff() to authenticated;
grant execute on function public.get_my_staff_profile() to authenticated;
grant execute on function public.respond_to_quote(uuid, text) to authenticated;

alter table public.staff_members enable row level security;
alter table public.studio_settings enable row level security;
alter table public.tickets enable row level security;
alter table public.ticket_messages enable row level security;

revoke all on public.staff_members from anon, authenticated;
revoke all on public.studio_settings from anon, authenticated;
revoke all on public.tickets from anon, authenticated;
revoke all on public.ticket_messages from anon, authenticated;

grant select, insert, update, delete on public.staff_members to authenticated;
grant select, insert, update, delete on public.studio_settings to authenticated;
grant select, insert, update on public.tickets to authenticated;
grant select, insert on public.ticket_messages to authenticated;
grant all on public.staff_members to service_role;
grant all on public.studio_settings to service_role;
grant all on public.tickets to service_role;
grant all on public.ticket_messages to service_role;

-- Studio Settings RLS (Admin only, e.g. Discord Webhooks)
drop policy if exists "Admins manage studio settings" on public.studio_settings;
create policy "Admins manage studio settings" on public.studio_settings
for all to authenticated
using ((select private.is_cake_admin()))
with check ((select private.is_cake_admin()));

-- Staff Members RLS (Discord-like Admin Role Management)
drop policy if exists "Staff can read own role and admins read all" on public.staff_members;
create policy "Staff can read own role and admins read all" on public.staff_members
for select to authenticated
using (user_id = (select auth.uid()) or (select private.is_cake_admin()));

drop policy if exists "Admins can insert staff roles" on public.staff_members;
create policy "Admins can insert staff roles" on public.staff_members
for insert to authenticated
with check ((select private.is_cake_admin()));

drop policy if exists "Admins can update staff roles" on public.staff_members;
create policy "Admins can update staff roles" on public.staff_members
for update to authenticated
using ((select private.is_cake_admin()))
with check ((select private.is_cake_admin()));

drop policy if exists "Admins can delete staff roles" on public.staff_members;
create policy "Admins can delete staff roles" on public.staff_members
for delete to authenticated
using ((select private.is_cake_admin()));

-- Tickets RLS (Department-scoped Staff + Full-access Admins)
drop policy if exists "Ticket owners and staff can read tickets" on public.tickets;
create policy "Ticket owners and staff can read tickets" on public.tickets
for select to authenticated
using (user_id = (select auth.uid()) or (select private.can_access_ticket_dept(department)));

drop policy if exists "Customers can create their own tickets" on public.tickets;
create policy "Customers can create their own tickets" on public.tickets
for insert to authenticated
with check (user_id = (select auth.uid()));

drop policy if exists "Staff can update tickets" on public.tickets;
create policy "Staff can update tickets" on public.tickets
for update to authenticated
using ((select private.can_access_ticket_dept(department)))
with check ((select private.can_access_ticket_dept(department)));

-- Ticket Messages RLS
drop policy if exists "Ticket participants can read messages" on public.ticket_messages;
create policy "Ticket participants can read messages" on public.ticket_messages
for select to authenticated
using ((select private.can_access_ticket(ticket_id)));

drop policy if exists "Ticket participants can reply" on public.ticket_messages;
create policy "Ticket participants can reply" on public.ticket_messages
for insert to authenticated
with check (author_id = (select auth.uid()) and (select private.can_access_ticket(ticket_id)));

-- Enable Supabase Realtime for live chat & ticket updates
do $$
begin
  alter publication supabase_realtime add table public.tickets;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.ticket_messages;
exception when duplicate_object then null;
end $$;

-- Storage bucket for Ticket File & Reference Attachments
insert into storage.buckets (id, name, public)
values ('ticket-attachments', 'ticket-attachments', true)
on conflict (id) do nothing;

drop policy if exists "Authenticated users can upload ticket attachments" on storage.objects;
create policy "Authenticated users can upload ticket attachments" on storage.objects
for insert to authenticated
with check (bucket_id = 'ticket-attachments');

drop policy if exists "Public can read ticket attachments" on storage.objects;
create policy "Public can read ticket attachments" on storage.objects
for select to public
using (bucket_id = 'ticket-attachments');
