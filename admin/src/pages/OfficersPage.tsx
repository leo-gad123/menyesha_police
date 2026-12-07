import { Plus } from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent, type InputHTMLAttributes } from 'react';
import { useTranslation } from 'react-i18next';

import { useAdminAuth } from '@/auth/AdminAuthContext';
import { PageFeedback, LoadingState, EmptyState } from '@/components/PageFeedback';
import { PageHeader } from '@/components/PageHeader';
import { StatusBadge } from '@/components/StatusBadge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { inviteOfficer, loadOfficers, loadStations, setAccountStatus, updateOfficer } from '@/lib/adminService';
import { errorMessage } from '@/lib/errors';
import type { AdminOfficer, AdminStation, OfficerInput } from '@/types';

const emptyForm: OfficerInput = {
  fullName: '',
  email: '',
  phone: '',
  badgeNumber: '',
  rank: '',
  stationId: '',
};

export function OfficersPage() {
  const { t } = useTranslation();
  const { can } = useAdminAuth();
  const [officers, setOfficers] = useState<AdminOfficer[]>([]);
  const [stations, setStations] = useState<AdminStation[]>([]);
  const [form, setForm] = useState<OfficerInput>(emptyForm);
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [officerRows, stationRows] = await Promise.all([loadOfficers(), loadStations(true)]);
      setOfficers(officerRows);
      setStations(stationRows);
    } catch (reason) {
      setError(errorMessage(reason));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const input: OfficerInput = {
      fullName: form.fullName.trim(),
      email: form.email.trim().toLowerCase(),
      phone: form.phone?.trim() || null,
      badgeNumber: form.badgeNumber.trim(),
      rank: form.rank.trim(),
      stationId: form.stationId.trim(),
    };
    const invalidFields = [
      ...(input.fullName.length < 2 ? [t('name')] : []),
      ...(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email) ? [t('emailAddress')] : []),
      ...(input.badgeNumber.length < 2 ? [t('badgeNumber')] : []),
      ...(input.rank.length < 2 ? [t('rank')] : []),
      ...(!input.stationId ? [t('assignedStation')] : []),
    ];
    if (invalidFields.length) {
      setError(t('officerFieldsInvalid', { fields: invalidFields.join(', ') }));
      return;
    }

    setSaving(true);
    setError('');
    try {
      await inviteOfficer(input);
      setForm(emptyForm);
      setShowForm(false);
      await load();
    } catch (reason) {
      setError(errorMessage(reason));
    } finally {
      setSaving(false);
    }
  };

  const changeStation = async (officer: AdminOfficer, stationId: string) => {
    setSaving(true);
    setError('');
    try {
      await updateOfficer(officer.id, { station_id: stationId || null });
      await load();
    } catch (reason) {
      setError(errorMessage(reason));
    } finally {
      setSaving(false);
    }
  };

  const changeStatus = async (officer: AdminOfficer) => {
    const status = officer.account_status === 'active' ? 'suspended' : 'active';
    setSaving(true);
    setError('');
    try {
      if (officer.auth_user_id) {
        await setAccountStatus(officer.auth_user_id, 'officer', status);
      } else {
        await updateOfficer(officer.id, { account_status: status });
      }
      await load();
    } catch (reason) {
      setError(errorMessage(reason));
    } finally {
      setSaving(false);
    }
  };

  const filtered = officers.filter((officer) =>
    `${officer.full_name} ${officer.email} ${officer.badge_number} ${officer.station?.name ?? ''}`
      .toLowerCase()
      .includes(search.toLowerCase()),
  );
  const canManage = can('officers.manage');

  return (
    <div>
      <PageHeader
        title={t('officers')}
        description={t('officersDescription')}
        actions={canManage ? (
          <Button onClick={() => setShowForm((current) => !current)}><Plus size={16} />{t('newOfficer')}</Button>
        ) : null}
      />
      {error ? <PageFeedback error={error} onRetry={() => void load()} /> : null}
      {showForm && canManage ? (
        <Card className="mb-5 p-5">
          <h2 className="mb-3 text-sm font-bold">{t('inviteOfficer')}</h2>
          <form onSubmit={(event) => void submit(event)}>
            <div className="form-grid">
              <Field label={t('name')} value={form.fullName} onChange={(value) => setForm({ ...form, fullName: value })} minLength={2} required />
              <Field label={t('emailAddress')} type="email" value={form.email} onChange={(value) => setForm({ ...form, email: value })} required />
              <Field label={t('phone')} value={form.phone ?? ''} onChange={(value) => setForm({ ...form, phone: value })} />
              <Field label={t('badgeNumber')} value={form.badgeNumber} onChange={(value) => setForm({ ...form, badgeNumber: value })} minLength={2} required />
              <Field label={t('rank')} value={form.rank} onChange={(value) => setForm({ ...form, rank: value })} minLength={2} required />
              <div>
                <label className="field-label" htmlFor="officer-station">{t('assignedStation')}</label>
                <select id="officer-station" className="field-select" value={form.stationId} onChange={(event) => setForm({ ...form, stationId: event.target.value })} required>
                  <option value="">{t('selectStation')}</option>
                  {stations.map((station) => <option key={station.id} value={station.id}>{station.name}</option>)}
                </select>
              </div>
            </div>
            <p className="text-muted mt-3">{t('officerInviteNote')}</p>
            <div className="inline-actions mt-4 justify-end">
              <Button type="button" variant="secondary" onClick={() => setShowForm(false)}>{t('cancel')}</Button>
              <Button type="submit" disabled={saving}>{saving ? t('saving') : t('inviteOfficer')}</Button>
            </div>
          </form>
        </Card>
      ) : null}
      <div className="toolbar">
        <Input className="max-w-sm" placeholder={t('search')} value={search} onChange={(event) => setSearch(event.target.value)} />
        <Button variant="secondary" size="sm" onClick={() => void load()} disabled={loading}>{t('refresh')}</Button>
      </div>
      {loading && !officers.length ? <LoadingState /> : filtered.length ? (
        <Card>
          <div className="data-table-wrap" style={{ border: 0, borderRadius: 0 }}>
            <table className="data-table">
              <thead><tr><th>{t('name')}</th><th>{t('badgeNumber')}</th><th>{t('rank')}</th><th>{t('assignedStation')}</th><th>{t('emailAddress')}</th><th>{t('status')}</th>{canManage ? <th>{t('actions')}</th> : null}</tr></thead>
              <tbody>{filtered.map((officer) => (
                <tr key={officer.id}>
                  <td><span className="table-primary">{officer.full_name}</span></td>
                  <td>{officer.badge_number}</td>
                  <td>{officer.rank}</td>
                  <td>{canManage ? (
                    <select className="field-select" value={officer.station_id ?? ''} disabled={saving} onChange={(event) => void changeStation(officer, event.target.value)}>
                      <option value="">{t('unassigned')}</option>
                      {stations.map((station) => <option key={station.id} value={station.id}>{station.name}</option>)}
                    </select>
                  ) : officer.station?.name ?? '—'}</td>
                  <td>{officer.email}<span className="table-secondary">{officer.phone ?? ''}</span></td>
                  <td><StatusBadge status={officer.account_status} /></td>
                  {canManage ? <td><Button size="sm" variant={officer.account_status === 'active' ? 'destructive' : 'default'} disabled={saving} onClick={() => void changeStatus(officer)}>{officer.account_status === 'active' ? t('suspend') : t('restore')}</Button></td> : null}
                </tr>
              ))}</tbody>
            </table>
          </div>
        </Card>
      ) : <EmptyState />}
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  type = 'text',
  ...props
}: {
  label: string;
  value: string;
  onChange(value: string): void;
  type?: string;
} & Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'>) {
  return (
    <div>
      <label className="field-label">{label}</label>
      <Input type={type} value={value} onChange={(event) => onChange(event.target.value)} {...props} />
    </div>
  );
}
