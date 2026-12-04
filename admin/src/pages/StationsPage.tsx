import { Pencil, Plus, Trash2 } from 'lucide-react';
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
  deleteJurisdiction,
  loadJurisdictions,
  loadStations,
  saveJurisdiction,
  saveStation,
} from '@/lib/adminService';
import { errorMessage } from '@/lib/errors';
import type { AdminJurisdiction, AdminStation, StationInput } from '@/types';

const emptyStation: StationInput = {
  name: '',
  district: '',
  sector: '',
  address: '',
  phone: '113',
  email: null,
  latitude: -1.9438,
  longitude: 30.0905,
  active: true,
};

export function StationsPage() {
  const { t } = useTranslation();
  const { can } = useAdminAuth();
  const [stations, setStations] = useState<AdminStation[]>([]);
  const [jurisdictions, setJurisdictions] = useState<AdminJurisdiction[]>([]);
  const [form, setForm] = useState<StationInput>(emptyStation);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [district, setDistrict] = useState('');
  const [sector, setSector] = useState('');
  const [jurisdictionStation, setJurisdictionStation] = useState('');
  const [showStationForm, setShowStationForm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [stationRows, jurisdictionRows] = await Promise.all([
        loadStations(),
        loadJurisdictions(),
      ]);
      setStations(stationRows);
      setJurisdictions(jurisdictionRows);
    } catch (reason) {
      setError(errorMessage(reason));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const editStation = (station: AdminStation) => {
    setEditingId(station.id);
    setForm({
      name: station.name,
      district: station.district,
      sector: station.sector,
      address: station.address,
      phone: station.phone,
      email: station.email,
      latitude: station.latitude,
      longitude: station.longitude,
      active: station.active,
    });
    setShowStationForm(true);
  };

  const submitStation = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      await saveStation(
        { ...form, email: form.email?.trim() || null },
        editingId ?? undefined,
      );
      setForm(emptyStation);
      setEditingId(null);
      setShowStationForm(false);
      await load();
    } catch (reason) {
      setError(errorMessage(reason));
    } finally {
      setSaving(false);
    }
  };

  const toggleStation = async (station: AdminStation) => {
    setSaving(true);
    setError('');
    try {
      await saveStation({
        name: station.name,
        district: station.district,
        sector: station.sector,
        address: station.address,
        phone: station.phone,
        email: station.email,
        latitude: station.latitude,
        longitude: station.longitude,
        active: !station.active,
      }, station.id);
      await load();
    } catch (reason) {
      setError(errorMessage(reason));
    } finally {
      setSaving(false);
    }
  };

  const addJurisdiction = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      await saveJurisdiction({
        station_id: jurisdictionStation,
        district: district.trim(),
        sector: sector.trim() || null,
      });
      setDistrict('');
      setSector('');
      await load();
    } catch (reason) {
      setError(errorMessage(reason));
    } finally {
      setSaving(false);
    }
  };

  const removeJurisdiction = async (item: AdminJurisdiction) => {
    if (!window.confirm(`Remove ${item.district}${item.sector ? ` / ${item.sector}` : ''} jurisdiction?`)) return;
    setSaving(true);
    setError('');
    try {
      await deleteJurisdiction(item.id);
      await load();
    } catch (reason) {
      setError(errorMessage(reason));
    } finally {
      setSaving(false);
    }
  };

  const canManage = can('stations.manage');

  return (
    <div>
      <PageHeader
        title={t('stations')}
        description={t('stationsDescription')}
        actions={canManage ? (
          <Button onClick={() => {
            setEditingId(null);
            setForm(emptyStation);
            setShowStationForm((current) => !current);
          }}>
            <Plus size={16} />{t('newStation')}
          </Button>
        ) : null}
      />
      {error ? <PageFeedback error={error} onRetry={() => void load()} /> : null}
      {showStationForm && canManage ? (
        <Card className="mb-5 p-5">
          <h2 className="mb-2 text-sm font-bold text-slate-800">{editingId ? t('edit') : t('newStation')}</h2>
          <form onSubmit={(event) => void submitStation(event)}>
            <div className="form-grid">
              <Field label={t('name')} value={form.name} onChange={(value) => setForm({ ...form, name: value })} required />
              <Field label={t('district')} value={form.district} onChange={(value) => setForm({ ...form, district: value })} required />
              <Field label={t('sector')} value={form.sector} onChange={(value) => setForm({ ...form, sector: value })} required />
              <Field label={t('address')} value={form.address} onChange={(value) => setForm({ ...form, address: value })} required />
              <Field label={t('phone')} value={form.phone} onChange={(value) => setForm({ ...form, phone: value })} required />
              <Field label={t('emailAddress')} value={form.email ?? ''} onChange={(value) => setForm({ ...form, email: value || null })} type="email" />
              <Field label={t('latitude')} value={String(form.latitude)} onChange={(value) => setForm({ ...form, latitude: Number(value) })} type="number" step="any" min="-90" max="90" required />
              <Field label={t('longitude')} value={String(form.longitude)} onChange={(value) => setForm({ ...form, longitude: Number(value) })} type="number" step="any" min="-180" max="180" required />
            </div>
            <div className="inline-actions mt-4 justify-end">
              <Button type="button" variant="secondary" onClick={() => setShowStationForm(false)}>{t('cancel')}</Button>
              <Button type="submit" disabled={saving}>{saving ? t('saving') : t('saveStation')}</Button>
            </div>
          </form>
        </Card>
      ) : null}

      {loading && !stations.length ? <LoadingState /> : stations.length ? (
        <Card className="mb-6">
          <div className="panel-heading"><h2>{t('stations')} ({stations.length})</h2></div>
          <div className="data-table-wrap" style={{ border: 0, borderRadius: 0 }}>
            <table className="data-table">
              <thead><tr><th>{t('name')}</th><th>{t('district')}</th><th>{t('address')}</th><th>{t('phone')}</th><th>{t('status')}</th>{canManage ? <th>{t('actions')}</th> : null}</tr></thead>
              <tbody>
                {stations.map((station) => (
                  <tr key={station.id}>
                    <td><span className="table-primary">{station.name}</span><span className="table-secondary">{station.email ?? ''}</span></td>
                    <td>{station.district} · {station.sector}</td>
                    <td>{station.address}</td>
                    <td>{station.phone}</td>
                    <td><StatusBadge status={station.active ? 'active' : 'inactive'} /></td>
                    {canManage ? (
                      <td><div className="inline-actions">
                        <Button size="sm" variant="secondary" onClick={() => editStation(station)}><Pencil size={14} />{t('edit')}</Button>
                        <Button size="sm" variant={station.active ? 'destructive' : 'default'} disabled={saving} onClick={() => void toggleStation(station)}>
                          {station.active ? t('deactivate') : t('activate')}
                        </Button>
                      </div></td>
                    ) : null}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      ) : <EmptyState />}

      <Card>
        <div className="panel-heading"><h2>{t('jurisdictions')}</h2></div>
        {canManage ? (
          <div className="panel-body">
            <form className="toolbar-group mb-4" onSubmit={(event) => void addJurisdiction(event)}>
              <select className="field-select" aria-label={t('station')} required value={jurisdictionStation} onChange={(event) => setJurisdictionStation(event.target.value)}>
                <option value="">{t('selectStation')}</option>
                {stations.filter((station) => station.active).map((station) => <option key={station.id} value={station.id}>{station.name}</option>)}
              </select>
              <Input placeholder={t('district')} required value={district} onChange={(event) => setDistrict(event.target.value)} />
              <Input placeholder={`${t('sector')} (optional)`} value={sector} onChange={(event) => setSector(event.target.value)} />
              <Button type="submit" disabled={saving || !jurisdictionStation}><Plus size={15} />{t('create')}</Button>
            </form>
            <p className="text-muted mb-3">{t('jurisdictionRoutingNote')}</p>
          </div>
        ) : null}
        {jurisdictions.length ? (
          <div className="data-table-wrap" style={{ border: 0, borderRadius: 0 }}>
            <table className="data-table">
              <thead><tr><th>{t('district')}</th><th>{t('sector')}</th><th>{t('station')}</th>{canManage ? <th>{t('actions')}</th> : null}</tr></thead>
              <tbody>{jurisdictions.map((item) => (
                <tr key={item.id}>
                  <td>{item.district}</td><td>{item.sector ?? t('allSectors')}</td><td>{item.station?.name ?? '—'}</td>
                  {canManage ? <td><Button size="icon" variant="ghost" aria-label={t('removeJurisdiction')} onClick={() => void removeJurisdiction(item)}><Trash2 size={15} /></Button></td> : null}
                </tr>
              ))}</tbody>
            </table>
          </div>
        ) : <EmptyState />}
      </Card>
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
