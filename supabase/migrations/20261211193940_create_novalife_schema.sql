-- NovaLife Concierge relational schema

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- 1. Nurses
create table public.nurses (
  id text primary key,
  full_name text not null,
  credentials text not null,
  specialty text not null,
  service_area text not null,
  rating numeric(3, 2) not null default 5.00 check (rating >= 0 and rating <= 5),
  completed_visits integer not null default 0 check (completed_visits >= 0),
  available boolean not null default true,
  bio text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger nurses_set_updated_at
  before update on public.nurses
  for each row execute function public.set_updated_at();

-- 2. Clients
create table public.clients (
  id text primary key,
  full_name text not null,
  email text not null,
  phone text not null default '',
  location text not null default '',
  occupation text not null default '',
  status text not null default 'pending_review'
    check (status in ('pending_review', 'approved_onboarding', 'active')),
  invite_code text not null default 'LARRY-VIP',
  primary_goals text[] not null default '{}',
  schedule_style text not null default '',
  allergies text not null default 'None',
  current_medications text not null default 'None',
  prefer_home_nurse boolean not null default true,
  intake_notes text not null default '',
  intake_submitted_at text not null,
  provider_note text not null default '',
  joined_at text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index clients_status_idx on public.clients (status);

create trigger clients_set_updated_at
  before update on public.clients
  for each row execute function public.set_updated_at();

-- 3. Programs (templates, open lifestyle programs, and client-specific custom programs)
create table public.programs (
  id text primary key,
  title text not null,
  subtitle text not null default '',
  kind text not null check (kind in ('basic_template', 'open_lifestyle', 'custom')),
  target_audience text not null default '',
  duration_weeks integer not null default 8 check (duration_weeks > 0),
  summary text not null default '',
  highlights text[] not null default '{}',
  includes_nurse_support boolean not null default false,
  peptides jsonb not null default '[]'::jsonb,
  products jsonb not null default '[]'::jsonb,
  assigned_client_id text references public.clients (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index programs_assigned_client_id_idx on public.programs (assigned_client_id);
create index programs_kind_idx on public.programs (kind);

create trigger programs_set_updated_at
  before update on public.programs
  for each row execute function public.set_updated_at();

-- 4. Client onboarding checklist steps
create table public.client_onboarding_steps (
  id bigint generated always as identity primary key,
  client_id text not null references public.clients (id) on delete cascade,
  step_key text not null,
  title text not null,
  description text not null,
  completed boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (client_id, step_key)
);

create index client_onboarding_steps_client_id_idx on public.client_onboarding_steps (client_id);

create trigger client_onboarding_steps_set_updated_at
  before update on public.client_onboarding_steps
  for each row execute function public.set_updated_at();

-- 5. Client active peptides
create table public.client_peptides (
  id text primary key,
  client_id text not null references public.clients (id) on delete cascade,
  name text not null,
  category text not null,
  dosage text not null,
  frequency text not null,
  timing text not null,
  route text not null check (route in ('SubQ Injection', 'IM Injection', 'Oral / Sublingual')),
  administered_by text not null check (administered_by in ('self', 'nurse')),
  status text not null default 'active' check (status in ('active', 'paused')),
  vial_remaining_pct integer not null default 100 check (vial_remaining_pct between 0 and 100),
  instructions text not null default '',
  taken_today boolean not null default false,
  last_taken_at text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index client_peptides_client_id_idx on public.client_peptides (client_id);

create trigger client_peptides_set_updated_at
  before update on public.client_peptides
  for each row execute function public.set_updated_at();

-- 6. Client assigned programs (join table)
create table public.client_programs (
  client_id text not null references public.clients (id) on delete cascade,
  program_id text not null references public.programs (id) on delete cascade,
  assigned_at timestamptz not null default now(),
  primary key (client_id, program_id)
);

create index client_programs_program_id_idx on public.client_programs (program_id);

-- 7. Appointments
create table public.appointments (
  id text primary key,
  client_id text not null references public.clients (id) on delete cascade,
  client_name text not null,
  type text not null check (type in ('home_nurse_injection', 'telehealth_consult', 'lab_baseline')),
  title text not null,
  date_label text not null,
  time_slot text not null,
  location_or_link text not null,
  nurse_id text references public.nurses (id) on delete set null,
  nurse_name text,
  peptide_name text,
  dosage text,
  status text not null default 'scheduled'
    check (status in ('scheduled', 'en_route', 'completed', 'cancelled')),
  notes text,
  clinical_visit_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index appointments_client_id_idx on public.appointments (client_id);
create index appointments_nurse_id_idx on public.appointments (nurse_id);
create index appointments_status_idx on public.appointments (status);

create trigger appointments_set_updated_at
  before update on public.appointments
  for each row execute function public.set_updated_at();

-- Explicit Data API grants
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on public.nurses to anon, authenticated;
grant select, insert, update, delete on public.clients to anon, authenticated;
grant select, insert, update, delete on public.programs to anon, authenticated;
grant select, insert, update, delete on public.client_onboarding_steps to anon, authenticated;
grant select, insert, update, delete on public.client_peptides to anon, authenticated;
grant select, insert, update, delete on public.client_programs to anon, authenticated;
grant select, insert, update, delete on public.appointments to anon, authenticated;
grant usage, select on all sequences in schema public to anon, authenticated;

-- Enable Row Level Security on every exposed table
alter table public.nurses enable row level security;
alter table public.clients enable row level security;
alter table public.programs enable row level security;
alter table public.client_onboarding_steps enable row level security;
alter table public.client_peptides enable row level security;
alter table public.client_programs enable row level security;
alter table public.appointments enable row level security;

-- Workspace access policies (prototype multi-role mode; replace with auth.uid() / role-scoped policies when Supabase Auth is added)
create policy "workspace_nurses_select" on public.nurses for select to anon, authenticated using (true);
create policy "workspace_nurses_insert" on public.nurses for insert to anon, authenticated with check (true);
create policy "workspace_nurses_update" on public.nurses for update to anon, authenticated using (true) with check (true);
create policy "workspace_nurses_delete" on public.nurses for delete to anon, authenticated using (true);

create policy "workspace_clients_select" on public.clients for select to anon, authenticated using (true);
create policy "workspace_clients_insert" on public.clients for insert to anon, authenticated with check (true);
create policy "workspace_clients_update" on public.clients for update to anon, authenticated using (true) with check (true);
create policy "workspace_clients_delete" on public.clients for delete to anon, authenticated using (true);

create policy "workspace_programs_select" on public.programs for select to anon, authenticated using (true);
create policy "workspace_programs_insert" on public.programs for insert to anon, authenticated with check (true);
create policy "workspace_programs_update" on public.programs for update to anon, authenticated using (true) with check (true);
create policy "workspace_programs_delete" on public.programs for delete to anon, authenticated using (true);

create policy "workspace_client_onboarding_steps_select" on public.client_onboarding_steps for select to anon, authenticated using (true);
create policy "workspace_client_onboarding_steps_insert" on public.client_onboarding_steps for insert to anon, authenticated with check (true);
create policy "workspace_client_onboarding_steps_update" on public.client_onboarding_steps for update to anon, authenticated using (true) with check (true);
create policy "workspace_client_onboarding_steps_delete" on public.client_onboarding_steps for delete to anon, authenticated using (true);

create policy "workspace_client_peptides_select" on public.client_peptides for select to anon, authenticated using (true);
create policy "workspace_client_peptides_insert" on public.client_peptides for insert to anon, authenticated with check (true);
create policy "workspace_client_peptides_update" on public.client_peptides for update to anon, authenticated using (true) with check (true);
create policy "workspace_client_peptides_delete" on public.client_peptides for delete to anon, authenticated using (true);

create policy "workspace_client_programs_select" on public.client_programs for select to anon, authenticated using (true);
create policy "workspace_client_programs_insert" on public.client_programs for insert to anon, authenticated with check (true);
create policy "workspace_client_programs_update" on public.client_programs for update to anon, authenticated using (true) with check (true);
create policy "workspace_client_programs_delete" on public.client_programs for delete to anon, authenticated using (true);

create policy "workspace_appointments_select" on public.appointments for select to anon, authenticated using (true);
create policy "workspace_appointments_insert" on public.appointments for insert to anon, authenticated with check (true);
create policy "workspace_appointments_update" on public.appointments for update to anon, authenticated using (true) with check (true);
create policy "workspace_appointments_delete" on public.appointments for delete to anon, authenticated using (true);
