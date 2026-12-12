import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

import { authService } from '@/services/authService';
import { unregisterCurrentDeviceTokenAsync } from '@/services/pushNotifications';
import { getSupabaseClient, isSupabaseConfigured } from '@/services/supabase';
import { removeKey, getJson, setJson, storageKeys } from '@/services/storage';
import type {
  ChangePasswordPayload,
  Citizen,
  Language,
  LoginPayload,
  PasswordResetChallenge,
  RegisterPayload,
  RegistrationChallenge,
  UpdateProfilePayload,
} from '@/types';

interface AuthContextValue {
  user: Citizen | null;
  initializing: boolean;
  isAuthenticated: boolean;
  needsProfile: boolean;
  login: (payload: LoginPayload) => Promise<Citizen>;
  register: (payload: RegisterPayload) => Promise<RegistrationChallenge>;
  resendEmailVerificationCode: (email: string) => Promise<RegistrationChallenge>;
  verifyEmail: (email: string, code: string) => Promise<Citizen>;
  requestPasswordReset: (email: string) => Promise<PasswordResetChallenge>;
  resetPassword: (email: string, code: string, newPassword: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<Citizen | null>;
  updateProfile: (payload: UpdateProfilePayload) => Promise<Citizen>;
  completeProfile: (payload?: UpdateProfilePayload) => Promise<Citizen>;
  changePassword: (payload: ChangePasswordPayload) => Promise<void>;
  setLanguage: (language: Language) => Promise<Citizen>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<Citizen | null>(null);
  const [initializing, setInitializing] = useState(true);

  const persistUser = useCallback(async (nextUser: Citizen) => {
    setUser(nextUser);
    await setJson(storageKeys.authUser, nextUser);
  }, []);

  const clearSession = useCallback(async () => {
    setUser(null);
    await removeKey(storageKeys.authUser);
  }, []);

  useEffect(() => {
    let active = true;
    const bootstrap = async () => {
      try {
        if (!isSupabaseConfigured()) {
          if (active) {
            setUser(null);
          }
          return;
        }

        const client = getSupabaseClient();
        const { data: sessionData, error: sessionError } = await client.auth.getSession();
        if (sessionError) {
          throw sessionError;
        }
        if (!sessionData.session) {
          if (active) {
            setUser(null);
          }
          return;
        }

        const cachedUser = await getJson<Citizen>(storageKeys.authUser);
        if (cachedUser && active) {
          setUser(cachedUser);
        }
        const freshUser = await authService.me();
        if (active) {
          setUser(freshUser);
          await setJson(storageKeys.authUser, freshUser);
        }
      } catch (error) {
        if (active) {
          const cachedUser = await getJson<Citizen>(storageKeys.authUser);
          setUser(cachedUser);
          if (!cachedUser) {
            console.error('Unable to restore the Supabase session:', error);
          }
        }
      } finally {
        if (active) {
          setInitializing(false);
        }
      }
    };
    void bootstrap();
    return () => {
      active = false;
    };
  }, [clearSession]);

  useEffect(() => {
    if (!isSupabaseConfigured()) {
      return;
    }

    const { data } = getSupabaseClient().auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') {
        void clearSession();
      }
    });

    return () => data.subscription.unsubscribe();
  }, [clearSession]);

  const login = useCallback(
    async (payload: LoginPayload) => {
      const signedInUser = await authService.login(payload);
      await persistUser(signedInUser);
      return signedInUser;
    },
    [persistUser],
  );

  const register = useCallback((payload: RegisterPayload) => {
    return authService.register(payload);
  }, []);

  const resendEmailVerificationCode = useCallback((email: string) => {
    return authService.resendEmailVerificationCode(email);
  }, []);

  const verifyEmail = useCallback(async (email: string, code: string) => {
    const verifiedUser = await authService.verifyEmail(email, code);
    await persistUser(verifiedUser);
    return verifiedUser;
  }, [persistUser]);

  const logout = useCallback(async () => {
    // Remove this device's token while the session is still valid so the
    // signed-out device stops receiving the previous account's alerts.
    try {
      await unregisterCurrentDeviceTokenAsync();
    } catch (error) {
      console.warn('Unable to unregister the push token during sign out:', error);
    }
    await authService.logout();
    await clearSession();
  }, [clearSession]);

  const refreshUser = useCallback(async () => {
    if (!isSupabaseConfigured()) {
      await clearSession();
      return null;
    }

    const { data, error } = await getSupabaseClient().auth.getSession();
    if (error) {
      throw error;
    }
    if (!data.session) {
      await clearSession();
      return null;
    }

    const freshUser = await authService.me();
    await persistUser(freshUser);
    return freshUser;
  }, [clearSession, persistUser]);

  const updateProfile = useCallback(
    async (payload: UpdateProfilePayload) => {
      const updated = await authService.updateProfile(payload);
      await persistUser(updated);
      return updated;
    },
    [persistUser],
  );

  const completeProfile = useCallback(
    (payload: UpdateProfilePayload = {}) =>
      updateProfile({
        ...payload,
        profileCompleted: true,
      }),
    [updateProfile],
  );

  const requestPasswordReset = useCallback((email: string) => {
    return authService.requestPasswordReset(email);
  }, []);

  const resetPassword = useCallback(
    (email: string, code: string, newPassword: string) => {
      return authService.resetPassword(email, code, newPassword);
    },
    [],
  );

  const changePassword = useCallback((payload: ChangePasswordPayload) => {
    return authService.changePassword(payload);
  }, []);

  const setLanguage = useCallback(
    (language: Language) => updateProfile({ language }),
    [updateProfile],
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      initializing,
      isAuthenticated: Boolean(user),
      needsProfile: Boolean(user && !user.profileCompleted),
      login,
      register,
      resendEmailVerificationCode,
      verifyEmail,
      requestPasswordReset,
      resetPassword,
      logout,
      refreshUser,
      updateProfile,
      completeProfile,
      changePassword,
      setLanguage,
    }),
    [
      user,
      initializing,
      login,
      register,
      resendEmailVerificationCode,
      verifyEmail,
      requestPasswordReset,
      resetPassword,
      logout,
      refreshUser,
      updateProfile,
      completeProfile,
      changePassword,
      setLanguage,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used inside AuthProvider.');
  }
  return context;
}
