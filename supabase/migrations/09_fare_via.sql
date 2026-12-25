-- 09 · 항공권 가격에 경유 한 편 추가. header.fare.via = {"air":"VN","max":180} (항공사, 갈아타는 시간 한도 분). 여러 번 실행해도 안전.
alter table public.fk_fare add column if not exists via jsonb;

create or replace function public.fk_fare_items(j jsonb) returns setof jsonb
language sql immutable set search_path = '' as $$
  select x from jsonb_array_elements(coalesce(j->'best_flights', '[]'::jsonb) || coalesce(j->'other_flights', '[]'::jsonb)) x
  where x->>'price' ~ '^[0-9]{1,9}$'
$$;
create or replace function public.fk_fare_leg(x jsonb) returns jsonb
language sql immutable set search_path = '' as $$
  select jsonb_build_object(
    'no', (select string_agg(f->>'flight_number', ' · ' order by i) from jsonb_array_elements(x->'flights') with ordinality q(f, i)),
    'dep', right(x->'flights'->0->'departure_airport'->>'time', 5), 'arr', right(x->'flights'->-1->'arrival_airport'->>'time', 5),
    'nx', left(x->'flights'->-1->'arrival_airport'->>'time', 10)::date - left(x->'flights'->0->'departure_airport'->>'time', 10)::date,
    'at', x->'layovers'->0->>'id', 'wait', (x->'layovers'->0->>'duration')::int, 'total', (x->>'total_duration')::int)
$$;
revoke all on function public.fk_fare_items(jsonb), public.fk_fare_leg(jsonb) from public, anon, authenticated;

create or replace function public.fk_fare_pull() returns text
language plpgsql security definer set search_path = '' as $$
declare
  k text; t record; r extensions.http_response; j jsonb; air jsonb; v jsonb; tok text; leg jsonb; u text; low int; msg text; done int := 0; bad int := 0;
  today date := (now() at time zone 'Asia/Seoul')::date;
begin
  select trim(decrypted_secret) into k from vault.decrypted_secrets where name = 'SERPAPI_KEY' limit 1;
  if coalesce(k, '') = '' then return 'no key'; end if;
  perform extensions.http_set_curlopt('CURLOPT_TIMEOUT_MS', '50000');
  for t in
    select x.id, x.start_date, x.end_date, x.header->'fare'->>'from' as f, x.header->'fare'->>'to' as d,
           case when x.header->'fare'->>'n' ~ '^[1-9]$' then (x.header->'fare'->>'n')::int else 1 end as n,
           x.header->'fare'->'via'->>'air' as va,
           case when x.header->'fare'->'via'->>'max' ~ '^[0-9]{1,4}$' then (x.header->'fare'->'via'->>'max')::int else 180 end as vm
    from public.fk_trips x
    where x.start_date > today and x.end_date >= x.start_date
      and x.header->'fare'->>'from' ~ '^[A-Z]{3}$' and x.header->'fare'->>'to' ~ '^[A-Z]{3}$'
  loop
    j := null; air := '[]'::jsonb; low := null; msg := '';
    u := 'https://serpapi.com/search.json?engine=google_flights&type=1&sort_by=2&currency=KRW&hl=ko&gl=kr'
      || '&departure_id=' || t.f || '&arrival_id=' || t.d || '&outbound_date=' || t.start_date || '&return_date=' || t.end_date
      || '&adults=' || t.n || '&api_key=' || extensions.urlencode(k);
    if not exists (select 1 from public.fk_fare a where a.trip_id = t.id and a.day = today
      and a.out_date = t.start_date and a.in_date = t.end_date and a.n = t.n and a.price is not null) then
    begin
      r := extensions.http_get(u || '&stops=1');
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
    end if;

    -- 경유 한 편: 정해 둔 항공사에서 오가는 편 모두 한 번만 갈아타고 대기가 vm 분 이내인 가장 싼 조합
    continue when t.va is null or t.va !~ '^[A-Z0-9]{2}$' or exists (select 1 from public.fk_fare a where a.trip_id = t.id and a.day = today
      and a.out_date = t.start_date and a.in_date = t.end_date and a.n = t.n and a.via is not null);
    v := null; tok := null; leg := null;
    begin
      r := extensions.http_get(u || '&stops=2&include_airlines=' || t.va);
      if r.status = 200 then
        select x->>'departure_token', public.fk_fare_leg(x) into tok, leg from public.fk_fare_items(r.content::jsonb) x
          where jsonb_array_length(coalesce(x->'layovers', '[]'::jsonb)) = 1 and (x->'layovers'->0->>'duration')::int <= t.vm
          order by (x->>'price')::int, (x->>'total_duration')::int limit 1;
        v := '{"none":true}'::jsonb;
        if tok is not null then
          v := null;
          r := extensions.http_get(u || '&stops=2&include_airlines=' || t.va || '&departure_token=' || extensions.urlencode(tok));
          if r.status = 200 then
            select jsonb_build_object('a', x->'flights'->0->>'airline', 'p', (x->>'price')::int, 'out', leg, 'in', public.fk_fare_leg(x)) into v
              from public.fk_fare_items(r.content::jsonb) x
              where jsonb_array_length(coalesce(x->'layovers', '[]'::jsonb)) = 1 and (x->'layovers'->0->>'duration')::int <= t.vm
              order by (x->>'price')::int, (x->>'total_duration')::int limit 1;
            v := coalesce(v, '{"none":true}'::jsonb);
          end if;
        end if;
      end if;
    exception when others then v := null;
    end;
    update public.fk_fare a set via = v where v is not null and a.trip_id = t.id and a.day = today
      and a.out_date = t.start_date and a.in_date = t.end_date and a.n = t.n;
  end loop;
  return done || ' ok, ' || bad || ' empty';
end $$;
revoke all on function public.fk_fare_pull() from public, anon, authenticated;
