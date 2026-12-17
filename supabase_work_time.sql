-- PostgreSQL 14+, one shared clock. Anyone with site access can read and operate it.
begin;
create schema if not exists traffik_private;
create table if not exists traffik_private.work_clock (
  singleton boolean primary key check(singleton), started bigint
);
insert into traffik_private.work_clock values(true,null) on conflict do nothing;
create table if not exists traffik_private.work_spans (
  bucket bigint, source text, spans int8multirange not null, primary key(bucket,source)
);
revoke all on traffik_private.work_clock, traffik_private.work_spans from public, anon, authenticated;

create or replace function public.work_record(device text, batch jsonb)
returns void language plpgsql security definer set search_path = pg_catalog as $$
declare
  t bigint := floor(extract(epoch from now())*1000);
  item jsonb;
  a bigint;
  b bigint;
begin
  if device is null or device not in ('mobile','desktop','tablet') or
     jsonb_typeof(batch) is distinct from 'array' or jsonb_array_length(batch)>128 then
    raise exception 'Invalid batch';
  end if;
  for item in select value from jsonb_array_elements(batch) order by (value->>0)::bigint loop
    a := (item->>0)::bigint;
    b := (item->>1)::bigint;
    if a is null or b is null or a>=b or b-a>300000 or b>t+60000 or a<t-7776000000 then
      raise exception 'Invalid interval';
    end if;
    insert into traffik_private.work_spans as w values
      (a/86400000, device, int8multirange(int8range(a,b)))
      on conflict (bucket,source) do update set spans=w.spans+excluded.spans;
  end loop;
end $$;

-- A stop must refer to the observed start so a stale tab cannot stop a newer timer.
create or replace function public.work_timer(expected bigint)
returns bigint language plpgsql security definer set search_path = pg_catalog as $$
declare
  a bigint;
  t bigint;
begin
  select started into a from traffik_private.work_clock where singleton for update;
  t := floor(extract(epoch from clock_timestamp())*1000);
  if a is distinct from expected then return a; end if;
  if a is null then
    update traffik_private.work_clock set started=t where singleton;
    return t;
  end if;
  if t>a then
    insert into traffik_private.work_spans as w values
      (a/86400000,'timer',int8multirange(int8range(a,t)))
      on conflict (bucket,source) do update set spans=w.spans+excluded.spans;
  end if;
  update traffik_private.work_clock set started=null where singleton;
  return null;
end $$;

create or replace function public.work_history(lo bigint, hi bigint)
returns jsonb language sql stable security definer set search_path = pg_catalog as $$
  select jsonb_build_object('started', started, 'server', floor(extract(epoch from now())*1000),
    'rows', coalesce((
      select jsonb_agg(jsonb_build_array(lower(r),upper(r),source))
      from traffik_private.work_spans w cross join lateral unnest(w.spans) r
      where (source='timer' or bucket between lo/86400000-1 and hi/86400000)
        and upper(r)>lo and lower(r)<hi and hi-lo between 1 and 4320000000
    ),'[]'::jsonb))
  from traffik_private.work_clock where singleton;
$$;
revoke all on function public.work_record(text,jsonb),public.work_timer(bigint),public.work_history(bigint,bigint) from public;
grant execute on function public.work_record(text,jsonb),public.work_timer(bigint),public.work_history(bigint,bigint) to anon,authenticated;
notify pgrst, 'reload schema';
commit;
