create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table private.recipe_trial_usage (
  user_id uuid primary key references auth.users(id) on delete cascade,
  used_count integer not null default 0 check (used_count between 0 and 5),
  updated_at timestamptz not null default now()
);

create table private.recipe_trial_requests (
  request_id uuid not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (request_id, user_id)
);
create index recipe_trial_requests_user_idx on private.recipe_trial_requests(user_id, created_at desc);

create or replace function private.claim_recipe_trial(p_consume boolean default false, p_request_id uuid default null)
returns table(is_premium boolean, allowed boolean, used_count integer, remaining integer)
language plpgsql security definer set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_premium boolean := false;
  v_used integer := 0;
  v_new_request boolean := false;
begin
  if v_user_id is null then raise exception 'authentication_required' using errcode = '28000'; end if;
  select exists (
    select 1 from public.membership_entitlements e
    where e.user_id = v_user_id and e.status = 'active' and e.expires_at > pg_catalog.now()
  ) into v_premium;
  if p_consume and not v_premium then
    if p_request_id is null then raise exception 'request_id_required' using errcode = '22023'; end if;
    insert into private.recipe_trial_requests(request_id, user_id)
    values (p_request_id, v_user_id)
    on conflict (request_id, user_id) do nothing;
    v_new_request := found;
    if v_new_request then
      insert into private.recipe_trial_usage(user_id, used_count) values (v_user_id, 1)
      on conflict (user_id) do update
        set used_count = private.recipe_trial_usage.used_count + 1, updated_at = pg_catalog.now()
        where private.recipe_trial_usage.used_count < 5;
    end if;
  end if;
  select coalesce(u.used_count, 0) into v_used
  from (select 1) seed left join private.recipe_trial_usage u on u.user_id = v_user_id;
  return query select v_premium, (v_premium or v_used < 5), v_used,
    case when v_premium then 5 else greatest(0, 5 - v_used) end;
end;
$$;

revoke all on function private.claim_recipe_trial(boolean, uuid) from public, anon, authenticated;
grant usage on schema private to authenticated;
grant execute on function private.claim_recipe_trial(boolean, uuid) to authenticated;

create or replace function public.claim_recipe_trial(p_consume boolean default false, p_request_id uuid default null)
returns table(is_premium boolean, allowed boolean, used_count integer, remaining integer)
language sql security invoker set search_path = ''
as $$ select * from private.claim_recipe_trial(p_consume, p_request_id); $$;
revoke all on function public.claim_recipe_trial(boolean, uuid) from public, anon;
grant execute on function public.claim_recipe_trial(boolean, uuid) to authenticated;
