import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { Session } from '@supabase/supabase-js';

import i18n from '@/i18n';
import { getSupabaseClient, isSupabaseConfigured } from '@/lib/supabase';

export type AdminRole =
  | 'super_admin'
  | 'system_admin'
  | 'operations_admin'
  | 'finance_admin'
  | 'police_officer';
export type DashboardLanguage = 'en' | 'rw' | 'sw';

interface AdminIdentity {
  userId: string;
  email: string;
  role: AdminRole;
  permissions: string[];
  language: DashboardLanguage;
  officerId?: string;
  stationId?: string;
}

interface AdminAuthContextValue {
  initializing: boolean;
  identity: AdminIdentity | null;
  session: Session | null;
  authError: string | null;
  signIn(email: string, password: string): Promise<AdminIdentity>;
  signOut(): Promise<void>;
  requestPasswordReset(email: string): Promise<void>;
  updatePassword(password: string): Promise<void>;
  updateLanguage(language: DashboardLanguage): Promise<void>;
  can(permission: string): boolean;
  canAny(permissions: string[]): boolean;
}

/** Landing route for each authenticated role. */
export function roleHomePath(role: AdminRole): string {
  switch (role) {
    case 'police_officer':
      return '/officer/reports';
    case 'finance_admin':
      return '/finance';
    case 'operations_admin':
      return '/reports';
    default:
      return '/';
  }
}

const AdminAuthContext = createContext<AdminAuthContextValue | null>(null);

function isAdminRole(value: unknown): value is AdminRole {
  return (
    value === 'super_admin' ||
    value === 'system_admin' ||
    value === 'operations_admin' ||
    value === 'finance_admin'
  );
}

function isDashboardLanguage(value: unknown): value is DashboardLanguage {
  return value === 'en' || value === 'rw' || value === 'sw';
}

export function AdminAuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [identity, setIdentity] = useState<AdminIdentity | null>(null);
  const [initializing, setInitializing] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);

  const loadIdentity = useCallback(async (nextSession: Session | null): Promise<AdminIdentity | null> => {
    setSession(nextSession);
    setAuthError(null);
    if (!nextSession?.user) {
      setIdentity(null);
      setInitializing(false);
      return null;
    }

    try {
      const client = getSupabaseClient();
      const [membershipResult, permissionsResult, profileResult, officerResult] = await Promise.all([
        client
          .from('admin_memberships')
          .select('role, active')
          .eq('user_id', nextSession.user.id)
          .maybeSingle(),
        client.rpc('admin_get_my_permissions'),
        client
          .from('profiles')
          .select('language')
          .eq('id', nextSession.user.id)
          .maybeSingle(),
        client
          .from('officers')
          .select('id, account_status, station_id')
          .eq('auth_user_id', nextSession.user.id)
          .maybeSingle(),
      ]);
      if (membershipResult.error) throw membershipResult.error;
      if (permissionsResult.error) throw permissionsResult.error;
      if (profileResult.error) throw profileResult.error;
      if (officerResult.error) throw officerResult.error;
      const membership = membershipResult.data;
      const language = isDashboardLanguage(profileResult.data?.language)
        ? profileResult.data.language
        : 'en';
      let nextIdentity: AdminIdentity | null = null;
      if (membership?.active && isAdminRole(membership.role)) {
        nextIdentity = {
          userId: nextSession.user.id,
          email: nextSession.user.email ?? '',
          role: membership.role,
          permissions: permissionsResult.data.map((item) => item.permission),
          language,
        };
      } else if (officerResult.data?.account_status === 'active') {
        nextIdentity = {
          userId: nextSession.user.id,
          email: nextSession.user.email ?? '',
          role: 'police_officer',
          permissions: ['officer.reports.view', 'officer.reports.manage'],
          language,
          officerId: officerResult.data.id,
          stationId: officerResult.data.station_id ?? undefined,
        };
      }
      if (!nextIdentity) {
        setIdentity(null);
        setAuthError('notAuthorized');
        setInitializing(false);
        return null;
      }
      setIdentity(nextIdentity);
      await i18n.changeLanguage(language);
      return nextIdentity;
    } catch (error) {
      setIdentity(null);
      throw error;
    } finally {
      setInitializing(false);
    }
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured()) {
      setInitializing(false);
      return;
    }
    const client = getSupabaseClient();
    const { data } = client.auth.onAuthStateChange((_event, nextSession) => {
      window.setTimeout(() => {
        void loadIdentity(nextSession).catch((error: unknown) => {
          setAuthError(error instanceof Error ? error.message : 'Unable to verify administrator access.');
        });
      }, 0);
    });
    void client.auth
      .getSession()
      .then(({ data: sessionData, error }) => {
        if (error) throw error;
        return loadIdentity(sessionData.session);
      })
      .catch((error: unknown) => {
        setAuthError(error instanceof Error ? error.message : 'Unable to restore the session.');
        setInitializing(false);
      });
    return () => data.subscription.unsubscribe();
  }, [loadIdentity]);

  const signIn = useCallback(
    async (email: string, password: string) => {
      const { data, error } = await getSupabaseClient().auth.signInWithPassword({
        email: email.trim().toLowerCase(),
        password,
      });
      if (error) throw error;
      if (!data.session) throw new Error('Sign in did not return an active session.');
      const loadedIdentity = await loadIdentity(data.session);
      if (!loadedIdentity) {
        await getSupabaseClient().auth.signOut();
        throw new Error('This account is not authorized to access the police or officer dashboard.');
      }
      return loadedIdentity;
    },
    [loadIdentity],
  );

  const signOut = useCallback(async () => {
    const { error } = await getSupabaseClient().auth.signOut();
    if (error) throw error;
  }, []);

  const requestPasswordReset = useCallback(async (email: string) => {
    const { error } = await getSupabaseClient().auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    if (error) throw error;
  }, []);

  const updatePassword = useCallback(async (password: string) => {
    const { error } = await getSupabaseClient().auth.updateUser({ password });
    if (error) throw error;
  }, []);

  const updateLanguage = useCallback(
    async (language: DashboardLanguage) => {
      if (!identity) throw new Error('Administrator session is required.');
      const { error } = await getSupabaseClient()
        .from('profiles')
        .update({ language })
        .eq('id', identity.userId);
      if (error) throw error;
      await i18n.changeLanguage(language);
      setIdentity((current) => (current ? { ...current, language } : current));
    },
    [identity],
  );

  const can = useCallback(
    (permission: string) =>
      identity?.role === 'super_admin' || identity?.permissions.includes(permission) === true,
    [identity],
  );

  const canAny = useCallback(
    (permissions: string[]) =>
      identity?.role === 'super_admin' ||
      permissions.some((permission) => identity?.permissions.includes(permission) === true),
    [identity],
  );

  const value = useMemo(
    () => ({
      initializing,
      identity,
      session,
      authError,
      signIn,
      signOut,
      requestPasswordReset,
      updatePassword,
      updateLanguage,
      can,
      canAny,
    }),
    [
      initializing,
      identity,
      session,
      authError,
      signIn,
      signOut,
      requestPasswordReset,
      updatePassword,
      updateLanguage,
      can,
      canAny,
    ],
  );

  return <AdminAuthContext.Provider value={value}>{children}</AdminAuthContext.Provider>;
}

export function useAdminAuth(): AdminAuthContextValue {
  const value = useContext(AdminAuthContext);
  if (!value) {
    throw new Error('useAdminAuth must be used within AdminAuthProvider.');
  }
  return value;
}
