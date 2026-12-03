import { IS_MOCK_MODE } from '@/constants/config';
import type {
  AuthSession,
  ChangePasswordPayload,
  Citizen,
  LoginPayload,
  PasswordResetChallenge,
  RegisterPayload,
  RegistrationChallenge,
  UpdateProfilePayload,
} from '@/types';
import { normalizeError } from '@/utils/errors';

import { http, unwrap } from './http';
import {
  mockAuthLogin,
  mockAuthMe,
  mockAuthRegister,
  mockAuthRequestPasswordReset,
  mockAuthResetPassword,
  mockAuthResendRegistrationCode,
  mockAuthVerifyPhone,
  mockChangePassword,
  mockUpdateProfile,
} from './mock/mockBackend';

async function apiCall<T>(operation: () => Promise<T>): Promise<T> {
  try {
    return await operation();
  } catch (error) {
    throw normalizeError(error);
  }
}

export const authService = {
  register(payload: RegisterPayload): Promise<RegistrationChallenge> {
    return apiCall(() =>
      IS_MOCK_MODE
        ? mockAuthRegister(payload)
        : unwrap<RegistrationChallenge>(http.post('/auth/register', payload)),
    );
  },

  resendRegistrationCode(verificationId: string): Promise<RegistrationChallenge> {
    return apiCall(() =>
      IS_MOCK_MODE
        ? mockAuthResendRegistrationCode(verificationId)
        : unwrap<RegistrationChallenge>(
            http.post('/auth/register/resend', { verificationId }),
          ),
    );
  },

  verifyPhone(verificationId: string, code: string): Promise<AuthSession> {
    return apiCall(() =>
      IS_MOCK_MODE
        ? mockAuthVerifyPhone(verificationId, code)
        : unwrap<AuthSession>(http.post('/auth/register/verify', { verificationId, code })),
    );
  },

  login(payload: LoginPayload): Promise<AuthSession> {
    return apiCall(() =>
      IS_MOCK_MODE ? mockAuthLogin(payload) : unwrap<AuthSession>(http.post('/auth/login', payload)),
    );
  },

  requestPasswordReset(phone: string): Promise<PasswordResetChallenge> {
    return apiCall(() =>
      IS_MOCK_MODE
        ? mockAuthRequestPasswordReset(phone)
        : unwrap<PasswordResetChallenge>(http.post('/auth/password/forgot', { phone })),
    );
  },

  resetPassword(resetId: string, code: string, newPassword: string): Promise<void> {
    return apiCall(() =>
      IS_MOCK_MODE
        ? mockAuthResetPassword(resetId, code, newPassword)
        : unwrap<void>(http.post('/auth/password/reset', { resetId, code, newPassword })),
    );
  },

  me(): Promise<Citizen> {
    return apiCall(() => (IS_MOCK_MODE ? mockAuthMe() : unwrap<Citizen>(http.get('/auth/me'))));
  },

  updateProfile(payload: UpdateProfilePayload): Promise<Citizen> {
    return apiCall(() =>
      IS_MOCK_MODE
        ? mockUpdateProfile(payload)
        : unwrap<Citizen>(http.patch('/auth/me', payload)),
    );
  },

  changePassword(payload: ChangePasswordPayload): Promise<void> {
    return apiCall(() =>
      IS_MOCK_MODE
        ? mockChangePassword(payload)
        : unwrap<void>(http.post('/auth/password/change', payload)),
    );
  },

  async logout(): Promise<void> {
    if (IS_MOCK_MODE) {
      return;
    }
    try {
      await http.post('/auth/logout');
    } catch {
      // Local token removal is the source of truth for signing out.
    }
  },
};
