-- NovaLife Real User Accounts & Supabase Auth Integration
-- Links auth.users to public.user_profiles, public.clients, and public.nurses
-- with automatic account provisioning on signup and strict RLS on user_profiles.

-- 1. Link clients & nurses tables to auth.users
alter table public.clients
  add column if not exists auth_user_id uuid references auth.users (id) on delete set null;

alter table public.nurses
  add column if not exists auth_user_id uuid references auth.users (id) on delete set null;

create unique index if not exists clients_auth_user_id_uniq
  on public.clients (auth_user_id)
  where auth_user_id is not null;

create unique index if not exists nurses_auth_user_id_uniq
  on public.nurses (auth_user_id)
  where auth_user_id is not null;

create index if not exists clients_email_lower_idx
  on public.clients (lower(email));

-- 2. Authoritative User Account Profiles (1:1 with auth.users)
create table if not exists public.user_profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  full_name text not null default '',
  role text not null default 'client'
    check (role in ('client', 'provider', 'nurse')),
  client_id text references public.clients (id) on delete set null,
  nurse_id text references public.nurses (id) on delete set null,
  onboarding_goals text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists user_profiles_client_id_idx
  on public.user_profiles (client_id)
  where client_id is not null;

create index if not exists user_profiles_nurse_id_idx
  on public.user_profiles (nurse_id)
  where nurse_id is not null;

create index if not exists user_profiles_role_idx
  on public.user_profiles (role);

drop trigger if exists user_profiles_set_updated_at on public.user_profiles;
create trigger user_profiles_set_updated_at
  before update on public.user_profiles
  for each row execute function public.set_updated_at();

-- Explicit least-privilege Data API grants on user_profiles:
-- Authenticated users may read their own row and update only safe personal fields
-- (never role, client_id, or nurse_id).
revoke all on public.user_profiles from public, anon, authenticated;
grant select on public.user_profiles to authenticated;
grant update (full_name, onboarding_goals) on public.user_profiles to authenticated;

alter table public.user_profiles enable row level security;

drop policy if exists "user_profiles_select_own" on public.user_profiles;
create policy "user_profiles_select_own"
  on public.user_profiles
  for select
  to authenticated
  using ((select auth.uid()) = id);

drop policy if exists "user_profiles_update_own" on public.user_profiles;
create policy "user_profiles_update_own"
  on public.user_profiles
  for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- 3. Private schema for privileged Auth provisioning trigger
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create or replace function private.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email text;
  v_full_name text;
  v_phone text;
  v_location text;
  v_occupation text;
  v_goals text[];
  v_app_role text;
  v_role text;
  v_client_id text;
  v_requested_nurse_id text;
  v_nurse_id text;
  v_today text;
