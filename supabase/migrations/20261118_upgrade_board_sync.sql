-- ECHO board upgrade: run once after 20261118_repair_duplicate_default_lists.sql.
-- Backfills list_id, keeps updated_at fresh, logs card activity, adds an atomic
-- move function and enables Realtime for the board tables.

-- 1. Cards created before lists existed: attach them to their default list.
update public.kanban_cards cards
set list_id = lists.id
from public.kanban_lists lists
where cards.list_id is null
  and lists.user_id = cards.user_id
  and lists.system_status = cards.status;

-- 2. A card may only point at a list owned by the same user.
update public.kanban_cards cards
set list_id = null
where list_id is not null
  and not exists (
    select 1 from public.kanban_lists lists
    where lists.id = cards.list_id and lists.user_id = cards.user_id
  );

alter table public.kanban_lists
  add constraint kanban_lists_id_user_key unique (id, user_id);

alter table public.kanban_cards drop constraint if exists kanban_cards_list_id_fkey;
alter table public.kanban_cards
  add constraint kanban_cards_list_owner_fkey foreign key (list_id, user_id)
  references public.kanban_lists (id, user_id) on delete set null (list_id);

-- 3. Same rules as the other tables: trimmed titles, authenticated role only.
alter table public.kanban_lists drop constraint if exists kanban_lists_title_check;
alter table public.kanban_lists
  add constraint kanban_lists_title_check check (char_length(trim(title)) between 1 and 80);

drop policy if exists "users manage own kanban lists" on public.kanban_lists;
create policy "Users manage only their own lists"
  on public.kanban_lists for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- 4. Keep updated_at in sync on every card change.
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists kanban_cards_touch_updated_at on public.kanban_cards;
create trigger kanban_cards_touch_updated_at
  before update on public.kanban_cards
  for each row execute function public.touch_updated_at();

-- 5. Activity log, written by the database so every client is covered.
-- Position-only updates (reordering neighbours) are not logged.
create or replace function public.log_kanban_card_activity()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.activity_log (user_id, card_id, event_type, detail)
    values (new.user_id, new.id, 'card_created', jsonb_build_object('title', new.title, 'list_id', new.list_id));
  elsif tg_op = 'DELETE' then
    insert into public.activity_log (user_id, card_id, event_type, detail)
    values (old.user_id, null, 'card_deleted', jsonb_build_object('card_id', old.id, 'title', old.title));
  elsif new.list_id is distinct from old.list_id then
    insert into public.activity_log (user_id, card_id, event_type, detail)
    values (new.user_id, new.id, 'card_moved', jsonb_build_object('from_list_id', old.list_id, 'to_list_id', new.list_id));
  elsif (new.title, new.description, new.priority, new.due_at)
        is distinct from (old.title, old.description, old.priority, old.due_at) then
    insert into public.activity_log (user_id, card_id, event_type, detail)
    values (new.user_id, new.id, 'card_updated', jsonb_build_object('title', new.title));
  end if;
  return null;
end;
$$;

drop trigger if exists kanban_cards_log_activity on public.kanban_cards;
create trigger kanban_cards_log_activity
  after insert or update or delete on public.kanban_cards
  for each row execute function public.log_kanban_card_activity();

create index if not exists activity_log_card_created_idx on public.activity_log (card_id, created_at desc);

-- 6. Move a card to a list and index in one transaction. Runs with the caller's
-- rights, so RLS still limits it to the caller's own cards and lists.
create or replace function public.move_kanban_card(p_card_id uuid, p_list_id uuid, p_index integer)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_status public.kanban_status;
begin
  select system_status into v_status from public.kanban_lists where id = p_list_id;
  if not found then
    raise exception 'List not found';
  end if;

  update public.kanban_cards
  set list_id = p_list_id, status = coalesce(v_status, 'inbox')
  where id = p_card_id and list_id is distinct from p_list_id;

  with others as (
    select id, row_number() over (order by position, created_at) - 1 as idx
    from public.kanban_cards
    where list_id = p_list_id and id <> p_card_id
  ), ordered as (
    select id, case when idx < greatest(p_index, 0) then idx else idx + 1 end as next_position from others
    union all
    select p_card_id, least(greatest(p_index, 0), (select count(*) from others))
  )
  update public.kanban_cards cards
  set position = ordered.next_position
  from ordered
  where cards.id = ordered.id and cards.position is distinct from ordered.next_position;
end;
$$;

revoke execute on function public.move_kanban_card(uuid, uuid, integer) from public, anon;
grant execute on function public.move_kanban_card(uuid, uuid, integer) to authenticated;

-- 7. Realtime: broadcast board changes (RLS decides who receives them).
do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'kanban_cards') then
    alter publication supabase_realtime add table public.kanban_cards;
  end if;
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'kanban_lists') then
    alter publication supabase_realtime add table public.kanban_lists;
  end if;
end;
$$;
