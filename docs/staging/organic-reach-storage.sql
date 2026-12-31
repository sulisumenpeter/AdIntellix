-- DRAFT FOR AN ISOLATED STAGING DATABASE ONLY.
-- Do not apply to the production AdIntelix project or another owner's database.
-- Recreated as a normal Supabase migration only after a verified staging DB exists.
create table public.organic_reach_workspaces (
 organization_id uuid not null references public.organizations(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 version integer not null default 1 check (version > 0),
 data jsonb not null default '{"drafts":[],"signals":[]}'::jsonb,
 updated_at timestamptz not null default now(),
 primary key (organization_id,user_id),
 check (jsonb_typeof(data)='object' and data ? 'drafts' and data ? 'signals' and jsonb_typeof(data->'drafts')='array' and jsonb_typeof(data->'signals')='array' and octet_length(data::text)<=262144)
);
alter table public.organic_reach_workspaces enable row level security;
revoke all on public.organic_reach_workspaces from anon, authenticated, public;
grant select, insert, update on public.organic_reach_workspaces to authenticated;
create policy organic_reach_own_select on public.organic_reach_workspaces for select to authenticated
using (user_id=(select auth.uid()) and exists (select 1 from public.organization_members m where m.organization_id=organic_reach_workspaces.organization_id and m.user_id=(select auth.uid()) and m.role in ('owner','admin')));
create policy organic_reach_own_insert on public.organic_reach_workspaces for insert to authenticated
with check (user_id=(select auth.uid()) and exists (select 1 from public.organization_members m where m.organization_id=organic_reach_workspaces.organization_id and m.user_id=(select auth.uid()) and m.role in ('owner','admin')));
create policy organic_reach_own_update on public.organic_reach_workspaces for update to authenticated
using (user_id=(select auth.uid()) and exists (select 1 from public.organization_members m where m.organization_id=organic_reach_workspaces.organization_id and m.user_id=(select auth.uid()) and m.role in ('owner','admin')))
with check (user_id=(select auth.uid()) and exists (select 1 from public.organization_members m where m.organization_id=organic_reach_workspaces.organization_id and m.user_id=(select auth.uid()) and m.role in ('owner','admin')));
