-- NovaLife v2 Clinical Concierge Program OS migration
-- Adds versioned program blueprints, phases, composable blocks,
-- stateful client enrollments, per-client overrides, and append-only telemetry logs.

-- 1. Extend existing programs catalog table
alter table public.programs
  add column if not exists category text not null default 'Executive Longevity',
  add column if not exists status text not null default 'published',
  add column if not exists latest_version_id text,
  add column if not exists cover_accent text not null default '#10281E';

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'programs_status_check'
      and conrelid = 'public.programs'::regclass
  ) then
    alter table public.programs
      add constraint programs_status_check
      check (status in ('draft', 'published', 'archived'));
  end if;
end $$;

-- 2. Immutable/versioned program blueprints
create table if not exists public.program_versions (
  id text primary key,
  program_id text not null references public.programs (id) on delete cascade,
  version_number integer not null check (version_number > 0),
  status text not null default 'draft' check (status in ('draft', 'published', 'archived')),
  duration_days integer not null default 56 check (duration_days > 0),
  changelog text not null default '',
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (program_id, version_number)
);

create index if not exists program_versions_program_status_idx
  on public.program_versions (program_id, status);
create index if not exists program_versions_program_num_idx
  on public.program_versions (program_id, version_number desc);

drop trigger if exists program_versions_set_updated_at on public.program_versions;
create trigger program_versions_set_updated_at
  before update on public.program_versions
  for each row execute function public.set_updated_at();

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'programs_latest_version_id_fkey'
      and conrelid = 'public.programs'::regclass
  ) then
    alter table public.programs
      add constraint programs_latest_version_id_fkey
      foreign key (latest_version_id) references public.program_versions (id) on delete set null;
  end if;
end $$;

create index if not exists programs_latest_version_id_idx
  on public.programs (latest_version_id);

-- 3. Program phases (ordered day ranges within a version)
create table if not exists public.program_phases (
  id text primary key,
  program_version_id text not null references public.program_versions (id) on delete cascade,
  phase_index integer not null check (phase_index >= 1),
  title text not null,
  goal text not null default '',
  start_day integer not null check (start_day >= 1),
  end_day integer not null check (end_day >= start_day),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (program_version_id, phase_index)
);

create index if not exists program_phases_version_start_idx
  on public.program_phases (program_version_id, start_day);

drop trigger if exists program_phases_set_updated_at on public.program_phases;
create trigger program_phases_set_updated_at
  before update on public.program_phases
  for each row execute function public.set_updated_at();

