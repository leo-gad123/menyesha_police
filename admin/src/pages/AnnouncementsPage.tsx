import { Plus } from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent, type InputHTMLAttributes } from 'react';
import { useTranslation } from 'react-i18next';

import { PageFeedback, LoadingState, EmptyState } from '@/components/PageFeedback';
import { PageHeader } from '@/components/PageHeader';
import { StatusBadge } from '@/components/StatusBadge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
  createAnnouncement,
  loadAnnouncements,
  loadStations,
  publishAnnouncement,
} from '@/lib/adminService';
import { errorMessage } from '@/lib/errors';
import type { AdminAnnouncement, AdminStation, AnnouncementInput } from '@/types';

const blank: AnnouncementInput = {
  title: '',
  body: '',
  title_rw: '',
  title_sw: '',
  body_rw: '',
  body_sw: '',
  category: 'security',
  priority: 'info',
  audience: 'citizens',
  target_station_id: null,
  source_language: 'en',
  pinned: false,
};

export function AnnouncementsPage() {
  const { t } = useTranslation();
  const [announcements, setAnnouncements] = useState<AdminAnnouncement[]>([]);
  const [stations, setStations] = useState<AdminStation[]>([]);
  const [form, setForm] = useState<AnnouncementInput>(blank);
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [items, stationRows] = await Promise.all([loadAnnouncements(), loadStations(true)]);
      setAnnouncements(items);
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
    if (form.audience === 'station' && !form.target_station_id) {
      setError('Select a station for a station-specific announcement.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      await createAnnouncement({
        ...form,
        title: form.title.trim(),
        body: form.body.trim(),
        title_rw: form.title_rw?.trim() || null,
        title_sw: form.title_sw?.trim() || null,
        body_rw: form.body_rw?.trim() || null,
        body_sw: form.body_sw?.trim() || null,
        target_station_id: form.audience === 'station' ? form.target_station_id : null,
      });
      setForm(blank);
      setShowForm(false);
      await load();
    } catch (reason) {
      setError(errorMessage(reason));
    } finally {
      setSaving(false);
    }
  };

  const setPublished = async (item: AdminAnnouncement) => {
    setSaving(true);
    setError('');
    try {
      await publishAnnouncement(item.id, !item.published);
      await load();
    } catch (reason) {
      setError(errorMessage(reason));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <PageHeader
        title={t('announcements')}
        description={t('announcementsDescription')}
        actions={<Button onClick={() => setShowForm((current) => !current)}><Plus size={16} />{t('newAnnouncement')}</Button>}
      />
      {error ? <PageFeedback error={error} onRetry={() => void load()} /> : null}
      {showForm ? (
        <Card className="mb-5 p-5">
          <form onSubmit={(event) => void submit(event)}>
            <div className="form-grid">
              <FormField label={`${t('title')} (English)`} value={form.title} onChange={(value) => setForm({ ...form, title: value })} required />
              <FormField label={`${t('title')} (${t('kinyarwanda')})`} value={form.title_rw ?? ''} onChange={(value) => setForm({ ...form, title_rw: value })} />
              <FormField label={`${t('title')} (${t('kiswahili')})`} value={form.title_sw ?? ''} onChange={(value) => setForm({ ...form, title_sw: value })} />
              <div>
                <label className="field-label" htmlFor="announcement-category">{t('category')}</label>
                <select id="announcement-category" className="field-select" value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value as AnnouncementInput['category'] })}>
                  <option value="security">{t('security')}</option><option value="community">{t('community')}</option><option value="advisory">{t('advisory')}</option>
                </select>
              </div>
              <div>
                <label className="field-label" htmlFor="announcement-priority">{t('priority')}</label>
                <select id="announcement-priority" className="field-select" value={form.priority} onChange={(event) => setForm({ ...form, priority: event.target.value as AnnouncementInput['priority'] })}>
                  <option value="info">{t('information')}</option><option value="warning">{t('warning')}</option><option value="critical">{t('critical')}</option>
                </select>
              </div>
              <div>
                <label className="field-label" htmlFor="announcement-audience">{t('audience')}</label>
                <select id="announcement-audience" className="field-select" value={form.audience} onChange={(event) => setForm({ ...form, audience: event.target.value as AnnouncementInput['audience'] })}>
                  <option value="citizens">{t('allCitizens')}</option>
                  <option value="officers">{t('allOfficers')}</option>
                  <option value="all">{t('all')}</option>
                  <option value="station">{t('station')}</option>
                </select>
              </div>
              {form.audience === 'station' ? (
                <div>
                  <label className="field-label" htmlFor="announcement-station">{t('station')}</label>
                  <select id="announcement-station" className="field-select" value={form.target_station_id ?? ''} onChange={(event) => setForm({ ...form, target_station_id: event.target.value || null })} required>
                    <option value="">{t('selectStation')}</option>
                    {stations.map((station) => <option key={station.id} value={station.id}>{station.name}</option>)}
                  </select>
                </div>
              ) : null}
            </div>
            <label className="field-label" htmlFor="announcement-body-en">{t('body')} (English)</label>
            <textarea id="announcement-body-en" className="field-textarea" value={form.body} onChange={(event) => setForm({ ...form, body: event.target.value })} required />
            <div className="form-grid">
              <div><label className="field-label" htmlFor="announcement-body-rw">{t('body')} ({t('kinyarwanda')})</label><textarea id="announcement-body-rw" className="field-textarea" value={form.body_rw ?? ''} onChange={(event) => setForm({ ...form, body_rw: event.target.value })} /></div>
              <div><label className="field-label" htmlFor="announcement-body-sw">{t('body')} ({t('kiswahili')})</label><textarea id="announcement-body-sw" className="field-textarea" value={form.body_sw ?? ''} onChange={(event) => setForm({ ...form, body_sw: event.target.value })} /></div>
            </div>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <label className="flex items-center gap-2 text-xs font-medium text-slate-600">
                <input type="checkbox" checked={form.pinned} onChange={(event) => setForm({ ...form, pinned: event.target.checked })} />
                {t('pinAnnouncement')}
              </label>
              <div className="inline-actions">
                <Button type="button" variant="secondary" onClick={() => setShowForm(false)}>{t('cancel')}</Button>
                <Button type="submit" disabled={saving}>{saving ? t('saving') : t('draft')}</Button>
              </div>
            </div>
            <p className="text-muted mt-3">{t('translationsPreserved')}</p>
          </form>
        </Card>
      ) : null}
      {loading && !announcements.length ? <LoadingState /> : announcements.length ? (
        <Card>
          <div className="data-table-wrap" style={{ border: 0, borderRadius: 0 }}>
            <table className="data-table">
              <thead><tr><th>{t('title')}</th><th>{t('audience')}</th><th>{t('category')}</th><th>{t('status')}</th><th>{t('date')}</th><th>{t('actions')}</th></tr></thead>
              <tbody>{announcements.map((item) => (
                <tr key={item.id}>
                  <td><span className="table-primary">{item.title}</span><span className="table-secondary">{item.body}</span></td>
                  <td>{item.audience === 'station' ? stations.find((station) => station.id === item.target_station_id)?.name ?? t('station') : t(item.audience === 'citizens' ? 'allCitizens' : item.audience === 'officers' ? 'allOfficers' : 'all')}</td>
                  <td>{item.category}</td>
                  <td><StatusBadge status={item.published ? 'active' : 'inactive'} /></td>
                  <td>{new Date(item.published_at).toLocaleDateString()}</td>
                  <td><Button size="sm" variant={item.published ? 'secondary' : 'default'} disabled={saving} onClick={() => void setPublished(item)}>{item.published ? 'Unpublish' : t('publish')}</Button></td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        </Card>
      ) : <EmptyState />}
    </div>
  );
}

function FormField({
  label,
  value,
  onChange,
  ...props
}: {
  label: string;
  value: string;
  onChange(value: string): void;
} & Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'>) {
  return (
    <div>
      <label className="field-label">{label}</label>
      <Input value={value} onChange={(event) => onChange(event.target.value)} {...props} />
    </div>
  );
}
