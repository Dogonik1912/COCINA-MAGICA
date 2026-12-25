alter function public.submit_membership_payment(text,text,text) set schema private;
alter function public.admin_list_membership_payments() set schema private;
alter function public.admin_review_membership_payment(uuid,boolean,text) set schema private;
alter function public.admin_set_launch_promo(boolean) set schema private;
grant execute on function private.submit_membership_payment(text,text,text) to authenticated;
grant execute on function private.admin_list_membership_payments() to authenticated;
grant execute on function private.admin_review_membership_payment(uuid,boolean,text) to authenticated;
grant execute on function private.admin_set_launch_promo(boolean) to authenticated;

create or replace function public.submit_membership_payment(p_plan_code text,p_receipt_path text,p_reference_code text default null)
returns table(payment_id uuid,amount_ars numeric,plan_name text,promo_slots_left integer)
language sql security invoker set search_path='' as $$ select * from private.submit_membership_payment(p_plan_code,p_receipt_path,p_reference_code); $$;
revoke all on function public.submit_membership_payment(text,text,text) from public,anon;
grant execute on function public.submit_membership_payment(text,text,text) to authenticated;

create or replace function public.admin_list_membership_payments()
returns table(payment_id uuid,user_id uuid,user_email text,plan_name text,plan_code text,amount_ars numeric,status text,submitted_at timestamptz,reference_code text,receipt_object_path text,promo_campaign_id uuid)
language sql security invoker set search_path='' as $$ select * from private.admin_list_membership_payments(); $$;
revoke all on function public.admin_list_membership_payments() from public,anon;
grant execute on function public.admin_list_membership_payments() to authenticated;

create or replace function public.admin_review_membership_payment(p_payment_id uuid,p_approve boolean,p_note text default null)
returns jsonb language sql security invoker set search_path='' as $$ select private.admin_review_membership_payment(p_payment_id,p_approve,p_note); $$;
revoke all on function public.admin_review_membership_payment(uuid,boolean,text) from public,anon;
grant execute on function public.admin_review_membership_payment(uuid,boolean,text) to authenticated;

create or replace function public.admin_set_launch_promo(p_active boolean)
returns jsonb language sql security invoker set search_path='' as $$ select private.admin_set_launch_promo(p_active); $$;
revoke all on function public.admin_set_launch_promo(boolean) from public,anon;
grant execute on function public.admin_set_launch_promo(boolean) to authenticated;

drop policy if exists "admins view all payment submissions" on public.membership_payment_submissions;
drop policy if exists "users view their own payment submissions" on public.membership_payment_submissions;
create policy "users and admin view payment submissions" on public.membership_payment_submissions for select to authenticated
 using((select auth.uid())=user_id or private.is_cocina_admin());
drop policy if exists "admins view all entitlements" on public.membership_entitlements;
drop policy if exists "users view their own membership entitlement" on public.membership_entitlements;
create policy "users and admin view entitlements" on public.membership_entitlements for select to authenticated
 using((select auth.uid())=user_id or private.is_cocina_admin());
