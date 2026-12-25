create table public.membership_plans (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  description text,
  duration_days integer not null check (duration_days > 0),
  amount_ars numeric(12,2) check (amount_ars is null or amount_ars > 0),
  enabled boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.membership_payment_submissions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  plan_id uuid not null references public.membership_plans(id),
  payment_method text not null check (payment_method in ('bank_transfer','mercado_pago_transfer')),
  amount_ars numeric(12,2) not null check (amount_ars > 0),
  reference_code text,
  receipt_object_path text,
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  submitted_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by uuid references auth.users(id),
  review_note text,
  constraint membership_payment_review_state check (
    (status = 'pending' and reviewed_at is null and reviewed_by is null)
    or (status in ('approved','rejected') and reviewed_at is not null and reviewed_by is not null)
  )
);

create table public.membership_entitlements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  plan_id uuid references public.membership_plans(id),
  source text not null check (source in ('manual_transfer','mercado_pago','google_play','admin_grant')),
  status text not null default 'active' check (status in ('active','expired','revoked')),
  starts_at timestamptz not null default now(),
  expires_at timestamptz not null,
  payment_submission_id uuid unique references public.membership_payment_submissions(id),
  external_transaction_id text,
  created_at timestamptz not null default now(),
  check (expires_at > starts_at)
);

create index membership_payments_user_idx on public.membership_payment_submissions(user_id, submitted_at desc);
create index membership_entitlements_user_expiry_idx on public.membership_entitlements(user_id, expires_at desc);
create index membership_plans_enabled_idx on public.membership_plans(enabled, amount_ars);

alter table public.membership_plans enable row level security;
alter table public.membership_payment_submissions enable row level security;
alter table public.membership_entitlements enable row level security;

revoke all on public.membership_plans, public.membership_payment_submissions, public.membership_entitlements from anon;
grant select on public.membership_plans to anon, authenticated;
grant select, insert on public.membership_payment_submissions to authenticated;
grant select on public.membership_entitlements to authenticated;

create policy "enabled plans are visible" on public.membership_plans
  for select to anon, authenticated using (enabled = true);
create policy "users view their own payment submissions" on public.membership_payment_submissions
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "users submit their own pending payment" on public.membership_payment_submissions
  for insert to authenticated with check (
    (select auth.uid()) = user_id and status = 'pending'
    and reviewed_at is null and reviewed_by is null
  );
create policy "users view their own membership entitlement" on public.membership_entitlements
  for select to authenticated using ((select auth.uid()) = user_id);
