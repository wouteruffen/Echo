-- ECHO card attachments (pasted screenshots).
-- Run once, after 20261116_create_echo_kanban.sql. Safe to re-run.
--
-- Files live in the PRIVATE bucket "card-attachments" at  <user_id>/<card_id>/<uuid>.<ext>.
-- Access is only possible for the owner: the first path segment must equal auth.uid().
-- Metadata lives in public.card_attachments, protected by RLS (owner + owned card).

-- 1. Private bucket: images only, max 5 MB per file (enforced by Storage itself).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('card-attachments', 'card-attachments', false, 5242880, array['image/png', 'image/jpeg', 'image/webp', 'image/gif'])
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- 2. Storage policies: a user only ever sees, adds or removes objects inside their own folder.
drop policy if exists "Card attachments: owner reads" on storage.objects;
drop policy if exists "Card attachments: owner uploads" on storage.objects;
drop policy if exists "Card attachments: owner deletes" on storage.objects;

create policy "Card attachments: owner reads" on storage.objects
  for select to authenticated
  using (bucket_id = 'card-attachments' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "Card attachments: owner uploads" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'card-attachments'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    -- The second segment must be a card the user owns.
    and exists (
      select 1 from public.kanban_cards c
      where c.id::text = (storage.foldername(name))[2] and c.user_id = (select auth.uid())
    )
  );

create policy "Card attachments: owner deletes" on storage.objects
  for delete to authenticated
  using (bucket_id = 'card-attachments' and (storage.foldername(name))[1] = (select auth.uid())::text);
-- No update policy: attachments are immutable (delete + re-upload instead).

-- 3. Metadata table.
create table if not exists public.card_attachments (
  id uuid primary key default gen_random_uuid(),
  card_id uuid not null references public.kanban_cards(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  storage_path text not null unique,
  mime_type text not null check (mime_type in ('image/png', 'image/jpeg', 'image/webp', 'image/gif')),
  size_bytes integer not null check (size_bytes > 0 and size_bytes <= 5242880),
  created_at timestamptz not null default now(),
  -- The path must sit in the owner's folder, under this card.
  constraint card_attachments_path_matches check (storage_path like user_id::text || '/' || card_id::text || '/%')
);

create index if not exists card_attachments_user_card_idx on public.card_attachments (user_id, card_id, created_at);

alter table public.card_attachments enable row level security;

drop policy if exists "Users read own attachments" on public.card_attachments;
drop policy if exists "Users insert own attachments" on public.card_attachments;
drop policy if exists "Users delete own attachments" on public.card_attachments;

create policy "Users read own attachments" on public.card_attachments
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users insert own attachments" on public.card_attachments
  for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and exists (select 1 from public.kanban_cards c where c.id = card_id and c.user_id = (select auth.uid()))
  );

create policy "Users delete own attachments" on public.card_attachments
  for delete to authenticated
  using ((select auth.uid()) = user_id);
