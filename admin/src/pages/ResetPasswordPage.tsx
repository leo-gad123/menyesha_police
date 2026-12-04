import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

import { useAdminAuth } from '@/auth/AdminAuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { errorMessage } from '@/lib/errors';

export function ResetPasswordPage() {
  const { updatePassword } = useAdminAuth();
  const { t } = useTranslation();
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await updatePassword(password);
      setMessage(t('passwordUpdated'));
    } catch (reason) {
      setError(errorMessage(reason));
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="login-screen">
      <section className="login-form-panel login-form-panel-full">
        <form className="login-card" onSubmit={(event) => void submit(event)}>
          <p className="eyebrow">{t('changePassword')}</p>
          <h2>{t('updatePassword')}</h2>
          {message ? <p className="form-message form-success">{message}</p> : null}
          {error ? <p className="form-message form-error">{error}</p> : null}
          <label className="field-label" htmlFor="new-password">{t('newPassword')}</label>
          <Input
            id="new-password"
            type="password"
            minLength={8}
            autoComplete="new-password"
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
          <Button type="submit" className="login-submit" disabled={busy}>
            {busy ? t('saving') : t('updatePassword')}
          </Button>
          <Link className="text-button" to="/login">{t('signIn')}</Link>
        </form>
      </section>
    </main>
  );
}
