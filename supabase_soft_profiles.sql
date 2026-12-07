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

create table if not exists traffik_private.soft_profile_editors (
  user_id uuid primary key references auth.users(id) on delete cascade
);
revoke all on table traffik_private.soft_profile_editors from public, anon, authenticated;
alter table traffik_private.soft_profile_editors enable row level security;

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

  perform pg_advisory_xact_lock(71289, 1);
  insert into public.soft_profile_snapshots (worker_id, profiles)
  select snapshot.worker_id, coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', left(profile.id, 64),
      'name', left(profile.name, 160),
      'age', profile.age,
      'city', left(profile.city, 120),
      'preset_number', profile.preset_number,
      'vk_linked', profile.vk_linked,
      'premium', coalesce(profile.premium, false),
      'population', coalesce(profile.population, 0)
    ) order by profile.position)
    from jsonb_to_recordset(snapshot.profiles) with ordinality as profile(id text, name text, city text, preset_number integer, vk_linked boolean, premium boolean, population integer, age integer, position bigint)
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

create table if not exists traffik_private.soft_profile_credentials (
  worker_id text not null references public.workers(id) on delete cascade,
  profile_id text not null check (profile_id ~ '^[0-9a-f]{64}$'),
  login text,
  password text,
  primary key (worker_id, profile_id)
);
revoke all on table traffik_private.soft_profile_credentials from public, anon, authenticated;
alter table traffik_private.soft_profile_credentials enable row level security;

