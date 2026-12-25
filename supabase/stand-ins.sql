do $$ begin create role anon nologin; exception when duplicate_object then null; end $$;
do $$ begin create role authenticated nologin; exception when duplicate_object then null; end $$;
create schema auth; create schema extensions; grant usage on schema auth, extensions to anon, authenticated;
create table auth.users(id uuid primary key, email text, is_anonymous boolean);
create table auth.sessions(id uuid primary key, user_id uuid, refreshed_at timestamp);
create function auth.jwt() returns jsonb language sql stable as $$ select nullif(current_setting('request.jwt.claims',true),'')::jsonb $$;
create function auth.uid() returns uuid language sql stable as $$ select (auth.jwt()->>'sub')::uuid $$;
