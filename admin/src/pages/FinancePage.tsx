import { useCallback, useEffect, useState, type FormEvent, type InputHTMLAttributes } from 'react';
import { useTranslation } from 'react-i18next';

import { useAdminAuth } from '@/auth/AdminAuthContext';
import { PageFeedback, LoadingState, EmptyState } from '@/components/PageFeedback';
import { PageHeader } from '@/components/PageHeader';
import { StatusBadge } from '@/components/StatusBadge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
  decidePayout,
  decideReward,
  loadFinanceData,
  processPayout,
  saveRewardPolicy,
} from '@/lib/adminService';
import { errorMessage } from '@/lib/errors';
import type { AdminPayout, AdminRewardGrant, AdminRewardTransaction } from '@/types';

interface FinanceData {
  transactions: AdminRewardTransaction[];
  grants: AdminRewardGrant[];
  payouts: AdminPayout[];
  budgetSummary: {
    monthlyBudgetRwf: number | null;
    usedRwf: number;
    remainingRwf: number | null;
    pendingGrants: number;
    approvedGrants: number;
    rejectedGrants: number;
    pendingPayouts: number;
    processingPayouts: number;
    paidPayouts: number;
    failedPayouts: number;
  };
  policy: {
    conversion_rate: number | null;
    minimum_redemption: number;
    monthly_credit_limit: number | null;
    monthly_budget_rwf: number | null;
    eligibility_criteria: { eligible_priorities: string[] };
    supported_payout_methods: ('mtn' | 'airtel')[];
    policy: Record<string, number>;
    monthly_processing_note: string;
  };
}

