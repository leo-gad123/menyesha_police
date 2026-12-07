export type Language = 'en' | 'rw' | 'sw';

export type ProvinceName =
  | 'Kigali City'
  | 'Northern Province'
  | 'Southern Province'
  | 'Eastern Province'
  | 'Western Province';

export interface Citizen {
  id: string;
  fullName: string;
  phone: string | null;
  email: string | null;
  province: string;
  district: string;
  sector: string;
  avatarUri?: string | null;
  emailVerified: boolean;
  profileCompleted: boolean;
  language?: Language;
  createdAt: string;
}

export interface RegisterPayload {
  fullName: string;
  phone?: string;
  email: string;
  password: string;
  province: string;
  district: string;
  sector: string;
}

export interface LoginPayload {
  identifier: string;
  password: string;
}

export interface RegistrationChallenge {
  email: string;
  expiresAt: string;
}

export interface PasswordResetChallenge {
  email: string;
  expiresAt: string;
}

export interface UpdateProfilePayload {
  fullName?: string;
  email?: string | null;
  province?: string;
  district?: string;
  sector?: string;
  avatarUri?: string | null;
  language?: Language;
  profileCompleted?: boolean;
}

export interface ChangePasswordPayload {
  currentPassword: string;
  newPassword: string;
}

export type IncidentCategory =
  | 'theft'
  | 'robbery'
  | 'road_accident'
  | 'violence'
  | 'suspicious_activity'
  | 'missing_person'
  | 'public_disturbance'
  | 'property_damage'
  | 'other';

export type IncidentTiming = 'now' | 'previously';

export type ReportPriority = 'minor' | 'important' | 'high';

export type ReportStatus =
  | 'submitted'
  | 'received'
  | 'under_verification'
  | 'verified'
  | 'officer_assigned'
  | 'action_in_progress'
  | 'resolved'
  | 'rejected';

export interface GeoPoint {
  latitude: number;
  longitude: number;
}

export type EvidenceMediaType = 'photo' | 'video';

export interface ReportPhoto {
  id: string;
  uri: string;
  mimeType?: string;
  width?: number;
  height?: number;
  fileName?: string;
  mediaType?: EvidenceMediaType;
  /** Duration in seconds. Only set for video evidence. */
  durationSeconds?: number;
}

export interface ReportTimelineEvent {
  id: string;
  status: ReportStatus;
  title: string;
  message: string;
  at: string;
  actor?: 'citizen' | 'system' | 'police';
}

export interface PoliceStation {
  id: string;
  name: string;
  district: string;
  sector: string;
  address: string;
  phone: string;
  latitude: number;
  longitude: number;
}

export interface Report {
  id: string;
  reference: string;
  citizenId: string;
  category: IncidentCategory;
  timing: IncidentTiming;
  description: string;
  latitude: number;
  longitude: number;
  locationLabel?: string | null;
  district?: string | null;
  sector?: string | null;
  photos: ReportPhoto[];
  priority: ReportPriority;
  status: ReportStatus;
  station?: PoliceStation | null;
  officerName?: string | null;
  creditsAwarded?: number | null;
  rejectionReason?: string | null;
  createdAt: string;
  updatedAt: string;
  timeline: ReportTimelineEvent[];
}

export interface CreateReportInput {
  category: IncidentCategory;
  timing: IncidentTiming;
  description: string;
  latitude: number;
  longitude: number;
  locationLabel?: string;
  district?: string;
  sector?: string;
  photos: ReportPhoto[];
}

export interface ReportDraft {
  input: Partial<CreateReportInput>;
  updatedAt: string;
}

export interface PendingReport {
  localId: string;
  userId: string;
  createdAt: string;
  input: CreateReportInput;
  attempts: number;
  lastError?: string;
}

export interface ReportSummary {
  id: string;
  reference: string;
  category: IncidentCategory;
  status: ReportStatus;
  createdAt: string;
  locationLabel?: string | null;
  district?: string | null;
  sector?: string | null;
  thumbnailUri?: string | null;
}

export interface DashboardStats {
  totalReports: number;
  approvedReports: number;
  pendingReports: number;
  availableCredits: number;
}

export type NotificationType = 'report_update' | 'reward' | 'security' | 'system';

export interface AppNotification {
  id: string;
  userId?: string;
  title: string;
  body: string;
  type: NotificationType;
  reportId?: string | null;
  read: boolean;
  createdAt: string;
  data?: Record<string, string>;
}

export interface Announcement {
  id: string;
  title: string;
  body: string;
  category: 'security' | 'community' | 'advisory';
  priority: 'info' | 'warning' | 'critical';
  publishedAt: string;
  pinned?: boolean;
}

export interface RewardPolicy {
  minor: number;
  important: number;
  high: number;
  duplicate: number;
}

export interface RewardConfig {
  currency: 'RWF';
  creditsPerRwf: number | null;
  conversionRate: number | null;
  minimumRedemption: number;
  policy: RewardPolicy;
  monthlyProcessingNote: string;
  updatedAt: string;
}

export interface RewardWallet {
  totalCreditsEarned: number;
  availableCredits: number;
  pendingCredits: number;
  approvedCredits: number;
  redeemedCredits: number;
  monthlyCredits: number;
  moneyValueRwf: number | null;
  supportedPayoutMethods: PayoutMethod[];
  currency: 'RWF';
  conversionRate: number | null;
  minimumRedemption: number;
  conversionUpdatedAt?: string | null;
  policy: RewardPolicy;
  monthlyProcessingNote: string;
}

export type RewardTransactionType =
  | 'report_reward'
  | 'redemption'
  | 'adjustment'
  | 'monthly_reward';

export type RewardTransactionStatus = 'pending' | 'credited' | 'redeemed' | 'paid' | 'rejected';

export type PayoutMethod = 'mtn' | 'airtel';

export type RewardPayoutStatus =
  | 'pending'
  | 'approved'
  | 'awaiting_payment'
  | 'processing'
  | 'paid'
  | 'failed'
  | 'rejected';

export interface RewardPayout {
  id: string;
  transactionId: string;
  amountRwf: number;
  status: RewardPayoutStatus;
  method: PayoutMethod | null;
  recipientPhone: string | null;
  paymentProvider: PayoutMethod | null;
  providerStatus: string | null;
  requestedAt: string;
  paidAt: string | null;
  decisionNote: string | null;
}

export interface RewardTransaction {
  id: string;
  type: RewardTransactionType;
  credits: number;
  status: RewardTransactionStatus;
  reportId?: string | null;
  reportReference?: string | null;
  description: string;
  amountRwf?: number | null;
  createdAt: string;
}

export interface RewardRedemptionResult {
  transaction: RewardTransaction;
  wallet: RewardWallet;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

export interface AppSettings {
  language: Language;
  notifications: {
    reportUpdates: boolean;
    rewardUpdates: boolean;
    securityAlerts: boolean;
    pushEnabled: boolean;
  };
  privacy: {
    shareStatistics: boolean;
    showPreciseLocationToOfficers: boolean;
    allowProfileDiscovery: boolean;
  };
  onboardingComplete: boolean;
}

export interface UploadProgress {
  loaded: number;
  total: number;
  percentage: number;
}

export interface StationAssignment {
  station: PoliceStation;
  distanceKm: number;
}
