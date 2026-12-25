-- 12 · 공유 페이지 숙소 후보 사진. 공개 저장소에 두지 않고, 링크 열쇠가 있어야 한 장씩 읽는다. 여러 번 실행해도 안전.
-- 숙소를 정하면 지우기: delete from public.fk_share_photo where trip_id = '여행 id';
create table if not exists public.fk_share_photo (
  trip_id text not null references public.fk_trips(id) on delete cascade,
  key text not null check (key ~ '^[a-z0-9]{1,20}$'),
  data text not null check (char_length(data) <= 400000 and data ~ '^data:image/(webp|jpeg);base64,[A-Za-z0-9+/=]+$'),
  primary key (trip_id, key)
);
alter table public.fk_share_photo enable row level security;
revoke all on public.fk_share_photo from anon, authenticated;
create or replace function public.fk_share_photo_get(p_token text, p_key text) returns text
language sql stable security definer set search_path = '' as $$
  select h.data from public.fk_share s join public.fk_share_photo h on h.trip_id = s.trip_id
  where s.token = p_token and s.active and h.key = p_key;
$$;
revoke all on function public.fk_share_photo_get(text, text) from public;
grant execute on function public.fk_share_photo_get(text, text) to anon, authenticated;

-- 보여 줄 것만 하나씩 적는다. 정한 숙소·항공편·여행 메모·사진·쓴 돈·이메일은 넣지 않는다. plan 은 고르는 중인 숙소·차 후보, notes 는 공유 페이지에서 받은 주소, photos 는 사진이 있는 후보 id.
create or replace function public.fk_share_view(p_token text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'title', t.title, 'start_date', t.start_date, 'end_date', t.end_date, 'members', t.members,
    'header', jsonb_strip_nulls(jsonb_build_object('people', t.header -> 'people', 'roles', t.header -> 'roles', 'fare', t.header -> 'fare')),
    'plan', t.header -> 'plan',
    'notes', coalesce((select jsonb_agg(jsonb_build_object('id', n.id, 'kind', n.kind, 'who', n.who, 'url', n.url, 'memo', n.memo) order by n.created_at, n.id)
      from public.fk_share_note n where n.trip_id = t.id), '[]'::jsonb),
    'photos', coalesce((select jsonb_agg(h.key order by h.key) from public.fk_share_photo h where h.trip_id = t.id), '[]'::jsonb),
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
