export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

type Table<Row, Insert = Partial<Row>, Update = Partial<Row>> = {
  Row: Row;
  Insert: Insert;
  Update: Update;
  Relationships: [];
};

type ProfileRow = {
  id: string;
  full_name: string;
  phone: string | null;
  email: string | null;
  province: string;
  district: string;
  sector: string;
  avatar_url: string | null;
  profile_completed: boolean;
  language: 'en' | 'rw' | 'sw';
  account_status: 'active' | 'suspended';
  created_at: string;
  updated_at: string;
};

type StationRow = {
  id: string;
  name: string;
  district: string;
  sector: string;
  address: string;
  phone: string;
  email: string | null;
  latitude: number;
  longitude: number;
  active: boolean;
  updated_at: string;
};

type OfficerRow = {
  id: string;
  auth_user_id: string | null;
  full_name: string;
  email: string;
  phone: string | null;
  badge_number: string;
  rank: string;
  station_id: string | null;
  account_status: 'active' | 'suspended';
  created_at: string;
  updated_at: string;
};

type ReportRow = {
  id: string;
  reference: string;
  citizen_id: string;
  category: string;
  timing: 'now' | 'previously';
  description: string;
  latitude: number;
  longitude: number;
  location_label: string | null;
  district: string | null;
  sector: string | null;
  priority: 'minor' | 'important' | 'high';
  status:
    | 'submitted'
    | 'received'
    | 'under_verification'
    | 'verified'
    | 'officer_assigned'
    | 'action_in_progress'
    | 'resolved'
    | 'rejected';
  station_id: string | null;
  officer_id: string | null;
  officer_name: string | null;
  credits_awarded: number | null;
  rejection_reason: string | null;
  created_at: string;
  updated_at: string;
};

type TimelineRow = {
  id: string;
  report_id: string;
  status: string;
  title: string;
  message: string;
  actor: 'citizen' | 'system' | 'police';
  actor_id: string | null;
  created_at: string;
};

type ReportPhotoRow = {
  id: string;
  report_id: string;
  storage_path: string;
  mime_type: string;
  width: number | null;
  height: number | null;
  file_name: string;
  created_at: string;
};

type MembershipRow = {
  user_id: string;
  role: 'super_admin' | 'system_admin' | 'operations_admin' | 'finance_admin';
  active: boolean;
  created_by: string | null;
  created_at: string;
  updated_at: string;
};

type RolePermissionRow = {
  role: MembershipRow['role'];
  permission: string;
  enabled: boolean;
  updated_at: string;
};

type JurisdictionRow = {
  id: string;
  station_id: string;
  district: string;
  sector: string | null;
  created_at: string;
};

type CategoryRow = {
  key: string;
  label_en: string;
  label_rw: string;
  label_sw: string;
  active: boolean;
  sort_order: number;
  updated_at: string;
};

type RewardPolicyRow = {
  id: number;
  conversion_rate: number | null;
  minimum_redemption: number;
  monthly_credit_limit: number | null;
  monthly_budget_rwf: number | null;
  eligibility_criteria: Json;
  supported_payout_methods: ('mtn' | 'airtel')[];
  policy: Json;
  monthly_processing_note: string;
  updated_at: string;
};

type RewardTransactionRow = {
  id: string;
  user_id: string;
  type: 'report_reward' | 'redemption' | 'adjustment' | 'monthly_reward';
  credits: number;
  status: 'pending' | 'credited' | 'redeemed' | 'paid' | 'rejected';
  report_id: string | null;
  description: string;
  amount_rwf: number | null;
  created_at: string;
};

type PayoutRow = {
  id: string;
  transaction_id: string;
  user_id: string;
  amount_rwf: number;
  status: 'pending' | 'approved' | 'awaiting_payment' | 'processing' | 'paid' | 'failed' | 'rejected';
  decision_note: string | null;
  decided_by: string | null;
  requested_at: string;
  decided_at: string | null;
  payout_method: 'mtn' | 'airtel' | null;
  recipient_phone: string | null;
  payment_provider: 'mtn' | 'airtel' | null;
  provider_reference: string | null;
  provider_status: string | null;
  last_checked_at: string | null;
  paid_at: string | null;
};

type RewardGrantRow = {
  id: string;
  transaction_id: string;
  report_id: string;
  citizen_id: string;
  report_reference: string;
  verifying_officer_id: string | null;
  verified_by: string | null;
  credits: number;
  amount_rwf: number | null;
  status: 'pending_finance_approval' | 'approved' | 'rejected';
  created_at: string;
  updated_at: string;
};

