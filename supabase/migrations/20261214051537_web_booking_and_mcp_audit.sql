-- NovaLife Web Booking Availability & MCP Audit Logs
-- Supports the Next.js web booking wizard (/book), provider dashboard (/dashboard),
-- and OAuth 2.1 MCP server (/api/mcp) audit trail.

-- 1. MCP Audit Logs (compliance trail for AI actions)
create table if not exists public.mcp_audit_logs (
  id bigint generated always as identity primary key,
  actor_user_id text not null,
  actor_email text not null default '',
  actor_role text not null check (actor_role in ('provider', 'nurse', 'client')),
  tool_name text not null,
  status text not null check (status in ('ok', 'error')),
  arguments_summary jsonb not null default '{}'::jsonb,
  error_message text,
  transport text not null default 'mcp',
  created_at timestamptz not null default now()
);

create index if not exists mcp_audit_logs_created_at_idx
  on public.mcp_audit_logs (created_at desc);

create index if not exists mcp_audit_logs_actor_user_id_idx
  on public.mcp_audit_logs (actor_user_id, created_at desc);

create index if not exists mcp_audit_logs_tool_name_idx
  on public.mcp_audit_logs (tool_name, created_at desc);

revoke all on public.mcp_audit_logs from public, anon, authenticated;
grant select, insert on public.mcp_audit_logs to authenticated;
grant usage, select on sequence public.mcp_audit_logs_id_seq to authenticated;

alter table public.mcp_audit_logs enable row level security;

drop policy if exists "mcp_audit_logs_provider_select" on public.mcp_audit_logs;
create policy "mcp_audit_logs_provider_select"
  on public.mcp_audit_logs
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.user_profiles up
      where up.id = (select auth.uid())
        and up.role = 'provider'
    )
  );

drop policy if exists "mcp_audit_logs_provider_insert" on public.mcp_audit_logs;
create policy "mcp_audit_logs_provider_insert"
  on public.mcp_audit_logs
  for insert
  to authenticated
  with check (
    exists (
      select 1
      from public.user_profiles up
      where up.id = (select auth.uid())
        and up.role = 'provider'
    )
  );

-- 2. Clinic Online Booking Availability (0 = Sun .. 6 = Sat)
create table if not exists public.booking_availability (
  weekday smallint primary key check (weekday between 0 and 6),
  time_slots text[] not null default '{}',
  appointment_types text[] not null default array[
    'telehealth_consult',
    'home_nurse_injection',
    'lab_baseline'
  ],
  active boolean not null default true,
  note text not null default '',
  updated_at timestamptz not null default now()
);

drop trigger if exists booking_availability_set_updated_at on public.booking_availability;
create trigger booking_availability_set_updated_at
  before update on public.booking_availability
  for each row execute function public.set_updated_at();

revoke all on public.booking_availability from public, anon, authenticated;
grant select on public.booking_availability to anon, authenticated;
grant insert, update, delete on public.booking_availability to authenticated;

alter table public.booking_availability enable row level security;

drop policy if exists "booking_availability_public_select" on public.booking_availability;
create policy "booking_availability_public_select"
  on public.booking_availability
  for select
  to anon, authenticated
  using (true);

drop policy if exists "booking_availability_provider_write" on public.booking_availability;
create policy "booking_availability_provider_write"
  on public.booking_availability
  for all
  to authenticated
  using (
    exists (
      select 1
      from public.user_profiles up
      where up.id = (select auth.uid())
        and up.role = 'provider'
    )
  )
  with check (
    exists (
      select 1
      from public.user_profiles up
      where up.id = (select auth.uid())
        and up.role = 'provider'
    )
  );

-- Seed sensible clinic hours (Mon–Sat) so /book works immediately
insert into public.booking_availability (weekday, time_slots, appointment_types, active, note)
values
  (0, '{}', array['telehealth_consult'], false, 'Closed Sundays'),
  (1, array['09:00 AM', '10:30 AM', '01:00 PM', '03:00 PM', '04:30 PM'], array['telehealth_consult', 'home_nurse_injection', 'lab_baseline'], true, 'Full clinic & home nurse coverage'),
  (2, array['09:00 AM', '10:30 AM', '01:00 PM', '03:00 PM', '04:30 PM'], array['telehealth_consult', 'home_nurse_injection', 'lab_baseline'], true, 'Full clinic & home nurse coverage'),
  (3, array['09:00 AM', '10:30 AM', '01:00 PM', '03:00 PM', '04:30 PM'], array['telehealth_consult', 'home_nurse_injection', 'lab_baseline'], true, 'Full clinic & home nurse coverage'),
  (4, array['09:00 AM', '10:30 AM', '01:00 PM', '03:00 PM', '04:30 PM'], array['telehealth_consult', 'home_nurse_injection', 'lab_baseline'], true, 'Full clinic & home nurse coverage'),
  (5, array['09:00 AM', '10:30 AM', '01:00 PM', '02:30 PM'], array['telehealth_consult', 'home_nurse_injection', 'lab_baseline'], true, 'Friday clinic & home nurse hours'),
  (6, array['10:00 AM', '11:30 AM', '01:00 PM'], array['home_nurse_injection', 'telehealth_consult'], true, 'Saturday concierge visits')
on conflict (weekday) do nothing;
