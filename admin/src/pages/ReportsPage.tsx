import { Search, X } from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';

import { PageFeedback, LoadingState, EmptyState } from '@/components/PageFeedback';
import { PageHeader } from '@/components/PageHeader';
import { StatusBadge } from '@/components/StatusBadge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  loadOfficers,
  loadReportDetails,
  loadReports,
  loadStations,
  reviewReport,
  type ReportFilters,
} from '@/lib/adminService';
import { errorMessage } from '@/lib/errors';
import type {
  AdminOfficer,
  AdminReport,
  AdminReportPhoto,
  AdminStation,
  AdminTimelineEvent,
  ReportCategory,
  ReportStatus,
} from '@/types';

const statuses: ReportStatus[] = [
  'submitted',
  'received',
  'under_verification',
  'verified',
  'officer_assigned',
  'action_in_progress',
  'resolved',
  'rejected',
];

const approvalStatuses = new Set<ReportStatus>([
  'submitted',
  'received',
  'under_verification',
]);
const categories: ReportCategory[] = [
  'theft',
  'robbery',
  'road_accident',
  'violence',
  'suspicious_activity',
  'missing_person',
  'public_disturbance',
  'property_damage',
  'other',
];

export function ReportsPage() {
  const { t } = useTranslation();
  const [reports, setReports] = useState<AdminReport[]>([]);
  const [stations, setStations] = useState<AdminStation[]>([]);
  const [officers, setOfficers] = useState<AdminOfficer[]>([]);
  const [filters, setFilters] = useState<ReportFilters>({});
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<AdminReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [reportRows, stationRows, officerRows] = await Promise.all([
        loadReports(filters),
        loadStations(true),
        loadOfficers(),
      ]);
      setReports(reportRows);
      setStations(stationRows);
      setOfficers(officerRows.filter((officer) => officer.account_status === 'active'));
    } catch (reason) {
      setError(errorMessage(reason));
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => { void load(); }, [load]);

  const applySearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFilters((current) => ({ ...current, search }));
  };

  return (
    <div>
      <PageHeader
        title={t('reports')}
        description={t('reportsDescription')}
        actions={<Button variant="secondary" onClick={() => void load()} disabled={loading}>{t('refresh')}</Button>}
      />
      <div className="toolbar">
        <form className="toolbar-group" onSubmit={applySearch}>
          <div className="relative min-w-[230px]">
            <Search size={16} className="absolute left-3 top-3 text-slate-400" />
            <Input
              className="pl-9"
              placeholder={`${t('search')} ${t('reference').toLowerCase()}`}
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>
          <Button type="submit" variant="secondary" size="sm">{t('search')}</Button>
        </form>
        <div className="toolbar-group">
          <select
            className="field-select"
            value={filters.status ?? ''}
            aria-label={t('status')}
            onChange={(event) => setFilters((current) => ({ ...current, status: event.target.value as ReportStatus | '' }))}
          >
            <option value="">{t('allStatuses')}</option>
            {statuses.map((status) => <option key={status} value={status}>{t(status)}</option>)}
          </select>
          <select
            className="field-select"
            value={filters.category ?? ''}
            aria-label={t('category')}
            onChange={(event) => setFilters((current) => ({ ...current, category: event.target.value as ReportCategory | '' }))}
          >
            <option value="">{t('allCategories')}</option>
            {categories.map((category) => <option key={category} value={category}>{t(category)}</option>)}
          </select>
          <select
            className="field-select"
            value={filters.district ?? ''}
            aria-label={t('district')}
            onChange={(event) => setFilters((current) => ({ ...current, district: event.target.value }))}
          >
            <option value="">{t('allDistricts')}</option>
            {[...new Set(reports.map((report) => report.district).filter((district): district is string => Boolean(district)))].sort().map((district) => (
              <option key={district} value={district}>{district}</option>
            ))}
          </select>
        </div>
      </div>
      {error ? <PageFeedback error={error} onRetry={() => void load()} /> : null}
      {loading && !reports.length ? <LoadingState /> : reports.length ? (
        <>
          <div className="data-table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>{t('reference')}</th><th>{t('citizen')}</th><th>{t('category')}</th>
                  <th>{t('district')}</th><th>{t('station')}</th><th>{t('status')}</th><th>{t('date')}</th><th>{t('actions')}</th>
                </tr>
              </thead>
              <tbody>
                {reports.map((report) => (
                  <tr key={report.id}>
                    <td><span className="table-primary">{report.reference}</span></td>
                    <td>
                      <span className="table-primary">{report.citizen?.full_name || '—'}</span>
                      <span className="table-secondary">{report.citizen?.email ?? ''}</span>
                    </td>
                    <td>{t(report.category)}</td>
                    <td>{report.district ?? '—'}</td>
                    <td>{report.station?.name ?? '—'}</td>
                    <td><StatusBadge status={report.status} /></td>
                    <td>{new Date(report.created_at).toLocaleString()}</td>
                    <td><Button size="sm" variant="secondary" onClick={() => setSelected(report)}>{t('review')}</Button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-muted mt-3">{t('recentReportsLimit')}</p>
        </>
      ) : <EmptyState />}

      {selected ? (
        <ReportReviewDialog
          report={selected}
          stations={stations}
          officers={officers}
          onClose={() => setSelected(null)}
          onSaved={() => {
            setSelected(null);
            void load();
          }}
        />
      ) : null}
    </div>
  );
}

function ReportReviewDialog({
  report,
  stations,
  officers,
  onClose,
  onSaved,
}: {
  report: AdminReport;
  stations: AdminStation[];
  officers: AdminOfficer[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const { t } = useTranslation();
  const [details, setDetails] = useState<{
    timeline: AdminTimelineEvent[];
    photos: AdminReportPhoto[];
  } | null>(null);
  const [status, setStatus] = useState<ReportStatus>(report.status);
  const [stationId, setStationId] = useState(report.station_id ?? '');
  const [officerId, setOfficerId] = useState(report.officer_id ?? '');
  const [reason, setReason] = useState(report.rejection_reason ?? '');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let mounted = true;
    void loadReportDetails(report.id)
      .then((result) => {
        if (mounted) setDetails(result);
      })
      .catch((reason: unknown) => {
        if (mounted) setError(errorMessage(reason));
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      mounted = false;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [onClose, report.id]);

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (status === 'rejected' && !reason.trim()) {
      setError(t('confirmReject'));
      return;
    }
    if ((status === 'verified' || status === 'officer_assigned' || status === 'action_in_progress') && !stationId) {
      setError(t('selectStation'));
      return;
    }
    if (status === 'officer_assigned' && !officerId) {
      setError(t('assignOfficer'));
      return;
    }
    setSaving(true);
    setError('');
    try {
      await reviewReport({
        reportId: report.id,
        status,
        reason: reason.trim() || null,
        stationId: stationId || null,
        officerId: officerId || null,
        message: message.trim() || null,
      });
      onSaved();
    } catch (reasonError) {
      setError(errorMessage(reasonError));
    } finally {
      setSaving(false);
    }
  };

  const eligibleOfficers = officers.filter((officer) => !stationId || officer.station_id === stationId);
  const canApprove = approvalStatuses.has(report.status);

  return (
    <div className="report-modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="report-modal" role="dialog" aria-modal="true" aria-labelledby="report-dialog-title">
        <div className="panel-heading">
          <div>
            <h2 id="report-dialog-title">{t('review')}: {report.reference}</h2>
            <span className="table-secondary">{new Date(report.created_at).toLocaleString()}</span>
          </div>
          <button type="button" className="modal-close" aria-label={t('cancel')} onClick={onClose}><X /></button>
        </div>
        <div className="panel-body">
          {error ? <p className="form-message form-error" role="alert">{error}</p> : null}
          {loading ? <LoadingState /> : null}
          <div className="form-grid">
            <div>
              <span className="field-label">{t('citizen')}</span>
              <p>{report.citizen?.full_name ?? '—'}<span className="table-secondary">{report.citizen?.email ?? ''}</span></p>
            </div>
            <div>
              <span className="field-label">{t('status')}</span>
              <p><StatusBadge status={report.status} /></p>
            </div>
            <div>
              <span className="field-label">{t('category')}</span>
              <p>{t(report.category)} · {report.priority}</p>
            </div>
            <div>
              <span className="field-label">{t('location')}</span>
              <p>{[report.location_label, report.sector, report.district].filter(Boolean).join(', ') || '—'}</p>
              <small className="text-muted">
                {report.latitude.toFixed(5)}, {report.longitude.toFixed(5)}
              </small>
            </div>
          </div>
          <div>
            <span className="field-label">{t('description')}</span>
            <p className="whitespace-pre-wrap text-sm leading-6 text-slate-700">{report.description}</p>
          </div>
          {details?.photos.length ? (
            <div className="mt-4">
              <span className="field-label">{t('evidence')}</span>
              <div className="flex flex-wrap gap-3">
                {details.photos.map((photo) => (
                  <a key={photo.id} href={photo.signed_url} target="_blank" rel="noreferrer">
                    <img
                      className="h-24 w-24 rounded-md border border-slate-200 object-cover"
                      src={photo.signed_url}
                      alt={photo.file_name}
                    />
                  </a>
                ))}
              </div>
            </div>
          ) : null}
          <div className="mt-4">
            <span className="field-label">{t('statusHistory')}</span>
            {details?.timeline.length ? (
              <ol className="space-y-3 border-l border-slate-200 pl-4">
                {details.timeline.map((event) => (
                  <li key={event.id}>
                    <strong className="text-xs text-slate-800">{event.title}</strong>
                    <p className="mb-1 mt-1 text-xs leading-5 text-slate-600">{event.message}</p>
                    <time className="text-[10px] text-slate-400">{new Date(event.created_at).toLocaleString()}</time>
                  </li>
                ))}
              </ol>
            ) : <p className="text-muted">{t('noHistory')}</p>}
          </div>
          <form onSubmit={(event) => void save(event)}>
            <div className="form-grid">
              <div>
                <label className="field-label" htmlFor="report-status">{t('status')}</label>
                <select id="report-status" className="field-select" value={status} onChange={(event) => setStatus(event.target.value as ReportStatus)}>
                  {statuses.map((value) => <option key={value} value={value}>{t(value)}</option>)}
                </select>
              </div>
              <div>
                <label className="field-label" htmlFor="decision-reason">{t('decisionReason')}</label>
                <Input id="decision-reason" value={reason} onChange={(event) => setReason(event.target.value)} placeholder={t('reasonPlaceholder')} />
              </div>
              <div>
                <label className="field-label" htmlFor="report-station">{t('assignStation')}</label>
                <select
                  id="report-station"
                  className="field-select"
                  value={stationId}
                  onChange={(event) => {
                    setStationId(event.target.value);
                    setOfficerId('');
                  }}
                >
                  <option value="">{t('unassigned')}</option>
                  {stations.map((station) => <option key={station.id} value={station.id}>{station.name} · {station.district}</option>)}
                </select>
              </div>
              <div>
                <label className="field-label" htmlFor="report-officer">{t('assignOfficer')}</label>
                <select id="report-officer" className="field-select" value={officerId} onChange={(event) => setOfficerId(event.target.value)}>
                  <option value="">{t('unassigned')}</option>
                  {eligibleOfficers.map((officer) => <option key={officer.id} value={officer.id}>{officer.full_name} · {officer.badge_number}</option>)}
                </select>
              </div>
            </div>
            <label className="field-label" htmlFor="police-message">{t('citizenMessageLabel')}</label>
            <textarea id="police-message" className="field-textarea" value={message} onChange={(event) => setMessage(event.target.value)} />
            <div className="inline-actions mt-4 justify-end">
              <Button type="button" variant="secondary" onClick={onClose}>{t('cancel')}</Button>
              {canApprove ? (
                <Button
                  type="button"
                  variant="secondary"
                  disabled={saving}
                  onClick={() => {
                    const nextStatus: ReportStatus = officerId ? 'officer_assigned' : 'verified';
                    setStatus(nextStatus);
                    setMessage((current) => current || t('approvalMessageDefault'));
                  }}
                >
                  {t('approveReport')}
                </Button>
              ) : null}
              <Button type="submit" disabled={saving}>{saving ? t('saving') : t('saveDecision')}</Button>
            </div>
          </form>
        </div>
      </section>
    </div>
  );
}