type ReportVerificationRow = {
  id: string;
  report_id: string;
  officer_id: string;
  decision: 'genuine' | 'false' | 'further_investigation';
  findings: string;
  evidence_note: string | null;
  actor_id: string;
  created_at: string;
};

type AnnouncementRow = {
  id: string;
  title: string;
  body: string;
  title_rw: string | null;
  title_sw: string | null;
  body_rw: string | null;
  body_sw: string | null;
  category: 'security' | 'community' | 'advisory';
  priority: 'info' | 'warning' | 'critical';
  published_at: string;
  pinned: boolean;
  published: boolean;
  audience: 'citizens' | 'officers' | 'all' | 'station';
  target_station_id: string | null;
  source_language: 'en' | 'rw' | 'sw';
};

type AuditRow = {
  id: number;
  actor_id: string | null;
  action: string;
  entity: string;
  entity_id: string | null;
  before_data: Json | null;
  after_data: Json | null;
  created_at: string;
};

type NotificationRow = {
  id: string;
  user_id: string;
  title: string;
  body: string;
  type: 'report_update' | 'reward' | 'security' | 'system';
  report_id: string | null;
  read_at: string | null;
  data: Json;
  created_at: string;
};

export interface AdminDatabase {
  public: {
    Tables: {
      profiles: Table<ProfileRow>;
      stations: Table<StationRow>;
      officers: Table<OfficerRow>;
      reports: Table<ReportRow>;
      report_timeline: Table<TimelineRow>;
      report_photos: Table<ReportPhotoRow>;
      admin_memberships: Table<MembershipRow>;
      admin_role_permissions: Table<RolePermissionRow>;
      station_jurisdictions: Table<JurisdictionRow>;
      incident_categories: Table<CategoryRow>;
      reward_policy: Table<RewardPolicyRow>;
      reward_transactions: Table<RewardTransactionRow>;
      reward_grants: Table<RewardGrantRow>;
      report_verifications: Table<ReportVerificationRow>;
      payout_requests: Table<PayoutRow>;
      announcements: Table<AnnouncementRow>;
      admin_audit_logs: Table<AuditRow>;
      notifications: Table<NotificationRow>;
    };
    Views: Record<string, never>;
    Functions: {
      admin_can: { Args: { p_permission: string }; Returns: boolean };
      admin_get_my_permissions: {
        Args: Record<string, never>;
        Returns: { permission: string }[];
      };
      admin_review_report: {
        Args: {
          p_report_id: string;
          p_status: ReportRow['status'];
          p_rejection_reason?: string | null;
          p_station_id?: string | null;
          p_officer_id?: string | null;
          p_message?: string | null;
        };
        Returns: string;
      };
      admin_decide_report_reward: {
        Args: { p_transaction_id: string; p_approve: boolean; p_note?: string | null };
        Returns: undefined;
      };
      admin_decide_payout: {
        Args: { p_payout_id: string; p_approve: boolean; p_note?: string | null };
        Returns: undefined;
      };
      request_reward_payout: {
        Args: { p_credits: number; p_method: 'mtn' | 'airtel'; p_phone: string };
        Returns: Json;
      };
      admin_update_role_permission: {
        Args: { p_role: MembershipRow['role']; p_permission: string; p_enabled: boolean };
        Returns: undefined;
      };
      admin_decide_announcement: {
        Args: { p_announcement_id: string; p_publish: boolean };
        Returns: undefined;
      };
      admin_dashboard_summary: {
        Args: Record<string, never>;
        Returns: Json;
      };
      admin_reward_budget_summary: {
        Args: Record<string, never>;
        Returns: Json;
      };
      admin_analytics_summary: {
        Args: { p_from: string; p_to: string };
        Returns: Json;
      };
      officer_update_assigned_report: {
        Args: {
          p_report_id: string;
          p_status: 'action_in_progress' | 'resolved';
          p_message: string;
        };
        Returns: undefined;
      };
      officer_verify_assigned_report: {
        Args: {
          p_report_id: string;
          p_decision: 'genuine' | 'false' | 'further_investigation';
          p_findings: string;
          p_evidence_note?: string | null;
        };
        Returns: string;
      };
      officer_delete_assigned_report: {
        Args: { p_report_id: string };
        Returns: undefined;
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}
