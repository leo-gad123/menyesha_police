import { getCategoryMeta } from '@/constants/categories';
import type {
  IncidentCategory,
  IncidentTiming,
  ReportPriority,
  RewardPolicy,
} from '@/types';

export function getPriorityForIncident(
  category: IncidentCategory,
  timing: IncidentTiming,
): ReportPriority {
  const basePriority = getCategoryMeta(category).priority;
  if (timing === 'now') {
    if (basePriority === 'minor') {
      return 'important';
    }
    if (basePriority === 'important') {
      return 'high';
    }
  }
  return basePriority;
}

export function getCreditsForPriority(priority: ReportPriority, policy: RewardPolicy): number {
  switch (priority) {
    case 'high':
      return policy.high;
    case 'important':
      return policy.important;
    case 'minor':
    default:
      return policy.minor;
  }
}

export function isReportFinal(status: string): boolean {
  return status === 'resolved' || status === 'rejected';
}

export function getLocationDescription(report: {
  locationLabel?: string | null;
  sector?: string | null;
  district?: string | null;
}): string {
  if (report.locationLabel) {
    return report.locationLabel;
  }
  const parts = [report.sector, report.district].filter(Boolean);
  return parts.length > 0 ? parts.join(', ') : 'Location captured by GPS';
}
