import { format, formatDistanceToNowStrict, isThisYear, parseISO } from 'date-fns';

export function formatDate(value: string | Date): string {
  const date = typeof value === 'string' ? parseISO(value) : value;
  if (Number.isNaN(date.getTime())) {
    return '—';
  }
  return format(date, isThisYear(date) ? 'd MMM yyyy' : 'd MMM yyyy');
}

export function formatDateTime(value: string | Date): string {
  const date = typeof value === 'string' ? parseISO(value) : value;
  if (Number.isNaN(date.getTime())) {
    return '—';
  }
  return format(date, 'd MMM yyyy · HH:mm');
}

export function formatTime(value: string | Date): string {
  const date = typeof value === 'string' ? parseISO(value) : value;
  if (Number.isNaN(date.getTime())) {
    return '—';
  }
  return format(date, 'HH:mm');
}

export function formatRelative(value: string): string {
  const date = parseISO(value);
  if (Number.isNaN(date.getTime())) {
    return '—';
  }
  return formatDistanceToNowStrict(date, { addSuffix: true });
}

export function formatCredits(value: number): string {
  return new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 }).format(value);
}

export function formatRwf(value: number): string {
  return `RWF ${new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 }).format(value)}`;
}

export function normalizePhoneNumber(value: string): string {
  const digits = value.replace(/[^\d+]/g, '');
  if (digits.startsWith('+250')) {
    return digits;
  }
  if (digits.startsWith('250') && digits.length >= 12) {
    return `+${digits}`;
  }
  if (digits.startsWith('0')) {
    return `+250${digits.slice(1)}`;
  }
  return digits;
}

export function maskPhone(value: string): string {
  const normalized = normalizePhoneNumber(value);
  if (normalized.length < 8) {
    return value;
  }
  return `${normalized.slice(0, 6)} ••• ${normalized.slice(-2)}`;
}

export function maskEmail(value: string): string {
  const atIndex = value.lastIndexOf('@');
  if (atIndex <= 0 || atIndex === value.length - 1) {
    return value;
  }
  const localPart = value.slice(0, atIndex);
  const maskedLocalPart =
    localPart.length <= 2
      ? `${localPart[0]}*`
      : `${localPart.slice(0, 2)}${'*'.repeat(Math.min(localPart.length - 2, 6))}`;
  return `${maskedLocalPart}${value.slice(atIndex)}`;
}

export function getInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) {
    return 'M';
  }
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] ?? name;
}

export function truncate(value: string, length = 120): string {
  if (value.length <= length) {
    return value;
  }
  return `${value.slice(0, Math.max(0, length - 1)).trimEnd()}…`;
}