-- 4. Composable typed program blocks
create table if not exists public.program_blocks (
  id text primary key,
  program_version_id text not null references public.program_versions (id) on delete cascade,
  phase_id text references public.program_phases (id) on delete set null,
  block_type text not null check (
    block_type in (
      'medication_protocol',
      'video_briefing',
      'resource_guide',
      'meal_prep_nutrition',
      'daily_lifestyle_task',
      'structured_checkin_log',
      'nurse_or_lab_milestone'
    )
  ),
  pillar text not null check (
    pillar in ('clinical', 'nutrition', 'lifestyle', 'education', 'telemetry')
  ),
  authority text not null check (
    authority in ('clinician_locked', 'client_flexible')
  ),
  title text not null,
  subtitle text not null default '',
  sort_order integer not null default 0,
  schedule jsonb not null,
  payload jsonb not null,
  is_required boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists program_blocks_version_sort_idx
  on public.program_blocks (program_version_id, sort_order);
create index if not exists program_blocks_phase_id_idx
  on public.program_blocks (phase_id);
create index if not exists program_blocks_type_idx
  on public.program_blocks (block_type);

drop trigger if exists program_blocks_set_updated_at on public.program_blocks;
create trigger program_blocks_set_updated_at
  before update on public.program_blocks
  for each row execute function public.set_updated_at();

-- 5. Stateful client enrollments (pinned to a published program_version)
create table if not exists public.program_enrollments (
  id text primary key,
  client_id text not null references public.clients (id) on delete cascade,
  program_id text not null references public.programs (id) on delete cascade,
  program_version_id text not null references public.program_versions (id) on delete restrict,
  status text not null default 'active' check (
    status in ('active', 'paused', 'completed', 'archived')
  ),
  start_date date not null default current_date,
  timezone text not null default 'America/Los_Angeles',
  paused_at timestamptz,
  paused_days_total integer not null default 0 check (paused_days_total >= 0),
  assigned_by text not null default 'provider' check (assigned_by in ('provider', 'self')),
  clinician_notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists program_enrollments_active_unique_idx
  on public.program_enrollments (client_id, program_id)
  where status = 'active';
create index if not exists program_enrollments_client_status_idx
  on public.program_enrollments (client_id, status);
create index if not exists program_enrollments_program_id_idx
  on public.program_enrollments (program_id);
create index if not exists program_enrollments_version_id_idx
  on public.program_enrollments (program_version_id);

drop trigger if exists program_enrollments_set_updated_at on public.program_enrollments;
create trigger program_enrollments_set_updated_at
  before update on public.program_enrollments
  for each row execute function public.set_updated_at();

-- 6. Per-client enrollment block overrides (customize without mutating templates)
create table if not exists public.enrollment_block_overrides (
  id text primary key,
  enrollment_id text not null references public.program_enrollments (id) on delete cascade,
  block_id text not null references public.program_blocks (id) on delete cascade,
  action text not null check (action in ('modify', 'disable', 'replace_schedule')),
  override_title text,
  override_schedule jsonb,
  override_payload jsonb,
  reason text not null default '',
  created_by text not null default 'provider' check (created_by in ('provider', 'nurse', 'client')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (enrollment_id, block_id)
);

create index if not exists enrollment_block_overrides_enrollment_id_idx
  on public.enrollment_block_overrides (enrollment_id);
create index if not exists enrollment_block_overrides_block_id_idx
  on public.enrollment_block_overrides (block_id);

drop trigger if exists enrollment_block_overrides_set_updated_at on public.enrollment_block_overrides;
create trigger enrollment_block_overrides_set_updated_at
  before update on public.enrollment_block_overrides
  for each row execute function public.set_updated_at();

-- 7. Append-only client telemetry & adherence ledger
create table if not exists public.client_program_logs (
  id text primary key,
  client_id text not null references public.clients (id) on delete cascade,
  enrollment_id text not null references public.program_enrollments (id) on delete cascade,
  block_id text not null references public.program_blocks (id) on delete restrict,
  block_type text not null check (
    block_type in (
      'medication_protocol',
      'video_briefing',
      'resource_guide',
      'meal_prep_nutrition',
      'daily_lifestyle_task',
      'structured_checkin_log',
      'nurse_or_lab_milestone'
    )
  ),
  pillar text not null check (
    pillar in ('clinical', 'nutrition', 'lifestyle', 'education', 'telemetry')
  ),
  log_date date not null,
  program_day integer not null check (program_day >= 1),
  status text not null check (status in ('completed', 'partial', 'skipped', 'flagged')),
  metric_value numeric(6, 2),
  entry jsonb not null default '{}'::jsonb,
  logged_by text not null default 'client' check (logged_by in ('client', 'nurse', 'provider')),
  logged_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index if not exists client_program_logs_client_date_idx
  on public.client_program_logs (client_id, log_date desc, logged_at desc);
create index if not exists client_program_logs_enrollment_date_idx
  on public.client_program_logs (enrollment_id, log_date desc);
create index if not exists client_program_logs_client_block_date_idx
  on public.client_program_logs (client_id, block_id, log_date desc);
create index if not exists client_program_logs_block_id_idx
  on public.client_program_logs (block_id);
create index if not exists client_program_logs_flagged_idx
  on public.client_program_logs (client_id, log_date desc)
  where status = 'flagged';

-- 8. Connect appointments to program enrollments & nurse milestones
alter table public.appointments
  add column if not exists enrollment_id text references public.program_enrollments (id) on delete set null,
  add column if not exists milestone_block_id text references public.program_blocks (id) on delete set null;

create index if not exists appointments_enrollment_id_idx
  on public.appointments (enrollment_id);
create index if not exists appointments_milestone_block_id_idx
  on public.appointments (milestone_block_id);

-- 9. Explicit Data API grants
grant select, insert, update, delete on public.program_versions to anon, authenticated;
grant select, insert, update, delete on public.program_phases to anon, authenticated;
grant select, insert, update, delete on public.program_blocks to anon, authenticated;
grant select, insert, update, delete on public.program_enrollments to anon, authenticated;
grant select, insert, update, delete on public.enrollment_block_overrides to anon, authenticated;
grant select, insert, update, delete on public.client_program_logs to anon, authenticated;

-- 10. Row Level Security (prototype workspace policies matching base migration)
alter table public.program_versions enable row level security;
alter table public.program_phases enable row level security;
alter table public.program_blocks enable row level security;
alter table public.program_enrollments enable row level security;
alter table public.enrollment_block_overrides enable row level security;
alter table public.client_program_logs enable row level security;

drop policy if exists "workspace_program_versions_all" on public.program_versions;
create policy "workspace_program_versions_all"
  on public.program_versions for all to anon, authenticated using (true) with check (true);

drop policy if exists "workspace_program_phases_all" on public.program_phases;
create policy "workspace_program_phases_all"
  on public.program_phases for all to anon, authenticated using (true) with check (true);

drop policy if exists "workspace_program_blocks_all" on public.program_blocks;
create policy "workspace_program_blocks_all"
  on public.program_blocks for all to anon, authenticated using (true) with check (true);

drop policy if exists "workspace_program_enrollments_all" on public.program_enrollments;
create policy "workspace_program_enrollments_all"
  on public.program_enrollments for all to anon, authenticated using (true) with check (true);

drop policy if exists "workspace_enrollment_block_overrides_all" on public.enrollment_block_overrides;
create policy "workspace_enrollment_block_overrides_all"
  on public.enrollment_block_overrides for all to anon, authenticated using (true) with check (true);

drop policy if exists "workspace_client_program_logs_all" on public.client_program_logs;
create policy "workspace_client_program_logs_all"
  on public.client_program_logs for all to anon, authenticated using (true) with check (true);
