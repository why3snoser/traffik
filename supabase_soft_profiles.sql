begin;

create schema if not exists traffik_private;
revoke all on schema traffik_private from public, anon, authenticated;

create table if not exists traffik_private.soft_sync_key (
  singleton boolean primary key default true check (singleton),
  token_hash bytea not null check (octet_length(token_hash) = 32)
);
revoke all on table traffik_private.soft_sync_key from public, anon, authenticated;
alter table traffik_private.soft_sync_key enable row level security;

create table if not exists traffik_private.soft_premium_key (
  singleton boolean primary key default true check (singleton),
  token_hash bytea not null check (octet_length(token_hash) = 32)
);
revoke all on table traffik_private.soft_premium_key from public, anon, authenticated;
alter table traffik_private.soft_premium_key enable row level security;

create table if not exists public.soft_profile_snapshots (
  worker_id text primary key references public.workers(id) on delete cascade,
  profiles jsonb not null check (jsonb_typeof(profiles) = 'array'),
  updated_at timestamptz not null default now()
);

alter table public.soft_profile_snapshots enable row level security;
revoke all on table public.soft_profile_snapshots from public, anon, authenticated;
grant select on table public.soft_profile_snapshots to anon, authenticated;
drop policy if exists soft_profiles_read on public.soft_profile_snapshots;
create policy soft_profiles_read on public.soft_profile_snapshots
  for select to anon, authenticated using (true);

create or replace function public.publish_soft_profiles(p_snapshots jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  sync_token text := nullif(current_setting('request.headers', true), '')::jsonb ->> 'x-traffik-sync';
begin
  if sync_token is null or not exists (
    select 1 from traffik_private.soft_sync_key
    where token_hash = sha256(convert_to(sync_token, 'UTF8'))
  ) then
    raise exception 'Invalid sync key' using errcode = '42501';
  end if;

  insert into public.soft_profile_snapshots (worker_id, profiles)
  select snapshot.worker_id, coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', left(profile.id, 64),
      'name', left(profile.name, 160),
      'city', left(profile.city, 120),
      'preset_number', profile.preset_number,
      'premium', coalesce(profile.premium, false)
    ) order by profile.name, profile.id)
    from jsonb_to_recordset(snapshot.profiles) as profile(id text, name text, city text, preset_number integer, premium boolean)
    where profile.id is not null and profile.name is not null
  ), '[]'::jsonb)
  from jsonb_to_recordset(p_snapshots) as snapshot(worker_id text, profiles jsonb)
  order by snapshot.worker_id
  on conflict (worker_id) do update
    set profiles = excluded.profiles, updated_at = now()
    where soft_profile_snapshots.profiles is distinct from excluded.profiles;
end;
$$;

revoke all on function public.publish_soft_profiles(jsonb) from public, anon, authenticated;
grant execute on function public.publish_soft_profiles(jsonb) to anon, authenticated;

create table if not exists public.soft_profile_premium (
  worker_id text not null references public.workers(id) on delete cascade,
  profile_id text not null check (profile_id ~ '^[0-9a-f]{64}$'),
  primary key (worker_id, profile_id)
);
alter table public.soft_profile_premium enable row level security;
revoke all on table public.soft_profile_premium from public, anon, authenticated;
grant select on table public.soft_profile_premium to anon, authenticated;
drop policy if exists soft_profile_premium_read on public.soft_profile_premium;
create policy soft_profile_premium_read on public.soft_profile_premium
  for select to anon, authenticated using (true);

create or replace function public.set_soft_profile_premium(
  p_worker_id text, p_profile_id text, p_marked boolean, p_editor_key text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_editor_key is null or length(p_editor_key) <> 64 or not exists (
    select 1 from traffik_private.soft_premium_key
    where token_hash = sha256(convert_to(p_editor_key, 'UTF8'))
  ) then
    raise exception 'Invalid Premium editor key' using errcode = '42501';
  end if;

  if p_marked is null or not exists (
    select 1
    from public.soft_profile_snapshots as snapshot
    cross join lateral jsonb_array_elements(snapshot.profiles) as entry(profile)
    where snapshot.worker_id = p_worker_id and entry.profile ->> 'id' = p_profile_id
  ) then
    raise exception 'Unknown synced profile' using errcode = '22023';
  end if;

  if p_marked then
    insert into public.soft_profile_premium (worker_id, profile_id)
    values (p_worker_id, p_profile_id)
    on conflict do nothing;
  else
    delete from public.soft_profile_premium
    where worker_id = p_worker_id and profile_id = p_profile_id;
  end if;
end;
$$;

revoke all on function public.set_soft_profile_premium(text, text, boolean, text) from public, anon, authenticated;
grant execute on function public.set_soft_profile_premium(text, text, boolean, text) to anon, authenticated;

commit;

with new_key as materialized (
  select replace(gen_random_uuid()::text, '-', '') ||
         replace(gen_random_uuid()::text, '-', '') as value
), saved_key as (
  insert into traffik_private.soft_premium_key (token_hash)
  select sha256(convert_to(value, 'UTF8')) from new_key
  on conflict (singleton) do nothing
  returning singleton
)
select value as premium_key from new_key, saved_key;
