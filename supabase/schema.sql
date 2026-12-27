-- GeoDasher backend. Tables are closed to the public key; everything goes through gd_api().
create extension if not exists pgcrypto with schema extensions;

create table public.gd_users (
  id bigint generated always as identity primary key,
  name text not null, lower text not null unique, pass text not null,
  owner boolean not null default false, save jsonb, created timestamptz not null default now());
create table public.gd_sessions (token text primary key, user_id bigint not null references public.gd_users on delete cascade, created timestamptz not null default now());
create table public.gd_levels (
  id bigint generated always as identity primary key,
  user_id bigint not null references public.gd_users on delete cascade,
  name text not null, platformer boolean not null, song bigint not null default 0, data jsonb not null,
  stars int not null default 0, difficulty text, downloads int not null default 0, version int not null default 1,
  rated_at timestamptz, len int not null default 0, created timestamptz not null default now());
create table public.gd_comments (id bigint generated always as identity primary key, level_id bigint not null references public.gd_levels on delete cascade,
  user_id bigint not null references public.gd_users on delete cascade, text text not null, created timestamptz not null default now());
create table public.gd_likes (level_id bigint not null references public.gd_levels on delete cascade, user_id bigint not null references public.gd_users on delete cascade, primary key (level_id, user_id));
create table public.gd_scores (level_id bigint not null references public.gd_levels on delete cascade, user_id bigint not null references public.gd_users on delete cascade, time real not null, primary key (level_id, user_id));
create table public.gd_news (id bigint generated always as identity primary key, title text not null, body text not null, type text, ready boolean not null default false, created timestamptz not null default now());
create table public.gd_media (news_id bigint not null references public.gd_news on delete cascade, seq int not null, data text not null, primary key (news_id, seq));
create table public.gd_attempts (kind text not null, who text not null, at timestamptz not null default now());
create index on public.gd_levels (user_id);
create index on public.gd_comments (level_id);
create index on public.gd_attempts (kind, who, at);

