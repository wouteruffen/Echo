-- ECHO completion history + opt-in AI history setting.
-- Run once, after 20261118_upgrade_board_sync.sql and 20261118_create_profiles.sql.
-- Safe to re-run: every step is idempotent. No card is deleted, archived or moved.

-- 1. When was a card completed? NULL = not completed.
alter table public.kanban_cards add column if not exists completed_at timestamptz;

-- 2. A card is "done" when it sits in the user's default done list (kanban_lists.system_status = 'done').
--    Cards without a list fall back to their status. The list TITLE is never used, because users can rename lists.
--    The trigger is the single source of truth, so clients cannot forget or forge completed_at:
--    - not done -> done : completed_at = now()
--    - done -> done     : the original completed_at is kept
--    - done -> not done : completed_at is cleared (reopened)
create or replace function public.set_kanban_card_completed_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_done boolean;
begin
  if new.list_id is not null then
    select coalesce(lists.system_status = 'done', false) into v_done
    from public.kanban_lists lists
    where lists.id = new.list_id;
    v_done := coalesce(v_done, false);
  else
    v_done := new.status = 'done';
  end if;

  if not v_done then
    new.completed_at := null;
  elsif tg_op = 'UPDATE' and old.completed_at is not null then
    new.completed_at := old.completed_at;
  else
    new.completed_at := now();
  end if;
  return new;
end;
$$;

-- 3. Backfill cards that the data model clearly identifies as done (same rule as the trigger).
--    Cards in custom lists are never marked, even if their old status says 'done'.
--    Timestamp: the latest logged move into that done list, otherwise the card's last update.
--    updated_at is left untouched while backfilling.
alter table public.kanban_cards disable trigger kanban_cards_touch_updated_at;

update public.kanban_cards cards
set completed_at = coalesce(
  (select max(log.created_at) from public.activity_log log
   where log.card_id = cards.id
     and log.event_type = 'card_moved'
     and log.detail ->> 'to_list_id' = cards.list_id::text),
  cards.updated_at)
where cards.completed_at is null
  and (
    exists (select 1 from public.kanban_lists lists where lists.id = cards.list_id and lists.system_status = 'done')
    or (cards.list_id is null and cards.status = 'done')
  );

alter table public.kanban_cards enable trigger kanban_cards_touch_updated_at;

drop trigger if exists kanban_cards_set_completed_at on public.kanban_cards;
create trigger kanban_cards_set_completed_at
  before insert or update of list_id, status, completed_at on public.kanban_cards
  for each row execute function public.set_kanban_card_completed_at();

-- Recent completed cards per user (used by the analyze-card Edge Function).
create index if not exists kanban_cards_user_completed_idx
  on public.kanban_cards (user_id, completed_at desc) where completed_at is not null;

-- 4. Opt-in: may ECHO use a short summary of recently completed tasks as AI context?
--    Stored on the user's own profile row; OFF by default for everyone.
--    The existing RLS policies on public.profiles (select/insert/update only where auth.uid() = id) already cover it.
alter table public.profiles add column if not exists ai_use_completed_history boolean not null default false;

-- Defensive: make sure RLS is on (it is enabled in 20261118_create_profiles.sql).
alter table public.profiles enable row level security;
