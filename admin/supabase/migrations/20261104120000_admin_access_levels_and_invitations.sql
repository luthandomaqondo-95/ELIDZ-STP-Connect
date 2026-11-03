-- Admin access levels + email invitations for admins.
--
-- Access levels: Super Admin defines named levels (e.g. "Content Manager") with their own
-- permission sets in role_permissions (role = level name). Every Admin is on one level via
-- profiles.admin_access_level. Super Admin always has every permission and has no level.
--
-- Invitations: Super Admin invites by email; the account is only created when the invitee
-- opens the link and sets a password (custom auth). Only the token's SHA-256 is stored.
--
-- Safe to run before or after deploying the matching admin code:
--   * existing 'Admin' permission rows are COPIED to 'General Admin' (not moved), so code
--     that still reads 'Admin' keeps working until this is deployed;
--   * the new code falls back to the 'Admin' rows while profiles.admin_access_level is missing.
-- Re-runnable.

begin;

-- 1) Access levels
create table if not exists public.admin_access_levels (
  name text primary key check (char_length(name) between 2 and 40),
  description text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.admin_access_levels enable row level security; -- service role only

insert into public.admin_access_levels (name, description)
values ('General Admin', 'Runs the park day to day: everything except managing permissions and deleting users.')
on conflict (name) do nothing;

-- Copy the current Admin permission set to the default level.
insert into public.role_permissions (role, permission_key, name, description, category)
select 'General Admin', permission_key, name, description, category
from public.role_permissions a
where a.role = 'Admin'
  and not exists (
    select 1 from public.role_permissions g
    where g.role = 'General Admin' and g.permission_key = a.permission_key
  );

-- 2) Each Admin's level
alter table public.profiles
  add column if not exists admin_access_level text
  references public.admin_access_levels(name) on update cascade on delete set null;

update public.profiles
set admin_access_level = 'General Admin'
where role = 'Admin' and admin_access_level is null;

-- 3) Admin invitations
create table if not exists public.admin_invitations (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  name text not null,
  role text not null default 'Admin' check (role in ('Admin', 'Super Admin')),
  access_level text references public.admin_access_levels(name) on update cascade on delete cascade,
  token_hash text not null unique,
  invited_by uuid references public.profiles(id) on delete set null,
  expires_at timestamptz not null,
  accepted_at timestamptz,
  accepted_user_id uuid,
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  check (role = 'Super Admin' or access_level is not null)
);
alter table public.admin_invitations enable row level security; -- service role only

-- At most one open invitation per email.
create unique index if not exists admin_invitations_one_pending_per_email
  on public.admin_invitations (lower(email))
  where accepted_at is null and revoked_at is null;

commit;

-- Later cleanup, once the new admin code is live everywhere:
--   delete from public.role_permissions where role = 'Admin';
