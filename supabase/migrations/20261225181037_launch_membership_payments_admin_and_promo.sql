create or replace function private.is_cocina_admin()
returns boolean language sql stable security definer set search_path=''
as $$
 select exists(select 1 from auth.users u where u.id=auth.uid()
 and lower(u.email)=lower('elgallegodogonik@gmail.com') and u.email_confirmed_at is not null);
$$;
revoke all on function private.is_cocina_admin() from public,anon;
grant usage on schema private to authenticated;
grant execute on function private.is_cocina_admin() to authenticated;

create table if not exists public.membership_promo_campaigns(
 id uuid primary key default gen_random_uuid(),code text not null unique,title text not null,
 max_slots integer not null default 100 check(max_slots>0),
 reserved_slots integer not null default 0 check(reserved_slots>=0),
 approved_slots integer not null default 0 check(approved_slots>=0),
 active boolean not null default true,starts_at timestamptz not null default now(),
 ends_at timestamptz,created_at timestamptz not null default now(),
 check(reserved_slots+approved_slots<=max_slots)
);
alter table public.membership_promo_campaigns enable row level security;
revoke all on public.membership_promo_campaigns from anon,authenticated;
grant select on public.membership_promo_campaigns to authenticated;
create policy "admins manage promo campaign visibility" on public.membership_promo_campaigns
 for select to authenticated using(private.is_cocina_admin());

alter table public.membership_plans
 add column if not exists regular_amount_ars numeric(12,2),
 add column if not exists promo_campaign_id uuid references public.membership_promo_campaigns(id),
 add column if not exists promo_label text,
 add column if not exists sort_order integer not null default 0;
alter table public.membership_payment_submissions
 add column if not exists promo_campaign_id uuid references public.membership_promo_campaigns(id),
 add column if not exists reservation_expires_at timestamptz;

alter table public.membership_payment_submissions drop constraint if exists membership_payment_review_state;
alter table public.membership_payment_submissions drop constraint if exists membership_payment_submissions_status_check;
alter table public.membership_payment_submissions add constraint membership_payment_submissions_status_check
 check(status in('pending','approved','rejected','expired'));
alter table public.membership_payment_submissions add constraint membership_payment_review_state check(
 (status='pending' and reviewed_at is null and reviewed_by is null)
 or(status in('approved','rejected') and reviewed_at is not null and reviewed_by is not null)
 or(status='expired' and reviewed_at is not null and reviewed_by is null)
);
create unique index if not exists membership_one_pending_payment_per_user
 on public.membership_payment_submissions(user_id) where status='pending';

insert into public.membership_promo_campaigns(code,title,max_slots,active)
 values('primeros-100','Promoción de lanzamiento · Primeros 100 usuarios',100,true)
 on conflict(code) do update set title=excluded.title,max_slots=100;
with campaign as(select id from public.membership_promo_campaigns where code='primeros-100')
insert into public.membership_plans(code,name,description,duration_days,amount_ars,regular_amount_ars,enabled,promo_campaign_id,promo_label,sort_order)
values
 ('mensual','Mensual','Membresía por 30 días.',30,7990,7990,true,null,null,1),
 ('trimestral','3 meses','Promoción de lanzamiento para los primeros 100 usuarios.',90,19990,23970,true,(select id from campaign),'Ahorro de $3.980 · 17%',2),
 ('semestral','6 meses','Promoción de lanzamiento para los primeros 100 usuarios.',180,38990,47940,true,(select id from campaign),'Ahorro de $8.950 · 19%',3),
 ('anual','1 año','Promoción de lanzamiento para los primeros 100 usuarios.',365,69990,95880,true,(select id from campaign),'Ahorro de $25.890 · 27%',4)
on conflict(code) do update set name=excluded.name,description=excluded.description,duration_days=excluded.duration_days,
 amount_ars=excluded.amount_ars,regular_amount_ars=excluded.regular_amount_ars,enabled=true,
 promo_campaign_id=excluded.promo_campaign_id,promo_label=excluded.promo_label,sort_order=excluded.sort_order,updated_at=now();

create policy "admins view all payment submissions" on public.membership_payment_submissions
 for select to authenticated using(private.is_cocina_admin());
