import 'leaflet/dist/leaflet.css';

import L from 'leaflet';
import { Filter } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { MapContainer, Marker, Popup, TileLayer } from 'react-leaflet';
import { useTranslation } from 'react-i18next';

import { PageFeedback, LoadingState } from '@/components/PageFeedback';
import { PageHeader } from '@/components/PageHeader';
import { StatusBadge } from '@/components/StatusBadge';
import { Card } from '@/components/ui/card';
import { loadReportMapData } from '@/lib/adminService';
import { errorMessage } from '@/lib/errors';
import type { AdminReport, AdminStation, ReportCategory, ReportStatus } from '@/types';

const reportIcon = L.divIcon({
  className: 'report-marker-shell',
  html: '<span class="report-marker"></span>',
  iconSize: [18, 18],
  iconAnchor: [9, 9],
});
const stationIcon = L.divIcon({
  className: 'station-marker-shell',
  html: '<span class="station-marker"></span>',
  iconSize: [22, 22],
  iconAnchor: [11, 11],
});

export function MapPage() {
  const { t } = useTranslation();
  const [reports, setReports] = useState<AdminReport[]>([]);
  const [stations, setStations] = useState<AdminStation[]>([]);
  const [category, setCategory] = useState<ReportCategory | ''>('');
  const [status, setStatus] = useState<ReportStatus | ''>('');
  const [district, setDistrict] = useState('');
  const [stationId, setStationId] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await loadReportMapData();
      setReports(result.reports);
      setStations(result.stations);
    } catch (reason) {
      setError(errorMessage(reason));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const visibleReports = useMemo(() => reports.filter((report) => {
    const date = report.created_at.slice(0, 10);
    return (!category || report.category === category)
      && (!status || report.status === status)
      && (!district || report.district === district)
      && (!stationId || report.station_id === stationId)
      && (!fromDate || date >= fromDate)
      && (!toDate || date <= toDate);
  }), [category, district, fromDate, reports, stationId, status, toDate]);

  return (
    <div>
      <PageHeader
        title={t('map')}
        description={t('mapDescription')}
      />
      {error ? <PageFeedback error={error} onRetry={() => void load()} /> : null}
      <Card className="mb-4 p-4">
        <div className="toolbar-group">
          <Filter size={17} className="text-slate-500" />
          <select className="field-select" aria-label={t('category')} value={category} onChange={(event) => setCategory(event.target.value as ReportCategory | '')}>
            <option value="">{t('allCategories')}</option>
            {['theft', 'robbery', 'road_accident', 'violence', 'suspicious_activity', 'missing_person', 'public_disturbance', 'property_damage', 'other'].map((value) => <option key={value} value={value}>{t(value)}</option>)}
          </select>
          <select className="field-select" aria-label={t('status')} value={status} onChange={(event) => setStatus(event.target.value as ReportStatus | '')}>
            <option value="">{t('allStatuses')}</option>
            {['submitted', 'received', 'under_verification', 'verified', 'officer_assigned', 'action_in_progress', 'resolved', 'rejected'].map((value) => <option key={value} value={value}>{t(value)}</option>)}
          </select>
          <select className="field-select" aria-label={t('district')} value={district} onChange={(event) => setDistrict(event.target.value)}>
            <option value="">{t('allDistricts')}</option>
            {[...new Set(reports.map((report) => report.district).filter((value): value is string => Boolean(value)))].sort().map((value) => <option key={value} value={value}>{value}</option>)}
          </select>
          <select className="field-select" aria-label={t('station')} value={stationId} onChange={(event) => setStationId(event.target.value)}>
            <option value="">{t('allStations')}</option>
            {stations.map((station) => <option key={station.id} value={station.id}>{station.name}</option>)}
          </select>
          <input className="field-select" aria-label={t('fromDate')} type="date" value={fromDate} onChange={(event) => setFromDate(event.target.value)} />
          <input className="field-select" aria-label={t('toDate')} type="date" value={toDate} onChange={(event) => setToDate(event.target.value)} />
          <span className="text-muted">{t('mapCounts', { reportCount: visibleReports.length, stationCount: stations.length })}</span>
        </div>
      </Card>
      {loading && !reports.length ? <LoadingState /> : (
        <div className="map-frame">
          <MapContainer center={[-1.9403, 29.8739]} zoom={7} scrollWheelZoom>
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />
            {stations.map((station) => (
              <Marker key={`station-${station.id}`} position={[station.latitude, station.longitude]} icon={stationIcon}>
                <Popup><strong>{station.name}</strong><br />{station.district} · {station.sector}</Popup>
              </Marker>
            ))}
            {visibleReports.map((report) => (
              <Marker key={report.id} position={[report.latitude, report.longitude]} icon={reportIcon}>
                <Popup>
                  <strong>{report.reference}</strong><br />
                  {t(report.category)} · {report.district ?? '—'}<br />
                  <StatusBadge status={report.status} />
                </Popup>
              </Marker>
            ))}
          </MapContainer>
        </div>
      )}
      <div className="mt-3 flex flex-wrap gap-4 text-xs text-slate-600">
        <span className="inline-flex items-center gap-2"><i className="legend-dot legend-report" />{t('incidentReport')}</span>
        <span className="inline-flex items-center gap-2"><i className="legend-dot legend-station" />{t('policeStation')}</span>
        <span className="text-muted">{t('mapRecordsNote')}</span>
      </div>
    </div>
  );
}
