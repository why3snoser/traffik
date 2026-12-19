-- Frees subscription emails of soft profiles that no longer exist in the soft.
-- Runs after every changed snapshot publish. A worker whose new snapshot is empty is skipped on purpose,
-- so an accidental empty publish cannot wipe all email links.
-- Undo: drop trigger purge_orphan_subscription_emails on public.soft_profile_snapshots;

create or replace function traffik_private.purge_orphan_subscription_emails()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if jsonb_typeof(new.profiles) = 'array' and jsonb_array_length(new.profiles) > 0 then
    perform pg_advisory_xact_lock(71289, 2);
    delete from traffik_private.soft_profile_subscription_emails e
    where e.worker_id = new.worker_id
      and not exists (
        select 1 from jsonb_array_elements(new.profiles) p where p ->> 'id' = e.profile_id
      );
    update public.soft_profile_premium set subscription_linked = false
    where worker_id = new.worker_id and subscription_linked
      and not exists (
        select 1 from jsonb_array_elements(new.profiles) p where p ->> 'id' = profile_id
      );
  end if;
  return null;
end;
$$;
revoke all on function traffik_private.purge_orphan_subscription_emails() from public, anon, authenticated;

drop trigger if exists purge_orphan_subscription_emails on public.soft_profile_snapshots;
create trigger purge_orphan_subscription_emails
  after insert or update of profiles on public.soft_profile_snapshots
  for each row execute function traffik_private.purge_orphan_subscription_emails();