export function FinancePage() {
  const { t } = useTranslation();
  const { can } = useAdminAuth();
  const [data, setData] = useState<FinanceData | null>(null);
  const [tab, setTab] = useState<'rewards' | 'payouts' | 'history'>('rewards');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [processingPayoutId, setProcessingPayoutId] = useState('');
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setError('');
    try {
      setData(await loadFinanceData());
    } catch (reason) {
      setError(errorMessage(reason));
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const handleDecision = async (
    kind: 'reward' | 'payout',
    id: string,
    approved: boolean,
  ) => {
    if (!approved && note.trim().length < 3) {
      setError('Enter a decision reason of at least 3 characters before declining.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      if (kind === 'reward') await decideReward(id, approved, note.trim());
      else await decidePayout(id, approved, note.trim());
      setNote('');
      await load();
    } catch (reason) {
      setError(errorMessage(reason));
    } finally {
      setSaving(false);
    }
  };

  const savePolicy = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!data) return;
    setSaving(true);
    setError('');
    try {
      const { policy, ...fields } = data.policy;
      await saveRewardPolicy({
        ...fields,
        policy,
        monthly_processing_note: fields.monthly_processing_note.trim(),
      });
      await load();
    } catch (reason) {
      setError(errorMessage(reason));
    } finally {
      setSaving(false);
    }
  };

  const handlePayoutTransfer = async (payoutId: string, action: 'initiate' | 'check') => {
    setProcessingPayoutId(payoutId);
    setError('');
    try {
      await processPayout(payoutId, action);
      await load();
    } catch (reason) {
      await load();
      setError(errorMessage(reason));
    } finally {
      setProcessingPayoutId('');
    }
  };

  const updatePolicy = (key: string, value: number | null) => {
    setData((current) => current ? {
      ...current,
      policy: key in current.policy.policy
        ? { ...current.policy, policy: { ...current.policy.policy, [key]: value ?? 0 } }
        : { ...current.policy, [key]: value },
    } : current);
  };
  const updateNote = (value: string) => {
    setData((current) => current
      ? { ...current, policy: { ...current.policy, monthly_processing_note: value } }
      : current);
  };
  const updateEligiblePriority = (priority: string, enabled: boolean) => {
    setData((current) => current ? {
      ...current,
      policy: {
        ...current.policy,
        eligibility_criteria: {
          eligible_priorities: enabled
            ? [...new Set([...current.policy.eligibility_criteria.eligible_priorities, priority])]
            : current.policy.eligibility_criteria.eligible_priorities.filter((item) => item !== priority),
        },
      },
    } : current);
  };
  const updatePayoutMethod = (method: 'mtn' | 'airtel', enabled: boolean) => {
    setData((current) => current ? {
      ...current,
      policy: {
        ...current.policy,
        supported_payout_methods: enabled
          ? [...new Set([...current.policy.supported_payout_methods, method])]
          : current.policy.supported_payout_methods.filter((item) => item !== method),
      },
    } : current);
  };

  const canManage = can('finance.manage');
  const pendingRewards = data?.grants.filter((grant) => grant.status === 'pending_finance_approval') ?? [];
  return (
    <div>
      <PageHeader
        title={t('finance')}
        description={t('financeDescription')}
        actions={<Button variant="secondary" onClick={() => void load()}>{t('refresh')}</Button>}
      />
      {error ? <PageFeedback error={error} onRetry={() => void load()} /> : null}
      {!data ? <LoadingState /> : (
        <>
          <div className="mb-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Card className="p-4"><span className="text-muted">{t('pendingGrants')}</span><strong className="mt-1 block text-2xl">{data.budgetSummary.pendingGrants.toLocaleString()}</strong></Card>
            <Card className="p-4"><span className="text-muted">{t('approvedGrants')}</span><strong className="mt-1 block text-2xl">{data.budgetSummary.approvedGrants.toLocaleString()}</strong></Card>
            <Card className="p-4"><span className="text-muted">{t('rejectedGrants')}</span><strong className="mt-1 block text-2xl">{data.budgetSummary.rejectedGrants.toLocaleString()}</strong></Card>
            <Card className="p-4"><span className="text-muted">{t('paidPayouts')}</span><strong className="mt-1 block text-2xl">{data.budgetSummary.paidPayouts.toLocaleString()}</strong></Card>
          </div>
          <div className="toolbar">
            <div className="toolbar-group">
              <Button variant={tab === 'rewards' ? 'default' : 'secondary'} onClick={() => setTab('rewards')}>
                {t('verifiedRewardApprovals')} ({data.budgetSummary.pendingGrants})
              </Button>
              <Button variant={tab === 'payouts' ? 'default' : 'secondary'} onClick={() => setTab('payouts')}>
                {t('payoutRequests')} ({data.budgetSummary.pendingPayouts})
              </Button>
              <Button variant={tab === 'history' ? 'default' : 'secondary'} onClick={() => setTab('history')}>
                {t('transactionHistory')}
              </Button>
            </div>
          </div>

          {tab === 'rewards' ? (
            <Card>
              <div className="panel-heading"><h2>{t('verifiedRewardApprovals')}</h2></div>
              {pendingRewards.length ? (
                <div className="data-table-wrap" style={{ border: 0, borderRadius: 0 }}>
                  <table className="data-table">
                    <thead><tr><th>{t('citizen')}</th><th>{t('reference')}</th><th>{t('verifiedBy')}</th><th>{t('credits')}</th><th>{t('verificationEvidence')}</th><th>{t('date')}</th><th>{t('decisionReason')}</th><th>{t('actions')}</th></tr></thead>
                    <tbody>{pendingRewards.map((grant) => (
                      <tr key={grant.id}>
                        <td>
                          {grant.citizen?.full_name ?? grant.citizen?.email ?? grant.citizen_id}
                          {grant.citizen?.phone ? <div className="text-muted">{grant.citizen.phone}</div> : null}
                        </td>
                        <td>
                          <span className="table-primary">{grant.report_reference}</span>
                          <div>{grant.report ? t(grant.report.category) : '—'}</div>
                        </td>
                        <td>{grant.officer?.full_name ?? t('notAvailable')}</td>
                        <td>
                          {grant.credits.toLocaleString()}
                          {grant.amount_rwf !== null ? <div>{Number(grant.amount_rwf).toLocaleString()} RWF</div> : null}
                        </td>
                        <td>
                          {grant.verification ? (
                            <details>
                              <summary>{t('viewVerification')}</summary>
                              <p className="mt-2 text-sm"><strong>{t(grant.verification.decision)}</strong></p>
                              <p className="text-sm whitespace-pre-wrap">{grant.verification.findings}</p>
                              {grant.verification.evidence_note ? <p className="text-sm">{grant.verification.evidence_note}</p> : null}
                              {grant.evidence_urls?.length ? (
                                <div className="mt-2 flex flex-wrap gap-2">
                                  {grant.evidence_urls.map((url) => (
                                    <a key={url} href={url} target="_blank" rel="noreferrer">
                                      <img src={url} alt={`${grant.report_reference} ${t('evidence')}`} className="h-20 w-20 rounded border object-cover" loading="lazy" />
                                    </a>
                                  ))}
                                </div>
                              ) : null}
                            </details>
                          ) : t('noVerificationRecord')}
                        </td>
                        <td>{new Date(grant.created_at).toLocaleString()}</td>
                        <td><Input value={note} onChange={(event) => setNote(event.target.value)} placeholder={t('approvalReasonPlaceholder')} /></td>
                        <td><div className="inline-actions">
                          <Button size="sm" disabled={!canManage || saving} onClick={() => void handleDecision('reward', grant.transaction_id, true)}>{t('approve')}</Button>
                          <Button size="sm" variant="destructive" disabled={!canManage || saving || note.trim().length < 3} onClick={() => void handleDecision('reward', grant.transaction_id, false)}>{t('reject')}</Button>
                        </div></td>
                      </tr>
                    ))}</tbody>
                  </table>
                </div>
              ) : <EmptyState />}
            </Card>
          ) : null}

          {tab === 'payouts' ? (
            <Card>
              <div className="panel-heading"><h2>{t('payoutRequests')}</h2></div>
              <p className="px-5 py-3 text-xs leading-5 text-amber-800">
                {t('rewardProcessingDisclaimer')}
              </p>
              {data.payouts.length ? (
                <div className="data-table-wrap" style={{ border: 0, borderRadius: 0 }}>
                  <table className="data-table">
                    <thead><tr><th>{t('citizen')}</th><th>{t('recipient')}</th><th>{t('amountRwf')}</th><th>{t('credits')}</th><th>{t('status')}</th><th>{t('date')}</th><th>{t('decisionReason')}</th><th>{t('actions')}</th></tr></thead>
                    <tbody>{data.payouts.map((payout) => (
                      <tr key={payout.id}>
                        <td>{payout.citizen?.full_name ?? payout.citizen?.email ?? payout.user_id}</td>
                        <td>
                          {payout.payout_method === 'mtn' ? 'MTN Mobile Money' : payout.payout_method === 'airtel' ? 'Airtel Money' : t('paymentMethodNotSet')}
                          <div>{payout.recipient_phone ?? '—'}</div>
                        </td>
                        <td>{Number(payout.amount_rwf).toLocaleString()} RWF</td>
                        <td>{Math.abs(payout.transaction?.credits ?? 0).toLocaleString()}</td>
                        <td>
                          <StatusBadge status={payout.status} />
                          {payout.provider_status ? <div className="text-muted">{payout.provider_status}</div> : null}
                        </td>
                        <td>{new Date(payout.requested_at).toLocaleString()}</td>
                        <td><Input value={note} onChange={(event) => setNote(event.target.value)} placeholder={t('approvalReasonPlaceholder')} /></td>
                        <td><div className="inline-actions">
                          {payout.status === 'pending' ? (
                            <>
                              <Button size="sm" disabled={!canManage || saving} onClick={() => void handleDecision('payout', payout.id, true)}>{t('approve')}</Button>
                              <Button size="sm" variant="destructive" disabled={!canManage || saving || note.trim().length < 3} onClick={() => void handleDecision('payout', payout.id, false)}>{t('reject')}</Button>
                            </>
                          ) : null}
                          {payout.status === 'awaiting_payment' || payout.status === 'approved' ? (
                            <Button size="sm" disabled={!canManage || processingPayoutId === payout.id} onClick={() => void handlePayoutTransfer(payout.id, 'initiate')}>
                              {processingPayoutId === payout.id ? t('processing') : t('initiatePayment')}
                            </Button>
                          ) : null}
                          {payout.status === 'processing' ? (
                            <Button size="sm" variant="secondary" disabled={!canManage || processingPayoutId === payout.id} onClick={() => void handlePayoutTransfer(payout.id, 'check')}>
                              {processingPayoutId === payout.id ? t('processing') : t('checkPaymentStatus')}
                            </Button>
                          ) : null}
                        </div></td>
                      </tr>
                    ))}</tbody>
                  </table>
                </div>
              ) : <EmptyState />}
            </Card>
          ) : null}

          {tab === 'history' ? (
            <Card>
              <div className="panel-heading"><h2>{t('transactionHistory')}</h2></div>
              {data.transactions.length ? (
                <div className="data-table-wrap" style={{ border: 0, borderRadius: 0 }}>
                  <table className="data-table">
                    <thead><tr><th>{t('citizen')}</th><th>{t('type')}</th><th>{t('credits')}</th><th>{t('amountRwf')}</th><th>{t('status')}</th><th>{t('description')}</th><th>{t('date')}</th></tr></thead>
                    <tbody>{data.transactions.map((transaction) => (
                      <tr key={transaction.id}>
                        <td>{transaction.citizen?.full_name ?? transaction.citizen?.email ?? transaction.user_id}</td>
                        <td>{t(transaction.type)}</td>
                        <td>{transaction.credits > 0 ? '+' : ''}{transaction.credits.toLocaleString()}</td>
                        <td>{transaction.amount_rwf === null ? '—' : `${Number(transaction.amount_rwf).toLocaleString()} RWF`}</td>
                        <td><StatusBadge status={transaction.status} /></td>
                        <td>{transaction.description}</td>
                        <td>{new Date(transaction.created_at).toLocaleString()}</td>
                      </tr>
                    ))}</tbody>
                  </table>
                </div>
              ) : <EmptyState />}
            </Card>
          ) : null}

          <Card className="mt-5">
            <div className="panel-heading"><h2>{t('rewardRules')}</h2></div>
            <form className="panel-body" onSubmit={(event) => void savePolicy(event)}>
              <div className="form-grid">
                <PolicyNumber label={t('conversionRate')} value={data.policy.conversion_rate} onChange={(value) => updatePolicy('conversion_rate', value)} min="0" step="any" />
                <PolicyNumber label={t('minimumRedemption')} value={data.policy.minimum_redemption} onChange={(value) => updatePolicy('minimum_redemption', value ?? 1)} min="1" step="1" required />
                <PolicyNumber label={t('monthlyLimit')} value={data.policy.monthly_credit_limit} onChange={(value) => updatePolicy('monthly_credit_limit', value)} min="1" step="1" />
                <PolicyNumber label={t('monthlyBudgetRwf')} value={data.policy.monthly_budget_rwf} onChange={(value) => updatePolicy('monthly_budget_rwf', value)} min="0" step="1" />
                {(['minor', 'important', 'high', 'duplicate'] as const).map((priority) => (
                  <PolicyNumber key={priority} label={`${t('rewardFor')} ${t(priority)} ${t('report').toLowerCase()}`} value={data.policy.policy[priority]} onChange={(value) => updatePolicy(priority, value ?? 0)} min="0" step="1" required />
                ))}
              </div>
              <p className="my-3 text-sm">
                {t('budgetUsed')}: {data.budgetSummary.usedRwf.toLocaleString()} RWF · {t('budgetRemaining')}:{' '}
                {data.budgetSummary.remainingRwf === null
                  ? t('noBudgetLimit')
                  : `${data.budgetSummary.remainingRwf.toLocaleString()} RWF`}
              </p>
              <fieldset className="my-4">
                <legend className="field-label">{t('eligiblePriorities')}</legend>
                <div className="flex flex-wrap gap-4">
                  {(['minor', 'important', 'high', 'duplicate'] as const).map((priority) => (
                    <label key={priority} className="flex items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        checked={data.policy.eligibility_criteria.eligible_priorities.includes(priority)}
                        onChange={(event) => updateEligiblePriority(priority, event.target.checked)}
                      />
                      {t(priority)}
                    </label>
                  ))}
                </div>
              </fieldset>
              <fieldset className="my-4">
                <legend className="field-label">{t('supportedPayoutMethods')}</legend>
                <div className="flex flex-wrap gap-4">
                  {([
                    ['mtn', 'MTN Mobile Money'],
                    ['airtel', 'Airtel Money'],
                  ] as const).map(([method, label]) => (
                    <label key={method} className="flex items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        checked={data.policy.supported_payout_methods.includes(method)}
                        onChange={(event) => updatePayoutMethod(method, event.target.checked)}
                      />
                      {label}
                    </label>
                  ))}
                </div>
              </fieldset>
              <label className="field-label" htmlFor="reward-policy-note">{t('citizenFacingNote')}</label>
              <textarea
                id="reward-policy-note"
                className="field-textarea"
                value={data.policy.monthly_processing_note}
                onChange={(event) => updateNote(event.target.value)}
              />
              <div className="mt-4 flex justify-end">
                <Button type="submit" disabled={!canManage || saving}>{saving ? t('saving') : t('savePolicy')}</Button>
              </div>
            </form>
          </Card>
        </>
      )}
    </div>
  );
}

function PolicyNumber({
  label,
  value,
  onChange,
  ...props
}: {
  label: string;
  value: number | null;
  onChange(value: number | null): void;
} & Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'>) {
  return (
    <div>
      <label className="field-label">{label}</label>
      <Input
        type="number"
        value={value ?? ''}
        onChange={(event) => onChange(event.target.value === '' ? null : Number(event.target.value))}
        {...props}
      />
    </div>
  );
}
