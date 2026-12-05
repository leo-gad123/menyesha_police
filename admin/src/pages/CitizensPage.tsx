import { Search } from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';

import { useAdminAuth } from '@/auth/AdminAuthContext';
import { PageFeedback, LoadingState, EmptyState } from '@/components/PageFeedback';
import { PageHeader } from '@/components/PageHeader';
import { StatusBadge } from '@/components/StatusBadge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { deleteCitizen, loadCitizens, setAccountStatus } from '@/lib/adminService';
import { errorMessage } from '@/lib/errors';
import type { AdminCitizen } from '@/types';

export function CitizensPage() {
  const { t } = useTranslation();
  const { can } = useAdminAuth();
  const [citizens, setCitizens] = useState<AdminCitizen[]>([]);
  const [search, setSearch] = useState('');
  const [submittedSearch, setSubmittedSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setCitizens(await loadCitizens(submittedSearch));
    } catch (reason) {
      setError(errorMessage(reason));
    } finally {
      setLoading(false);
    }
  }, [submittedSearch]);

  useEffect(() => { void load(); }, [load]);

  const submitSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmittedSearch(search.trim());
  };

  const toggleAccount = async (citizen: AdminCitizen) => {
    const status = citizen.account_status === 'active' ? 'suspended' : 'active';
    setSavingId(citizen.id);
    setError('');
    try {
      await setAccountStatus(citizen.id, 'citizen', status);
      await load();
    } catch (reason) {
      setError(errorMessage(reason));
    } finally {
      setSavingId('');
    }
  };

  const removeCitizen = async (citizen: AdminCitizen) => {
    const confirmed = window.confirm(t('confirmDeleteCitizen', {
      name: citizen.full_name || citizen.email || citizen.id,
    }));
    if (!confirmed) return;

    setSavingId(citizen.id);
    setError('');
    setSuccess('');
    try {
      await deleteCitizen(citizen.id);
      setSuccess(t('citizenDeleted'));
      await load();
    } catch (reason) {
      setError(errorMessage(reason));
    } finally {
      setSavingId('');
    }
  };

  const canManage = can('citizens.manage');

  return (
    <div>
      <PageHeader
        title={t('citizens')}
        description={t('citizensDescription')}
      />
      <div className="toolbar">
        <form className="toolbar-group" onSubmit={submitSearch}>
          <div className="relative min-w-[260px]">
            <Search size={16} className="absolute left-3 top-3 text-slate-400" />
            <Input className="pl-9" placeholder={`${t('search')} ${t('name').toLowerCase()}`} value={search} onChange={(event) => setSearch(event.target.value)} />
          </div>
          <Button type="submit" variant="secondary" size="sm">{t('search')}</Button>
        </form>
        <Button variant="secondary" size="sm" onClick={() => void load()} disabled={loading}>{t('refresh')}</Button>
      </div>
      {error ? <PageFeedback error={error} onRetry={() => void load()} /> : null}
      {success ? <p className="form-message form-success" role="status">{success}</p> : null}
      {loading && !citizens.length ? <LoadingState /> : citizens.length ? (
        <Card>
          <div className="data-table-wrap" style={{ border: 0, borderRadius: 0 }}>
            <table className="data-table">
              <thead><tr><th>{t('name')}</th><th>{t('emailAddress')}</th><th>{t('phone')}</th><th>{t('district')}</th><th>{t('language')}</th><th>{t('date')}</th><th>{t('accountStatus')}</th>{canManage ? <th>{t('actions')}</th> : null}</tr></thead>
              <tbody>{citizens.map((citizen) => (
                <tr key={citizen.id}>
                  <td><span className="table-primary">{citizen.full_name || '—'}</span></td>
                  <td>{citizen.email ?? '—'}</td>
                  <td>{citizen.phone ?? '—'}</td>
                  <td>{[citizen.district, citizen.sector].filter(Boolean).join(' · ') || '—'}</td>
                  <td>{citizen.language.toUpperCase()}</td>
                  <td>{new Date(citizen.created_at).toLocaleDateString()}</td>
                  <td><StatusBadge status={citizen.account_status} /></td>
                  {canManage ? (
                    <td>
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          variant={citizen.account_status === 'active' ? 'destructive' : 'default'}
                          disabled={savingId === citizen.id}
                          onClick={() => void toggleAccount(citizen)}
                        >
                          {citizen.account_status === 'active' ? t('suspend') : t('restore')}
                        </Button>
                        <Button
                          size="sm"
                          variant="destructive"
                          disabled={savingId === citizen.id}
                          onClick={() => void removeCitizen(citizen)}
                        >
                          {t('deleteAccount')}
                        </Button>
                      </div>
                    </td>
                  ) : null}
                </tr>
              ))}</tbody>
            </table>
          </div>
        </Card>
      ) : <EmptyState />}
    </div>
  );
}