create policy "admins view all entitlements" on public.membership_entitlements
 for select to authenticated using(private.is_cocina_admin());

revoke insert on public.membership_payment_submissions from authenticated;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('membership-receipts','membership-receipts',false,5242880,array['image/jpeg','image/png','image/webp','application/pdf'])
on conflict(id) do update set public=false,file_size_limit=5242880,allowed_mime_types=array['image/jpeg','image/png','image/webp','application/pdf'];
create policy "users upload own membership receipts" on storage.objects
 for insert to authenticated with check(bucket_id='membership-receipts' and (storage.foldername(name))[1]=(select auth.uid()::text));
create policy "users and admin read membership receipts" on storage.objects
 for select to authenticated using(bucket_id='membership-receipts' and
 ((storage.foldername(name))[1]=(select auth.uid()::text) or private.is_cocina_admin()));

create or replace function public.submit_membership_payment(p_plan_code text,p_receipt_path text,p_reference_code text default null)
returns table(payment_id uuid,amount_ars numeric,plan_name text,promo_slots_left integer)
language plpgsql security definer set search_path=''
as $$
declare v_user uuid:=auth.uid(); v_plan public.membership_plans%rowtype; v_campaign public.membership_promo_campaigns%rowtype;
 v_payment uuid; v_slots integer:=null; v_expired integer:=0;
begin
 if v_user is null then raise exception 'authentication_required' using errcode='28000'; end if;
 if p_receipt_path is null or split_part(p_receipt_path,'/',1)<>v_user::text then raise exception 'invalid_receipt_path' using errcode='22023'; end if;
 if not exists(select 1 from storage.objects o where o.bucket_id='membership-receipts' and o.name=p_receipt_path and split_part(o.name,'/',1)=v_user::text)
 then raise exception 'receipt_not_found' using errcode='22023'; end if;
 select * into v_plan from public.membership_plans p where p.code=p_plan_code and p.enabled=true;
 if not found or v_plan.amount_ars is null then raise exception 'plan_unavailable' using errcode='22023'; end if;
 if v_plan.promo_campaign_id is not null then
  select * into v_campaign from public.membership_promo_campaigns c where c.id=v_plan.promo_campaign_id for update;
  if not found or not v_campaign.active or (v_campaign.ends_at is not null and v_campaign.ends_at<=pg_catalog.now()) or v_campaign.starts_at>pg_catalog.now()
  then raise exception 'promotion_unavailable' using errcode='22023'; end if;
  update public.membership_payment_submissions set status='expired',reviewed_at=pg_catalog.now(),review_note='Reserva promocional vencida automáticamente'
   where status='pending' and promo_campaign_id=v_campaign.id and reservation_expires_at is not null and reservation_expires_at<=pg_catalog.now();
  get diagnostics v_expired=row_count;
  if v_expired>0 then update public.membership_promo_campaigns set reserved_slots=greatest(0,reserved_slots-v_expired) where id=v_campaign.id; end if;
  select * into v_campaign from public.membership_promo_campaigns c where c.id=v_plan.promo_campaign_id for update;
  if v_campaign.reserved_slots+v_campaign.approved_slots>=v_campaign.max_slots then raise exception 'promotion_sold_out' using errcode='22023'; end if;
  update public.membership_promo_campaigns set reserved_slots=reserved_slots+1 where id=v_campaign.id
   returning(max_slots-reserved_slots-approved_slots) into v_slots;
 end if;
 insert into public.membership_payment_submissions(user_id,plan_id,payment_method,amount_ars,reference_code,receipt_object_path,status,promo_campaign_id,reservation_expires_at)
 values(v_user,v_plan.id,'mercado_pago_transfer',v_plan.amount_ars,nullif(pg_catalog.left(pg_catalog.trim(coalesce(p_reference_code,'')),120),''),
 p_receipt_path,'pending',v_plan.promo_campaign_id,case when v_plan.promo_campaign_id is not null then pg_catalog.now()+interval '24 hours' else null end)
 returning id into v_payment;
 return query select v_payment,v_plan.amount_ars,v_plan.name,v_slots;
end; $$;
revoke all on function public.submit_membership_payment(text,text,text) from public,anon;
grant execute on function public.submit_membership_payment(text,text,text) to authenticated;

