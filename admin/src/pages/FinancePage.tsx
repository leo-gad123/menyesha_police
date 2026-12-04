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
  saveRewardPolicy,
} from '@/lib/adminService';
import { errorMessage } from '@/lib/errors';
import type { AdminPayout, AdminRewardTransaction } from '@/types';

interface FinanceData {
  transactions: AdminRewardTransaction[];
  payouts: AdminPayout[];
  policy: {
    conversion_rate: number | null;
    minimum_redemption: number;
    monthly_credit_limit: number | null;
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
    if (!approved && !note.trim()) {
      setError('Enter a decision note before declining a reward or payout.');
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

  const canManage = can('finance.manage');
  const pendingRewards = data?.transactions.filter((transaction) =>
    transaction.type === 'report_reward' && transaction.status === 'pending',
  ) ?? [];
  const pendingPayouts = data?.payouts.filter((payout) => payout.status === 'pending') ?? [];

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
          <div className="toolbar">
            <div className="toolbar-group">
              <Button variant={tab === 'rewards' ? 'default' : 'secondary'} onClick={() => setTab('rewards')}>
                {t('verifiedRewardApprovals')} ({pendingRewards.length})
              </Button>
              <Button variant={tab === 'payouts' ? 'default' : 'secondary'} onClick={() => setTab('payouts')}>
                {t('payoutRequests')} ({pendingPayouts.length})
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
                    <thead><tr><th>{t('citizen')}</th><th>{t('reference')}</th><th>{t('credits')}</th><th>{t('date')}</th><th>{t('decisionReason')}</th><th>{t('actions')}</th></tr></thead>
                    <tbody>{pendingRewards.map((transaction) => (
                      <tr key={transaction.id}>
                        <td>{transaction.citizen?.full_name ?? transaction.citizen?.email ?? transaction.user_id}</td>
                        <td>{transaction.description}</td>
                        <td>{transaction.credits.toLocaleString()}</td>
                        <td>{new Date(transaction.created_at).toLocaleString()}</td>
                        <td><Input value={note} onChange={(event) => setNote(event.target.value)} placeholder={t('approvalReasonPlaceholder')} /></td>
                        <td><div className="inline-actions">
                          <Button size="sm" disabled={!canManage || saving} onClick={() => void handleDecision('reward', transaction.id, true)}>{t('approve')}</Button>
                          <Button size="sm" variant="destructive" disabled={!canManage || saving || !note.trim()} onClick={() => void handleDecision('reward', transaction.id, false)}>{t('reject')}</Button>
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
              {pendingPayouts.length ? (
                <div className="data-table-wrap" style={{ border: 0, borderRadius: 0 }}>
                  <table className="data-table">
                    <thead><tr><th>{t('citizen')}</th><th>{t('amountRwf')}</th><th>{t('credits')}</th><th>{t('date')}</th><th>{t('decisionReason')}</th><th>{t('actions')}</th></tr></thead>
                    <tbody>{pendingPayouts.map((payout) => (
                      <tr key={payout.id}>
                        <td>{payout.citizen?.full_name ?? payout.citizen?.email ?? payout.user_id}</td>
                        <td>{Number(payout.amount_rwf).toLocaleString()} RWF</td>
                        <td>{Math.abs(payout.transaction?.credits ?? 0).toLocaleString()}</td>
                        <td>{new Date(payout.requested_at).toLocaleString()}</td>
                        <td><Input value={note} onChange={(event) => setNote(event.target.value)} placeholder={t('approvalReasonPlaceholder')} /></td>
                        <td><div className="inline-actions">
                          <Button size="sm" disabled={!canManage || saving} onClick={() => void handleDecision('payout', payout.id, true)}>{t('approve')}</Button>
                          <Button size="sm" variant="destructive" disabled={!canManage || saving || !note.trim()} onClick={() => void handleDecision('payout', payout.id, false)}>{t('reject')}</Button>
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
                {(['minor', 'important', 'high', 'duplicate'] as const).map((priority) => (
                  <PolicyNumber key={priority} label={`${t('rewardFor')} ${t(priority)} ${t('report').toLowerCase()}`} value={data.policy.policy[priority]} onChange={(value) => updatePolicy(priority, value ?? 0)} min="0" step="1" required />
                ))}
              </div>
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
