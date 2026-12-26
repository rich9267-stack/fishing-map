-- 132: 🐟 "Your friend caught a fish" alerts (v272).
-- When a member posts a catch their friends can see (👥 Friends or 🌎 Public), each friend gets an alert. 🔒 Private catches never alert anyone.
--   * who: accepted friends who are approved members, with no block either way
--   * what it says: name, fish, how many, size. NEVER the spot, notes or bait.
--   * a catch changed from Private to Friends / Public counts as posted then; one alert per catch per friend, ever
--   * catches from more than 2 days ago (filling in an old log) don't alert
--   * a run of fish: the first buzzes; more from the same person in the next 30 min go in the 🔔 Alerts list without a buzz
--   * made private or deleted later: the alert leaves the friend's Alerts list
-- notif_prefs.friend_catches = the new tick box (on unless switched off). Quiet hours apply. No new table.
-- Nothing in here can stop a catch from saving (errors are swallowed).
alter table public.notif_prefs add column if not exists friend_catches boolean not null default true;

alter table public.notifications drop constraint if exists notifications_kind_check4;
alter table public.notifications drop constraint if exists notifications_kind_check5;
alter table public.notifications add constraint notifications_kind_check5 check (kind = any (array['social','contests','trips','conditions','evening','headsup',
  'test','safety','weather','weather_urgent','weekly','red_tide','friend_catch']));

-- enqueue_notification: only the friend_catch line is new
create or replace function public.enqueue_notification(p_user uuid, p_kind text, p_title text, p_body text, p_url text, p_dedupe text default null::text)
 returns void language plpgsql security definer set search_path to 'public' as $function$
declare pr notif_prefs%rowtype; ok boolean; nid uuid; sec text; lt time; quiet boolean := false; has_phone boolean;
begin
  if p_user is null then return; end if;
  select * into pr from notif_prefs where user_id = p_user;
  ok := case p_kind when 'social' then coalesce(pr.social, true) when 'contests' then coalesce(pr.contests, true)
        when 'friend_catch' then coalesce(pr.friend_catches, true)
        when 'trips' then coalesce(pr.trips, true) when 'conditions' then coalesce(pr.conditions, false)
        when 'evening' then coalesce(pr.evening, false) when 'headsup' then coalesce(pr.headsup, false)
        when 'weather' then coalesce(pr.weather, true) when 'weather_urgent' then coalesce(pr.weather, true)
        when 'weekly' then coalesce(pr.weekly, true) when 'red_tide' then coalesce(pr.red_tide, true) else true end;
  if not ok then return; end if;
  has_phone := exists (select 1 from push_subscriptions where user_id = p_user);
  if has_phone and p_kind not in ('test', 'safety', 'weather_urgent') and coalesce(pr.quiet_enabled, false) then
    begin
      lt := (now() at time zone coalesce(pr.tz, 'America/New_York'))::time;
    exception when others then
      lt := (now() at time zone 'America/New_York')::time;
    end;
    quiet := case when pr.quiet_start <= pr.quiet_end then (lt >= pr.quiet_start and lt < pr.quiet_end)
                  else (lt >= pr.quiet_start or lt < pr.quiet_end) end;
  end if;
  insert into notifications(user_id, kind, title, body, url, dedupe_key, sent_at, result)
  values (p_user, p_kind, left(p_title, 80), left(p_body, 160), p_url, p_dedupe,
          case when quiet or not has_phone then now() end,
          case when not has_phone then 'no phone' when quiet then 'quiet hours' end)
  on conflict (dedupe_key) do nothing returning id into nid;
  if nid is null or quiet or not has_phone then return; end if;
  select hook_secret into sec from push_config where id = 1;
  if sec is null then return; end if;
  perform net.http_post(url := 'https://euxcisnyansdrzzjyvsl.supabase.co/functions/v1/send-push',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-hook-secret', sec),
    body := jsonb_build_object('notification_id', nid));
exception when others then
  return;
end $function$;

create or replace function private.trg_friend_catch_alert()
 returns trigger language plpgsql security definer set search_path to 'public', 'private' as $function$
declare f uuid; ttl text; bod text; sz text; u text; k text; shared boolean; was boolean := false;
begin
  begin
    shared := new.deleted_at is null and coalesce(new.visibility, 'private') in ('friends', 'public');
    if tg_op = 'UPDATE' then
      was := old.deleted_at is null and coalesce(old.visibility, 'private') in ('friends', 'public');
      if was and not shared then   -- made private or deleted: take it out of friends' Alerts lists
        update notifications set cleared_at = now()
          where kind = 'friend_catch' and dedupe_key like 'fc:' || new.created_by || ':' || new.id || ':%' and cleared_at is null;
      end if;
    end if;
    if not shared or was or new.review_state is not null or new.created_by is null
       or nullif(btrim(new.species), '') is null or new.caught_at < now() - interval '2 days' then return new; end if;

    ttl := '🐟 ' || left(push_name(new.created_by), 30) || ' caught '
      || case when coalesce(new.how_many, 1) > 1 then new.how_many::text when new.species ~* '^[aeiou]' then 'an' else 'a' end || ' ' || btrim(new.species);
    sz := concat_ws(' · ', case when new.length_in is not null then round(new.length_in::numeric, 1)::float8::text || ' in' end,
      case when new.weight_lb is not null then case when new.weight_est then '≈ ' else '' end || round(new.weight_lb::numeric, 1)::float8::text || ' lb' end);
    bod := case when sz <> '' then sz || '. ' else '' end || 'Tap to see it.';
    u := '?go=feed&catch=' || new.id;

    for f in
      select case when fr.user_a = new.created_by then fr.user_b else fr.user_a end
      from friendships fr
      where fr.status = 'accepted' and new.created_by in (fr.user_a, fr.user_b)
    loop
      continue when exists (select 1 from blocks b where (b.blocker = f and b.blocked = new.created_by) or (b.blocker = new.created_by and b.blocked = f));
      continue when not exists (select 1 from auth.users au join members m on lower(m.email) = lower(au.email) where au.id = f and m.status = 'approved');
      k := 'fc:' || new.created_by || ':' || new.id || ':' || f;
      if exists (select 1 from notifications n where n.user_id = f and n.kind = 'friend_catch' and n.created_at > now() - interval '30 minutes'
                 and n.dedupe_key like 'fc:' || new.created_by || ':%' and coalesce(n.result, '') not in ('grouped', 'quiet hours', 'no phone')) then
        if coalesce((select p.friend_catches from notif_prefs p where p.user_id = f), true) then   -- buzzed a moment ago: list only
          insert into notifications(user_id, kind, title, body, url, dedupe_key, sent_at, result)
          values (f, 'friend_catch', left(ttl, 80), bod, u, k, now(), 'grouped') on conflict (dedupe_key) do nothing;
        end if;
      else
        perform enqueue_notification(f, 'friend_catch', ttl, bod, u, k);
      end if;
    end loop;
  exception when others then null;   -- an alert problem never stops the catch from saving
  end;
  return new;
end $function$;

revoke all on function private.trg_friend_catch_alert() from public, anon, authenticated;

create or replace trigger friend_catch_alert after insert or update of visibility, deleted_at on public.catches
  for each row execute function private.trg_friend_catch_alert();
