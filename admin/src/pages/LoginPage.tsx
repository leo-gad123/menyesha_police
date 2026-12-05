import { useState, type FormEvent } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

import { useAdminAuth, roleHomePath } from '@/auth/AdminAuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { errorMessage } from '@/lib/errors';
import { isSupabaseConfigured } from '@/lib/supabase';
import badgeUrl from '../../../assets/icon.png';
import policeImageUrl from '../../../assets/images.jpg';

export function LoginPage() {
  const { signIn, requestPasswordReset, identity, initializing, authError } = useAdminAuth();
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [resetMode, setResetMode] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  if (identity) return <Navigate to={roleHomePath(identity.role)} replace />;

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    setMessage('');
    try {
      if (resetMode) {
        await requestPasswordReset(email);
        setMessage(t('resetSent'));
      } else {
        const signedIn = await signIn(email, password);
        navigate(roleHomePath(signedIn.role), { replace: true });
      }
    } catch (reason) {
      setError(errorMessage(reason));
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="login-screen">
      <section
        className="login-brand-panel"
        style={{
          backgroundImage: `linear-gradient(rgba(32, 57, 109, 0.88), rgba(32, 57, 109, 0.94)), url(${policeImageUrl})`,
        }}
      >
        <div className="login-brand-content">
          <img className="brand-mark brand-mark-large" src={badgeUrl} alt={t('nationalPolice')} />
          <p className="eyebrow">{t('nationalPolice')}</p>
          <h1>{t('appTitle')}</h1>
          <p>{t('subtitle')}</p>
          <div className="login-assurance">{t('secureAdministration')}</div>
        </div>
      </section>
      <section className="login-form-panel">
        <form className="login-card" onSubmit={(event) => void submit(event)}>
          <p className="eyebrow">{resetMode ? t('forgotPassword') : t('signIn')}</p>
          <h2>{resetMode ? t('sendReset') : t('appTitle')}</h2>
          <p className="muted-text">
            {resetMode
              ? t('recoveryInstructions')
              : t('authorizedAccountInstructions')}
          </p>
          {!isSupabaseConfigured() ? (
            <p className="form-message form-error" role="alert">{t('notConfigured')}</p>
          ) : null}
          {authError ? <p className="form-message form-error" role="alert">{t(authError)}</p> : null}
          {message ? <p className="form-message form-success" role="status">{message}</p> : null}
          {error ? <p className="form-message form-error" role="alert">{error}</p> : null}
          <label className="field-label" htmlFor="admin-email">{t('email')}</label>
          <Input
            id="admin-email"
            type="email"
            autoComplete="username"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
          {!resetMode ? (
            <>
              <label className="field-label" htmlFor="admin-password">{t('password')}</label>
              <Input
                id="admin-password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
            </>
          ) : null}
          <Button
            type="submit"
            className="login-submit"
            disabled={busy || initializing || !isSupabaseConfigured()}
          >
            {busy ? t('signingIn') : resetMode ? t('sendReset') : t('signIn')}
          </Button>
          <button
            type="button"
            className="text-button"
            onClick={() => {
              setResetMode((current) => !current);
              setError('');
              setMessage('');
            }}
          >
            {resetMode ? t('signIn') : t('forgotPassword')}
          </button>
          <div className="login-footnote">{t('provisionedAccess')}</div>
        </form>
      </section>
    </main>
  );
}
