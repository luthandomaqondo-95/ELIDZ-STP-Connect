-- Make role_permissions match who can actually use the admin dashboard.
--
-- These permissions only govern the admin dashboard, which only Admin and Super Admin
-- can sign in to. App roles (Entrepreneur, SMME, Tenant, ...) get no dashboard
-- permissions: rows for them did nothing and made the Permissions page misleading.
--
-- Super Admin: every permission (master list; immutable in the UI).
-- Admin: everything needed to run the park day to day, except
--   rbac.permissions.manage  (only Super Admin changes who can do what)
--   users.delete             (permanent; Admins can suspend instead)
--
-- Applied to the primary project on 2026-11-04 via the admin service role.

begin;

-- 1) App roles: no dashboard permissions.
delete from public.role_permissions
where role not in ('Super Admin', 'Admin');

-- 2) Admin: grant every master permission except the two Super Admin-only ones.
insert into public.role_permissions (role, permission_key, name, description, category)
select 'Admin', sa.permission_key, sa.name, sa.description, sa.category
from public.role_permissions sa
where sa.role = 'Super Admin'
  and sa.permission_key not in ('rbac.permissions.manage', 'users.delete')
  and not exists (
    select 1 from public.role_permissions a
    where a.role = 'Admin' and a.permission_key = sa.permission_key
  );

delete from public.role_permissions
where role = 'Admin'
  and permission_key in ('rbac.permissions.manage', 'users.delete');

commit;
