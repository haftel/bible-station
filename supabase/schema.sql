-- Supabase setup for Bible Station: Through the Bible cross-device sync
-- Run this in your Supabase project's SQL Editor.

create table if not exists public.through_the_bible_progress (
  user_id uuid primary key references auth.users(id) on delete cascade,
  read_through_count integer not null default 0,
  completed_chapters jsonb not null default '{}'::jsonb,
  bookmarks jsonb not null default '[]'::jsonb,
  selected_translation text not null default 'niv2011',
  reader_mode text not null default 'verse',
  last_read jsonb default null,
  onboarded boolean not null default false,
  updated_at timestamptz not null default now()
);

alter table public.through_the_bible_progress enable row level security;

grant select, insert, update on table public.through_the_bible_progress to authenticated;

create policy "Users can view own progress"
  on public.through_the_bible_progress
  for select
  using (auth.uid() = user_id);

create policy "Users can insert own progress"
  on public.through_the_bible_progress
  for insert
  with check (auth.uid() = user_id);

create policy "Users can update own progress"
  on public.through_the_bible_progress
  for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Scripture Memorizer cross-device sync
create table if not exists public.scripture_memory_progress (
  user_id uuid primary key references auth.users(id) on delete cascade,
  saved_verses jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.scripture_memory_progress enable row level security;

grant select, insert, update on table public.scripture_memory_progress to authenticated;

create policy "Users can view own memory progress"
  on public.scripture_memory_progress
  for select
  using (auth.uid() = user_id);

create policy "Users can insert own memory progress"
  on public.scripture_memory_progress
  for insert
  with check (auth.uid() = user_id);

create policy "Users can update own memory progress"
  on public.scripture_memory_progress
  for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Reading Plans cross-device sync
create table if not exists public.reading_plans_progress (
  user_id uuid primary key references auth.users(id) on delete cascade,
  plans jsonb not null default '[]'::jsonb,
  active_plan_id text default null,
  updated_at timestamptz not null default now()
);

alter table public.reading_plans_progress enable row level security;

grant select, insert, update on table public.reading_plans_progress to authenticated;

create policy "Users can view own reading plans"
  on public.reading_plans_progress
  for select
  using (auth.uid() = user_id);

create policy "Users can insert own reading plans"
  on public.reading_plans_progress
  for insert
  with check (auth.uid() = user_id);

create policy "Users can update own reading plans"
  on public.reading_plans_progress
  for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Daily Activity & Streak cross-device sync
create table if not exists public.user_activity_progress (
  user_id uuid primary key references auth.users(id) on delete cascade,
  activity jsonb not null default '{}'::jsonb,
  total_memory_reviews integer not null default 0,
  updated_at timestamptz not null default now()
);

alter table public.user_activity_progress enable row level security;

grant select, insert, update on table public.user_activity_progress to authenticated;

create policy "Users can view own activity"
  on public.user_activity_progress
  for select
  using (auth.uid() = user_id);

create policy "Users can insert own activity"
  on public.user_activity_progress
  for insert
  with check (auth.uid() = user_id);

create policy "Users can update own activity"
  on public.user_activity_progress
  for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Personal Study Bible (Highlights, Verse Notes, Chapter Reflections & Tags)
create table if not exists public.study_notes_progress (
  user_id uuid primary key references auth.users(id) on delete cascade,
  highlights jsonb not null default '{}'::jsonb,
  notes jsonb not null default '{}'::jsonb,
  reflections jsonb not null default '{}'::jsonb,
  tags jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.study_notes_progress enable row level security;

grant select, insert, update on table public.study_notes_progress to authenticated;

create policy "Users can view own study notes"
  on public.study_notes_progress
  for select
  using (auth.uid() = user_id);

create policy "Users can insert own study notes"
  on public.study_notes_progress
  for insert
  with check (auth.uid() = user_id);

create policy "Users can update own study notes"
  on public.study_notes_progress
  for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- User Profile, Reading Personalization & History cross-device sync
create table if not exists public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '',
  settings jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

grant select, insert, update on table public.profiles to authenticated;

create policy "Users can view own profile"
  on public.profiles
  for select
  using (auth.uid() = user_id);

create policy "Users can insert own profile"
  on public.profiles
  for insert
  with check (auth.uid() = user_id);

create policy "Users can update own profile"
  on public.profiles
  for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
