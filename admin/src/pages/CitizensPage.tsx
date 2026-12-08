import { Search, X } from 'lucide-react';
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

function citizenDisplayName(citizen: AdminCitizen): string {
  return citizen.full_name || citizen.email || citizen.phone || citizen.id;
}

function CitizenAvatar({ citizen, size = 72 }: { citizen: AdminCitizen; size?: number }) {
  const name = citizenDisplayName(citizen);
  const initial = (name.trim()[0] ?? 'C').toUpperCase();
  if (citizen.avatar_url) {
    return (
      <img
        src={citizen.avatar_url}
        alt={name}
        className="citizen-avatar"
        style={{ width: size, height: size }}
        loading="lazy"
        referrerPolicy="no-referrer"
      />
    );
  }
  return (
    <div className="citizen-avatar citizen-avatar-fallback" style={{ width: size, height: size, fontSize: Math.max(14, Math.round(size * 0.38)) }} aria-label={name}>
      {initial}
    </div>
  );
}

export function CitizensPage() {
  const { t } = useTranslation();
  const { can } = useAdminAuth();
  const [citizens, setCitizens] = useState<AdminCitizen[]>([]);
  const [search, setSearch] = useState('');
  const [submittedSearch, setSubmittedSearch] = useState('');
  const [selected, setSelected] = useState<AdminCitizen | null>(null);
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const rows = await loadCitizens(submittedSearch);
      setCitizens(rows);
      setSelected((current) => (current ? rows.find((row) => row.id === current.id) ?? null : null));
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
      if (selected?.id === citizen.id) setSelected(null);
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
              <thead><tr><th>{t('name')}</th><th>{t('emailAddress')}</th><th>{t('phone')}</th><th>{t('district')}</th><th>{t('language')}</th><th>{t('date')}</th><th>{t('accountStatus')}</th><th>{t('actions')}</th></tr></thead>
              <tbody>{citizens.map((citizen) => (
                <tr key={citizen.id}>
                  <td>
                    <div className="citizen-name-cell">
                      <CitizenAvatar citizen={citizen} size={32} />
                      <span className="table-primary">{citizen.full_name || '—'}</span>
                    </div>
                  </td>
                  <td>{citizen.email ?? '—'}</td>
                  <td>{citizen.phone ?? '—'}</td>
                  <td>{[citizen.district, citizen.sector].filter(Boolean).join(' · ') || '—'}</td>
                  <td>{citizen.language.toUpperCase()}</td>
                  <td>{new Date(citizen.created_at).toLocaleDateString()}</td>
                  <td><StatusBadge status={citizen.account_status} /></td>
                  <td>
                    <div className="flex gap-2">
                      <Button size="sm" variant="secondary" onClick={() => setSelected(citizen)}>
                        {t('viewDetails')}
                      </Button>
                      {canManage ? (
                        <>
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
                        </>
                      ) : null}
                    </div>
                  </td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        </Card>
      ) : <EmptyState />}

      {selected ? (
        <CitizenDetailsModal citizen={selected} onClose={() => setSelected(null)} />
      ) : null}
    </div>
  );
}

function CitizenDetailsModal({ citizen, onClose }: { citizen: AdminCitizen; onClose(): void }) {
  const { t } = useTranslation();
  const name = citizenDisplayName(citizen);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <div className="modal-overlay" role="dialog" aria-modal="true" aria-label={t('citizenDetails')} onClick={onClose}>
      <Card className="modal-card citizen-details-card" onClick={(event) => event.stopPropagation()}>
        <div className="modal-head">
          <div>
            <p className="eyebrow">{t('citizens')}</p>
            <h2 style={{ margin: 0, fontSize: 20, color: '#16306d' }}>{t('citizenDetails')}</h2>
          </div>
          <button type="button" className="modal-close" onClick={onClose} aria-label={t('close')}>
            <X size={18} />
          </button>
        </div>

        <div className="citizen-profile-header">
          <CitizenAvatar citizen={citizen} size={88} />
          <div className="citizen-profile-heading">
            <h3 className="citizen-profile-name">{name}</h3>
            <div className="citizen-profile-badges">
              <StatusBadge status={citizen.account_status} />
              <span className={`status-pill ${citizen.profile_completed ? 'status-active' : 'status-draft'}`}>
                {citizen.profile_completed ? t('profileCompleted') : t('profileIncomplete')}
              </span>
            </div>
            <p className="citizen-profile-id">{t('userId')}: <span>{citizen.id}</span></p>
          </div>
        </div>

        <div className="citizen-details-grid">
          <DetailField label={t('name')} value={citizen.full_name} />
          <DetailField label={t('emailAddress')} value={citizen.email} />
          <DetailField label={t('phone')} value={citizen.phone} />
          <DetailField label={t('province')} value={citizen.province} />
          <DetailField label={t('district')} value={citizen.district} />
          <DetailField label={t('sector')} value={citizen.sector} />
          <DetailField label={t('language')} value={citizen.language.toUpperCase()} />
          <DetailField label={t('accountStatus')} value={t(citizen.account_status)} />
          <DetailField label={t('createdAt')} value={new Date(citizen.created_at).toLocaleString()} />
          <DetailField label={t('updatedAt')} value={new Date(citizen.updated_at).toLocaleString()} />
        </div>

        <div className="modal-actions">
          <Button variant="secondary" onClick={onClose}>{t('close')}</Button>
        </div>
      </Card>
    </div>
  );
}

function DetailField({ label, value }: { label: string; value: string | null | undefined }) {
  return (
    <div className="citizen-detail-field">
      <span className="field-label">{label}</span>
      <p className="citizen-detail-value">{value && value.trim() ? value : '—'}</p>
    </div>
  );
}
