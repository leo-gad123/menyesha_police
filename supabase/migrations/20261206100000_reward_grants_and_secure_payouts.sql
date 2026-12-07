begin;

alter table public.reward_policy
  add column if not exists monthly_budget_rwf numeric check (monthly_budget_rwf is null or monthly_budget_rwf >= 0),
  add column if not exists eligibility_criteria jsonb not null
    default '{"eligible_priorities":["minor","important","high"]}'::jsonb,
  add column if not exists supported_payout_methods text[] not null
    default array['mtn', 'airtel']::text[];

alter table public.payout_requests
  add column if not exists payout_method text,
  add column if not exists recipient_phone text,
  add column if not exists payment_provider text,
  add column if not exists provider_reference text,
  add column if not exists provider_status text,
  add column if not exists last_checked_at timestamptz,
  add column if not exists paid_at timestamptz;

alter table public.payout_requests
  drop constraint if exists payout_requests_status_check;
alter table public.payout_requests
  drop constraint if exists payout_requests_method_check;
alter table public.payout_requests
  drop constraint if exists payout_requests_provider_check;
alter table public.payout_requests
  add constraint payout_requests_status_check
  check (status in (
    'pending', 'approved', 'awaiting_payment', 'processing', 'paid', 'failed', 'rejected'
  ));
alter table public.payout_requests
  add constraint payout_requests_method_check
  check (payout_method is null or payout_method in ('mtn', 'airtel'));
alter table public.payout_requests
  add constraint payout_requests_provider_check
  check (payment_provider is null or payment_provider in ('mtn', 'airtel'));

update public.payout_requests
set status = 'pending',
    decision_note = coalesce(
      decision_note,
      'Previous approval did not transfer funds. Citizen must submit a supported payout method.'
    )
where status = 'approved'
  and (payout_method is null or recipient_phone is null);

create table if not exists public.report_verifications (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null references public.reports (id) on delete cascade,
  officer_id uuid not null references public.officers (id) on delete restrict,
  decision text not null check (decision in ('genuine', 'false', 'further_investigation')),
  findings text not null check (char_length(trim(findings)) between 10 and 4000),
  evidence_note text check (evidence_note is null or char_length(evidence_note) <= 2000),
  actor_id uuid not null references auth.users (id) on delete restrict,
  created_at timestamptz not null default now()
);

