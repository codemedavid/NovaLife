-- Add per-program qualification requirement for client Explore enrollment
-- Allows providers to require clinical qualification (optionally pinned to a specific flow)
-- before a client can join a program from Explore.

alter table public.programs
  add column if not exists requires_qualification boolean not null default false,
  add column if not exists qualification_flow_id text references public.qualification_flows (id) on delete set null;

create index if not exists programs_qualification_flow_id_idx
  on public.programs (qualification_flow_id)
  where qualification_flow_id is not null;
