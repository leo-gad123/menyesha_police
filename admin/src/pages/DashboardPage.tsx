import {
  Activity,
  BadgeCheck,
  Building2,
  CircleDollarSign,
  ClipboardList,
  Clock3,
  ShieldAlert,
  Users,
  UserRound,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

import { useAdminAuth } from '@/auth/AdminAuthContext';
import { PageFeedback, LoadingState } from '@/components/PageFeedback';
import { PageHeader } from '@/components/PageHeader';
import { StatusBadge } from '@/components/StatusBadge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { addRealtimeListener, loadAnalytics, loadDashboardSummary, loadRecentReports } from '@/lib/adminService';
import { errorMessage } from '@/lib/errors';
import type { AdminReport, AnalyticsSummary, DashboardSummary } from '@/types';

function Metric({
  label,
  value,
  icon: Icon,
  note,
  accent = false,
}: {
  label: string;
  value: string | number;
  icon: typeof Users;
  note?: string;
  accent?: boolean;
}) {
  return (
    <Card className="metric-card">
      <div className="metric-title">
        <span>{label}</span>
        <span className={`metric-icon ${accent ? 'bg-amber-50 text-amber-700' : ''}`}>
          <Icon size={17} />
        </span>
      </div>
      <strong className="metric-value">{value}</strong>
      {note ? <div className="metric-note">{note}</div> : null}
    </Card>
  );
}

export function DashboardPage() {
  const { t } = useTranslation();
  const { identity, can } = useAdminAuth();
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [recent, setRecent] = useState<AdminReport[]>([]);
  const [analytics, setAnalytics] = useState<AnalyticsSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const isFinance = identity?.role === 'finance_admin';
  const isOperations = identity?.role === 'operations_admin';
  const canViewReports = can('reports.view');
  const canViewFinance = can('finance.view');
  const canViewAnalytics = can('analytics.view');
  const canViewCitizens = can('citizens.view');
  const canViewStations = can('stations.view');
  const canViewOfficers = can('officers.view');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const end = new Date();
      const start = new Date();
      start.setDate(end.getDate() - 13);
      const [nextSummary, nextRecent, nextAnalytics] = await Promise.all([
        loadDashboardSummary(),
        canViewReports ? loadRecentReports() : Promise.resolve([]),
        canViewAnalytics
          ? loadAnalytics(start.toISOString().slice(0, 10), end.toISOString().slice(0, 10))
          : Promise.resolve(null),
      ]);
      setSummary(nextSummary);
      setRecent(nextRecent);
      setAnalytics(nextAnalytics);
    } catch (reason) {
      setError(errorMessage(reason));
    } finally {
      setLoading(false);
    }
  }, [canViewReports, canViewAnalytics]);

  useEffect(() => {
    void load();
    if (!canViewReports) return;
    let cleanup: (() => void) | undefined;
    void addRealtimeListener('reports', () => void load())
      .then((unsubscribe) => {
        cleanup = unsubscribe;
      })
      .catch((reason: unknown) => setError(errorMessage(reason)));
    return () => cleanup?.();
  }, [load, canViewReports]);

  const metrics = summary
    ? [
        ...(canViewReports
          ? [
              { label: t('totalReports'), value: summary.reports, icon: ClipboardList },
              { label: t('pendingReports'), value: summary.pendingReports, icon: Clock3, accent: true },
              { label: t('verifiedReports'), value: summary.verifiedReports, icon: BadgeCheck },
              { label: t('activeCases'), value: summary.activeCases, icon: Activity },
              { label: t('resolvedReports'), value: summary.resolvedReports, icon: ShieldAlert },
            ]
          : []),
        ...(canViewFinance
          ? [
              {
                label: t('credits'),
                value: summary.creditsOutstanding?.toLocaleString() ?? '—',
                icon: CircleDollarSign,
              },
              {
                label: t('pendingPayouts'),
                value: summary.pendingPayouts?.toLocaleString() ?? '—',
                icon: CircleDollarSign,
                accent: true,
              },
            ]
          : []),
        ...(canViewCitizens
          ? [{ label: t('totalCitizens'), value: summary.citizens, icon: Users }]
          : []),
        ...(canViewStations
          ? [{ label: t('totalStations'), value: summary.stations, icon: Building2 }]
          : []),
        ...(canViewOfficers
          ? [{ label: t('totalOfficers'), value: summary.officers, icon: UserRound }]
          : []),
      ]
    : [];
  const hasPendingActions = Boolean(summary && (
    (canViewReports && summary.pendingReports > 0) ||
    (canViewFinance && (summary.pendingPayouts ?? 0) > 0)
  ));

  const title = isFinance
    ? t('financeDashboard')
    : isOperations
      ? t('operationsDashboard')
      : t('administratorDashboard');
  const description = isFinance
    ? t('financeDashboardDescription')
    : isOperations
      ? t('operationsDashboardDescription')
      : t('administratorDashboardDescription');

  return (
    <div>
      <PageHeader
        title={title}
        description={description}
        actions={
          <Button variant="secondary" size="sm" onClick={() => void load()} disabled={loading}>
            {t('refresh')}
          </Button>
        }
      />
      {error ? <PageFeedback error={error} onRetry={() => void load()} /> : null}
      {loading && !summary ? <LoadingState /> : null}
      {summary ? (
        <div className="metric-grid">
          {metrics.map((metric) => <Metric key={metric.label} {...metric} />)}
        </div>
      ) : null}
      {summary ? (
        <Card className="mb-5">
          <div className="panel-heading"><h2>{t('actionRequired')}</h2></div>
          <div className="panel-body flex flex-wrap gap-3">
            {canViewReports && summary.pendingReports > 0 ? (
              <Link className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm font-semibold text-amber-900" to="/reports">
                {t('pendingReports')}: {summary.pendingReports}
              </Link>
            ) : null}
            {canViewFinance && (summary.pendingPayouts ?? 0) > 0 ? (
              <Link className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm font-semibold text-amber-900" to="/finance">
                {t('pendingPayouts')}: {summary.pendingPayouts}
              </Link>
            ) : null}
            {!hasPendingActions ? (
              <p className="text-sm text-slate-600">{t('noPendingActions')}</p>
            ) : null}
          </div>
        </Card>
      ) : null}

      <Card className="mb-5">
        <div className="panel-heading"><h2>{t('quickActions')}</h2></div>
        <div className="panel-body flex flex-wrap gap-3">
          {canViewReports ? (
            <Link className="rounded-md border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-800" to="/reports">
              {t('reviewIncidentQueue')}
            </Link>
          ) : null}
          {canViewFinance ? (
            <>
              <Link className="rounded-md border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-800" to="/finance">
                {t('reviewPayouts')}
              </Link>
              <Link className="rounded-md border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-800" to="/finance">
                {t('reviewRewards')}
              </Link>
            </>
          ) : null}
          {!isFinance && !isOperations && can('admins.manage') ? (
            <Link className="rounded-md border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-800" to="/settings">
              {t('manageAccess')}
            </Link>
          ) : null}
        </div>
      </Card>

      {canViewAnalytics ? (
        <div className="dashboard-grid">
          <Card>
            <div className="panel-heading">
              <h2>{t('reportTrends')}</h2>
              <span className="text-muted">{t('last14Days')}</span>
            </div>
            <div className="panel-body">
              {analytics ? (
                <div className="chart-area">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={analytics.dailyReports} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                      <CartesianGrid stroke="#edf0f4" vertical={false} />
                      <XAxis dataKey="day" tick={{ fill: '#778398', fontSize: 10 }} tickFormatter={(value: string) => value.slice(5)} />
                      <YAxis allowDecimals={false} tick={{ fill: '#778398', fontSize: 10 }} />
                      <Tooltip />
                      <Bar dataKey="reports" name={t('reports')} fill="#0878c9" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="empty-state">{t('analyticsUnavailable')}</div>
              )}
            </div>
          </Card>
          <Card>
            <div className="panel-heading">
              <h2>{t('categoryBreakdown')}</h2>
              <Link to="/analytics" className="text-sm font-semibold text-blue-700">{t('analytics')}</Link>
            </div>
            <div className="panel-body">
              {analytics?.categories.length ? (
                <div className="chart-area chart-area-short">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={analytics.categories.slice(0, 7)}
                      layout="vertical"
                      margin={{ top: 0, right: 15, left: 10, bottom: 0 }}
                    >
                      <CartesianGrid stroke="#edf0f4" horizontal={false} />
                      <XAxis type="number" allowDecimals={false} tick={{ fill: '#778398', fontSize: 10 }} />
                      <YAxis
                        type="category"
                        dataKey="category"
                        width={105}
                        tick={{ fill: '#68758a', fontSize: 10 }}
                        tickFormatter={(value: string) => t(value)}
                      />
                      <Tooltip />
                      <Bar dataKey="reports" name={t('reports')} fill="#20396d" radius={[0, 4, 4, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="empty-state">{t('noResults')}</div>
              )}
            </div>
          </Card>
        </div>
      ) : (
        <Card className="mb-5">
          <div className="panel-heading"><h2>{t('analytics')}</h2></div>
          <div className="panel-body"><p className="text-sm text-slate-600">{t('analyticsUnavailable')}</p></div>
        </Card>
      )}

      {canViewReports ? (
        <Card>
          <div className="panel-heading">
            <h2>{t('recentReports')}</h2>
            <Button asChild variant="ghost" size="sm"><Link to="/reports">{t('reports')}</Link></Button>
          </div>
          {loading && !recent.length ? <LoadingState /> : recent.length ? (
            <div className="data-table-wrap" style={{ border: 0, borderRadius: 0 }}>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>{t('reference')}</th><th>{t('category')}</th><th>{t('district')}</th>
                    <th>{t('station')}</th><th>{t('status')}</th><th>{t('date')}</th>
                  </tr>
                </thead>
                <tbody>
                  {recent.map((report) => (
                    <tr key={report.id}>
                      <td><span className="table-primary">{report.reference}</span></td>
                      <td>{t(report.category)}</td>
                      <td>{report.district ?? '—'}</td>
                      <td>{report.station?.name ?? '—'}</td>
                      <td><StatusBadge status={report.status} /></td>
                      <td>{new Date(report.created_at).toLocaleDateString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : <div className="empty-state">{t('noResults')}</div>}
        </Card>
      ) : null}
    </div>
  );
}
