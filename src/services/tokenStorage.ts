import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const ACCESS_TOKEN_KEY = 'menyesha_access_token';
const REFRESH_TOKEN_KEY = 'menyesha_refresh_token';

function canUseLocalStorage(): boolean {
  return Platform.OS === 'web' && typeof localStorage !== 'undefined';
}

async function getValue(key: string): Promise<string | null> {
  if (canUseLocalStorage()) {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  }
  try {
    return await SecureStore.getItemAsync(key);
  } catch {
    return null;
  }
}

async function setValue(key: string, value: string | null): Promise<void> {
  if (canUseLocalStorage()) {
    try {
      if (value === null) {
        localStorage.removeItem(key);
      } else {
        localStorage.setItem(key, value);
      }
    } catch {
      // Storage may be unavailable in private browsing. Authentication will still work for the session.
    }
    return;
  }

  try {
    if (value === null) {
      await SecureStore.deleteItemAsync(key);
    } else {
      await SecureStore.setItemAsync(key, value);
    }
  } catch {
    // SecureStore is not available (for example on some simulators); the caller will treat the session as ephemeral.
  }
}

export async function getAccessToken(): Promise<string | null> {
  return getValue(ACCESS_TOKEN_KEY);
}

export async function getRefreshToken(): Promise<string | null> {
  return getValue(REFRESH_TOKEN_KEY);
}

export async function saveTokens(tokens: { accessToken: string; refreshToken?: string }): Promise<void> {
  await setValue(ACCESS_TOKEN_KEY, tokens.accessToken);
  if (tokens.refreshToken) {
    await setValue(REFRESH_TOKEN_KEY, tokens.refreshToken);
  }
}

export async function clearTokens(): Promise<void> {
  await setValue(ACCESS_TOKEN_KEY, null);
  await setValue(REFRESH_TOKEN_KEY, null);
}
