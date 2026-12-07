import { Badge } from '@/components/ui/badge';
import { cn } from '@/components/ui/cn';
import type { ReportStatus } from '@/types';
import { useTranslation } from 'react-i18next';

const statusClass: Record<
  ReportStatus | 'pending' | 'approved' | 'awaiting_payment' | 'processing' | 'paid' | 'failed' | 'active' | 'suspended',
  string
> = {
  submitted: 'bg-sky-50 text-sky-700',
  received: 'bg-teal-50 text-teal-700',
  under_verification: 'bg-amber-50 text-amber-800',
  verified: 'bg-emerald-50 text-emerald-700',
  officer_assigned: 'bg-blue-50 text-blue-700',
  action_in_progress: 'bg-violet-50 text-violet-700',
  resolved: 'bg-green-50 text-green-700',
  rejected: 'bg-red-50 text-red-700',
  pending: 'bg-amber-50 text-amber-800',
  approved: 'bg-emerald-50 text-emerald-700',
  awaiting_payment: 'bg-amber-50 text-amber-800',
  processing: 'bg-blue-50 text-blue-700',
  paid: 'bg-emerald-50 text-emerald-700',
  failed: 'bg-red-50 text-red-700',
  active: 'bg-emerald-50 text-emerald-700',
  suspended: 'bg-red-50 text-red-700',
};

export function StatusBadge({ status }: { status: string }) {
  const { t } = useTranslation();
  const label = status.replaceAll(' ', '_');
  const className = statusClass[status as keyof typeof statusClass] ?? 'bg-slate-100 text-slate-700';
  return <Badge className={cn(className)}>{t(label, { defaultValue: status })}</Badge>;
}
