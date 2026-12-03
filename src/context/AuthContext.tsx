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
import { removeKey, getJson, setJson, storageKeys } from '@/services/storage';
import { clearTokens, getAccessToken, saveTokens } from '@/services/tokenStorage';
import type {
  AuthSession,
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
  resendRegistrationCode: (verificationId: string) => Promise<RegistrationChallenge>;
  verifyPhone: (verificationId: string, code: string) => Promise<Citizen>;
  requestPasswordReset: (phone: string) => Promise<PasswordResetChallenge>;
  resetPassword: (resetId: string, code: string, newPassword: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<Citizen | null>;
  updateProfile: (payload: UpdateProfilePayload) => Promise<Citizen>;
  completeProfile: (payload?: UpdateProfilePayload) => Promise<Citizen>;
  changePassword: (payload: ChangePasswordPayload) => Promise<void>;
  setLanguage: (language: Language) => Promise<Citizen>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

async function persistSession(session: AuthSession): Promise<void> {
  await saveTokens({
    accessToken: session.token,
    refreshToken: session.refreshToken,
  });
  await setJson(storageKeys.authUser, session.user);
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<Citizen | null>(null);
  const [initializing, setInitializing] = useState(true);

  const persistUser = useCallback(async (nextUser: Citizen) => {
    setUser(nextUser);
    await setJson(storageKeys.authUser, nextUser);
  }, []);

  const clearSession = useCallback(async () => {
    setUser(null);
    await Promise.all([
      clearTokens(),
      removeKey(storageKeys.authUser),
    ]);
  }, []);

  useEffect(() => {
    let active = true;
    const bootstrap = async () => {
      try {
        const token = await getAccessToken();
        if (!token) {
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
      } catch {
        await clearSession();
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

  const login = useCallback(
    async (payload: LoginPayload) => {
      const session = await authService.login(payload);
      await persistSession(session);
      setUser(session.user);
      return session.user;
    },
    [],
  );

  const register = useCallback((payload: RegisterPayload) => {
    return authService.register(payload);
  }, []);

  const resendRegistrationCode = useCallback((verificationId: string) => {
    return authService.resendRegistrationCode(verificationId);
  }, []);

  const verifyPhone = useCallback(async (verificationId: string, code: string) => {
    const session = await authService.verifyPhone(verificationId, code);
    await persistSession(session);
    setUser(session.user);
    return session.user;
  }, []);

  const logout = useCallback(async () => {
    await authService.logout();
    await clearSession();
  }, [clearSession]);

  const refreshUser = useCallback(async () => {
    const token = await getAccessToken();
    if (!token) {
      await clearSession();
      return null;
    }
    try {
      const freshUser = await authService.me();
      await persistUser(freshUser);
      return freshUser;
    } catch (error) {
      await clearSession();
      throw error;
    }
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

  const requestPasswordReset = useCallback((phone: string) => {
    return authService.requestPasswordReset(phone);
  }, []);

  const resetPassword = useCallback(
    (resetId: string, code: string, newPassword: string) => {
      return authService.resetPassword(resetId, code, newPassword);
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
      resendRegistrationCode,
      verifyPhone,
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
      resendRegistrationCode,
      verifyPhone,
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
