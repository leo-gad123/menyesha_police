import { useEffect, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';

import { useAdminAuth } from '@/auth/AdminAuthContext';
import { PageHeader } from '@/components/PageHeader';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { uploadAdminAvatar } from '@/lib/adminService';
import { errorMessage } from '@/lib/errors';
import { getSupabaseClient } from '@/lib/supabase';

export function ProfilePage() {
  const { t } = useTranslation();
  const { identity } = useAdminAuth();
  const [fullName, setFullName] = useState('');
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    if (!identity) return;
    const client = getSupabaseClient();
    void client.from('profiles').select('full_name, avatar_url').eq('id', identity.userId).maybeSingle()
      .then(({ data }) => {
        if (data) {
          setFullName(data.full_name ?? '');
          setAvatarUrl((data as { avatar_url?: string | null }).avatar_url ?? null);
        }
      });
  }, [identity]);

  const onSave = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!identity) return;
    setSaving(true); setError(''); setSuccess('');
    try {
      let nextAvatar = avatarUrl;
      if (file) {
        nextAvatar = await uploadAdminAvatar(identity.userId, file);
      }
      const { error: upErr } = await getSupabaseClient()
        .from('profiles')
        .update({ full_name: fullName.trim(), avatar_url: nextAvatar })
        .eq('id', identity.userId);
      if (upErr) throw upErr;
      setAvatarUrl(nextAvatar);
      setFile(null);
      setSuccess(t('saved'));
    } catch (reason) {
      setError(errorMessage(reason));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <PageHeader title={t('myProfile')} description={t('myProfileDescription')} />
      {error ? <p className="form-message form-error" role="alert">{error}</p> : null}
      {success ? <p className="form-message form-success" role="status">{success}</p> : null}
      <Card>
        <div className="panel-body">
          <form onSubmit={(e) => void onSave(e)} className="flex flex-col gap-4 max-w-lg">
            <div className="flex items-center gap-4">
              {avatarUrl ? (
                <img src={avatarUrl} alt="" className="h-20 w-20 rounded-full object-cover border border-slate-200" />
              ) : (
                <div className="h-20 w-20 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-500 text-xl font-bold">
                  {(identity?.email?.[0] ?? 'U').toUpperCase()}
                </div>
              )}
              <div>
                <label className="field-label" htmlFor="avatar-file">{t('changePhoto')}</label>
                <input id="avatar-file" type="file" accept="image/png,image/jpeg,image/webp,image/heic" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
                <p className="text-muted mt-1">{t('changePhotoHint')}</p>
              </div>
            </div>
            <div>
              <label className="field-label" htmlFor="profile-name">{t('name')}</label>
              <Input id="profile-name" value={fullName} onChange={(e) => setFullName(e.target.value)} />
            </div>
            <div>
              <label className="field-label">{t('emailAddress')}</label>
              <Input value={identity?.email ?? ''} disabled />
            </div>
            <div>
              <label className="field-label">{t('role')}</label>
              <Input value={identity ? t(identity.role) : ''} disabled />
            </div>
            <div className="inline-actions justify-end">
              <Button type="submit" disabled={saving}>{saving ? t('saving') : t('save')}</Button>
            </div>
          </form>
        </div>
      </Card>
    </div>
  );
}
