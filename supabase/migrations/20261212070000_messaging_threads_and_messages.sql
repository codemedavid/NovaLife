-- NovaLife 3-Role Messaging Schema (Client <-> Provider & Client <-> Nurse)
-- Enforces canonical threads, idempotent message delivery, per-participant read cursors,
-- and automatic thread summary maintenance via Postgres triggers.

-- 1. Message Threads
create table if not exists public.message_threads (
  id text primary key,
  thread_kind text not null check (thread_kind in ('provider', 'nurse')),
  client_id text not null references public.clients (id) on delete cascade,
  nurse_id text references public.nurses (id) on delete cascade,
  appointment_id text references public.appointments (id) on delete set null,
  subject text not null default '',
  last_message_at timestamptz,
  last_message_preview text not null default '',
  last_sender_role text check (
    last_sender_role is null or last_sender_role in ('client', 'provider', 'nurse')
  ),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint message_threads_kind_nurse_check check (
    (thread_kind = 'provider' and nurse_id is null)
    or (thread_kind = 'nurse' and nurse_id is not null)
  )
);

-- Canonical thread uniqueness: one provider thread per client, one nurse thread per (client, nurse)
create unique index if not exists message_threads_canonical_provider_idx
  on public.message_threads (client_id)
  where thread_kind = 'provider';

create unique index if not exists message_threads_canonical_nurse_idx
  on public.message_threads (client_id, nurse_id)
  where thread_kind = 'nurse';

-- Role-scoped inbox query indexes
create index if not exists message_threads_client_last_msg_idx
  on public.message_threads (client_id, last_message_at desc nulls last);

create index if not exists message_threads_nurse_last_msg_idx
  on public.message_threads (nurse_id, last_message_at desc nulls last)
  where nurse_id is not null;

create index if not exists message_threads_last_msg_idx
  on public.message_threads (last_message_at desc nulls last);

drop trigger if exists message_threads_set_updated_at on public.message_threads;
create trigger message_threads_set_updated_at
  before update on public.message_threads
  for each row execute function public.set_updated_at();

-- 2. Messages (append-only log with idempotency key)
create table if not exists public.messages (
  id text primary key,
  thread_id text not null references public.message_threads (id) on delete cascade,
  sender_role text not null check (sender_role in ('client', 'provider', 'nurse')),
  sender_id text not null,
  sender_name text not null,
  body text not null check (length(btrim(body)) > 0),
  appointment_id text references public.appointments (id) on delete set null,
  client_message_id text not null,
  created_at timestamptz not null default now(),
  constraint messages_thread_client_message_unique unique (thread_id, client_message_id)
);

create index if not exists messages_thread_created_idx
  on public.messages (thread_id, created_at desc);

-- Keep thread summary columns synced on every inserted message
create or replace function public.sync_message_thread_summary()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  update public.message_threads
  set
    last_message_at = new.created_at,
    last_message_preview = left(btrim(new.body), 140),
    last_sender_role = new.sender_role,
    appointment_id = coalesce(new.appointment_id, appointment_id),
    updated_at = now()
  where id = new.thread_id
    and (last_message_at is null or new.created_at >= last_message_at);

  return new;
end;
$$;

drop trigger if exists messages_sync_thread_summary on public.messages;
create trigger messages_sync_thread_summary
  after insert on public.messages
  for each row execute function public.sync_message_thread_summary();

-- 3. Per-participant Read Watermarks
create table if not exists public.thread_read_states (
  thread_id text not null references public.message_threads (id) on delete cascade,
  reader_role text not null check (reader_role in ('client', 'provider', 'nurse')),
  reader_id text not null,
  last_read_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (thread_id, reader_role, reader_id)
);

create index if not exists thread_read_states_reader_idx
  on public.thread_read_states (reader_role, reader_id);

drop trigger if exists thread_read_states_set_updated_at on public.thread_read_states;
create trigger thread_read_states_set_updated_at
  before update on public.thread_read_states
  for each row execute function public.set_updated_at();

-- 4. Explicit Data API grants & RLS
grant select, insert, update, delete on public.message_threads to anon, authenticated;
grant select, insert, update, delete on public.messages to anon, authenticated;
grant select, insert, update, delete on public.thread_read_states to anon, authenticated;

alter table public.message_threads enable row level security;
alter table public.messages enable row level security;
alter table public.thread_read_states enable row level security;

-- Workspace prototype multi-role policies.
-- Production Auth swap: replace with role-scoped predicates:
--   client:   client_id = (select auth.uid())::text
--   nurse:    thread_kind = 'nurse' and nurse_id = (select auth.uid())::text
--   provider: (select auth.jwt() ->> 'app_role') = 'provider'
drop policy if exists "workspace_message_threads_all" on public.message_threads;
create policy "workspace_message_threads_all"
  on public.message_threads for all to anon, authenticated using (true) with check (true);

drop policy if exists "workspace_messages_all" on public.messages;
create policy "workspace_messages_all"
  on public.messages for all to anon, authenticated using (true) with check (true);

drop policy if exists "workspace_thread_read_states_all" on public.thread_read_states;
create policy "workspace_thread_read_states_all"
  on public.thread_read_states for all to anon, authenticated using (true) with check (true);

-- 5. Enable Supabase Realtime publication for live cross-role messaging
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = 'message_threads'
    ) then
      alter publication supabase_realtime add table public.message_threads;
    end if;

    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = 'messages'
    ) then
      alter publication supabase_realtime add table public.messages;
    end if;

    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = 'thread_read_states'
    ) then
      alter publication supabase_realtime add table public.thread_read_states;
    end if;
  end if;
end
$$;