do $$ declare t text; begin
  foreach t in array array['gd_users','gd_sessions','gd_levels','gd_comments','gd_likes','gd_scores','gd_news','gd_media','gd_attempts'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
  end loop;
end $$;

create or replace function public.gd_api(p_method text, p_path text, p_body jsonb default '{}'::jsonb, p_token text default null)
returns jsonb language plpgsql security definer set search_path = public, extensions as $fn$
declare
  part text[] := string_to_array(p_path, '/');
  head text := part[1]; rid text := part[2]; sub text := part[3];
  b jsonb := coalesce(p_body, '{}'::jsonb);
  me public.gd_users; u public.gd_users; lv public.gd_levels; c public.gd_comments;
  nm text; pw text; tok text; lvl jsonb; n bigint; stars_in int; diff text; q text; tab text;
  reserved text[] := array['mxr','mxrmc','mxrgh'];
  diffs text[] := array['Auto','Easy','Normal','Hard','Harder','Insane','Easy Demon','Medium Demon','Demon','Insane Demon','Extreme Demon'];
  media text[] := array['image/png','image/jpeg','image/gif','image/webp','video/mp4','video/webm'];
begin
  if octet_length(b::text) > 900000 then raise exception 'Too large'; end if;
  if p_token is not null then
    select x.* into me from gd_sessions s join gd_users x on x.id = s.user_id
      where s.token = encode(digest(p_token, 'sha256'), 'hex') and s.created > now() - interval '90 days';
  end if;

  if p_method = 'POST' and head in ('register', 'login') then
    nm := b->>'name'; pw := b->>'password';
    if nm is null or nm !~ '^[A-Za-z0-9_]{3,16}$' then raise exception 'Name: 3-16 letters, numbers or _'; end if;
    if pw is null or length(pw) < 6 or length(pw) > 200 then raise exception 'Password needs 6+ characters'; end if;
    select * into u from gd_users where lower = lower(nm);
    if head = 'register' then
      if u.id is not null or lower(nm) = any(reserved) or lower(nm) = 'guest' then raise exception 'Name taken'; end if;
      if (select count(*) from gd_attempts where kind = 'register' and at > now() - interval '10 minutes') >= 40 then raise exception 'Too many new accounts right now, try again later'; end if;
      insert into gd_attempts (kind, who) values ('register', lower(nm));
      insert into gd_users (name, lower, pass) values (nm, lower(nm), crypt(pw, gen_salt('bf'))) returning * into u;
    else
      if (select count(*) from gd_attempts where kind = 'fail' and who = lower(nm) and at > now() - interval '10 minutes') >= 10 then
        return jsonb_build_object('error', 'Too many wrong passwords, wait 10 minutes'); end if;
      if u.id is null or crypt(pw, u.pass) <> u.pass then
        insert into gd_attempts (kind, who) values ('fail', lower(nm)); -- returned, not raised, so this row is kept
        return jsonb_build_object('error', 'Wrong name or password'); end if;
    end if;
    tok := encode(gen_random_bytes(32), 'hex');
    insert into gd_sessions (token, user_id) values (encode(digest(tok, 'sha256'), 'hex'), u.id);
    return jsonb_build_object('token', tok, 'name', u.name, 'owner', u.owner);
  end if;

  if head = 'users' and p_method = 'GET' then
    if rid is null then
      q := '%' || regexp_replace(left(coalesce(b->>'q', ''), 16), '[%_\\]', '', 'g') || '%';
      return jsonb_build_object('users', coalesce((select jsonb_agg(r) from (
        select x.name, x.owner, count(l.id) as levels, count(l.id) filter (where l.stars > 0) as awarded
        from gd_users x left join gd_levels l on l.user_id = x.id where x.name ilike q group by x.id order by 4 desc, 3 desc, x.id limit 60) r), '[]'));
    end if;
    select * into u from gd_users where lower = lower(rid);
    if u.id is null then raise exception 'User not found'; end if;
    return jsonb_build_object('name', u.name, 'owner', u.owner, 'stats', u.save->'stats', 'levels', coalesce((select jsonb_agg(r) from (
      select l.id, l.name, l.stars, l.difficulty, l.platformer from gd_levels l where l.user_id = u.id order by l.id desc limit 30) r), '[]'));
  end if;

  if head = 'news' then
    if rid is null and p_method = 'GET' then
      return jsonb_build_object('news', coalesce((select jsonb_agg(r) from (
        select x.id, x.title, x.body, x.type, (extract(epoch from x.created) * 1000)::bigint as created from gd_news x where x.ready order by x.id desc limit 20) r), '[]'));
    end if;
    if sub = 'media' and p_method = 'GET' then
      return (select jsonb_build_object('type', x.type, 'chunks', coalesce((select jsonb_agg(m.data order by m.seq) from gd_media m where m.news_id = x.id), '[]'))
        from gd_news x where x.id = rid::bigint and x.ready);
    end if;
    if me.owner is not true then raise exception 'Only the owner can do that'; end if;
    if rid is null and p_method = 'POST' then
      q := left(trim(coalesce(b->>'title', '')), 80); nm := b->>'type';
      if q = '' then raise exception 'News needs a title'; end if;
      if nm is not null and nm <> all(media) then raise exception 'Use PNG, JPG, GIF, WEBP, MP4 or WEBM'; end if;
      insert into gd_news (title, body, type, ready) values (q, left(trim(coalesce(b->>'body', '')), 2000), nm, nm is null) returning gd_news.id into n;
      return jsonb_build_object('id', n);
    end if;
    if sub = 'chunk' and p_method = 'POST' then
      n := (b->>'seq')::int;
      if n is null or n < 0 or n >= 40 or coalesce(b->>'data', '') !~ '^[A-Za-z0-9+/=]+$' then raise exception 'Bad upload'; end if;
      insert into gd_media values (rid::bigint, n, b->>'data') on conflict (news_id, seq) do update set data = excluded.data;
      if (b->>'last')::boolean then update gd_news x set ready = true where x.id = part[2]::bigint; end if;
      return '{"ok":true}';
    end if;
    if sub is null and p_method = 'DELETE' then delete from gd_news x where x.id = part[2]::bigint; return '{"ok":true}'; end if;
  end if;

  if head in ('me', 'logout', 'password', 'save') or (p_method <> 'GET') then
    if me.id is null then raise exception 'Log in to your online account first'; end if;
  end if;
  if head = 'me' then return jsonb_build_object('name', me.name, 'owner', me.owner); end if;
  if head = 'logout' then delete from gd_sessions where token = encode(digest(p_token, 'sha256'), 'hex'); return '{"ok":true}'; end if;
  if head = 'password' then
    pw := b->>'password';
    if crypt(coalesce(b->>'old', ''), me.pass) <> me.pass then raise exception 'Current password is wrong'; end if;
    if pw is null or length(pw) < 6 or length(pw) > 200 then raise exception 'Password needs 6+ characters'; end if;
    update gd_users x set pass = crypt(pw, gen_salt('bf')) where x.id = me.id;
    delete from gd_sessions s where s.user_id = me.id and s.token <> encode(digest(p_token, 'sha256'), 'hex');
    return '{"ok":true}';
  end if;
  if head = 'save' then
    if p_method = 'POST' then update gd_users x set save = b->'save' where x.id = me.id; return '{"ok":true}'; end if;
    return jsonb_build_object('save', me.save);
  end if;

  if head = 'levels' and rid is null then
    if p_method = 'GET' then
      q := '%' || regexp_replace(left(coalesce(b->>'q', ''), 30), '[%_\\]', '', 'g') || '%';
      tab := coalesce(b->>'tab', 'recent'); diff := b->>'diff';
      return jsonb_build_object('levels', coalesce((select jsonb_agg(to_jsonb(r) - 'ord' order by r.ord) from (
        select t.*, row_number() over (order by
          case when tab = 'awarded' then extract(epoch from t.rated_at) when tab = 'popular' then t.likes when tab = 'downloads' then t.downloads when tab = 'trending' then t.likes end desc nulls last,
          t.id desc) as ord
        from (select l.id, l.name, l.platformer, l.song, l.stars, l.difficulty, l.downloads, l.version, l.rated_at, x.name as author, x.owner as "authorOwner",
            (select count(*) from gd_likes k where k.level_id = l.id) as likes, (select count(*) from gd_comments k where k.level_id = l.id) as comments
          from gd_levels l join gd_users x on x.id = l.user_id
          where (l.name ilike q or x.name ilike q)
            and (tab <> 'awarded' or l.stars > 0)
            and (diff is null or (diff = 'N/A' and l.stars = 0) or (diff = 'Demon' and l.difficulty like '%Demon') or l.difficulty = diff)
            and (b->>'by' is null or x.lower = lower(b->>'by'))
            and case b->>'length' when 'Tiny' then l.len < 100 when 'Short' then l.len >= 100 and l.len < 250 when 'Medium' then l.len >= 250 and l.len < 500
              when 'Long' then l.len >= 500 and l.len < 1000 when 'XL' then l.len >= 1000 else true end
        ) t order by ord limit 60) r), '[]'));
    end if;
    lvl := b->'level';
    if lvl is null or jsonb_typeof(lvl->'objects') is distinct from 'array' or jsonb_array_length(lvl->'objects') > 5000 or octet_length(lvl::text) > 600000 then raise exception 'Invalid level'; end if;
    nm := left(coalesce(nullif(lvl->>'name', ''), 'Untitled'), 30);
    lvl := lvl || jsonb_build_object('name', nm, 'author', me.name);
    n := coalesce((select max((o->>'x')::numeric) from jsonb_array_elements(lvl->'objects') o where jsonb_typeof(o->'x') = 'number'), 0)::bigint;
    select * into lv from gd_levels x where x.id = (b->>'update')::bigint and x.user_id = me.id;
    if lv.id is not null then -- a changed level is a new version and needs rating again
      update gd_levels x set name = nm, platformer = coalesce((lvl->>'platformer')::boolean, false), song = coalesce((lvl->>'song')::bigint, 0),
        data = lvl || jsonb_build_object('version', lv.version + 1), len = n, version = lv.version + 1, stars = 0, difficulty = null, rated_at = null where x.id = lv.id;
      delete from gd_scores s where s.level_id = lv.id;
      return jsonb_build_object('id', lv.id, 'version', lv.version + 1);
    end if;
    if (select count(*) from gd_levels x where x.user_id = me.id) >= 50 then raise exception 'Level limit reached'; end if;
    insert into gd_levels (user_id, name, platformer, song, data, len)
      values (me.id, nm, coalesce((lvl->>'platformer')::boolean, false), coalesce((lvl->>'song')::bigint, 0), lvl, n) returning gd_levels.id into n;
    return jsonb_build_object('id', n);
  end if;

  if head = 'levels' then
    select * into lv from gd_levels x where x.id = part[2]::bigint;
    if lv.id is null then raise exception 'Level not found'; end if;
    if sub is null and p_method = 'GET' then
      update gd_levels x set downloads = x.downloads + 1 where x.id = lv.id;
      return jsonb_build_object('level', lv.data, 'stars', lv.stars, 'difficulty', lv.difficulty, 'scores', coalesce((select jsonb_agg(r) from (
        select x.name, x.owner, s.time from gd_scores s join gd_users x on x.id = s.user_id where s.level_id = lv.id order by s.time limit 10) r), '[]'));
    end if;
    if sub is null and p_method = 'DELETE' then
      if lv.user_id <> me.id and not me.owner then raise exception 'Not your level'; end if;
      delete from gd_levels x where x.id = lv.id; return '{"ok":true}';
    end if;
    if sub = 'comments' and p_method = 'GET' then
      return jsonb_build_object('comments', coalesce((select jsonb_agg(r) from (
        select k.id, k.text, x.name, x.owner from gd_comments k join gd_users x on x.id = k.user_id where k.level_id = lv.id order by k.id desc limit 50) r), '[]'));
    end if;
    if sub = 'comments' then
      q := left(trim(coalesce(b->>'text', '')), 200);
      if q = '' then raise exception 'Write something first'; end if;
      if not me.owner and exists (select 1 from gd_comments k where k.user_id = me.id and k.created > now() - interval '10 seconds') then raise exception 'Wait a few seconds between comments'; end if;
      insert into gd_comments (level_id, user_id, text) values (lv.id, me.id, q); return '{"ok":true}';
    end if;
    if sub = 'like' and p_method = 'POST' then insert into gd_likes values (lv.id, me.id) on conflict do nothing; return '{"ok":true}'; end if;
    if sub = 'score' and p_method = 'POST' then -- reported by the game, so friendly rather than cheat-proof
      if (b->>'time')::real is null or not ((b->>'time')::real between 0.5 and 3600) then raise exception 'Invalid time'; end if;
      insert into gd_scores values (lv.id, me.id, (b->>'time')::real) on conflict (level_id, user_id) do update set time = least(gd_scores.time, excluded.time);
      return '{"ok":true}';
    end if;
    if sub = 'rate' and p_method = 'POST' then
      if not me.owner then raise exception 'Only the owner can do that'; end if;
      stars_in := (b->>'stars')::int;
      if stars_in is null or stars_in < 0 or stars_in > 10 then raise exception 'Stars must be 0-10'; end if;
      diff := case when stars_in > 0 and b->>'difficulty' = any(diffs) then b->>'difficulty' end;
      update gd_levels x set stars = stars_in, difficulty = diff, rated_at = case when stars_in > 0 then now() end where x.id = lv.id;
      return '{"ok":true}';
    end if;
  end if;

  if head = 'comments' and p_method = 'DELETE' then
    select * into c from gd_comments k where k.id = part[2]::bigint;
    if c.id is null then raise exception 'Comment not found'; end if;
    if c.user_id <> me.id and not me.owner then raise exception 'Not your comment'; end if;
    delete from gd_comments k where k.id = c.id; return '{"ok":true}';
  end if;
  raise exception 'Not found';
end $fn$;

revoke all on function public.gd_api(text, text, jsonb, text) from public;
grant execute on function public.gd_api(text, text, jsonb, text) to anon, authenticated;
