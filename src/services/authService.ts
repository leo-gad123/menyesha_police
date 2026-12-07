import type { User } from '@supabase/supabase-js';

import type {
  ChangePasswordPayload,
  Citizen,
  LoginPayload,
  PasswordResetChallenge,
  RegisterPayload,
  RegistrationChallenge,
  UpdateProfilePayload,
} from '@/types';
import { AppError, normalizeError } from '@/utils/errors';
import { normalizePhoneNumber } from '@/utils/format';

import { uploadAvatar } from './profileService';
import { getSupabaseClient } from './supabase';

async function apiCall<T>(operation: () => Promise<T>): Promise<T> {
  try {
    return await operation();
  } catch (error) {
    throw normalizeError(error);
  }
}

async function getCitizen(user: User): Promise<Citizen> {
  const { data, error } = await getSupabaseClient()
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .single();

  if (error) {
    throw error;
  }

  return {
    id: data.id,
    fullName: data.full_name,
    phone: user.phone ?? data.phone,
    email: user.email ?? data.email,
    province: data.province,
    district: data.district,
    sector: data.sector,
    avatarUri: data.avatar_url,
    emailVerified: Boolean(user.email_confirmed_at),
    profileCompleted: data.profile_completed,
    language: data.language,
    createdAt: data.created_at,
  };
}

export const authService = {
  register(payload: RegisterPayload): Promise<RegistrationChallenge> {
    return apiCall(async () => {
      const email = payload.email.trim().toLowerCase();
      const phone = payload.phone?.trim() ? normalizePhoneNumber(payload.phone) : null;
      const { data, error } = await getSupabaseClient().auth.signUp({
        email,
        password: payload.password,
        options: {
          data: {
            full_name: payload.fullName,
            email,
            phone,
            province: payload.province,
            district: payload.district,
            sector: payload.sector,
          },
        },
      });

      if (error) {
        throw error;
      }
      if (!data.user) {
        throw new AppError('Account creation did not return a user.');
      }

      return {
        email,
        expiresAt: new Date(Date.now() + 10 * 60 * 1000).toISOString(),
      };
    });
  },

  resendEmailVerificationCode(emailInput: string): Promise<RegistrationChallenge> {
    return apiCall(async () => {
      const email = emailInput.trim().toLowerCase();
      const { error } = await getSupabaseClient().auth.resend({ type: 'signup', email });
      if (error) {
        throw error;
      }
      return {
        email,
        expiresAt: new Date(Date.now() + 10 * 60 * 1000).toISOString(),
      };
    });
  },

  verifyEmail(emailInput: string, code: string): Promise<Citizen> {
    return apiCall(async () => {
      const { data, error } = await getSupabaseClient().auth.verifyOtp({
        email: emailInput.trim().toLowerCase(),
        token: code,
        type: 'signup',
      });
      if (error) {
        throw error;
      }
      if (!data.user) {
        throw new AppError('Email verification did not return an account.');
      }
      const user = await getCitizen(data.user);
      if (!data.session) {
        throw new AppError('Email verification succeeded without an active session.');
      }
      return user;
    });
  },

  login(payload: LoginPayload): Promise<Citizen> {
    return apiCall(async () => {
      const identifier = payload.identifier.trim();
      const credentials = identifier.includes('@')
        ? { email: identifier.toLowerCase() }
        : { phone: normalizePhoneNumber(identifier) };
      const { data, error } = await getSupabaseClient().auth.signInWithPassword({
        ...credentials,
        password: payload.password,
      });
      if (error) {
        throw error;
      }
      if (!data.user || !data.session) {
        throw new AppError('Sign-in did not return an active session.');
      }
      const user = await getCitizen(data.user);
      return user;
    });
  },

  requestPasswordReset(emailInput: string): Promise<PasswordResetChallenge> {
    return apiCall(async () => {
      const email = emailInput.trim().toLowerCase();
      const { error } = await getSupabaseClient().auth.resetPasswordForEmail(email);
      if (error) {
        throw error;
      }
      return {
        email,
        expiresAt: new Date(Date.now() + 10 * 60 * 1000).toISOString(),
      };
    });
  },

  resetPassword(emailInput: string, code: string, newPassword: string): Promise<void> {
    return apiCall(async () => {
      const client = getSupabaseClient();
      const { error: verifyError } = await client.auth.verifyOtp({
        email: emailInput.trim().toLowerCase(),
        token: code,
        type: 'recovery',
      });
      if (verifyError) {
        throw verifyError;
      }

      const { error: updateError } = await client.auth.updateUser({ password: newPassword });
      if (updateError) {
        throw updateError;
      }

      const { error: signOutError } = await client.auth.signOut();
      if (signOutError) {
        throw signOutError;
      }
    });
  },

  me(): Promise<Citizen> {
    return apiCall(async () => {
      const { data, error } = await getSupabaseClient().auth.getUser();
      if (error) {
        throw error;
      }
      if (!data.user) {
        throw new AppError('You are not signed in.', { code: 'UNAUTHENTICATED' });
      }
      return getCitizen(data.user);
    });
  },

  updateProfile(payload: UpdateProfilePayload): Promise<Citizen> {
    return apiCall(async () => {
      const client = getSupabaseClient();
      const { data: userData, error: userError } = await client.auth.getUser();
      if (userError) {
        throw userError;
      }
      if (!userData.user) {
        throw new AppError('You are not signed in.', { code: 'UNAUTHENTICATED' });
      }

      let avatarUrl = payload.avatarUri;
      if (avatarUrl && !avatarUrl.startsWith('http://') && !avatarUrl.startsWith('https://')) {
        avatarUrl = await uploadAvatar(avatarUrl, userData.user.id);
      }

      const updates = {
        ...(payload.fullName !== undefined ? { full_name: payload.fullName } : {}),
        ...(payload.email !== undefined ? { email: payload.email } : {}),
        ...(payload.province !== undefined ? { province: payload.province } : {}),
        ...(payload.district !== undefined ? { district: payload.district } : {}),
        ...(payload.sector !== undefined ? { sector: payload.sector } : {}),
        ...(payload.avatarUri !== undefined ? { avatar_url: avatarUrl ?? null } : {}),
        ...(payload.language !== undefined ? { language: payload.language } : {}),
        ...(payload.profileCompleted !== undefined
          ? { profile_completed: payload.profileCompleted }
          : {}),
      };
      const { error } = await client.from('profiles').update(updates).eq('id', userData.user.id);
      if (error) {
        throw error;
      }
      return getCitizen(userData.user);
    });
  },

  changePassword(payload: ChangePasswordPayload): Promise<void> {
    return apiCall(async () => {
      const client = getSupabaseClient();
      const { data, error: userError } = await client.auth.getUser();
      if (userError) {
        throw userError;
      }
      const credentials = data.user?.email
        ? { email: data.user.email }
        : data.user?.phone
          ? { phone: data.user.phone }
          : null;
      if (!credentials) {
        throw new AppError('Your account does not have a sign-in address for password verification.');
      }

      const { error: verifyError } = await client.auth.signInWithPassword({
        ...credentials,
        password: payload.currentPassword,
      });
      if (verifyError) {
        throw verifyError;
      }

      const { error: updateError } = await client.auth.updateUser({
        password: payload.newPassword,
      });
      if (updateError) {
        throw updateError;
      }
    });
  },

  async logout(): Promise<void> {
    const { error } = await getSupabaseClient().auth.signOut();
    if (error) {
      throw normalizeError(error);
    }
  },
};