create table if not exists public.reward_grants (
  id uuid primary key default gen_random_uuid(),
  transaction_id uuid not null unique references public.reward_transactions (id) on delete cascade,
  report_id uuid not null unique references public.reports (id) on delete cascade,
  citizen_id uuid not null references public.profiles (id) on delete cascade,
  report_reference text not null,
  verifying_officer_id uuid references public.officers (id) on delete set null,
  verified_by uuid references auth.users (id) on delete set null,
  credits integer not null check (credits > 0),
  amount_rwf numeric,
  status text not null check (status in ('pending_finance_approval', 'approved', 'rejected')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists report_verifications_report_created_idx
  on public.report_verifications (report_id, created_at desc);
create index if not exists reward_grants_status_created_idx
  on public.reward_grants (status, created_at desc);

create or replace function public.prepare_report_reward_transaction()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_report public.reports%rowtype;
  v_policy public.reward_policy%rowtype;
  v_credits integer;
  v_monthly_credits integer;
  v_monthly_spend numeric;
begin
  if new.type <> 'report_reward' then
    return new;
  end if;
  if new.report_id is null then
    raise exception 'A verified report is required for a report reward';
  end if;

  select * into v_policy
  from public.reward_policy
  where id = 1
  for update;
  select * into v_report
  from public.reports
  where id = new.report_id
  for update;
  if not found or v_report.status not in (
    'verified', 'officer_assigned', 'action_in_progress', 'resolved'
  ) then
    raise exception 'Rewards can only be created for verified reports';
  end if;
  if exists (
    select 1 from public.reward_grants where report_id = new.report_id
  ) or exists (
    select 1 from public.reward_transactions
    where report_id = new.report_id and type = 'report_reward'
  ) then
    return null;
  end if;

  if jsonb_typeof(v_policy.eligibility_criteria -> 'eligible_priorities') = 'array'
    and not (v_policy.eligibility_criteria -> 'eligible_priorities' ? v_report.priority) then
    return null;
  end if;

  v_credits := coalesce((v_policy.policy ->> v_report.priority)::integer, 0);
  if v_credits <= 0 then
    return null;
  end if;

  if v_policy.monthly_credit_limit is not null then
    select coalesce(sum(credits), 0)::integer into v_monthly_credits
    from public.reward_transactions
    where user_id = v_report.citizen_id
      and type = 'report_reward'
      and credits > 0
      and status in ('pending', 'credited', 'paid')
      and created_at >= date_trunc('month', now());
    if v_monthly_credits + v_credits > v_policy.monthly_credit_limit then
      return null;
    end if;
  end if;

  if v_policy.monthly_budget_rwf is not null then
    if v_policy.conversion_rate is null then
      raise exception 'Configure a credit-to-RWF conversion rate before enabling a reward budget';
    end if;
    select coalesce(sum(coalesce(amount_rwf, credits * v_policy.conversion_rate)), 0)
    into v_monthly_spend
    from public.reward_transactions
    where type = 'report_reward'
      and credits > 0
      and status in ('pending', 'credited', 'paid')
      and created_at >= date_trunc('month', now());
    if v_monthly_spend + (v_credits * v_policy.conversion_rate) > v_policy.monthly_budget_rwf then
      return null;
    end if;
  end if;

  new.credits := v_credits;
  new.status := 'pending';
  new.amount_rwf := case
    when v_policy.conversion_rate is null then null
    else round(v_credits * v_policy.conversion_rate)
  end;
  new.description := 'Pending finance approval for verified report ' || v_report.reference;
  return new;
end;
$$;

drop trigger if exists prepare_report_reward_transaction on public.reward_transactions;
create trigger prepare_report_reward_transaction
before insert on public.reward_transactions
for each row execute function public.prepare_report_reward_transaction();

create or replace function public.create_reward_grant_from_transaction()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_report public.reports%rowtype;
  v_officer_id uuid;
  v_grant_status text;
begin
  if new.type <> 'report_reward' or new.report_id is null then
    return new;
  end if;

  select * into v_report from public.reports where id = new.report_id;
  if not found then
    raise exception 'Reward report was not found';
  end if;
  select id into v_officer_id
  from public.officers
  where auth_user_id = auth.uid() and account_status = 'active';
  v_grant_status := case new.status
    when 'credited' then 'approved'
    when 'rejected' then 'rejected'
    else 'pending_finance_approval'
  end;

  insert into public.reward_grants (
    transaction_id, report_id, citizen_id, report_reference,
    verifying_officer_id, verified_by, credits, amount_rwf, status
  )
  values (
    new.id, new.report_id, new.user_id, v_report.reference,
    coalesce(v_officer_id, v_report.officer_id), auth.uid(),
    new.credits, new.amount_rwf, v_grant_status
  )
  on conflict (report_id) do nothing;

  if v_grant_status = 'pending_finance_approval' then
    insert into public.notifications (user_id, title, body, type, report_id, data)
    select m.user_id,
      'Reward grant awaiting finance review',
      'A verified report reward is ready for finance review.',
      'reward',
      new.report_id,
      jsonb_build_object('grantId', rg.id, 'reportReference', v_report.reference)
    from public.reward_grants rg
    join public.admin_memberships m on m.active
    join public.admin_role_permissions rp
      on rp.role = m.role and rp.permission = 'finance.view' and rp.enabled
    where rg.transaction_id = new.id;
  end if;
  return new;
end;
$$;

drop trigger if exists reward_grant_from_transaction on public.reward_transactions;
create trigger reward_grant_from_transaction
after insert on public.reward_transactions
for each row execute function public.create_reward_grant_from_transaction();

create or replace function public.sync_reward_grant_status()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if new.type = 'report_reward' and new.status is distinct from old.status then
    update public.reward_grants
    set status = case new.status
          when 'credited' then 'approved'
          when 'rejected' then 'rejected'
          else 'pending_finance_approval'
        end,
        updated_at = now()
    where transaction_id = new.id;
  end if;
  return new;
end;
$$;

drop trigger if exists reward_grant_status_sync on public.reward_transactions;
create trigger reward_grant_status_sync
after update of status on public.reward_transactions
for each row execute function public.sync_reward_grant_status();

insert into public.reward_grants (
  transaction_id, report_id, citizen_id, report_reference,
  verifying_officer_id, credits, amount_rwf, status, created_at
)
select distinct on (rt.report_id)
  rt.id, r.id, rt.user_id, r.reference, r.officer_id, rt.credits, rt.amount_rwf,
  case rt.status
    when 'credited' then 'approved'
    when 'rejected' then 'rejected'
    else 'pending_finance_approval'
  end,
  rt.created_at
from public.reward_transactions rt
join public.reports r on r.id = rt.report_id
where rt.type = 'report_reward' and rt.report_id is not null and rt.credits > 0
order by rt.report_id, rt.created_at, rt.id
on conflict (report_id) do nothing;

create or replace function public.officer_verify_assigned_report(
  p_report_id uuid,
  p_decision text,
  p_findings text,
  p_evidence_note text default null
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_officer_id uuid;
  v_report public.reports%rowtype;
  v_findings text := nullif(trim(p_findings), '');
  v_evidence_note text := nullif(trim(p_evidence_note), '');
  v_status text;
  v_transaction_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;
  if p_decision is null or p_decision not in ('genuine', 'false', 'further_investigation') then
    raise exception 'Select a valid verification decision';
  end if;
  if v_findings is null or char_length(v_findings) < 10 or char_length(v_findings) > 4000 then
    raise exception 'Verification findings must be between 10 and 4000 characters';
  end if;
  if v_evidence_note is not null and char_length(v_evidence_note) > 2000 then
    raise exception 'Evidence notes cannot exceed 2000 characters';
  end if;

  select id into v_officer_id
  from public.officers
  where auth_user_id = auth.uid() and account_status = 'active';
  if v_officer_id is null then
    raise exception 'An active officer account is required';
  end if;

  select * into v_report
  from public.reports
  where id = p_report_id and officer_id = v_officer_id
  for update;
  if not found or v_report.status not in ('officer_assigned', 'action_in_progress', 'under_verification') then
    raise exception 'This report is not assigned or is no longer open for verification';
  end if;

  v_status := case p_decision
    when 'genuine' then 'verified'
    when 'false' then 'rejected'
    else 'action_in_progress'
  end;

  insert into public.report_verifications (
    report_id, officer_id, decision, findings, evidence_note, actor_id
  )
  values (p_report_id, v_officer_id, p_decision, v_findings, v_evidence_note, auth.uid());

  update public.reports
  set status = v_status,
      rejection_reason = case when p_decision = 'false' then v_findings else null end,
      updated_at = now()
  where id = p_report_id;

  insert into public.report_timeline (report_id, status, title, message, actor, actor_id)
  values (
    p_report_id,
    v_status,
    case p_decision
      when 'genuine' then 'Report verified by police'
      when 'false' then 'Report rejected after verification'
      else 'Further investigation required'
    end,
    v_findings,
    'police',
    auth.uid()
  );

  insert into public.admin_audit_logs (
    actor_id, action, entity, entity_id, before_data, after_data
  )
  values (
    auth.uid(), 'officer_report_verification', 'reports', p_report_id::text,
    jsonb_build_object('status', v_report.status),
    jsonb_build_object('status', v_status, 'decision', p_decision, 'verification_id',
      (select id from public.report_verifications
       where report_id = p_report_id and actor_id = auth.uid()
       order by created_at desc limit 1))
  );

  if p_decision = 'genuine' and not exists (
    select 1 from public.reward_transactions
    where report_id = p_report_id and type = 'report_reward'
  ) then
    insert into public.reward_transactions (
      user_id, type, credits, status, report_id, description
    )
    values (
      v_report.citizen_id, 'report_reward', 1, 'pending', p_report_id,
      'Pending finance approval for verified report ' || v_report.reference
    )
    returning id into v_transaction_id;
    if v_transaction_id is not null then
      update public.reports
      set credits_awarded = (
        select credits from public.reward_transactions where id = v_transaction_id
      )
      where id = p_report_id;
    end if;
  end if;

  insert into public.notifications (user_id, title, body, type, report_id, data)
  values (
    v_report.citizen_id,
    'Police verification update',
    case p_decision
      when 'genuine' then 'Your report was verified. Any eligible reward is pending finance approval.'
      when 'false' then 'Your report was rejected after police verification.'
      else 'Police requested further investigation of your report.'
    end,
    'report_update',
    p_report_id,
    jsonb_build_object('reportId', p_report_id, 'status', v_status)
  );
  return p_report_id;
end;
$$;

create or replace function public.officer_update_assigned_report(
  p_report_id uuid,
  p_status text,
  p_message text
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_officer_id uuid;
  v_report public.reports%rowtype;
  v_message text := nullif(trim(p_message), '');
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;
  select id into v_officer_id
  from public.officers
  where auth_user_id = auth.uid() and account_status = 'active';
  if v_officer_id is null then
    raise exception 'An active officer account is required';
  end if;
  if p_status is null or p_status not in ('action_in_progress', 'resolved') then
    raise exception 'Officers can only mark a case in progress or resolved';
  end if;
  if v_message is null or char_length(v_message) < 3 or char_length(v_message) > 1000 then
    raise exception 'A decision note between 3 and 1000 characters is required';
  end if;

  select * into v_report
  from public.reports
  where id = p_report_id and officer_id = v_officer_id
  for update;
  if not found or v_report.status not in (
    'officer_assigned', 'action_in_progress', 'under_verification'
  ) then
    raise exception 'This assigned report is no longer open for officer updates';
  end if;
  update public.reports set status = p_status, updated_at = now() where id = p_report_id;
  insert into public.report_timeline (report_id, status, title, message, actor, actor_id)
  values (
    p_report_id, p_status,
    case when p_status = 'resolved' then 'Officer resolution' else 'Investigation update' end,
    v_message, 'police', auth.uid()
  );
  insert into public.admin_audit_logs (
    actor_id, action, entity, entity_id, before_data, after_data
  )
  values (
    auth.uid(), 'officer_decision', 'reports', p_report_id::text,
    jsonb_build_object('status', v_report.status),
    jsonb_build_object('status', p_status, 'message', v_message)
  );
end;
$$;

create or replace function public.request_reward_payout(
  p_credits integer,
  p_method text,
  p_phone text
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
  v_available integer;
  v_minimum integer;
  v_rate numeric;
  v_policy public.reward_policy%rowtype;
  v_phone text := regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g');
  v_transaction public.reward_transactions%rowtype;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;
  if p_credits is null or p_credits <= 0 then
    raise exception 'Enter a valid number of credits';
  end if;
  if p_method is null or p_method not in ('mtn', 'airtel') then
    raise exception 'Choose MTN Mobile Money or Airtel Money';
  end if;
  if char_length(v_phone) < 10 or char_length(v_phone) > 15 then
    raise exception 'Enter a valid payout phone number';
  end if;

  select * into v_policy from public.reward_policy where id = 1 for update;
  v_rate := v_policy.conversion_rate;
  v_minimum := v_policy.minimum_redemption;
  if not coalesce(p_method = any(v_policy.supported_payout_methods), false) then
    raise exception 'The selected payout method is not currently supported';
  end if;
  if v_rate is null then
    raise exception 'Reward conversion is not configured';
  end if;
  if p_credits < v_minimum then
    raise exception 'The minimum redemption is % credits', v_minimum;
  end if;

  perform 1 from public.profiles where id = v_user_id for update;
  select coalesce(sum(
    case
      when credits > 0 and status in ('credited', 'paid') then credits
      when credits < 0 and status in ('pending', 'credited', 'paid', 'redeemed') then credits
      else 0
    end
  ), 0)::integer
  into v_available
  from public.reward_transactions
  where user_id = v_user_id;
  if p_credits > v_available then
    raise exception 'You do not have enough available credits';
  end if;

  insert into public.reward_transactions (
    user_id, type, credits, status, description, amount_rwf
  )
  values (
    v_user_id, 'redemption', -p_credits, 'pending',
    'Reward payout request for ' || p_credits || ' credits',
    round(p_credits * v_rate)
  )
  returning * into v_transaction;

  update public.payout_requests
  set payout_method = p_method, recipient_phone = v_phone
  where transaction_id = v_transaction.id;
  if not found then
    raise exception 'Unable to create the payout request';
  end if;

  insert into public.notifications (user_id, title, body, type, data)
  values (
    v_user_id,
    'Reward payout request received',
    'Your payout request is pending finance approval.',
    'reward',
    jsonb_build_object('transactionId', v_transaction.id)
  );
  return to_jsonb(v_transaction);
end;
$$;

create or replace function public.admin_decide_report_reward(
  p_transaction_id uuid,
  p_approve boolean,
  p_note text default null
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_transaction public.reward_transactions%rowtype;
  v_report_status text;
  v_note text := nullif(trim(p_note), '');
begin
  if not public.admin_can('finance.manage') then
    raise exception 'Permission denied';
  end if;
  if p_approve is null then
    raise exception 'A reward decision is required';
  end if;
  if not p_approve and (v_note is null or char_length(v_note) < 3 or char_length(v_note) > 1000) then
    raise exception 'A rejection reason between 3 and 1000 characters is required';
  end if;
  select * into v_transaction
  from public.reward_transactions
  where id = p_transaction_id and type = 'report_reward'
  for update;
  if not found or v_transaction.status <> 'pending' then
    raise exception 'Pending report reward not found';
  end if;
  select status into v_report_status
  from public.reports
  where id = v_transaction.report_id;
  if p_approve and v_report_status not in (
    'verified', 'officer_assigned', 'action_in_progress', 'resolved'
  ) then
    raise exception 'Rewards can only be approved for verified reports';
  end if;

  update public.reward_transactions
  set status = case when p_approve then 'credited' else 'rejected' end,
      description = description || case
        when v_note is null then ''
        else ' — ' || v_note
      end
  where id = p_transaction_id;

  if p_approve then
    update public.reports set credits_awarded = v_transaction.credits
    where id = v_transaction.report_id;
  end if;
  insert into public.notifications (user_id, title, body, type, report_id, data)
  values (
    v_transaction.user_id,
    case when p_approve then 'Reward approved' else 'Reward request declined' end,
    case
      when p_approve then 'Credits have been added to your balance.'
      else v_note
    end,
    'reward',
    v_transaction.report_id,
    jsonb_build_object('transactionId', p_transaction_id)
  );
end;
$$;

create or replace function public.admin_decide_payout(
  p_payout_id uuid,
  p_approve boolean,
  p_note text default null
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_payout public.payout_requests%rowtype;
begin
  if not public.admin_can('finance.manage') then
    raise exception 'Permission denied';
  end if;
  if p_approve is null then
    raise exception 'A payout decision is required';
  end if;
  select * into v_payout
  from public.payout_requests
  where id = p_payout_id
  for update;
  if not found or v_payout.status <> 'pending' then
    raise exception 'Pending payout request not found';
  end if;
  if not p_approve and (
    nullif(trim(p_note), '') is null
    or char_length(trim(p_note)) < 3
    or char_length(trim(p_note)) > 1000
  ) then
    raise exception 'A rejection reason between 3 and 1000 characters is required';
  end if;
  if p_approve and (
    v_payout.payout_method is null or v_payout.recipient_phone is null
  ) then
    raise exception 'The citizen must submit a payout method and phone number before approval';
  end if;
  if p_approve and not exists (
    select 1
    from public.reward_policy rp
    where rp.id = 1 and v_payout.payout_method = any(rp.supported_payout_methods)
  ) then
    raise exception 'The selected payout method is not currently supported';
  end if;

  update public.payout_requests
  set status = case when p_approve then 'awaiting_payment' else 'rejected' end,
      decision_note = nullif(trim(p_note), ''),
      decided_by = auth.uid(),
      decided_at = now()
  where id = p_payout_id;

  insert into public.admin_audit_logs (
    actor_id, action, entity, entity_id, before_data, after_data
  )
  values (
    auth.uid(),
    case when p_approve then 'finance_payout_approved' else 'finance_payout_rejected' end,
    'payout_requests',
    p_payout_id::text,
    jsonb_build_object(
      'status', v_payout.status,
      'amountRwf', v_payout.amount_rwf,
      'payoutMethod', v_payout.payout_method
    ),
    jsonb_build_object(
      'status', case when p_approve then 'awaiting_payment' else 'rejected' end,
      'decisionNote', nullif(trim(p_note), ''),
      'transactionId', v_payout.transaction_id
    )
  );

  if not p_approve then
    update public.reward_transactions
    set status = 'rejected',
        description = description || case
          when nullif(trim(p_note), '') is null then ''
          else ' — ' || trim(p_note)
        end
    where id = v_payout.transaction_id;
  end if;

  insert into public.notifications (user_id, title, body, type, data)
  values (
    v_payout.user_id,
    case when p_approve then 'Payout approved' else 'Payout request declined' end,
    case
      when p_approve then 'Your payout was approved and is awaiting payment.'
      else coalesce(nullif(trim(p_note), ''), 'Your payout request was not approved.')
    end,
    'reward',
    jsonb_build_object('payoutId', p_payout_id)
  );
end;
$$;

create or replace function public.finance_finalize_payout(
  p_payout_id uuid,
  p_status text,
  p_provider_status text
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_payout public.payout_requests%rowtype;
  v_confirmed_success boolean;
  v_confirmed_failure boolean;
begin
  if p_status is null or p_status not in ('paid', 'failed') then
    raise exception 'Only a provider-confirmed paid or failed state can be finalized';
  end if;
  select * into v_payout
  from public.payout_requests
  where id = p_payout_id
  for update;
  if not found or v_payout.status <> 'processing' then
    raise exception 'Processing payout not found';
  end if;

  v_confirmed_success :=
    (v_payout.payment_provider = 'mtn' and upper(p_provider_status) = 'SUCCESSFUL')
    or (v_payout.payment_provider = 'airtel' and upper(p_provider_status) in ('TS', 'SUCCESSFUL'));
  v_confirmed_failure :=
    (v_payout.payment_provider = 'mtn' and upper(p_provider_status) = 'FAILED')
    or (v_payout.payment_provider = 'airtel' and upper(p_provider_status) in ('TF', 'FAILED'));
  if (p_status = 'paid' and not v_confirmed_success)
    or (p_status = 'failed' and not v_confirmed_failure) then
    raise exception 'Provider status does not confirm the requested payout outcome';
  end if;

  update public.payout_requests
  set status = p_status,
      provider_status = upper(p_provider_status),
      last_checked_at = now(),
      paid_at = case when p_status = 'paid' then now() else null end
  where id = p_payout_id;

  update public.reward_transactions
  set status = case when p_status = 'paid' then 'paid' else 'rejected' end
  where id = v_payout.transaction_id;

  insert into public.admin_audit_logs (
    actor_id, action, entity, entity_id, before_data, after_data
  )
  values (
    v_payout.decided_by,
    case when p_status = 'paid' then 'payout_provider_confirmed_paid'
      else 'payout_provider_confirmed_failed'
    end,
    'payout_requests',
    p_payout_id::text,
    jsonb_build_object(
      'status', v_payout.status,
      'provider', v_payout.payment_provider
    ),
    jsonb_build_object(
      'status', p_status,
      'providerStatus', upper(p_provider_status),
      'amountRwf', v_payout.amount_rwf,
      'providerReference', v_payout.provider_reference
    )
  );

  insert into public.notifications (user_id, title, body, type, data)
  values (
    v_payout.user_id,
    case when p_status = 'paid' then 'Reward payout completed' else 'Reward payout failed' end,
    case
      when p_status = 'paid' then 'The payment provider confirmed your reward payout.'
      else 'The payment provider reported that your payout failed. Your reward credits have been returned.'
    end,
    'reward',
    jsonb_build_object('payoutId', p_payout_id, 'status', p_status)
  );
end;
$$;

create or replace function public.admin_reward_budget_summary()
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_budget numeric;
  v_rate numeric;
  v_used numeric;
  v_pending_grants integer;
  v_approved_grants integer;
  v_rejected_grants integer;
  v_pending_payouts integer;
  v_processing_payouts integer;
  v_paid_payouts integer;
  v_failed_payouts integer;
begin
  if not public.admin_can('finance.view') then
    raise exception 'Permission denied';
  end if;
  select monthly_budget_rwf, conversion_rate
  into v_budget, v_rate
  from public.reward_policy
  where id = 1;
  select coalesce(sum(coalesce(amount_rwf, credits * v_rate)), 0)
  into v_used
  from public.reward_transactions
  where type = 'report_reward'
    and credits > 0
    and status in ('pending', 'credited', 'paid')
    and created_at >= date_trunc('month', now());
  select
    count(*) filter (where status = 'pending_finance_approval')::integer,
    count(*) filter (where status = 'approved')::integer,
    count(*) filter (where status = 'rejected')::integer
  into v_pending_grants, v_approved_grants, v_rejected_grants
  from public.reward_grants;
  select
    count(*) filter (where status = 'pending')::integer,
    count(*) filter (where status = 'processing')::integer,
    count(*) filter (where status = 'paid')::integer,
    count(*) filter (where status = 'failed')::integer
  into v_pending_payouts, v_processing_payouts, v_paid_payouts, v_failed_payouts
  from public.payout_requests;

  return jsonb_build_object(
    'monthlyBudgetRwf', v_budget,
    'usedRwf', v_used,
    'remainingRwf', case when v_budget is null then null else greatest(0, v_budget - v_used) end,
    'pendingGrants', v_pending_grants,
    'approvedGrants', v_approved_grants,
    'rejectedGrants', v_rejected_grants,
    'pendingPayouts', v_pending_payouts,
    'processingPayouts', v_processing_payouts,
    'paidPayouts', v_paid_payouts,
    'failedPayouts', v_failed_payouts
  );
end;
$$;

create or replace function public.audit_reward_grant_change()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  insert into public.admin_audit_logs (
    actor_id, action, entity, entity_id, before_data, after_data
  )
  values (
    auth.uid(),
    case when tg_op = 'INSERT' then 'create' else 'update' end,
    'reward_grants',
    coalesce(new.id, old.id)::text,
    case when tg_op = 'UPDATE' then to_jsonb(old) else null end,
    case when tg_op <> 'DELETE' then to_jsonb(new) else null end
  );
  return new;
end;
$$;

drop trigger if exists reward_grants_audit on public.reward_grants;
create trigger reward_grants_audit
after insert or update on public.reward_grants
for each row execute function public.audit_reward_grant_change();

alter table public.report_verifications enable row level security;
alter table public.reward_grants enable row level security;

drop policy if exists "Authorized users can read report verifications" on public.report_verifications;
create policy "Authorized users can read report verifications" on public.report_verifications
for select to authenticated
using (
  public.admin_can('finance.view')
  or exists (
    select 1 from public.officers o
    where o.id = report_verifications.officer_id and o.auth_user_id = auth.uid()
  )
);

drop policy if exists "Finance administrators can read reward grants" on public.reward_grants;
create policy "Finance administrators can read reward grants" on public.reward_grants
for select to authenticated
using (public.admin_can('finance.view'));

drop policy if exists "Finance can read reports linked to reward grants" on public.reports;
create policy "Finance can read reports linked to reward grants" on public.reports
for select to authenticated
using (
  public.admin_can('finance.view')
  and exists (select 1 from public.reward_grants rg where rg.report_id = reports.id)
);

drop policy if exists "Finance can read evidence linked to reward grants" on public.report_photos;
create policy "Finance can read evidence linked to reward grants" on public.report_photos
for select to authenticated
using (
  public.admin_can('finance.view')
  and exists (select 1 from public.reward_grants rg where rg.report_id = report_photos.report_id)
);

drop policy if exists "Finance can read officers linked to reward grants" on public.officers;
create policy "Finance can read officers linked to reward grants" on public.officers
for select to authenticated
using (
  public.admin_can('finance.view')
  and exists (
    select 1 from public.reward_grants rg
    where rg.verifying_officer_id = officers.id
  )
);

drop policy if exists "Finance can read reward grant evidence" on storage.objects;
create policy "Finance can read reward grant evidence" on storage.objects
for select to authenticated
using (
  bucket_id = 'report-evidence'
  and public.admin_can('finance.view')
  and exists (
    select 1
    from public.report_photos rp
    join public.reward_grants rg on rg.report_id = rp.report_id
    where rp.storage_path = storage.objects.name
  )
);

revoke all on public.report_verifications, public.reward_grants from anon, authenticated;
grant select on public.report_verifications, public.reward_grants to authenticated;
revoke insert, update, delete on public.payout_requests from anon, authenticated;
grant select on public.payout_requests to authenticated;

revoke all on function public.officer_verify_assigned_report(uuid, text, text, text) from public, anon;
grant execute on function public.officer_verify_assigned_report(uuid, text, text, text) to authenticated;
revoke all on function public.request_reward_payout(integer, text, text) from public, anon;
grant execute on function public.request_reward_payout(integer, text, text) to authenticated;
revoke all on function public.request_reward_redemption(integer) from public, anon, authenticated;
revoke all on function public.admin_decide_payout(uuid, boolean, text) from public, anon;
grant execute on function public.admin_decide_payout(uuid, boolean, text) to authenticated;
revoke all on function public.admin_decide_report_reward(uuid, boolean, text) from public, anon;
grant execute on function public.admin_decide_report_reward(uuid, boolean, text) to authenticated;
revoke all on function public.finance_finalize_payout(uuid, text, text) from public, anon, authenticated;
grant execute on function public.finance_finalize_payout(uuid, text, text) to service_role;
revoke all on function public.admin_reward_budget_summary() from public, anon;
grant execute on function public.admin_reward_budget_summary() to authenticated;

commit;
