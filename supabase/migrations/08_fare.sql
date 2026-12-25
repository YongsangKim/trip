-- 08 · 항공권 가격 기록. 매일 아침 직항 왕복 최저가를 받아 한 줄씩 쌓는다. 여러 번 실행해도 안전.
-- 대상: header.fare = {"from":"ICN","to":"HKT","n":2} 가 있고 아직 출발 전인 여행. 날짜는 여행 시작일·종료일.
-- 검색 열쇠는 Supabase Vault 에 SERPAPI_KEY 라는 이름으로 넣는다. 저장소에는 적지 않는다.
create extension if not exists http with schema extensions;
create extension if not exists pg_cron;

create table if not exists public.fk_fare (
  trip_id text not null references public.fk_trips(id) on delete cascade,
  day date not null,
  out_date date not null,
  in_date date not null,
  n int not null default 1,
  price int,
  offers jsonb not null default '[]'::jsonb,
  insight jsonb,
  note text not null default '',
  fetched_at timestamptz not null default now(),
  primary key (trip_id, day, out_date, in_date, n)
);
alter table public.fk_fare enable row level security;
revoke all on public.fk_fare from anon, authenticated;
grant select on public.fk_fare to authenticated;
drop policy if exists fk_member_read on public.fk_fare;
create policy fk_member_read on public.fk_fare for select to authenticated using (public.fk_is_member());

create or replace function public.fk_fare_pull() returns text
language plpgsql security definer set search_path = '' as $$
declare
  k text; t record; r extensions.http_response; j jsonb; air jsonb; low int; msg text; done int := 0; bad int := 0;
  today date := (now() at time zone 'Asia/Seoul')::date;
begin
  select trim(decrypted_secret) into k from vault.decrypted_secrets where name = 'SERPAPI_KEY' limit 1;
  if coalesce(k, '') = '' then return 'no key'; end if;
  perform extensions.http_set_curlopt('CURLOPT_TIMEOUT_MSEC', '50000');
  for t in
    select x.id, x.start_date, x.end_date, x.header->'fare'->>'from' as f, x.header->'fare'->>'to' as d,
           case when x.header->'fare'->>'n' ~ '^[1-9]$' then (x.header->'fare'->>'n')::int else 1 end as n
    from public.fk_trips x
    where x.start_date > today and x.end_date >= x.start_date
      and x.header->'fare'->>'from' ~ '^[A-Z]{3}$' and x.header->'fare'->>'to' ~ '^[A-Z]{3}$'
  loop
    continue when exists (select 1 from public.fk_fare a where a.trip_id = t.id and a.day = today
      and a.out_date = t.start_date and a.in_date = t.end_date and a.n = t.n and a.price is not null);
    j := null; air := '[]'::jsonb; low := null; msg := '';
    begin
      r := extensions.http_get('https://serpapi.com/search.json?engine=google_flights&type=1&stops=1&sort_by=2&currency=KRW&hl=ko&gl=kr'
        || '&departure_id=' || t.f || '&arrival_id=' || t.d || '&outbound_date=' || t.start_date || '&return_date=' || t.end_date
        || '&adults=' || t.n || '&api_key=' || extensions.urlencode(k));
      if r.status = 200 then j := r.content::jsonb;
      else msg := '가격 검색이 안 됐어요 (' || r.status || ')'; end if;
    exception when others then msg := '가격 검색에 연결하지 못했어요';
    end;
    if j is not null then
      select coalesce(jsonb_agg(q.o order by q.p), '[]'::jsonb), min(q.p) into air, low from (
        select distinct on (x->'flights'->0->>'airline') (x->>'price')::int as p,
          jsonb_build_object('a', x->'flights'->0->>'airline', 'p', (x->>'price')::int, 'no', x->'flights'->0->>'flight_number',
            'dep', right(x->'flights'->0->'departure_airport'->>'time', 5), 'arr', right(x->'flights'->0->'arrival_airport'->>'time', 5)) as o
        from jsonb_array_elements(coalesce(j->'best_flights', '[]'::jsonb) || coalesce(j->'other_flights', '[]'::jsonb)) x
        where x->>'price' ~ '^[0-9]{1,9}$' and jsonb_array_length(coalesce(x->'flights', '[]'::jsonb)) = 1
        order by x->'flights'->0->>'airline', (x->>'price')::int
      ) q;
      if low is null then msg := '직항 가격이 아직 안 나와요'; end if;
    end if;
    insert into public.fk_fare as a (trip_id, day, out_date, in_date, n, price, offers, insight, note, fetched_at)
    values (t.id, today, t.start_date, t.end_date, t.n, low, air, j->'price_insights', msg, now())
    on conflict (trip_id, day, out_date, in_date, n) do update
      set price = excluded.price, offers = excluded.offers, insight = excluded.insight, note = excluded.note, fetched_at = excluded.fetched_at;
    if low is null then bad := bad + 1; else done := done + 1; end if;
  end loop;
  return done || ' ok, ' || bad || ' empty';
end $$;
revoke all on function public.fk_fare_pull() from public, anon, authenticated;

-- 한국 시각 07:10. 못 받은 날만 08:10, 09:10 에 다시 받는다.
select cron.schedule('fk-fare-daily', '10 22,23,0 * * *', 'select public.fk_fare_pull()');
