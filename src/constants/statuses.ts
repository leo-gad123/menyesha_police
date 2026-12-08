import type { ComponentProps } from 'react';
import type { MaterialCommunityIcons } from '@expo/vector-icons';

import type { ReportStatus } from '@/types';

type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

export interface StatusMeta {
  key: ReportStatus;
  label: string;
  labelRw: string;
  shortLabel: string;
  color: string;
  background: string;
  icon: IconName;
  step: number;
  terminal: boolean;
}

export const STATUS_META: Record<ReportStatus, StatusMeta> = {
  submitted: {
    key: 'submitted',
    label: 'Pending approval',
    labelRw: 'Bitegereje kwemezwa',
    shortLabel: 'Pending',
    color: '#B7791F',
    background: '#FFF3D6',
    icon: 'clock-outline',
    step: 0,
    terminal: false,
  },
  received: {
    key: 'received',
    label: 'Received by police',
    labelRw: 'Byakiriwe na Polisi',
    shortLabel: 'Received',
    color: '#0F766E',
    background: '#E1F6F3',
    icon: 'inbox-arrow-down-outline',
    step: 1,
    terminal: false,
  },
  under_verification: {
    key: 'under_verification',
    label: 'Under verification',
    labelRw: 'Biri kugenzurwa',
    shortLabel: 'Verifying',
    color: '#B7791F',
    background: '#FFF3D6',
    icon: 'file-search-outline',
    step: 2,
    terminal: false,
  },
  verified: {
    key: 'verified',
    label: 'Verified & approved',
    labelRw: 'Byemejwe',
    shortLabel: 'Verified',
    color: '#1F8A5B',
    background: '#E3F5EC',
    icon: 'check-decagram-outline',
    step: 3,
    terminal: false,
  },
  officer_assigned: {
    key: 'officer_assigned',
    label: 'Officer assigned',
    labelRw: 'Umupolisi yashyizweho',
    shortLabel: 'Assigned',
    color: '#0878C9',
    background: '#E4F1FB',
    icon: 'account-tie-outline',
    step: 4,
    terminal: false,
  },
  action_in_progress: {
    key: 'action_in_progress',
    label: 'Action in progress',
    labelRw: 'Ibikorwa biri gukorwa',
    shortLabel: 'In progress',
    color: '#7C3AED',
    background: '#F1EAFE',
    icon: 'progress-clock',
    step: 5,
    terminal: false,
  },
  resolved: {
    key: 'resolved',
    label: 'Resolved',
    labelRw: 'Byakemutse',
    shortLabel: 'Resolved',
    color: '#1F8A5B',
    background: '#E3F5EC',
    icon: 'check-circle-outline',
    step: 6,
    terminal: true,
  },
  rejected: {
    key: 'rejected',
    label: 'Rejected',
    labelRw: 'Byanzwe',
    shortLabel: 'Rejected',
    color: '#C62828',
    background: '#FDEAEA',
    icon: 'close-circle-outline',
    step: 7,
    terminal: true,
  },
};

export const REPORT_PROGRESS_FLOW: ReportStatus[] = [
  'submitted',
  'received',
  'under_verification',
  'verified',
  'officer_assigned',
  'action_in_progress',
  'resolved',
];

export const PENDING_STATUSES: ReportStatus[] = [
  'submitted',
  'received',
  'under_verification',
  'verified',
  'officer_assigned',
  'action_in_progress',
];

export function getStatusMeta(status: ReportStatus): StatusMeta {
  return STATUS_META[status] ?? STATUS_META.submitted;
}

export function getStatusLabel(status: ReportStatus, language: 'en' | 'rw'): string {
  const meta = getStatusMeta(status);
  return language === 'rw' ? meta.labelRw : meta.label;
}

export function isActiveStatus(status: ReportStatus): boolean {
  return !getStatusMeta(status).terminal;
}
