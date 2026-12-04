create extension if not exists pgcrypto;

create table if not exists public.staff_members (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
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
create or replace function private.can_access_ticket(ticket_uuid uuid)
returns boolean language sql security definer set search_path = '' stable as $$
  select exists(select 1 from public.tickets where id = ticket_uuid
    and (user_id = (select auth.uid()) or private.is_cake_staff()));
$$;
create or replace function public.is_cake_staff()
returns boolean language sql security definer set search_path = '' stable as $$
  select private.is_cake_staff();
$$;

revoke all on function private.is_cake_staff() from public, anon;
revoke all on function private.can_access_ticket(uuid) from public, anon;
revoke all on function public.is_cake_staff() from public, anon;
grant usage on schema private to authenticated;
grant execute on function private.is_cake_staff() to authenticated;
grant execute on function private.can_access_ticket(uuid) to authenticated;
grant execute on function public.is_cake_staff() to authenticated;

alter table public.staff_members enable row level security;
alter table public.tickets enable row level security;
alter table public.ticket_messages enable row level security;
revoke all on public.staff_members from anon, authenticated;
revoke all on public.tickets from anon, authenticated;
revoke all on public.ticket_messages from anon, authenticated;
grant select, insert, update on public.tickets to authenticated;
grant select, insert on public.ticket_messages to authenticated;

drop policy if exists "Ticket owners and staff can read tickets" on public.tickets;
create policy "Ticket owners and staff can read tickets" on public.tickets
for select to authenticated using (user_id = (select auth.uid()) or (select private.is_cake_staff()));
drop policy if exists "Customers can create their own tickets" on public.tickets;
create policy "Customers can create their own tickets" on public.tickets
for insert to authenticated with check (user_id = (select auth.uid()));
drop policy if exists "Staff can update tickets" on public.tickets;
create policy "Staff can update tickets" on public.tickets
for update to authenticated using ((select private.is_cake_staff()))
with check ((select private.is_cake_staff()));
drop policy if exists "Ticket participants can read messages" on public.ticket_messages;
create policy "Ticket participants can read messages" on public.ticket_messages
for select to authenticated using ((select private.can_access_ticket(ticket_id)));
drop policy if exists "Ticket participants can reply" on public.ticket_messages;
create policy "Ticket participants can reply" on public.ticket_messages
for insert to authenticated with check (author_id = (select auth.uid()) and (select private.can_access_ticket(ticket_id)));
