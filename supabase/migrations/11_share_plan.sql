-- 11 · 공유 페이지의 숙소·렌트카 후보와 "좋은 곳 찾았어요" 메모. 여러 번 실행해도 안전.
-- 후보는 fk_trips.header.plan 에 둔다. 메모는 링크 열쇠를 가진 사람만 아래 함수로 더하고, 쓴 기기의 열쇠가 맞을 때만 지운다.
create table if not exists public.fk_share_note (
  id uuid primary key default gen_random_uuid(),
  trip_id text not null references public.fk_trips(id) on delete cascade,
  kind text not null check (kind in ('stay', 'car')),
  who text not null check (char_length(who) between 1 and 40),
  url text not null check (char_length(url) <= 500 and url ~ '^https?://[^[:space:]<>"]+$'),
  memo text not null default '' check (char_length(memo) <= 80),
  key_hash text not null,
  created_at timestamptz not null default now()
);
create index if not exists fk_share_note_trip on public.fk_share_note (trip_id);
alter table public.fk_share_note enable row level security;
revoke all on public.fk_share_note from anon, authenticated;

create or replace function public.fk_share_note_add(p_token text, p_kind text, p_who text, p_url text, p_memo text, p_key text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_trip text; v_id uuid;
begin
  -- 같은 링크로 동시에 넣어도 개수 제한이 지켜지게 줄을 잠근다
  select s.trip_id into v_trip from public.fk_share s where s.token = p_token and s.active for update;
  if v_trip is null then raise exception 'link'; end if;
  if p_key is null or p_key !~ '^[0-9a-f]{32}$' then raise exception 'key'; end if;
  if not exists (select 1 from public.fk_trips t where t.id = v_trip and to_jsonb(t.members) ? p_who) then raise exception 'who'; end if;
  if (select count(*) from public.fk_share_note n where n.trip_id = v_trip) >= 60 then raise exception 'full'; end if;
  insert into public.fk_share_note (trip_id, kind, who, url, memo, key_hash)
  values (v_trip, p_kind, p_who, btrim(p_url), btrim(coalesce(p_memo, '')), encode(sha256(convert_to(p_key, 'UTF8')), 'hex')) returning id into v_id;
  return v_id;
end $$;
create or replace function public.fk_share_note_del(p_token text, p_id uuid, p_key text) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.fk_share_note n using public.fk_share s
  where n.id = p_id and s.token = p_token and s.active and s.trip_id = n.trip_id
    and n.key_hash = encode(sha256(convert_to(p_key, 'UTF8')), 'hex');
  return found;
end $$;
revoke all on function public.fk_share_note_add(text, text, text, text, text, text) from public;
revoke all on function public.fk_share_note_del(text, uuid, text) from public;
grant execute on function public.fk_share_note_add(text, text, text, text, text, text) to anon, authenticated;
grant execute on function public.fk_share_note_del(text, uuid, text) to anon, authenticated;

-- 보여 줄 것만 하나씩 적는다. 정한 숙소·항공편·여행 메모·사진·쓴 돈·이메일은 넣지 않는다. plan 은 고르는 중인 숙소·차 후보, notes 는 공유 페이지에서 받은 주소.
create or replace function public.fk_share_view(p_token text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'title', t.title, 'start_date', t.start_date, 'end_date', t.end_date, 'members', t.members,
    'header', jsonb_strip_nulls(jsonb_build_object('people', t.header -> 'people', 'roles', t.header -> 'roles', 'fare', t.header -> 'fare')),
    'plan', t.header -> 'plan',
    'notes', coalesce((select jsonb_agg(jsonb_build_object('id', n.id, 'kind', n.kind, 'who', n.who, 'url', n.url, 'memo', n.memo) order by n.created_at, n.id)
      from public.fk_share_note n where n.trip_id = t.id), '[]'::jsonb),
    'days', coalesce((select jsonb_agg(jsonb_build_object('title', d.v ->> 'title', 'items',
        coalesce((select jsonb_agg(jsonb_build_object('t', i.v ->> 't', 'title', i.v ->> 'title') order by i.o)
          from jsonb_array_elements(case when jsonb_typeof(d.v -> 'items') = 'array' then d.v -> 'items' else '[]'::jsonb end) with ordinality i(v, o)
          where jsonb_typeof(i.v) = 'object'), '[]'::jsonb)) order by d.o)
      from jsonb_array_elements(case when jsonb_typeof(t.schedule -> 'DAYS') = 'array' then t.schedule -> 'DAYS' else '[]'::jsonb end) with ordinality d(v, o)), '[]'::jsonb),
    'prep', coalesce((select jsonb_agg(jsonb_build_object('title', p.title, 'category', p.category, 'mode', p.mode, 'owner', p.owner, 'done', p.mode <> 'both' and coalesce(p.done_a, false)) order by p.sort_order, p.id)
      from public.fk_prep p where p.trip_id = t.id), '[]'::jsonb),
    'fares', coalesce((select jsonb_agg(jsonb_build_object('day', f.day, 'out_date', f.out_date, 'in_date', f.in_date, 'n', f.n, 'price', f.price, 'offers', f.offers, 'via', f.via, 'note', case when f.note = 'past' then 'past' else '' end) order by f.day)
      from public.fk_fare f where f.trip_id = t.id), '[]'::jsonb))
  from public.fk_share s join public.fk_trips t on t.id = s.trip_id
  where s.token = p_token and s.active;
$$;
revoke all on function public.fk_share_view(text) from public;
grant execute on function public.fk_share_view(text) to anon, authenticated;
