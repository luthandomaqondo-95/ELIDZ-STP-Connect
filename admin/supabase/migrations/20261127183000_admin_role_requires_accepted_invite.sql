-- A profile may become Admin or Super Admin only after that email has accepted
-- an admin invitation. People who were invited and never confirmed or signed in
-- are removed so the app does not treat them as admins.

begin;

-- Unaccepted Supabase invites that were written as admins immediately.
delete from public.profiles p
using auth.users u
where p.id = u.id
  and p.role in ('Admin', 'Super Admin')
  and u.invited_at is not null
  and u.email_confirmed_at is null
  and u.last_sign_in_at is null
  and not exists (
    select 1
    from public.admin_invitations i
    where i.accepted_user_id = u.id
       or (lower(i.email) = lower(u.email) and i.accepted_at is not null)
  );

delete from auth.users u
where u.invited_at is not null
  and u.email_confirmed_at is null
  and u.last_sign_in_at is null
  and coalesce(u.raw_user_meta_data ->> 'role', '') in ('Admin', 'Super Admin')
  and not exists (select 1 from public.profiles p where p.id = u.id);

create or replace function public.guard_admin_role_requires_accepted_invite()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.role is distinct from 'Admin' and new.role is distinct from 'Super Admin' then
    return new;
  end if;

  -- Already an admin: other profile edits stay allowed.
  if tg_op = 'UPDATE' and old.role = new.role then
    return new;
  end if;

  if exists (
    select 1
    from public.admin_invitations i
    where lower(i.email) = lower(new.email)
      and i.role = new.role
      and i.accepted_at is not null
      and i.revoked_at is null
  ) then
    return new;
  end if;

  raise exception 'A person is not an admin until they accept the admin invitation'
    using errcode = '42501';
end;
$$;

drop trigger if exists trg_guard_admin_role_requires_accepted_invite on public.profiles;
create trigger trg_guard_admin_role_requires_accepted_invite
  before insert or update on public.profiles
  for each row execute function public.guard_admin_role_requires_accepted_invite();

commit;
