-- NovaLife v2 Flexible Course-Flow Programs, Custom Program Tabs & Peptide Introductions
-- Allows each program version to define custom-named tabs (flow / collection / logs),
-- assigns blocks to tabs, and adds the `peptide_intro` block type.

-- 1. Custom program tabs per version
create table if not exists public.program_tabs (
  id text primary key,
  program_version_id text not null references public.program_versions (id) on delete cascade,
  title text not null,
  subtitle text not null default '',
  layout text not null default 'flow' check (layout in ('flow', 'collection', 'logs')),
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists program_tabs_version_sort_idx
  on public.program_tabs (program_version_id, sort_order);

drop trigger if exists program_tabs_set_updated_at on public.program_tabs;
create trigger program_tabs_set_updated_at
  before update on public.program_tabs
  for each row execute function public.set_updated_at();

-- 2. Link program_blocks to custom program_tabs
alter table public.program_blocks
  add column if not exists tab_id text references public.program_tabs (id) on delete set null;

create index if not exists program_blocks_tab_id_idx
  on public.program_blocks (tab_id);

-- 3. Allow `peptide_intro` in program_blocks and client_program_logs check constraints
alter table public.program_blocks
  drop constraint if exists program_blocks_block_type_check;

alter table public.program_blocks
  add constraint program_blocks_block_type_check check (
    block_type in (
      'medication_protocol',
      'peptide_intro',
      'video_briefing',
      'resource_guide',
      'meal_prep_nutrition',
      'daily_lifestyle_task',
      'structured_checkin_log',
      'nurse_or_lab_milestone'
    )
  );

alter table public.client_program_logs
  drop constraint if exists client_program_logs_block_type_check;

alter table public.client_program_logs
  add constraint client_program_logs_block_type_check check (
    block_type in (
      'medication_protocol',
      'peptide_intro',
      'video_briefing',
      'resource_guide',
      'meal_prep_nutrition',
      'daily_lifestyle_task',
      'structured_checkin_log',
      'nurse_or_lab_milestone'
    )
  );

-- 4. Explicit Data API grants & RLS policy matching workspace conventions
grant select, insert, update, delete on public.program_tabs to anon, authenticated;

alter table public.program_tabs enable row level security;

drop policy if exists "workspace_program_tabs_all" on public.program_tabs;
create policy "workspace_program_tabs_all"
  on public.program_tabs for all to anon, authenticated using (true) with check (true);
