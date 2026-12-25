create table if not exists private.app_visit_sessions (
  visitor_id uuid not null,
  visit_date date not null default (timezone('utc', now())::date),
  first_path text not null default '/',
  visited_at timestamptz not null default now(),
  primary key (visitor_id, visit_date)
);
alter table private.app_visit_sessions enable row level security;
revoke all on private.app_visit_sessions from public, anon, authenticated;

create or replace function public.track_app_visit(p_visitor_id uuid, p_path text default '/')
returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_visitor_id is null then return; end if;
  insert into private.app_visit_sessions(visitor_id, visit_date, first_path)
  values (p_visitor_id, (pg_catalog.now() at time zone 'utc')::date,
    case when p_path in ('/','/membresia','/cuenta') then p_path else '/' end)
  on conflict (visitor_id, visit_date) do nothing;
end;
$$;
revoke all on function public.track_app_visit(uuid,text) from public;
grant execute on function public.track_app_visit(uuid,text) to anon, authenticated;

create or replace function private.admin_dashboard_metrics()
returns jsonb language plpgsql security definer set search_path = '' as $$
declare result jsonb;
begin
  if not private.is_cocina_admin() then raise exception 'admin_only' using errcode='42501'; end if;
  select jsonb_build_object(
    'generated_at', pg_catalog.now(),
    'total_users', (select count(*) from auth.users),
    'new_users_today', (select count(*) from auth.users where created_at >= date_trunc('day', pg_catalog.now())),
    'visitors_today', (select count(distinct visitor_id) from private.app_visit_sessions where visit_date=(pg_catalog.now() at time zone 'utc')::date),
    'visitors_7d', (select count(distinct visitor_id) from private.app_visit_sessions where visit_date >= (pg_catalog.now() at time zone 'utc')::date - 6),
    'visitors_30d', (select count(distinct visitor_id) from private.app_visit_sessions where visit_date >= (pg_catalog.now() at time zone 'utc')::date - 29),
    'plans', coalesce((select jsonb_agg(jsonb_build_object(
      'plan_code', p.code, 'plan_name', p.name,
      'active_subscribers', (select count(*) from public.membership_entitlements e where e.plan_id=p.id and e.status='active' and e.starts_at<=pg_catalog.now() and e.expires_at>pg_catalog.now()),
      'total_entitlements', (select count(*) from public.membership_entitlements e where e.plan_id=p.id)
    ) order by p.sort_order,p.name) from public.membership_plans p), '[]'::jsonb),
    'expiring_soon', (select count(*) from public.membership_entitlements e where e.status='active' and e.expires_at>pg_catalog.now() and e.expires_at<=pg_catalog.now()+interval '7 days'),
    'subscribers', coalesce((select jsonb_agg(jsonb_build_object(
      'user_id', q.user_id, 'email', q.email, 'plan_name', q.plan_name, 'plan_code', q.plan_code,
      'starts_at', q.starts_at, 'expires_at', q.expires_at,
      'status', case when q.status='active' and q.expires_at<=pg_catalog.now() then 'expired' else q.status end
    ) order by q.expires_at asc) from (
      select distinct on (e.user_id) e.user_id,u.email,p.name as plan_name,p.code as plan_code,e.starts_at,e.expires_at,e.status
      from public.membership_entitlements e join auth.users u on u.id=e.user_id
      left join public.membership_plans p on p.id=e.plan_id
      where e.status in ('active','expired') order by e.user_id,e.expires_at desc
    ) q), '[]'::jsonb)
  ) into result;
  return result;
end;
$$;
revoke all on function private.admin_dashboard_metrics() from public, anon, authenticated;
grant execute on function private.admin_dashboard_metrics() to authenticated;

create or replace function public.admin_dashboard_metrics()
returns jsonb language sql security invoker set search_path = '' as $$ select private.admin_dashboard_metrics(); $$;
revoke all on function public.admin_dashboard_metrics() from public, anon;
grant execute on function public.admin_dashboard_metrics() to authenticated;