-- 10 · 보기 전용 공유 링크. 로그인 없이 한 여행의 일부만 읽게 한다. 여러 번 실행해도 안전.
-- 링크 열쇠(token)는 서버에서만 만들고 저장소에는 적지 않는다.
-- 만들기: insert into public.fk_share (trip_id) values ('여행 id') returning token;   끊기: update public.fk_share set active = false where trip_id = '여행 id';
create table if not exists public.fk_share (
  token text primary key default replace(gen_random_uuid()::text, '-', ''),
  trip_id text not null references public.fk_trips(id) on delete cascade,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
alter table public.fk_share enable row level security;
revoke all on public.fk_share from anon, authenticated;

-- 보여 줄 것만 하나씩 적는다. 숙소·항공편·메모·사진·쓴 돈·이메일은 넣지 않는다.
create or replace function public.fk_share_view(p_token text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'title', t.title, 'start_date', t.start_date, 'end_date', t.end_date, 'members', t.members,
    'header', jsonb_strip_nulls(jsonb_build_object('people', t.header -> 'people', 'roles', t.header -> 'roles', 'fare', t.header -> 'fare')),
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