create or replace function public.admin_list_membership_payments()
returns table(payment_id uuid,user_id uuid,user_email text,plan_name text,plan_code text,amount_ars numeric,status text,submitted_at timestamptz,reference_code text,receipt_object_path text,promo_campaign_id uuid)
language plpgsql security definer set search_path=''
as $$
begin
 if not private.is_cocina_admin() then raise exception 'admin_only' using errcode='42501'; end if;
 return query select s.id,s.user_id,u.email,p.name,p.code,s.amount_ars,s.status,s.submitted_at,s.reference_code,s.receipt_object_path,s.promo_campaign_id
 from public.membership_payment_submissions s join auth.users u on u.id=s.user_id join public.membership_plans p on p.id=s.plan_id
 order by case when s.status='pending' then 0 else 1 end,s.submitted_at desc limit 200;
end; $$;
revoke all on function public.admin_list_membership_payments() from public,anon;
grant execute on function public.admin_list_membership_payments() to authenticated;

create or replace function public.admin_review_membership_payment(p_payment_id uuid,p_approve boolean,p_note text default null)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare v_payment public.membership_payment_submissions%rowtype; v_plan public.membership_plans%rowtype; v_start timestamptz; v_expiry timestamptz;
begin
 if not private.is_cocina_admin() then raise exception 'admin_only' using errcode='42501'; end if;
 select * into v_payment from public.membership_payment_submissions where id=p_payment_id for update;
 if not found then raise exception 'payment_not_found' using errcode='P0002'; end if;
 if v_payment.status<>'pending' then raise exception 'payment_already_reviewed' using errcode='22023'; end if;
 select * into v_plan from public.membership_plans where id=v_payment.plan_id;
 perform 1 from auth.users where id=v_payment.user_id for update;
 if p_approve then
  select greatest(pg_catalog.now(),coalesce(max(e.expires_at),pg_catalog.now())) into v_start from public.membership_entitlements e
   where e.user_id=v_payment.user_id and e.status='active' and e.expires_at>pg_catalog.now();
  v_expiry:=v_start+(v_plan.duration_days*interval '1 day');
  insert into public.membership_entitlements(user_id,plan_id,source,status,starts_at,expires_at,payment_submission_id)
   values(v_payment.user_id,v_plan.id,'manual_transfer','active',v_start,v_expiry,v_payment.id);
  update public.membership_payment_submissions set status='approved',reviewed_at=pg_catalog.now(),reviewed_by=auth.uid(),
   review_note=nullif(pg_catalog.left(coalesce(p_note,''),500),'') where id=v_payment.id;
  if v_payment.promo_campaign_id is not null then update public.membership_promo_campaigns set reserved_slots=greatest(0,reserved_slots-1),approved_slots=approved_slots+1 where id=v_payment.promo_campaign_id; end if;
  return jsonb_build_object('status','approved','expires_at',v_expiry);
 else
  update public.membership_payment_submissions set status='rejected',reviewed_at=pg_catalog.now(),reviewed_by=auth.uid(),
   review_note=nullif(pg_catalog.left(coalesce(p_note,''),500),'') where id=v_payment.id;
  if v_payment.promo_campaign_id is not null then update public.membership_promo_campaigns set reserved_slots=greatest(0,reserved_slots-1) where id=v_payment.promo_campaign_id; end if;
  return jsonb_build_object('status','rejected');
 end if;
end; $$;
revoke all on function public.admin_review_membership_payment(uuid,boolean,text) from public,anon;
grant execute on function public.admin_review_membership_payment(uuid,boolean,text) to authenticated;

create or replace function public.admin_set_launch_promo(p_active boolean)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare v_campaign public.membership_promo_campaigns%rowtype;
begin
 if not private.is_cocina_admin() then raise exception 'admin_only' using errcode='42501'; end if;
 update public.membership_promo_campaigns set active=p_active where code='primeros-100' returning * into v_campaign;
 return jsonb_build_object('active',v_campaign.active,'max_slots',v_campaign.max_slots,'reserved_slots',v_campaign.reserved_slots,'approved_slots',v_campaign.approved_slots);
end; $$;
revoke all on function public.admin_set_launch_promo(boolean) from public,anon;
grant execute on function public.admin_set_launch_promo(boolean) to authenticated;