create or replace function public.publish_soft_profiles_v2(p_snapshots jsonb, p_credentials jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.publish_soft_profiles(p_snapshots);

  insert into traffik_private.soft_profile_credentials as stored (worker_id, profile_id, login, password)
  select incoming.worker_id, incoming.profile_id, nullif(btrim(incoming.login), ''), nullif(incoming.password, '')
  from jsonb_to_recordset(p_credentials) as incoming(worker_id text, profile_id text, login text, password text)
  where exists (
    select 1 from jsonb_to_recordset(p_snapshots) as snapshot(worker_id text, profiles jsonb)
    cross join lateral jsonb_array_elements(snapshot.profiles) as entry(profile)
    where snapshot.worker_id = incoming.worker_id and entry.profile ->> 'id' = incoming.profile_id
  )
  and coalesce(length(incoming.login), 0) <= 512 and coalesce(length(incoming.password), 0) <= 512
  on conflict (worker_id, profile_id) do update set login = excluded.login, password = excluded.password
    where (stored.login, stored.password) is distinct from (excluded.login, excluded.password);

  delete from traffik_private.soft_profile_credentials as stored
  where exists (select 1 from jsonb_array_elements(p_snapshots) as snapshot(value)
    where snapshot.value ->> 'worker_id' = stored.worker_id)
    and not exists (
      select 1 from jsonb_to_recordset(p_credentials) as incoming(worker_id text, profile_id text, login text, password text)
      join public.soft_profile_snapshots snapshot on snapshot.worker_id = incoming.worker_id
      cross join lateral jsonb_array_elements(snapshot.profiles) as entry(profile)
      where incoming.worker_id = stored.worker_id and incoming.profile_id = stored.profile_id
        and entry.profile ->> 'id' = stored.profile_id
        and coalesce(length(incoming.login), 0) <= 512 and coalesce(length(incoming.password), 0) <= 512
    );
end;
$$;
revoke all on function public.publish_soft_profiles_v2(jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.publish_soft_profiles_v2(jsonb, jsonb) to anon, authenticated;

create table if not exists public.soft_profile_premium (
  worker_id text not null references public.workers(id) on delete cascade,
  profile_id text not null check (profile_id ~ '^[0-9a-f]{64}$'),
  primary key (worker_id, profile_id)
);
alter table public.soft_profile_premium add column if not exists subscription_linked boolean not null default false;
alter table public.soft_profile_premium enable row level security;
revoke all on table public.soft_profile_premium from public, anon, authenticated;
grant select on table public.soft_profile_premium to anon, authenticated;
drop policy if exists soft_profile_premium_read on public.soft_profile_premium;
create policy soft_profile_premium_read on public.soft_profile_premium
  for select to anon, authenticated using (true);

create table if not exists traffik_private.soft_profile_subscription_emails (
  worker_id text not null,
  profile_id text not null,
  email text not null,
  primary key (worker_id, profile_id),
  foreign key (worker_id, profile_id) references public.soft_profile_premium(worker_id, profile_id) on delete cascade
);
revoke all on table traffik_private.soft_profile_subscription_emails from public, anon, authenticated;
alter table traffik_private.soft_profile_subscription_emails enable row level security;

create or replace function traffik_private.check_manual_subscription_email()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  added_emails text[];
  previous_cities jsonb := '[]'::jsonb;
begin
  if tg_op = 'UPDATE' then
    previous_cities := coalesce(old.cities, '[]'::jsonb);
  end if;
  select array_agg(lower(btrim(entry.city #>> '{appleId,email}'))) into added_emails
  from jsonb_array_elements(coalesce(new.cities, '[]'::jsonb)) as entry(city)
  where entry.city #>> '{appleId,email}' is not null
    and not exists (
      select 1 from jsonb_array_elements(previous_cities) as previous(city)
      where (previous.city ->> 'id') = (entry.city ->> 'id')
        and lower(btrim(previous.city #>> '{appleId,email}')) = lower(btrim(entry.city #>> '{appleId,email}'))
    );
  if added_emails is not null then
    perform pg_advisory_xact_lock(71289, 2);
    if exists (
      select 1 from traffik_private.soft_profile_subscription_emails where lower(btrim(email)) = any (added_emails)
    ) then
      raise exception 'Subscription email is already in use' using errcode = '23505';
    end if;
  end if;
  return new;
end;
$$;
revoke all on function traffik_private.check_manual_subscription_email() from public, anon, authenticated;
drop trigger if exists check_manual_subscription_email on public.anketas;
create trigger check_manual_subscription_email before insert or update of cities on public.anketas
for each row execute function traffik_private.check_manual_subscription_email();

create or replace function traffik_private.require_soft_editor_key(p_editor_key text)
returns void
language plpgsql
set search_path = ''
as $$
begin
  if p_editor_key is null and exists (
    select 1 from traffik_private.soft_profile_editors where user_id = auth.uid()
  ) then
    return;
  end if;

  if p_editor_key is null or length(p_editor_key) <> 64 or not exists (
    select 1 from traffik_private.soft_premium_key
    where token_hash = sha256(convert_to(p_editor_key, 'UTF8'))
  ) then
    raise exception 'Invalid Premium editor key' using errcode = '42501';
  end if;

end;
$$;
revoke all on function traffik_private.require_soft_editor_key(text) from public, anon, authenticated;

create or replace function traffik_private.require_soft_profile_editor(
  p_worker_id text, p_profile_id text, p_editor_key text
)
returns void
language plpgsql
set search_path = ''
as $$
begin
  -- Public subscription editing for synced profiles (no sign-in required).
  -- Profile membership check below still prevents arbitrary profile IDs.
  if not exists (
    select 1
    from public.soft_profile_snapshots as snapshot
    cross join lateral jsonb_array_elements(snapshot.profiles) as entry(profile)
    where snapshot.worker_id = p_worker_id and entry.profile ->> 'id' = p_profile_id
  ) then
    raise exception 'Unknown synced profile' using errcode = '22023';
  end if;
end;
$$;

revoke all on function traffik_private.require_soft_profile_editor(text, text, text) from public, anon, authenticated;

create or replace function public.get_soft_profile_cards(p_worker_id text, p_editor_key text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Public read-only access to synced credentials and subscription emails.
  -- Anyone with the site's Supabase anon key can call this RPC.
  return jsonb_build_object(
    'cards', coalesce((select jsonb_object_agg(entry.profile ->> 'id', jsonb_build_object(
      'login', credentials.login, 'password', credentials.password, 'email', subscriptions.email
    )) from public.soft_profile_snapshots snapshot
    cross join lateral jsonb_array_elements(snapshot.profiles) as entry(profile)
    left join traffik_private.soft_profile_credentials credentials
      on credentials.worker_id = snapshot.worker_id and credentials.profile_id = (entry.profile ->> 'id')
    left join traffik_private.soft_profile_subscription_emails subscriptions
      on subscriptions.worker_id = snapshot.worker_id and subscriptions.profile_id = (entry.profile ->> 'id')
    where snapshot.worker_id = p_worker_id), '{}'::jsonb),
    'occupied_emails', (select coalesce(jsonb_agg(distinct lower(btrim(email))), '[]'::jsonb)
      from traffik_private.soft_profile_subscription_emails)
  );
end;
$$;
revoke all on function public.get_soft_profile_cards(text, text) from public, anon, authenticated;
grant execute on function public.get_soft_profile_cards(text, text) to anon, authenticated;

create or replace function public.set_soft_profile_premium(
  p_worker_id text, p_profile_id text, p_marked boolean, p_editor_key text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform traffik_private.require_soft_profile_editor(p_worker_id, p_profile_id, p_editor_key);
  if p_marked is null then
    raise exception 'Missing Premium mark' using errcode = '22023';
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

create or replace function public.get_soft_profile_subscription(
  p_worker_id text, p_profile_id text, p_editor_key text
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  stored_email text;
begin
  perform traffik_private.require_soft_profile_editor(p_worker_id, p_profile_id, p_editor_key);
  select email into stored_email
  from traffik_private.soft_profile_subscription_emails
  where worker_id = p_worker_id and profile_id = p_profile_id;
  return stored_email;
end;
$$;

create or replace function public.set_soft_profile_subscription(
  p_worker_id text, p_profile_id text, p_editor_key text, p_email text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  clean_email text := btrim(p_email);
begin
  perform traffik_private.require_soft_profile_editor(p_worker_id, p_profile_id, p_editor_key);
  if clean_email is null or length(clean_email) > 254
    or clean_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then
    raise exception 'Invalid email address' using errcode = '22023';
  end if;

  perform pg_advisory_xact_lock(71289, 2);
  if exists (
    select 1 from traffik_private.soft_profile_subscription_emails
    where lower(btrim(email)) = lower(clean_email) and (worker_id, profile_id) <> (p_worker_id, p_profile_id)
  ) or exists (
    select 1 from public.anketas as anketa
    cross join lateral jsonb_array_elements(coalesce(anketa.cities, '[]'::jsonb)) as entry(city)
    where lower(btrim(entry.city #>> '{appleId,email}')) = lower(clean_email)
  ) then
    raise exception 'Subscription email is already in use' using errcode = '23505';
  end if;

  insert into public.soft_profile_premium (worker_id, profile_id, subscription_linked)
  values (p_worker_id, p_profile_id, true)
  on conflict (worker_id, profile_id) do update set subscription_linked = true;

  insert into traffik_private.soft_profile_subscription_emails (worker_id, profile_id, email)
  values (p_worker_id, p_profile_id, clean_email)
  on conflict (worker_id, profile_id) do update set email = excluded.email;
end;
$$;

revoke all on function public.get_soft_profile_subscription(text, text, text) from public, anon, authenticated;
grant execute on function public.get_soft_profile_subscription(text, text, text) to anon, authenticated;
revoke all on function public.set_soft_profile_subscription(text, text, text, text) from public, anon, authenticated;
grant execute on function public.set_soft_profile_subscription(text, text, text, text) to anon, authenticated;

create or replace function public.get_soft_occupied_emails()
returns jsonb
language sql
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(distinct lower(btrim(email))), '[]'::jsonb)
  from traffik_private.soft_profile_subscription_emails;
$$;
revoke all on function public.get_soft_occupied_emails() from public, anon, authenticated;
grant execute on function public.get_soft_occupied_emails() to anon, authenticated;

create or replace function public.unlink_soft_profile_subscription(
  p_worker_id text, p_profile_id text, p_editor_key text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform traffik_private.require_soft_profile_editor(p_worker_id, p_profile_id, p_editor_key);
  perform pg_advisory_xact_lock(71289, 2);
  delete from traffik_private.soft_profile_subscription_emails
  where worker_id = p_worker_id and profile_id = p_profile_id;
  update public.soft_profile_premium set subscription_linked = false
  where worker_id = p_worker_id and profile_id = p_profile_id;
end;
$$;
revoke all on function public.unlink_soft_profile_subscription(text, text, text) from public, anon, authenticated;
grant execute on function public.unlink_soft_profile_subscription(text, text, text) to anon, authenticated;

-- Disconnect every email attached to synced soft profiles, leaving Premium marks intact.
-- This is intentionally callable without sign-in, like the other soft subscription edits.
create or replace function public.unlink_all_soft_profile_subscriptions()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform pg_advisory_xact_lock(71289, 2);
  delete from traffik_private.soft_profile_subscription_emails
    where worker_id is not null;
  update public.soft_profile_premium set subscription_linked = false
    where subscription_linked = true;
end;
$$;
revoke all on function public.unlink_all_soft_profile_subscriptions() from public, anon, authenticated;
grant execute on function public.unlink_all_soft_profile_subscriptions() to anon, authenticated;

notify pgrst, 'reload schema';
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
