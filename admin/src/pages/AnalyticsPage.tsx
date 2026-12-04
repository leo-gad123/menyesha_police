import { useCallback, useEffect, useState } from 'react';
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { useTranslation } from 'react-i18next';

import { PageFeedback, LoadingState } from '@/components/PageFeedback';
import { PageHeader } from '@/components/PageHeader';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { loadAnalytics } from '@/lib/adminService';
import { errorMessage } from '@/lib/errors';
import type { AnalyticsSummary } from '@/types';

const colors = ['#20396d', '#0878c9', '#1f8a5b', '#f4d600', '#8958b3', '#e27a36', '#348c8c', '#c34747'];

function dateOffset(days: number) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

export function AnalyticsPage() {
  const { t } = useTranslation();
  const [from, setFrom] = useState(dateOffset(-29));
  const [to, setTo] = useState(dateOffset(0));
  const [summary, setSummary] = useState<AnalyticsSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setSummary(await loadAnalytics(from, to));
    } catch (reason) {
      setError(errorMessage(reason));
    } finally {
      setLoading(false);
    }
  }, [from, to]);

  useEffect(() => { void load(); }, [load]);

  const exportCsv = () => {
    if (!summary) return;
    const records = [
      ['Metric', 'Value'],
      ['From', from],
      ['To', to],
      ['Total reports', String(summary.totalReports)],
      ['Verification rate (%)', String(summary.verificationRate)],
      ['Resolution rate (%)', String(summary.resolutionRate)],
      ['Average resolution hours', String(summary.averageResolutionHours)],
      [],
      ['Date', 'Reports'],
      ...summary.dailyReports.map((item) => [item.day, String(item.reports)]),
      [],
      ['Category', 'Reports'],
      ...summary.categories.map((item) => [item.category, String(item.reports)]),
      [],
      ['Station', 'District', 'Reports', 'Resolved'],
      ...summary.stations.map((item) => [item.station, item.district, String(item.reports), String(item.resolved)]),
    ];
    const csv = records.map((row) => row.map((field) => `"${String(field ?? '').replaceAll('"', '""')}"`).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `menyesha-analytics-${from}-${to}.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  const exportPdf = () => {
    if (!summary) return;
    const pdf = new jsPDF();
    pdf.setTextColor('#20396d');
    pdf.setFontSize(16);
    pdf.text('MENYESHA SYSTEM — Analytics', 14, 18);
    pdf.setFontSize(9);
    pdf.setTextColor('#64748b');
    pdf.text(`Reporting period: ${from} to ${to}`, 14, 25);
    autoTable(pdf, {
      startY: 32,
      head: [['Metric', 'Value']],
      body: [
        ['Total reports', String(summary.totalReports)],
        ['Verification rate', `${summary.verificationRate}%`],
        ['Resolution rate', `${summary.resolutionRate}%`],
        ['Average resolution time', `${summary.averageResolutionHours} hours`],
      ],
      theme: 'grid',
      headStyles: { fillColor: [32, 57, 109] },
    });
    autoTable(pdf, {
      head: [['Category', 'Reports']],
      body: summary.categories.map((item) => [t(item.category), String(item.reports)]),
      theme: 'grid',
      headStyles: { fillColor: [32, 57, 109] },
    });
    autoTable(pdf, {
      head: [['Station', 'District', 'Reports', 'Resolved']],
      body: summary.stations.map((item) => [item.station, item.district, String(item.reports), String(item.resolved)]),
      theme: 'grid',
      headStyles: { fillColor: [32, 57, 109] },
    });
    pdf.save(`menyesha-analytics-${from}-${to}.pdf`);
  };

  return (
    <div>
      <PageHeader
        title={t('analytics')}
        description={t('analyticsDescription')}
        actions={<>
          <Button variant="secondary" onClick={exportCsv} disabled={!summary}>{t('exportCsv')}</Button>
          <Button variant="secondary" onClick={exportPdf} disabled={!summary}>{t('exportPdf')}</Button>
        </>}
      />
      <div className="toolbar">
        <div className="toolbar-group">
          <label className="text-xs font-semibold text-slate-600">{t('fromDate')} <input className="field-select" type="date" value={from} max={to} onChange={(event) => setFrom(event.target.value)} /></label>
          <label className="text-xs font-semibold text-slate-600">{t('toDate')} <input className="field-select" type="date" value={to} min={from} onChange={(event) => setTo(event.target.value)} /></label>
          <Button size="sm" onClick={() => void load()} disabled={loading}>{t('filter')}</Button>
        </div>
        <span className="text-muted">{from} — {to}</span>
      </div>
      {error ? <PageFeedback error={error} onRetry={() => void load()} /> : null}
      {loading && !summary ? <LoadingState /> : summary ? (
        <>
          <div className="metric-grid">
            <Metric label={t('totalReports')} value={summary.totalReports} />
            <Metric label="Verification rate" value={`${summary.verificationRate}%`} />
            <Metric label="Resolution rate" value={`${summary.resolutionRate}%`} />
            <Metric label="Average resolution time" value={`${summary.averageResolutionHours}h`} />
          </div>
          <div className="dashboard-grid">
            <Card>
              <div className="panel-heading"><h2>{t('reportTrends')}</h2></div>
              <div className="panel-body">
                <div className="chart-area">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={summary.dailyReports} margin={{ left: -18, right: 8 }}>
                      <CartesianGrid stroke="#edf0f4" vertical={false} />
                      <XAxis dataKey="day" tick={{ fontSize: 10 }} tickFormatter={(value: string) => value.slice(5)} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 10 }} />
                      <Tooltip />
                      <Bar dataKey="reports" fill="#0878c9" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </Card>
            <Card>
              <div className="panel-heading"><h2>{t('categoryBreakdown')}</h2></div>
              <div className="panel-body">
                <div className="chart-area">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={summary.categories} dataKey="reports" nameKey="category" outerRadius={95} label={(entry) => t(String(entry.payload?.category ?? ''))}>
                        {summary.categories.map((entry, index) => <Cell key={entry.category} fill={colors[index % colors.length]} />)}
                      </Pie>
                      <Tooltip formatter={(value, _name, item) => [Number(value ?? 0), t(String(item.payload.category))]} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </Card>
          </div>
          <Card>
            <div className="panel-heading"><h2>{t('stationPerformance')}</h2></div>
            {summary.stations.length ? (
              <div className="data-table-wrap" style={{ border: 0, borderRadius: 0 }}>
                <table className="data-table">
                  <thead><tr><th>{t('station')}</th><th>{t('district')}</th><th>{t('totalReports')}</th><th>{t('resolvedReports')}</th><th>{t('resolutionRate')}</th></tr></thead>
                  <tbody>{summary.stations.map((station) => (
                    <tr key={`${station.station}-${station.district}`}>
                      <td>{station.station}</td><td>{station.district}</td><td>{station.reports}</td><td>{station.resolved}</td>
                      <td>{station.reports ? `${Math.round(station.resolved * 100 / station.reports)}%` : '—'}</td>
                    </tr>
                  ))}</tbody>
                </table>
              </div>
            ) : <div className="empty-state">{t('noResults')}</div>}
          </Card>
        </>
      ) : null}
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string | number }) {
  return <Card className="metric-card"><div className="metric-title">{label}</div><strong className="metric-value">{value}</strong></Card>;
}
