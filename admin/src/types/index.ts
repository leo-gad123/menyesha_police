import type { AdminDatabase, Json } from './database';

type Rows = AdminDatabase['public']['Tables'];

export type AdminReport = Rows['reports']['Row'] & {
  citizen?: Pick<Rows['profiles']['Row'], 'full_name' | 'email' | 'phone'> | null;
  station?: Pick<Rows['stations']['Row'], 'name' | 'district'> | null;
  officer?: Pick<Rows['officers']['Row'], 'full_name' | 'badge_number'> | null;
};
export type AdminStation = Rows['stations']['Row'];
export type AdminOfficer = Rows['officers']['Row'] & {
  station?: Pick<Rows['stations']['Row'], 'name' | 'district'> | null;
};
export type AdminCitizen = Rows['profiles']['Row'];
export type AdminTimelineEvent = Rows['report_timeline']['Row'];
export type AdminReportPhoto = Rows['report_photos']['Row'] & { signed_url: string };
export type AdminRewardTransaction = Rows['reward_transactions']['Row'] & {
  citizen?: Pick<Rows['profiles']['Row'], 'full_name' | 'email'> | null;
};
export type AdminPayout = Rows['payout_requests']['Row'] & {
  citizen?: Pick<Rows['profiles']['Row'], 'full_name' | 'email' | 'phone'> | null;
  transaction?: Pick<Rows['reward_transactions']['Row'], 'credits' | 'description'> | null;
};
export type AdminRewardGrant = Rows['reward_grants']['Row'] & {
  citizen?: Pick<Rows['profiles']['Row'], 'full_name' | 'email' | 'phone'> | null;
  officer?: Pick<Rows['officers']['Row'], 'full_name' | 'badge_number'> | null;
  verification?: Pick<
    Rows['report_verifications']['Row'],
    'decision' | 'findings' | 'evidence_note' | 'created_at'
  > | null;
  report?: Pick<Rows['reports']['Row'], 'category' | 'description' | 'location_label'> | null;
  evidence_urls?: string[];
};
export type AdminAnnouncement = Rows['announcements']['Row'];
export type AdminAuditLog = Rows['admin_audit_logs']['Row'] & {
  actor_email?: string | null;
};
export type AdminMembership = Rows['admin_memberships']['Row'] & {
  email?: string | null;
};
export type AdminRolePermission = Rows['admin_role_permissions']['Row'];
export type AdminCategory = Rows['incident_categories']['Row'];
export type AdminJurisdiction = Rows['station_jurisdictions']['Row'] & {
  station?: Pick<Rows['stations']['Row'], 'name' | 'district'> | null;
};
export type AdminRole = Rows['admin_memberships']['Row']['role'];
export type ReportStatus = Rows['reports']['Row']['status'];
export type ReportCategory = Rows['reports']['Row']['category'];

export interface DashboardSummary {
  citizens: number;
  stations: number;
  officers: number;
  reports: number;
  pendingReports: number;
  verifiedReports: number;
  activeCases: number;
  resolvedReports: number;
  rejectedReports: number;
  creditsOutstanding: number | null;
  pendingPayouts: number | null;
}

export interface DailyReportCount {
  day: string;
  reports: number;
}

export interface AnalyticsSummary {
  dailyReports: DailyReportCount[];
  categories: { category: string; reports: number }[];
  stations: { station: string; district: string; reports: number; resolved: number }[];
  totalReports: number;
  verificationRate: number;
  resolutionRate: number;
  averageResolutionHours: number;
}

export interface StationInput {
  name: string;
  district: string;
  sector: string;
  address: string;
  phone: string;
  email: string | null;
  latitude: number;
  longitude: number;
  active: boolean;
}

export interface OfficerInput {
  fullName: string;
  email: string;
  phone: string | null;
  badgeNumber: string;
  rank: string;
  stationId: string;
}

export interface AnnouncementInput {
  title: string;
  body: string;
  title_rw: string | null;
  title_sw: string | null;
  body_rw: string | null;
  body_sw: string | null;
  category: 'security' | 'community' | 'advisory';
  priority: 'info' | 'warning' | 'critical';
  audience: 'citizens' | 'officers' | 'all' | 'station';
  target_station_id: string | null;
  source_language: 'en' | 'rw' | 'sw';
  pinned: boolean;
}

export function isJsonRecord(value: Json): value is { [key: string]: Json | undefined } {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
