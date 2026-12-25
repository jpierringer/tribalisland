-- Tribal Island: accounts and saved games. Run this whole file in the Supabase SQL editor.
-- It only touches the schema "tribal", and it can be run again at any time without losing data.
-- Afterwards add "tribal" under Project Settings > Data API > Exposed schemas.
--
-- How it works: every device signs in to Supabase anonymously. tribal.devices ties that session to a player once the
-- email and PIN are right. The tables themselves are closed to everyone; the game can only call the functions below.

create schema if not exists tribal;
create extension if not exists pgcrypto with schema extensions;

create table if not exists tribal.players (
  id           uuid primary key default gen_random_uuid(),
  email        text not null check (email = lower(btrim(email)) and char_length(email) between 5 and 254 and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  name         text check (char_length(name) <= 24),
  pin_hash     text not null,
  fails        int not null default 0,
  locked_until timestamptz,
  recovery_ok  timestamptz,                         -- when the player last proved that the emailed code reaches them
  created_at   timestamptz not null default now()
);
create unique index if not exists players_email on tribal.players (email);

create table if not exists tribal.devices (
  uid        uuid primary key references auth.users (id) on delete cascade,
  player_id  uuid references tribal.players (id) on delete cascade,
  label      text check (char_length(label) <= 40),
  fails      int not null default 0,                 -- wrong PINs from this device, on any account
  fails_from timestamptz not null default now(),
  made       int not null default 0,                 -- accounts created from this device
  seen_at    timestamptz not null default now()
);
create index if not exists devices_player on tribal.devices (player_id);

create table if not exists tribal.saves (
  player_id uuid primary key references tribal.players (id) on delete cascade,
  rev       bigint not null default 1,               -- goes up by one with every save
  game      text not null check (char_length(game) <= 40),   -- one id per game that was started, the same on every device
  state     jsonb not null check (pg_column_size(state) <= 262144),
  info      jsonb not null default '{}' check (pg_column_size(info) <= 2048),
  ver       text not null default '' check (char_length(ver) <= 16),
  label     text check (char_length(label) <= 40),
  uid       uuid,
  played_at timestamptz not null,
  saved_at  timestamptz not null default now()
);

create table if not exists tribal.backups (          -- what a save replaced; the newest three per player are kept
  id        bigint generated always as identity primary key,
  player_id uuid not null references tribal.players (id) on delete cascade,
  game      text not null,
  state     jsonb not null check (pg_column_size(state) <= 262144),
  info      jsonb not null default '{}' check (pg_column_size(info) <= 2048),
  ver       text not null default '',
  label     text,
  played_at timestamptz not null,
  kept_at   timestamptz not null default now()
);
create index if not exists backups_player on tribal.backups (player_id, id desc);

alter table tribal.players enable row level security;
alter table tribal.devices enable row level security;
alter table tribal.saves   enable row level security;
alter table tribal.backups enable row level security;

-- ---------------------------------------------------------------- helpers, not callable from outside

create or replace function tribal._me() returns uuid language sql stable security definer set search_path = '' as
$$ select player_id from tribal.devices where uid = auth.uid() $$;

create or replace function tribal._need() returns uuid language plpgsql stable security definer set search_path = '' as $$
declare v uuid := tribal._me();
begin
  if v is null then raise exception 'signed_out' using errcode = 'P0001'; end if;
  return v;
end $$;

create or replace function tribal._pin(p_pin text) returns text language plpgsql set search_path = '' as $$
begin
  if p_pin is null or p_pin !~ '^[0-9]{4,8}$' then raise exception 'bad_pin' using errcode = 'P0001'; end if;
  return extensions.crypt(p_pin, extensions.gen_salt('bf', 9));
end $$;

create or replace function tribal._device(p_label text) returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'signed_out' using errcode = 'P0001'; end if;
  insert into tribal.devices (uid, label) values (auth.uid(), left(p_label, 40))
  on conflict (uid) do update set label = coalesce(left(p_label, 40), tribal.devices.label), seen_at = now();
end $$;

create or replace function tribal._save(p uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('rev', rev, 'game', game, 'info', info, 'ver', ver, 'label', label, 'mine', uid is not distinct from auth.uid(),
    'played_at', extract(epoch from played_at) * 1000, 'saved_at', extract(epoch from saved_at) * 1000)
  from tribal.saves where player_id = p $$;

create or replace function tribal._status(p uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('now', extract(epoch from clock_timestamp()) * 1000,
    'player', (select jsonb_build_object('email', email, 'name', name, 'recovery_ok', recovery_ok is not null) from tribal.players where id = p),
    'save', tribal._save(p)) $$;

create or replace function tribal._keep(p uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  insert into tribal.backups (player_id, game, state, info, ver, label, played_at)
  select player_id, game, state, info, ver, label, played_at from tribal.saves where player_id = p;
  delete from tribal.backups b where b.player_id = p
    and b.id not in (select id from tribal.backups where player_id = p order by id desc limit 3);
end $$;

-- ---------------------------------------------------------------- the account

create or replace function tribal.status() returns jsonb language sql stable security definer set search_path = '' as
$$ select tribal._status(tribal._me()) $$;

create or replace function tribal.sign_up(p_email text, p_pin text, p_name text default null, p_label text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_hash text := tribal._pin(p_pin); v_mail text := lower(btrim(p_email));
begin
  perform tribal._device(p_label);
  if v_mail !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' or char_length(v_mail) not between 5 and 254 then raise exception 'bad_email' using errcode = 'P0001'; end if;
  if (select made from tribal.devices where uid = auth.uid()) >= 5 then raise exception 'too_many' using errcode = 'P0001'; end if;
  insert into tribal.players (email, name, pin_hash) values (v_mail, nullif(left(btrim(p_name), 24), ''), v_hash)
  on conflict (email) do nothing returning id into v_id;
  if v_id is null then raise exception 'email_taken' using errcode = 'P0001'; end if;
  update tribal.devices set player_id = v_id, made = made + 1 where uid = auth.uid();
  return tribal._status(v_id);
end $$;

-- A wrong PIN has to be counted, so this returns the error instead of raising it: an exception would undo the count.
-- After every fifth wrong PIN the account rests: 15 minutes, then 1 hour, 4 hours, 16 hours, a day.
create or replace function tribal.sign_in(p_email text, p_pin text, p_label text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v tribal.players; d tribal.devices; v_ok boolean;
begin
  perform tribal._device(p_label);
  select * into d from tribal.devices where uid = auth.uid() for update;
  if d.fails_from < now() - interval '1 hour' then update tribal.devices set fails = 0, fails_from = now() where uid = auth.uid(); d.fails := 0; end if;
  if d.fails >= 20 then return jsonb_build_object('error', 'locked', 'minutes', ceil(extract(epoch from d.fails_from + interval '1 hour' - now()) / 60)); end if;
  select * into v from tribal.players where email = lower(btrim(p_email)) for update;
  if v.locked_until > now() then return jsonb_build_object('error', 'locked', 'minutes', ceil(extract(epoch from v.locked_until - now()) / 60)); end if;
  -- an unknown email costs the same time as a wrong PIN
  v_ok := extensions.crypt(coalesce(p_pin, ''), coalesce(v.pin_hash, '$2a$09$abcdefghijklmnopqrstuuWkqPqJ1rXlQXnV1jv5S9b0m0c5eYx3G')) = v.pin_hash;
  if v_ok is not true then
    update tribal.devices set fails = fails + 1 where uid = auth.uid();
    update tribal.players set fails = fails + 1,
      locked_until = case when (fails + 1) % 5 = 0 then now() + least(interval '1 day', interval '15 minutes' * power(4, least((fails + 1) / 5 - 1, 6))) end
      where id = v.id;
    return jsonb_build_object('error', 'wrong', 'left', case when v.id is null then null else 4 - v.fails % 5 end);
  end if;
  update tribal.players set fails = 0, locked_until = null where id = v.id;
  update tribal.devices set player_id = v.id, fails = 0 where uid = auth.uid();
  return tribal._status(v.id);
end $$;

create or replace function tribal.sign_out(p_all boolean default false) returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_all then update tribal.devices set player_id = null where player_id = tribal._need();
  else update tribal.devices set player_id = null where uid = auth.uid(); end if;
end $$;

create or replace function tribal.set_name(p_name text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v uuid := tribal._need();
begin
  update tribal.players set name = nullif(left(btrim(p_name), 24), '') where id = v;
  return tribal._status(v);
end $$;

-- a device that is signed in may set a new PIN: that is also a way back for somebody who forgot the old one
create or replace function tribal.set_pin(p_pin text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v uuid := tribal._need();
begin
  update tribal.players set pin_hash = tribal._pin(p_pin), fails = 0, locked_until = null where id = v;
  return tribal._status(v);
end $$;

-- Recovery. The caller holds a session that Supabase gave out for the 6-digit code it emailed. Without a PIN it only
-- records that the code arrived (the test); with one it sets the new PIN.
-- The address in the token counts only if the session is fresh from that code. This project confirms addresses without
-- checking them, so a password session, or one that was refreshed after its address was changed, proves nothing.
create or replace function tribal.recover(p_pin text default null) returns jsonb language plpgsql security definer set search_path = '' as $$
declare j jsonb := auth.jwt(); v_id uuid; v_fresh boolean;
begin
  if j is null or coalesce((j ->> 'is_anonymous')::boolean, false) or not exists (
    select 1 from jsonb_array_elements(case when jsonb_typeof(j -> 'amr') = 'array' then j -> 'amr' else '[]'::jsonb end) a
    where a ->> 'method' in ('otp', 'magiclink') and (a ->> 'timestamp')::bigint > extract(epoch from now()) - 900) then
    raise exception 'not_proven' using errcode = 'P0001'; end if;
  select s.refreshed_at is null into v_fresh from auth.sessions s where s.id = (j ->> 'session_id')::uuid and s.user_id = auth.uid();
  if v_fresh is not true then raise exception 'not_proven' using errcode = 'P0001'; end if;
  select id into v_id from tribal.players where email = lower(btrim(j ->> 'email'));
  if v_id is null then raise exception 'no_account' using errcode = 'P0001'; end if;
  if p_pin is not null then update tribal.players set pin_hash = tribal._pin(p_pin), fails = 0, locked_until = null where id = v_id; end if;
  update tribal.players set recovery_ok = now() where id = v_id;
  return jsonb_build_object('ok', true);
end $$;

-- ---------------------------------------------------------------- the saved game

create or replace function tribal.get_save() returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v uuid := tribal._need();
begin
  return tribal._status(v) || jsonb_build_object('state', (select state from tribal.saves where player_id = v));
end $$;

-- p_base is the revision this device's game grew from. If the server has moved on since, nothing is written and the
-- answer says what is there; the game then compares the two and, if its own is the newer one, sends it again on top.
create or replace function tribal.put_save(p_base bigint, p_game text, p_state jsonb, p_info jsonb, p_ver text, p_played_at double precision, p_backup boolean default false) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v uuid := tribal._need(); s tribal.saves; v_played timestamptz := least(to_timestamp(p_played_at / 1000), now()); v_label text;
begin
  if p_state is null or jsonb_typeof(p_state) <> 'object' then raise exception 'bad_state' using errcode = 'P0001'; end if;
  perform pg_advisory_xact_lock(hashtext('tribal.save'), hashtext(v::text));
  select label into v_label from tribal.devices where uid = auth.uid();
  select * into s from tribal.saves where player_id = v;
  if coalesce(s.rev, 0) <> coalesce(p_base, 0) then return tribal._status(v) || jsonb_build_object('conflict', true); end if;
  if s.rev is null then
    insert into tribal.saves (player_id, game, state, info, ver, label, uid, played_at) values (v, p_game, p_state, coalesce(p_info, '{}'), coalesce(p_ver, ''), v_label, auth.uid(), v_played);
  else
    if p_backup or s.game <> p_game then perform tribal._keep(v); end if;
    update tribal.saves set rev = rev + 1, game = p_game, state = p_state, info = coalesce(p_info, '{}'), ver = coalesce(p_ver, ''), label = v_label, uid = auth.uid(), played_at = v_played, saved_at = now() where player_id = v;
  end if;
  update tribal.devices set seen_at = now() where uid = auth.uid();
  return tribal._status(v);
end $$;

-- a game that lost against a newer one on another device is kept too
create or replace function tribal.keep_copy(p_game text, p_state jsonb, p_info jsonb, p_ver text, p_played_at double precision) returns void
language plpgsql security definer set search_path = '' as $$
declare v uuid := tribal._need();
begin
  if p_state is null or jsonb_typeof(p_state) <> 'object' then raise exception 'bad_state' using errcode = 'P0001'; end if;
  insert into tribal.backups (player_id, game, state, info, ver, label, played_at)
  values (v, left(p_game, 40), p_state, coalesce(p_info, '{}'), left(coalesce(p_ver, ''), 16), (select label from tribal.devices where uid = auth.uid()), least(to_timestamp(p_played_at / 1000), now()));
  delete from tribal.backups b where b.player_id = v and b.id not in (select id from tribal.backups where player_id = v order by id desc limit 3);
end $$;

create or replace function tribal.list_backups() returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v uuid := tribal._need();
begin
  return coalesce((select jsonb_agg(jsonb_build_object('id', id, 'info', info, 'label', label, 'played_at', extract(epoch from played_at) * 1000) order by id desc) from tribal.backups where player_id = v), '[]');
end $$;

create or replace function tribal.get_backup(p_id bigint) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v uuid := tribal._need();
begin
  return (select jsonb_build_object('state', state, 'game', game, 'ver', ver) from tribal.backups where id = p_id and player_id = v);
end $$;

-- ---------------------------------------------------------------- who may call what

revoke all on schema tribal from public;
grant usage on schema tribal to anon, authenticated;
revoke all on all tables in schema tribal from public, anon, authenticated;
revoke all on all functions in schema tribal from public, anon, authenticated;
alter default privileges in schema tribal revoke all on tables from anon, authenticated;
grant execute on function
  tribal.status(), tribal.sign_up(text, text, text, text), tribal.sign_in(text, text, text), tribal.sign_out(boolean),
  tribal.set_name(text), tribal.set_pin(text), tribal.recover(text), tribal.get_save(),
  tribal.put_save(bigint, text, jsonb, jsonb, text, double precision, boolean),
  tribal.keep_copy(text, jsonb, jsonb, text, double precision), tribal.list_backups(), tribal.get_backup(bigint)
to authenticated;

notify pgrst, 'reload schema';
