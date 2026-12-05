begin;

create schema if not exists traffik_private;
revoke all on schema traffik_private from public, anon, authenticated;

create table if not exists traffik_private.soft_sync_key (
  singleton boolean primary key default true check (singleton),
  token_hash bytea not null check (octet_length(token_hash) = 32)
);
revoke all on table traffik_private.soft_sync_key from public, anon, authenticated;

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
      'premium', coalesce(profile.premium, false)
    ) order by profile.name, profile.id)
    from jsonb_to_recordset(snapshot.profiles) as profile(id text, name text, city text, premium boolean)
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

commit;
