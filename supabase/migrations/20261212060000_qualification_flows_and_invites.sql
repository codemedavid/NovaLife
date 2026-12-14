-- NovaLife Customizable Qualification Flows & Trackable Client Invite Links
-- Enables program- and medication-specific Hims/Hers & &you style onboarding flows.

-- 1. Qualification Flows (reusable, customizable step-by-step intake definitions)
create table if not exists public.qualification_flows (
  id text primary key,
  slug text not null unique,
  title text not null,
  subtitle text not null default '',
  category text not null default 'general'
    check (
      category in (
        'glp1_weight_loss',
        'peptides',
        'longevity',
        'hormone_optimization',
        'sleep_recovery',
        'general'
      )
    ),
  status text not null default 'published'
    check (status in ('draft', 'published', 'archived')),
  estimated_minutes integer not null default 3 check (estimated_minutes > 0),
  accent_color text not null default '#10281E',
  config jsonb not null default '{}'::jsonb,
  steps jsonb not null default '[]'::jsonb,
  linked_program_ids text[] not null default '{}',
  linked_medications text[] not null default '{}',
  default_recommended_program_id text references public.programs (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists qualification_flows_status_idx
  on public.qualification_flows (status);
create index if not exists qualification_flows_category_idx
  on public.qualification_flows (category);

drop trigger if exists qualification_flows_set_updated_at on public.qualification_flows;
create trigger qualification_flows_set_updated_at
  before update on public.qualification_flows
  for each row execute function public.set_updated_at();

-- 2. Trackable Qualification Invites (generated from Admin -> Add Client / Flows)
create table if not exists public.qualification_invites (
  id text primary key,
  token text not null unique,
  flow_id text not null references public.qualification_flows (id) on delete cascade,
  program_id text references public.programs (id) on delete set null,
  recipient_name text,
  recipient_email text,
  recipient_phone text,
  personal_note text,
  status text not null default 'sent'
    check (status in ('sent', 'opened', 'completed', 'expired')),
  client_id text references public.clients (id) on delete set null,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists qualification_invites_flow_id_idx
  on public.qualification_invites (flow_id);
create index if not exists qualification_invites_status_idx
  on public.qualification_invites (status);
create index if not exists qualification_invites_client_id_idx
  on public.qualification_invites (client_id);

drop trigger if exists qualification_invites_set_updated_at on public.qualification_invites;
create trigger qualification_invites_set_updated_at
  before update on public.qualification_invites
  for each row execute function public.set_updated_at();

-- 3. Store structured qualification answers, biometrics, and clinical flags on clients
alter table public.clients
  add column if not exists intake_payload jsonb not null default '{}'::jsonb;

-- 4. Explicit Data API grants & RLS matching workspace conventions
grant select, insert, update, delete on public.qualification_flows to anon, authenticated;
grant select, insert, update, delete on public.qualification_invites to anon, authenticated;

alter table public.qualification_flows enable row level security;
alter table public.qualification_invites enable row level security;

drop policy if exists "workspace_qualification_flows_all" on public.qualification_flows;
create policy "workspace_qualification_flows_all"
  on public.qualification_flows for all to anon, authenticated using (true) with check (true);

drop policy if exists "workspace_qualification_invites_all" on public.qualification_invites;
create policy "workspace_qualification_invites_all"
  on public.qualification_invites for all to anon, authenticated using (true) with check (true);
