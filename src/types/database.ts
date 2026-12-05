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
  latitude: number;
  longitude: number;
  active: boolean;
};

type IncidentCategoryRow = {
  key: string;
  label_en: string;
  label_rw: string;
  label_sw: string;
  active: boolean;
  sort_order: number;
  updated_at: string;
};

type ReportRow = {
  id: string;
  reference: string;
  citizen_id: string;
  category: string;
  timing: string;
  description: string;
  latitude: number;
  longitude: number;
  location_label: string | null;
  district: string | null;
  sector: string | null;
  priority: string;
  status: string;
  station_id: string | null;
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
  actor: string;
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
  media_type: string;
  duration_seconds: number | null;
  created_at: string;
};

type AnnouncementRow = {
  id: string;
  title: string;
  body: string;
  category: string;
  priority: string;
  published_at: string;
  pinned: boolean;
  published: boolean;
};

type NotificationRow = {
  id: string;
  user_id: string;
  title: string;
  body: string;
  type: string;
  report_id: string | null;
  read_at: string | null;
  data: Json;
  created_at: string;
};

type RewardPolicyRow = {
  id: number;
  conversion_rate: number | null;
  minimum_redemption: number;
  policy: Json;
  monthly_processing_note: string;
  updated_at: string;
};

type RewardTransactionRow = {
  id: string;
  user_id: string;
  type: string;
  credits: number;
  status: string;
  report_id: string | null;
  description: string;
  amount_rwf: number | null;
  created_at: string;
};

type UserSettingsRow = {
  user_id: string;
  settings: Json;
  updated_at: string;
};

type PushTokenRow = {
  id: string;
  user_id: string;
  token: string;
  platform: string;
  created_at: string;
  updated_at: string;
};

export interface Database {
  public: {
    Tables: {
      profiles: Table<ProfileRow, Partial<ProfileRow> & Pick<ProfileRow, 'id'>>;
      stations: Table<StationRow>;
      incident_categories: Table<IncidentCategoryRow>;
      reports: Table<ReportRow>;
      report_timeline: Table<TimelineRow>;
      report_photos: Table<ReportPhotoRow>;
      announcements: Table<AnnouncementRow>;
      notifications: Table<NotificationRow>;
      reward_policy: Table<RewardPolicyRow>;
      reward_transactions: Table<RewardTransactionRow>;
      user_settings: Table<
        UserSettingsRow,
        Omit<UserSettingsRow, 'updated_at'>,
        Partial<UserSettingsRow>
      >;
      push_tokens: Table<PushTokenRow>;
    };
    Views: Record<string, never>;
    Functions: {
      create_report: {
        Args: {
          p_category: string;
          p_timing: string;
          p_description: string;
          p_latitude: number;
          p_longitude: number;
          p_location_label: string | null;
          p_district: string | null;
          p_sector: string | null;
          p_station_id: string | null;
          p_photos: Json;
        };
        Returns: string;
      };
      request_reward_redemption: {
        Args: { p_credits: number };
        Returns: Json;
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}
