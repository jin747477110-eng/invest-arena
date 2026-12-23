set local lock_timeout = '5s';

alter table public.users rename column password to password_hash;

do $$
declare
  account record;
  new_hash text;
begin
  for account in select id, password_hash from public.users for update loop
    if octet_length(account.password_hash) not between 1 and 72 then
      raise exception 'An existing password is outside the supported length';
    end if;

    new_hash := extensions.crypt(account.password_hash, extensions.gen_salt('bf', 12));
    if new_hash is null or extensions.crypt(account.password_hash, new_hash) is distinct from new_hash then
      raise exception 'Could not verify migrated password';
    end if;

    update public.users set password_hash = new_hash where id = account.id;
  end loop;
end;
$$;

create table public.invest_arena_sessions (
  token_hash text primary key,
  user_id text not null references public.users(id) on delete cascade,
  expires_at timestamptz not null
);

create index invest_arena_sessions_user_idx on public.invest_arena_sessions (user_id);
create index invest_arena_sessions_expiry_idx on public.invest_arena_sessions (expires_at);

alter table public.invest_arena_sessions enable row level security;
revoke all privileges on table public.invest_arena_sessions from public, anon, authenticated;
grant select, insert, delete on table public.invest_arena_sessions to service_role;

create function public.invest_arena_login(login_name text, login_password text)
returns table (token text, id text, slug text, name text, nickname text)
language plpgsql
security invoker
set search_path = ''
as $$
declare
  account record;
  session_token text;
begin
  if login_name is null or char_length(login_name) not between 1 and 128
     or login_password is null or octet_length(login_password) not between 1 and 72 then
    return;
  end if;

  select u.id, u.slug, u.name, u.nickname into account
  from public.users as u
  where (u.slug = login_name or u.name = login_name)
    and extensions.crypt(login_password, u.password_hash) = u.password_hash
  order by (u.slug = login_name) desc, u.id
  limit 1;

  if not found then
    return;
  end if;

  delete from public.invest_arena_sessions as s where s.expires_at <= now();
  session_token := encode(extensions.gen_random_bytes(32), 'hex');
  insert into public.invest_arena_sessions (token_hash, user_id, expires_at)
  values (encode(extensions.digest(session_token, 'sha256'), 'hex'), account.id, now() + interval '30 days');

  return query select session_token, account.id, account.slug, account.name, account.nickname;
end;
$$;

revoke execute on function public.invest_arena_login(text, text) from public, anon, authenticated;
grant execute on function public.invest_arena_login(text, text) to service_role;