begin
  v_email := lower(btrim(coalesce(new.email, '')));
  v_full_name := btrim(coalesce(new.raw_user_meta_data ->> 'full_name', ''));
  if v_full_name = '' then
    v_full_name := initcap(replace(split_part(v_email, '@', 1), '.', ' '));
  end if;
  if v_full_name = '' then
    v_full_name := 'NovaLife Member';
  end if;

  v_phone := btrim(coalesce(new.raw_user_meta_data ->> 'phone', ''));
  v_location := btrim(coalesce(new.raw_user_meta_data ->> 'location', ''));
  v_occupation := btrim(coalesce(new.raw_user_meta_data ->> 'occupation', ''));

  select coalesce(array_agg(elem), '{}'::text[])
    into v_goals
  from jsonb_array_elements_text(
    case
      when jsonb_typeof(new.raw_user_meta_data -> 'onboarding_goals') = 'array'
        then new.raw_user_meta_data -> 'onboarding_goals'
      else '[]'::jsonb
    end
  ) as elem;

  -- Never read role from user_metadata (user-editable).
  -- Only trust raw_app_meta_data (service_role / admin managed).
  v_app_role := lower(btrim(coalesce(new.raw_app_meta_data ->> 'app_role', 'client')));
  if v_app_role in ('client', 'provider', 'nurse') then
    v_role := v_app_role;
  else
    v_role := 'client';
  end if;

  v_requested_nurse_id := nullif(btrim(coalesce(new.raw_app_meta_data ->> 'nurse_id', '')), '');
  v_today := to_char(timezone('UTC', now()), 'YYYY-MM-DD');

  if v_role = 'nurse' and v_requested_nurse_id is not null then
    select n.id into v_nurse_id from public.nurses n where n.id = v_requested_nurse_id;
    if v_nurse_id is not null then
      update public.nurses
        set auth_user_id = new.id
        where id = v_nurse_id
          and auth_user_id is null;
    end if;
  end if;

  if v_role = 'client' then
    -- Link to an existing unlinked client record with the same email if present
    select c.id
      into v_client_id
    from public.clients c
    where lower(btrim(c.email)) = v_email
      and c.auth_user_id is null
    order by c.created_at desc
    limit 1;

    if v_client_id is not null then
      update public.clients
      set
        auth_user_id = new.id,
        full_name = case when btrim(full_name) = '' then v_full_name else full_name end,
        phone = case when btrim(phone) = '' and v_phone <> '' then v_phone else phone end,
        location = case when btrim(location) = '' and v_location <> '' then v_location else location end,
        occupation = case when btrim(occupation) = '' and v_occupation <> '' then v_occupation else occupation end,
        primary_goals = case
          when cardinality(primary_goals) = 0 and cardinality(v_goals) > 0 then v_goals
          else primary_goals
        end
      where id = v_client_id;
    else
      v_client_id := 'client-' || substr(replace(new.id::text, '-', ''), 1, 16);

      insert into public.clients (
        id,
        auth_user_id,
        full_name,
        email,
        phone,
        location,
        occupation,
        status,
        invite_code,
        primary_goals,
        schedule_style,
        allergies,
        current_medications,
        prefer_home_nurse,
        intake_notes,
        intake_submitted_at,
        provider_note,
        joined_at
      ) values (
        v_client_id,
        new.id,
        v_full_name,
        v_email,
        v_phone,
        case when v_location <> '' then v_location else 'Metro Area' end,
        case when v_occupation <> '' then v_occupation else 'Private Client' end,
        'pending_review',
        'ACCOUNT-SIGNUP',
        case when cardinality(v_goals) > 0 then v_goals else array['Longevity & Optimization'] end,
        'New member onboarding',
        'None reported',
        'None reported',
        true,
        '',
        v_today,
        'Account created during onboarding — awaiting qualification intake or Sir Larry review.',
        v_today
      );

      insert into public.client_onboarding_steps (
        client_id,
        step_key,
        title,
        description,
        completed,
        sort_order
      ) values
        (
          v_client_id,
          'step-protocol',
          'Review Your Approved Protocol',
          'Understand your peptide schedule, expected milestones in Weeks 1–4, and what to track daily.',
          false,
          1
        ),
        (
          v_client_id,
          'step-storage',
          'Cold-Chain Storage & Prep Guide',
          'Keep reconstituted vials refrigerated (2–8 °C), sanitize tops before draw, and follow nurse guidance.',
          false,
          2
        ),
        (
          v_client_id,
          'step-consent',
          'Confirm Telehealth Consent & Safety',
          'Acknowledge clinical check-in guidelines and emergency contact details with Sir Larry’s care team.',
          false,
          3
        ),
        (
          v_client_id,
          'step-kickoff',
          'Book Your Kickoff Consult or First Nurse Visit',
          'Schedule a 15-min onboarding call or have a registered nurse visit you for your first injection.',
          false,
          4
        )
      on conflict (client_id, step_key) do nothing;
    end if;
  end if;

  insert into public.user_profiles (
    id,
    email,
    full_name,
    role,
    client_id,
    nurse_id,
    onboarding_goals
  ) values (
    new.id,
    v_email,
    v_full_name,
    v_role,
    v_client_id,
    v_nurse_id,
    v_goals
  )
  on conflict (id) do update
    set
      email = excluded.email,
      full_name = excluded.full_name,
      client_id = coalesce(public.user_profiles.client_id, excluded.client_id),
      updated_at = now();

  return new;
end;
$$;

revoke all on function private.handle_new_auth_user() from public, anon, authenticated;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_auth_user();
