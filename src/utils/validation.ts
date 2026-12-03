import { MIN_DESCRIPTION_LENGTH } from '@/constants/config';

import { normalizePhoneNumber } from './format';

export function isValidRwandanPhone(value: string): boolean {
  const normalized = normalizePhoneNumber(value);
  return /^\+250(7[2389]\d{7})$/.test(normalized);
}

export function isValidEmail(value: string): boolean {
  if (!value.trim()) {
    return true;
  }
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value.trim());
}

export function getPasswordIssues(value: string): string[] {
  const issues: string[] = [];
  if (value.length < 8) {
    issues.push('at least 8 characters');
  }
  if (!/[a-z]/.test(value)) {
    issues.push('a lower case letter');
  }
  if (!/[A-Z]/.test(value)) {
    issues.push('an upper case letter');
  }
  if (!/\d/.test(value)) {
    issues.push('a number');
  }
  return issues;
}

export function isValidPassword(value: string): boolean {
  return getPasswordIssues(value).length === 0;
}

export function isValidFullName(value: string): boolean {
  const trimmed = value.trim();
  return trimmed.length >= 3 && /^[a-zA-Z\u00C0-\u024F' -]+$/.test(trimmed);
}

export function isValidDescription(value: string): boolean {
  return value.trim().length >= MIN_DESCRIPTION_LENGTH;
}

export function getPasswordStrength(value: string): 'weak' | 'fair' | 'strong' {
  const issues = getPasswordIssues(value).length;
  if (value.length >= 12 && issues === 0) {
    return 'strong';
  }
  if (value.length >= 8 && issues <= 1) {
    return 'fair';
  }
  return 'weak';
}
