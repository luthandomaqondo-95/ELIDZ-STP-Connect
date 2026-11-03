-- Security hardening (run after 20261104120000_admin_access_levels_and_invitations.sql).
--
-- 1) Profile guard: users holding a Supabase JWT (anon/authenticated, e.g. the mobile app's
--    data token or a legacy GoTrue session) must not be able to grant themselves admin
--    access, unsuspend themselves or take over someone's email by writing to profiles
--    directly through PostgREST, whatever the RLS policies say. The server (service role)
--    and direct SQL are unaffected.
-- 2) Auto-suspend from message reports: never targets admins, needs reports from at least
--    3 different people, ignores dismissed reports, and revokes the user's sessions.
--
-- Re-runnable.

begin;

-- 1) Profile guard -----------------------------------------------------------------------

create or replace function public.guard_profile_self_service()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  jwt_role text := coalesce(nullif(current_setting('request.jwt.claims', true), '')::json ->> 'role', '');
  admin_roles constant text[] := array['Admin', 'Super Admin'];
  old_status text;
  new_status text;
begin
  -- Only restrict end-user tokens; service_role (the admin server) and SQL are trusted.
  if jwt_role not in ('anon', 'authenticated') then
    return new;
  end if;

  if tg_op = 'INSERT' then
    if new.role = any (admin_roles)
       or coalesce(to_jsonb(new) ->> 'admin_access_level', '') <> ''
       or coalesce(new.verification_status, '') in ('verified', 'suspended') then
      raise exception 'Not allowed to create this profile' using errcode = '42501';
    end if;
    return new;
  end if;

  old_status := coalesce(old.verification_status, '');
  new_status := coalesce(new.verification_status, '');

  if old_status = 'suspended' then
    raise exception 'Account suspended' using errcode = '42501';
  end if;

  if new.id is distinct from old.id
     or new.email is distinct from old.email
     or (to_jsonb(new) ->> 'admin_access_level') is distinct from (to_jsonb(old) ->> 'admin_access_level')
     or old.role = any (admin_roles)
     or new.role = any (admin_roles) then
    raise exception 'Not allowed to change these profile fields' using errcode = '42501';
  end if;

  if new.role is distinct from old.role then
    -- Verification doesn't carry over to a different role.
    new.verification_status := 'unverified';
  elsif new_status is distinct from old_status then
    if not (new_status = 'pending' and old_status in ('', 'unverified', 'pending', 'rejected')) then
      raise exception 'Not allowed to change verification status' using errcode = '42501';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_guard_profile_self_service on public.profiles;
create trigger trg_guard_profile_self_service
  before insert or update on public.profiles
  for each row execute function public.guard_profile_self_service();

-- 2) Fairer auto-suspend -----------------------------------------------------------------

create or replace function public.enforce_suspend_on_message_reports()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  target_role text;
  report_count integer;
  reporter_count integer;
begin
  select role into target_role from public.profiles where id = new.reported_user_id;
  -- Admins are never auto-suspended (it would lock them out of the dashboard); a
  -- moderator reviews those reports instead.
  if target_role in ('Admin', 'Super Admin') then
    return new;
  end if;

  select count(*)::integer, count(distinct reporter_id)::integer
    into report_count, reporter_count
  from public.message_reports
  where reported_user_id = new.reported_user_id
    and coalesce(status, 'pending') <> 'dismissed';

  -- One person filing many reports can't suspend anyone on their own.
  if report_count > 10 and reporter_count >= 3 then
    update public.profiles
    set verification_status = 'suspended', updated_at = now()
    where id = new.reported_user_id
      and coalesce(verification_status, '') is distinct from 'suspended';

    update public.auth_sessions
    set revoked_at = now()
    where user_id = new.reported_user_id and revoked_at is null;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_message_reports_auto_suspend on public.message_reports;
create trigger trg_message_reports_auto_suspend
  after insert on public.message_reports
  for each row execute function public.enforce_suspend_on_message_reports();

comment on function public.enforce_suspend_on_message_reports() is
  'Suspends a non-admin user with more than 10 non-dismissed reports from at least 3 different reporters, and revokes their sessions.';

commit;

-- Check what else end-user tokens can touch directly (review any permissive policy):
--   select tablename, policyname, roles, cmd, qual, with_check
--   from pg_policies where schemaname = 'public' order by tablename;
