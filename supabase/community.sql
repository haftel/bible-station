-- ============================================================
-- Bible Station Community (Phase 8)
-- Groups (family/group reading plans, memory groups, accountability partners)
-- and shared verse collections.
-- Run this once in your Supabase project's SQL Editor.
-- ============================================================

create extension if not exists pgcrypto;

-- ---------- Tables ----------

create table if not exists public.community_groups (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 80),
  kind text not null check (kind in ('reading', 'memory', 'accountability')),
  invite_code text not null unique,
  owner_id uuid not null references auth.users(id) on delete cascade,
  -- Shared reading plan for 'reading' groups:
  -- { "title": text, "totalDays": int, "startDate": "YYYY-MM-DD", "days": [["GEN:1","GEN:2"], ...] }
  plan jsonb default null,
  -- Shared verse list for 'memory' groups:
  -- [{ "id": text, "reference": text, "text": text, "translationId": text, "addedBy": text, "addedAt": iso }]
  verses jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.community_members (
  group_id uuid not null references public.community_groups(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  display_name text not null default '',
  role text not null default 'member' check (role in ('owner', 'member')),
  -- Member-owned progress snapshot:
  -- { "completedItems": ["GEN:1"], "currentStreak": int, "longestStreak": int,
  --   "versesMastered": int, "lastActiveDate": "YYYY-MM-DD", "todayChapters": int, "todayReviews": int }
  progress jsonb not null default '{}'::jsonb,
  joined_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (group_id, user_id)
);

create table if not exists public.shared_collections (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  owner_name text not null default '',
  title text not null check (char_length(title) between 1 and 80),
  description text not null default '',
  share_code text not null unique,
  -- [{ "reference": text, "text": text, "translationId": text }]
  verses jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists community_members_user_idx on public.community_members(user_id);

-- ---------- Helpers (security definer avoids RLS recursion) ----------

create or replace function public.is_group_member(gid uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1 from public.community_members
    where group_id = gid and user_id = auth.uid()
  );
$$;

create or replace function public.generate_invite_code()
returns text
language plpgsql
volatile
set search_path = public
as $$
declare
  chars constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  result text := '';
  i int;
begin
  for i in 1..6 loop
    result := result || substr(chars, 1 + floor(random() * length(chars))::int, 1);
  end loop;
  return result;
end;
$$;

-- Create a group and add the creator as owner. Returns the new group row.
create or replace function public.create_community_group(
  p_name text,
  p_kind text,
  p_display_name text,
  p_plan jsonb default null
)
returns public.community_groups
language plpgsql
security definer
set search_path = public
as $$
declare
  g public.community_groups;
  code text;
begin
  if auth.uid() is null then
    raise exception 'Not signed in';
  end if;
  loop
    code := public.generate_invite_code();
    exit when char_length(code) = 6 and not exists (select 1 from public.community_groups where invite_code = code);
  end loop;
  insert into public.community_groups (name, kind, invite_code, owner_id, plan)
  values (trim(p_name), p_kind, code, auth.uid(), p_plan)
  returning * into g;
  insert into public.community_members (group_id, user_id, display_name, role)
  values (g.id, auth.uid(), coalesce(nullif(trim(p_display_name), ''), 'Member'), 'owner');
  return g;
end;
$$;

-- Join a group by invite code. Accountability groups are limited to 2 members.
create or replace function public.join_community_group(p_code text, p_display_name text)
returns public.community_groups
language plpgsql
security definer
set search_path = public
as $$
declare
  g public.community_groups;
  member_count int;
begin
  if auth.uid() is null then
    raise exception 'Not signed in';
  end if;
  select * into g from public.community_groups where invite_code = upper(trim(p_code));
  if g.id is null then
    raise exception 'No group found with that invite code';
  end if;
  if exists (select 1 from public.community_members where group_id = g.id and user_id = auth.uid()) then
    return g;
  end if;
  select count(*) into member_count from public.community_members where group_id = g.id;
  if g.kind = 'accountability' and member_count >= 2 then
    raise exception 'This accountability partnership already has 2 members';
  end if;
  if member_count >= 50 then
    raise exception 'This group is full';
  end if;
  insert into public.community_members (group_id, user_id, display_name, role)
  values (g.id, auth.uid(), coalesce(nullif(trim(p_display_name), ''), 'Member'), 'member');
  return g;
end;
$$;

-- Look up a shared collection by share code (read-only, any signed-in user).
create or replace function public.get_shared_collection(p_code text)
returns public.shared_collections
language sql
security definer
set search_path = public
stable
as $$
  select * from public.shared_collections where share_code = upper(trim(p_code)) limit 1;
$$;

-- Create a shared collection with a unique share code.
create or replace function public.create_shared_collection(
  p_title text,
  p_description text,
  p_owner_name text,
  p_verses jsonb
)
returns public.shared_collections
language plpgsql
security definer
set search_path = public
as $$
declare
  c public.shared_collections;
  code text;
begin
  if auth.uid() is null then
    raise exception 'Not signed in';
  end if;
  loop
    code := public.generate_invite_code();
    exit when char_length(code) = 6 and not exists (select 1 from public.shared_collections where share_code = code);
  end loop;
  insert into public.shared_collections (owner_id, owner_name, title, description, share_code, verses)
  values (auth.uid(), coalesce(p_owner_name, ''), trim(p_title), coalesce(p_description, ''), code, coalesce(p_verses, '[]'::jsonb))
  returning * into c;
  return c;
end;
$$;

grant execute on function public.is_group_member(uuid) to authenticated;
grant execute on function public.create_community_group(text, text, text, jsonb) to authenticated;
grant execute on function public.join_community_group(text, text) to authenticated;
grant execute on function public.get_shared_collection(text) to authenticated;
grant execute on function public.create_shared_collection(text, text, text, jsonb) to authenticated;

-- ---------- Row Level Security ----------

alter table public.community_groups enable row level security;
alter table public.community_members enable row level security;
alter table public.shared_collections enable row level security;

grant select, update, delete on table public.community_groups to authenticated;
grant select, update, delete on table public.community_members to authenticated;
grant select, update, delete on table public.shared_collections to authenticated;

-- Groups: members can read; members can update shared verses/plan; only owner deletes.
drop policy if exists "Members can view group" on public.community_groups;
create policy "Members can view group"
  on public.community_groups for select
  using (public.is_group_member(id));

drop policy if exists "Members can update group" on public.community_groups;
create policy "Members can update group"
  on public.community_groups for update
  using (public.is_group_member(id))
  with check (public.is_group_member(id));

drop policy if exists "Owner can delete group" on public.community_groups;
create policy "Owner can delete group"
  on public.community_groups for delete
  using (owner_id = auth.uid());

-- Members: fellow members can read each other; each user updates/deletes (leaves) only their own row.
drop policy if exists "Members can view fellow members" on public.community_members;
create policy "Members can view fellow members"
  on public.community_members for select
  using (public.is_group_member(group_id));

drop policy if exists "Members update own row" on public.community_members;
create policy "Members update own row"
  on public.community_members for update
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

drop policy if exists "Members leave group" on public.community_members;
create policy "Members leave group"
  on public.community_members for delete
  using (user_id = auth.uid());

-- Collections: owner has full access (others use get_shared_collection RPC).
drop policy if exists "Owner can view collections" on public.shared_collections;
create policy "Owner can view collections"
  on public.shared_collections for select
  using (owner_id = auth.uid());

drop policy if exists "Owner can update collections" on public.shared_collections;
create policy "Owner can update collections"
  on public.shared_collections for update
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());

drop policy if exists "Owner can delete collections" on public.shared_collections;
create policy "Owner can delete collections"
  on public.shared_collections for delete
  using (owner_id = auth.uid());
