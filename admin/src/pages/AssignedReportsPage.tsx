import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';

import { useAdminAuth } from '@/auth/AdminAuthContext';
import { EmptyState, LoadingState, PageFeedback } from '@/components/PageFeedback';
import { PageHeader } from '@/components/PageHeader';
import { StatusBadge } from '@/components/StatusBadge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
  deleteAssignedReport,
  loadAssignedReportDetails,
  loadAssignedReports,
  loadStation,
  updateAssignedReport,
  verifyAssignedReport,
} from '@/lib/adminService';
import { errorMessage } from '@/lib/errors';
import type { AdminReport, AdminReportPhoto, AdminStation, AdminTimelineEvent } from '@/types';

type DecisionStatus = 'action_in_progress' | 'resolved';
type VerificationDecision = 'genuine' | 'false' | 'further_investigation';

export function AssignedReportsPage() {
  const { identity } = useAdminAuth();
  const { t } = useTranslation();
  const [reports, setReports] = useState<AdminReport[]>([]);
  const [station, setStation] = useState<AdminStation | null>(null);
  const [selectedId, setSelectedId] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    if (!identity?.officerId) {
      setError(t('officerAccountUnavailable'));
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const rows = await loadAssignedReports(identity.officerId);
      setReports(rows);
      setSelectedId((current) => rows.some((report) => report.id === current) ? current : '');
    } catch (reason) {
      setError(errorMessage(reason));
    } finally {
      setLoading(false);
    }
  }, [identity, t]);

  useEffect(() => { void load(); }, [load]);

  useEffect(() => {
    if (!identity?.stationId) return;
    let mounted = true;
    void loadStation(identity.stationId)
      .then((row) => {
        if (mounted) setStation(row);
      })
      .catch(() => {
        // Station details are supplementary; the assigned reports remain usable.
      });
    return () => { mounted = false; };
  }, [identity?.stationId]);

  return (
    <div>
      <PageHeader title={t('assignedReports')} description={t('assignedReportsDescription')} />
      {error ? <PageFeedback error={error} onRetry={() => void load()} /> : null}
      {station ? (
        <Card className="mb-5 p-5">
          <div className="panel-heading" style={{ padding: 0 }}>
            <h2>{t('yourStation')}</h2>
          </div>
          <div className="form-grid mt-3">
            <div><span className="field-label">{t('station')}</span><p className="table-primary">{station.name}</p></div>
            <div><span className="field-label">{t('district')}</span><p>{station.district}</p></div>
            <div><span className="field-label">{t('sector')}</span><p>{station.sector}</p></div>
            <div><span className="field-label">{t('stationAddress')}</span><p>{station.address}</p></div>
            <div><span className="field-label">{t('stationPhone')}</span><p>{station.phone}</p></div>
            <div><span className="field-label">{t('stationEmail')}</span><p>{station.email ?? '—'}</p></div>
          </div>
        </Card>
      ) : null}
      <p className="text-muted mb-3">{t('assignedTasksNote')}</p>
      <div className="toolbar">
        <Button variant="secondary" size="sm" onClick={() => void load()} disabled={loading}>
          {t('refresh')}
        </Button>
      </div>
      {loading && reports.length === 0 ? <LoadingState /> : reports.length ? (
        <>
          <div className="data-table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>{t('reference')}</th>
                  <th>{t('category')}</th>
                  <th>{t('district')}</th>
                  <th>{t('status')}</th>
                  <th>{t('date')}</th>
                  <th>{t('actions')}</th>
                </tr>
              </thead>
              <tbody>
                {reports.map((report) => (
                  <tr key={report.id}>
                    <td><span className="table-primary">{report.reference}</span></td>
                    <td>{t(report.category)}</td>
                    <td>{[report.district, report.sector].filter(Boolean).join(' · ') || '—'}</td>
                    <td><StatusBadge status={report.status} /></td>
                    <td>{new Date(report.created_at).toLocaleString()}</td>
                    <td>
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => setSelectedId(report.id)}
                      >
                        {t('viewDetails')}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {selectedId ? (
            <AssignedReportDetails
              key={selectedId}
              officerId={identity?.officerId ?? ''}
              reportId={selectedId}
              onUpdated={() => void load()}
            />
          ) : null}
        </>
      ) : !loading ? <EmptyState /> : null}
    </div>
  );
}

function AssignedReportDetails({
  officerId,
  reportId,
  onUpdated,
}: {
  officerId: string;
  reportId: string;
  onUpdated(): void;
}) {
  const { t } = useTranslation();
  const [details, setDetails] = useState<{
    report: AdminReport;
    timeline: AdminTimelineEvent[];
    photos: AdminReportPhoto[];
  } | null>(null);
  const [status, setStatus] = useState<DecisionStatus>('action_in_progress');
  const [message, setMessage] = useState('');
  const [verificationDecision, setVerificationDecision] = useState<VerificationDecision>('genuine');
  const [verificationFindings, setVerificationFindings] = useState('');
  const [evidenceNote, setEvidenceNote] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const loadDetails = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await loadAssignedReportDetails(officerId, reportId);
      setDetails(result);
      setStatus(result.report.status === 'action_in_progress' ? 'resolved' : 'action_in_progress');
    } catch (reason) {
      setError(errorMessage(reason));
    } finally {
      setLoading(false);
    }
  }, [officerId, reportId]);

  useEffect(() => { void loadDetails(); }, [loadDetails]);

  const submitDecision = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!message.trim() || message.trim().length < 3) {
      setError(t('decisionNoteRequired'));
      return;
    }
    setSaving(true);
    setError('');
    setSuccess('');
    try {
      await updateAssignedReport({ reportId, status, message: message.trim() });
      setSuccess(t('decisionSaved'));
      setMessage('');
      await loadDetails();
      onUpdated();
    } catch (reason) {
      setError(errorMessage(reason));
    } finally {
      setSaving(false);
    }
  };

  const submitVerification = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (verificationFindings.trim().length < 10) {
      setError(t('verificationFindingsRequired'));
      return;
    }
    setSaving(true);
    setError('');
    setSuccess('');
    try {
      await verifyAssignedReport({
        reportId,
        decision: verificationDecision,
        findings: verificationFindings.trim(),
        evidenceNote: evidenceNote.trim() || null,
      });
      setSuccess(t('verificationSaved'));
      setVerificationFindings('');
      setEvidenceNote('');
      await loadDetails();
      onUpdated();
    } catch (reason) {
      setError(errorMessage(reason));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!window.confirm(t('confirmDeleteReport'))) return;
    setDeleting(true);
    setError('');
    try {
      await deleteAssignedReport(reportId);
      onUpdated();
    } catch (reason) {
      setError(errorMessage(reason));
    } finally {
      setDeleting(false);
    }
  };

  if (loading) return <LoadingState />;
  if (!details) {
    return error ? <PageFeedback error={error} onRetry={() => void loadDetails()} /> : null;
  }

  const canDecide = details.report.status === 'officer_assigned'
    || details.report.status === 'action_in_progress'
    || details.report.status === 'under_verification';

  return (
    <Card className="mt-5 p-5">
      {error ? <PageFeedback error={error} onRetry={() => void loadDetails()} /> : null}
      {success ? <p className="form-message form-success" role="status">{success}</p> : null}
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold">{details.report.reference}</h2>
          <p className="text-muted">{t(details.report.category)} · {details.report.district ?? '—'} · {details.report.sector ?? '—'}</p>
        </div>
        <StatusBadge status={details.report.status} />
      </div>
      <p className="whitespace-pre-wrap text-sm text-slate-800">{details.report.description}</p>
      <p className="text-muted mt-3">{details.report.location_label ?? t('noCoordinates')}</p>
      {details.photos.length ? (
        <div className="my-4 flex flex-wrap gap-3">
          {details.photos.map((photo) => (
            <a key={photo.id} href={photo.signed_url} target="_blank" rel="noreferrer">
              <img
                src={photo.signed_url}
                alt={`${details.report.reference} ${t('evidence')}`}
                className="h-28 w-28 rounded-lg border border-slate-200 object-cover"
                loading="lazy"
              />
            </a>
          ))}
        </div>
      ) : null}
      <h3 className="mb-2 mt-5 text-sm font-bold">{t('statusHistory')}</h3>
      {details.timeline.length ? (
        <ol className="space-y-3">
          {details.timeline.map((event) => (
            <li key={event.id} className="border-l-2 border-slate-200 pl-3">
              <p className="text-sm font-semibold">{event.title}</p>
              <p className="text-sm text-slate-700">{event.message}</p>
              <time className="text-xs text-slate-500">{new Date(event.created_at).toLocaleString()}</time>
            </li>
          ))}
        </ol>
      ) : <p className="text-muted">{t('noHistory')}</p>}

      {canDecide ? (
        <>
        <form className="mt-6 border-t border-slate-100 pt-4" onSubmit={(event) => void submitVerification(event)}>
          <h3 className="mb-2 text-sm font-bold">{t('reportVerification')}</h3>
          <label className="field-label" htmlFor={`verification-decision-${reportId}`}>{t('verificationDecision')}</label>
          <select
            id={`verification-decision-${reportId}`}
            className="field-select"
            value={verificationDecision}
            onChange={(event) => setVerificationDecision(event.target.value as VerificationDecision)}
          >
            <option value="genuine">{t('genuine')}</option>
            <option value="false">{t('falseReport')}</option>
            <option value="further_investigation">{t('furtherInvestigation')}</option>
          </select>
          <label className="field-label" htmlFor={`verification-findings-${reportId}`}>{t('verificationFindings')}</label>
          <textarea
            id={`verification-findings-${reportId}`}
            className="field-textarea"
            minLength={10}
            maxLength={4000}
            required
            value={verificationFindings}
            onChange={(event) => setVerificationFindings(event.target.value)}
          />
          <label className="field-label" htmlFor={`verification-evidence-${reportId}`}>{t('verificationEvidenceNote')}</label>
          <textarea
            id={`verification-evidence-${reportId}`}
            className="field-textarea"
            maxLength={2000}
            value={evidenceNote}
            onChange={(event) => setEvidenceNote(event.target.value)}
          />
          <p className="text-muted mt-2">{t('financeGrantControlsNote')}</p>
          <Button className="mt-3" type="submit" disabled={saving}>
            {saving ? t('saving') : t('submitVerification')}
          </Button>
        </form>

        <form className="mt-6 border-t border-slate-100 pt-4" onSubmit={(event) => void submitDecision(event)}>
          <h3 className="mb-2 text-sm font-bold">{t('caseDecision')}</h3>
          <label className="field-label" htmlFor={`decision-status-${reportId}`}>{t('status')}</label>
          <select
            id={`decision-status-${reportId}`}
            className="field-select"
            value={status}
            onChange={(event) => setStatus(event.target.value as DecisionStatus)}
          >
            <option value="action_in_progress">{t('action_in_progress')}</option>
            <option value="resolved">{t('resolved')}</option>
          </select>
          <label className="field-label" htmlFor={`decision-note-${reportId}`}>{t('decisionNote')}</label>
          <textarea
            id={`decision-note-${reportId}`}
            className="field-textarea"
            minLength={3}
            maxLength={1000}
            required
            value={message}
            onChange={(event) => setMessage(event.target.value)}
          />
          <Button className="mt-3" type="submit" disabled={saving}>
            {saving ? t('saving') : t('saveDecision')}
          </Button>
        </form>

        <div className="mt-6 border-t border-slate-100 pt-4">
          <h3 className="mb-2 text-sm font-bold text-red-700">{t('dangerZone')}</h3>
          <p className="text-muted mb-3">{t('deleteReportHelp')}</p>
          <Button variant="destructive" disabled={deleting} onClick={() => void handleDelete()}>
            {deleting ? t('deleting') : t('deleteReport')}
          </Button>
        </div>
        </>
      ) : null}
    </Card>
  );
}
