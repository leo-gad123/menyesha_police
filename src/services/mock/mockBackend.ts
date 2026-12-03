import * as Crypto from 'expo-crypto';

import { POLICE_STATIONS, getStationForDistrict } from '@/constants/stations';
import { getStatusMeta, REPORT_PROGRESS_FLOW } from '@/constants/statuses';
import type {
  Announcement,
  AppNotification,
  AuthSession,
  ChangePasswordPayload,
  Citizen,
  CreateReportInput,
  DashboardStats,
  Language,
  LoginPayload,
  PasswordResetChallenge,
  PoliceStation,
  RegisterPayload,
  RegistrationChallenge,
  Report,
  ReportStatus,
  ReportTimelineEvent,
  RewardConfig,
  RewardRedemptionResult,
  RewardTransaction,
  RewardWallet,
  StationAssignment,
  UpdateProfilePayload,
} from '@/types';
import { AppError } from '@/utils/errors';
import { createLocalId, createOtpCode, createReportReference } from '@/utils/id';
import { distanceInKm } from '@/utils/geo';
import { normalizePhoneNumber } from '@/utils/format';
import { getCreditsForPriority, getPriorityForIncident } from '@/utils/report';

import { getAccessToken } from '../tokenStorage';
import { getJson, setJson, storageKeys } from '../storage';

interface MockUserRecord {
  id: string;
  fullName: string;
  phone: string;
  email?: string | null;
  passwordHash: string;
  salt: string;
  province: string;
  district: string;
  sector: string;
  avatarUri?: string | null;
  phoneVerified: boolean;
  profileCompleted: boolean;
  language: Language;
  createdAt: string;
}

interface MockSessionRecord {
  token: string;
  refreshToken: string;
  userId: string;
  createdAt: string;
}

interface MockPendingRegistration {
  id: string;
  fullName: string;
  phone: string;
  email?: string | null;
  passwordHash: string;
  salt: string;
  province: string;
  district: string;
  sector: string;
  code: string;
  expiresAt: string;
  createdAt: string;
}

interface MockPasswordReset {
  id: string;
  userId: string;
  code: string;
  expiresAt: string;
  createdAt: string;
}

interface MockReportRecord extends Report {
  simulateProgression: boolean;
}

interface MockNotificationRecord extends AppNotification {
  userId: string;
}

interface MockTransactionRecord extends RewardTransaction {
  userId: string;
}

interface MockDb {
  version: number;
  users: MockUserRecord[];
  sessions: MockSessionRecord[];
  pendingRegistrations: MockPendingRegistration[];
  passwordResets: MockPasswordReset[];
  reports: MockReportRecord[];
  notifications: MockNotificationRecord[];
  transactions: MockTransactionRecord[];
  announcements: Announcement[];
  rewardConfig: RewardConfig;
  pushTokens: Record<string, string>;
  seededAt: string;
}

const DB_VERSION = 1;
const DEMO_USER_ID = 'user_demo_0001';
const DEMO_PHONE = '+250788000000';
const DEMO_PASSWORD = 'Menyesha#2026';

let dbCache: MockDb | null = null;
let operationQueue: Promise<unknown> = Promise.resolve();

const DEMO_TRANSITIONS: Array<{
  status: ReportStatus;
  afterMs: number;
  message: string;
}> = [
  { status: 'received', afterMs: 8_000, message: 'Your report was received by the assigned police station.' },
  {
    status: 'under_verification',
    afterMs: 24_000,
    message: 'An authorized officer has started verifying the details of your report.',
  },
  {
    status: 'verified',
    afterMs: 45_000,
    message: 'Your report was verified and approved following police review.',
  },
  {
    status: 'officer_assigned',
    afterMs: 65_000,
    message: 'An officer has been assigned to follow up on your report.',
  },
  {
    status: 'action_in_progress',
    afterMs: 85_000,
    message: 'Police action is now in progress for your report.',
  },
  {
    status: 'resolved',
    afterMs: 110_000,
    message: 'The police response has been completed and the report is resolved.',
  },
];

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function buildLocationLabel(district: string, sector: string): string {
  return `${sector} Sector, ${district} District`;
}

function buildTimelineEvent(
  status: ReportStatus,
  at: string,
  message: string,
  actor: ReportTimelineEvent['actor'] = 'police',
): ReportTimelineEvent {
  return {
    id: createLocalId('event'),
    status,
    title: getStatusMeta(status).label,
    message,
    at,
    actor,
  };
}

function sameMonth(dateValue: string, reference = new Date()): boolean {
  const date = new Date(dateValue);
  return date.getFullYear() === reference.getFullYear() && date.getMonth() === reference.getMonth();
}

function sanitizeUser(record: MockUserRecord): Citizen {
  return {
    id: record.id,
    fullName: record.fullName,
    phone: record.phone,
    email: record.email ?? null,
    province: record.province,
    district: record.district,
    sector: record.sector,
    avatarUri: record.avatarUri ?? null,
    phoneVerified: record.phoneVerified,
    profileCompleted: record.profileCompleted,
    language: record.language,
    createdAt: record.createdAt,
  };
}

async function hashPassword(password: string, salt: string): Promise<string> {
  return Crypto.digestStringAsync(
    Crypto.CryptoDigestAlgorithm.SHA256,
    `${salt}:${password}:menyesha-mock`,
  );
}

async function verifyPassword(password: string, user: MockUserRecord): Promise<boolean> {
  const hash = await hashPassword(password, user.salt);
  return hash === user.passwordHash;
}

function createSession(db: MockDb, userId: string): MockSessionRecord {
  const session: MockSessionRecord = {
    token: `mock_${Crypto.randomUUID()}`,
    refreshToken: `mock_refresh_${Crypto.randomUUID()}`,
    userId,
    createdAt: new Date().toISOString(),
  };
  db.sessions = [session, ...db.sessions].slice(0, 50);
  return session;
}

function createNotification(
  db: MockDb,
  userId: string,
  notification: Omit<AppNotification, 'id' | 'createdAt' | 'read'> & { createdAt?: string },
): void {
  const record: MockNotificationRecord = {
    id: createLocalId('notification'),
    userId,
    title: notification.title,
    body: notification.body,
    type: notification.type,
    reportId: notification.reportId ?? null,
    data: notification.data,
    read: false,
    createdAt: notification.createdAt ?? new Date().toISOString(),
  };
  db.notifications = [record, ...db.notifications].slice(0, 300);
}

function buildWallet(db: MockDb, userId: string): RewardWallet {
  const transactions = db.transactions.filter((transaction) => transaction.userId === userId);
  const totalCreditsEarned = transactions
    .filter((transaction) => transaction.credits > 0 && transaction.status !== 'rejected')
    .reduce((sum, transaction) => sum + transaction.credits, 0);
  const pendingCredits = transactions
    .filter(
      (transaction) =>
        transaction.credits > 0 && transaction.status === 'pending',
    )
    .reduce((sum, transaction) => sum + transaction.credits, 0);
  const redeemedCredits = transactions
    .filter(
      (transaction) =>
        transaction.type === 'redemption' && transaction.status !== 'rejected',
    )
    .reduce((sum, transaction) => sum + Math.abs(transaction.credits), 0);
  const availableCredits = Math.max(
    0,
    transactions.reduce((sum, transaction) => {
      if (transaction.status === 'credited') {
        return sum + transaction.credits;
      }
      if (transaction.type === 'redemption' && transaction.status !== 'rejected') {
        return sum + transaction.credits;
      }
      return sum;
    }, 0),
  );
  const monthlyCredits = transactions
    .filter(
      (transaction) =>
        transaction.credits > 0 &&
        transaction.status === 'credited' &&
        sameMonth(transaction.createdAt),
    )
    .reduce((sum, transaction) => sum + transaction.credits, 0);

  return {
    totalCreditsEarned,
    availableCredits,
    pendingCredits,
    redeemedCredits,
    monthlyCredits,
    currency: 'RWF',
    conversionRate: db.rewardConfig.conversionRate,
    minimumRedemption: db.rewardConfig.minimumRedemption,
    conversionUpdatedAt: db.rewardConfig.updatedAt,
    policy: db.rewardConfig.policy,
    monthlyProcessingNote: db.rewardConfig.monthlyProcessingNote,
  };
}

function getWalletTransactionCount(db: MockDb, userId: string): number {
  return db.transactions.filter((transaction) => transaction.userId === userId).length;
}

function buildStats(db: MockDb, userId: string): DashboardStats {
  const reports = db.reports.filter((report) => report.citizenId === userId);
  const approved = reports.filter((report) =>
    ['verified', 'officer_assigned', 'action_in_progress', 'resolved'].includes(report.status),
  ).length;
  const pending = reports.filter((report) =>
    ['submitted', 'received', 'under_verification'].includes(report.status),
  ).length;
  return {
    totalReports: reports.length,
    approvedReports: approved,
    pendingReports: pending,
    availableCredits: buildWallet(db, userId).availableCredits,
  };
}

function buildReportTimeline(
  baseTime: string,
  statuses: Array<{ status: ReportStatus; offsetMinutes: number; message: string }>,
): ReportTimelineEvent[] {
  const base = new Date(baseTime).getTime();
  return statuses.map((item) =>
    buildTimelineEvent(
      item.status,
      new Date(base + item.offsetMinutes * 60_000).toISOString(),
      item.message,
    ),
  );
}

function applyTransition(
  db: MockDb,
  report: MockReportRecord,
  nextStatus: ReportStatus,
  at: string,
  customMessage?: string,
): void {
  if (report.status === nextStatus) {
    return;
  }

  const statusMeta = getStatusMeta(nextStatus);
  const message =
    customMessage ??
    (nextStatus === 'received'
      ? 'The assigned police station received your report.'
      : nextStatus === 'under_verification'
        ? 'An authorized officer started verifying the details of your report.'
        : nextStatus === 'verified'
          ? 'An authorized officer verified and approved your report.'
          : nextStatus === 'officer_assigned'
            ? 'An officer has been assigned to handle your report.'
            : nextStatus === 'action_in_progress'
              ? 'Police action is now in progress.'
              : nextStatus === 'resolved'
                ? 'The police response has been completed. Your report is resolved.'
                : nextStatus === 'rejected'
                  ? report.rejectionReason ?? 'The report could not be verified.'
                  : 'Your report status was updated.');

  report.status = nextStatus;
  report.updatedAt = at;
  report.timeline = [
    ...report.timeline,
    buildTimelineEvent(nextStatus, at, message),
  ];
  report.developmentMock = true;

  if (nextStatus === 'officer_assigned') {
    report.officerName = 'Insp. A. Mugisha';
  }

  if (nextStatus === 'verified') {
    const credits = getCreditsForPriority(report.priority, db.rewardConfig.policy);
    report.creditsAwarded = credits;
    if (credits > 0) {
      const transaction: MockTransactionRecord = {
        id: createLocalId('txn'),
        userId: report.citizenId,
        type: 'report_reward',
        credits,
        status: 'pending',
        reportId: report.id,
        reportReference: report.reference,
        description: `Credits approved for ${report.reference}`,
        createdAt: at,
      };
      db.transactions = [transaction, ...db.transactions];
      createNotification(db, report.citizenId, {
        title: 'Report verified — credits pending',
        body: `${credits} credits were approved for ${report.reference}. They become available when the case is resolved.`,
        type: 'reward',
        reportId: report.id,
        createdAt: at,
      });
    }
  }

  if (nextStatus === 'resolved') {
    db.transactions = db.transactions.map((transaction) => {
      if (
        transaction.userId === report.citizenId &&
        transaction.reportId === report.id &&
        transaction.type === 'report_reward' &&
        transaction.status === 'pending'
      ) {
        return { ...transaction, status: 'credited' };
      }
      return transaction;
    });
    if (report.creditsAwarded && report.creditsAwarded > 0) {
      createNotification(db, report.citizenId, {
        title: 'Credits added to your wallet',
        body: `${report.creditsAwarded} credits from ${report.reference} are now available.`,
        type: 'reward',
        reportId: report.id,
        createdAt: at,
      });
    }
  }

  if (nextStatus === 'rejected') {
    if (!report.rejectionReason) {
      report.rejectionReason = 'The report could not be verified by the assigned officer.';
    }
    report.creditsAwarded = null;
    db.transactions = db.transactions.map((transaction) =>
      transaction.userId === report.citizenId &&
      transaction.reportId === report.id &&
      transaction.status === 'pending'
        ? { ...transaction, status: 'rejected' }
        : transaction,
    );
  }

  createNotification(db, report.citizenId, {
    title: statusMeta.label,
    body: `${report.reference}: ${message}`,
    type: 'report_update',
    reportId: report.id,
    createdAt: at,
  });
}

function advanceReports(db: MockDb): void {
  const now = Date.now();
  for (const report of db.reports) {
    if (!report.simulateProgression || report.status === 'resolved' || report.status === 'rejected') {
      continue;
    }
    const createdAt = new Date(report.createdAt).getTime();
    if (Number.isNaN(createdAt)) {
      continue;
    }
    for (const transition of DEMO_TRANSITIONS) {
      if (now - createdAt < transition.afterMs) {
        break;
      }
      const currentIndex = REPORT_PROGRESS_FLOW.indexOf(report.status);
      const targetIndex = REPORT_PROGRESS_FLOW.indexOf(transition.status);
      if (targetIndex <= currentIndex) {
        continue;
      }
      applyTransition(
        db,
        report,
        transition.status,
        new Date(createdAt + transition.afterMs).toISOString(),
        transition.message,
      );
    }
  }
}

async function loadDb(): Promise<MockDb> {
  if (dbCache) {
    return dbCache;
  }
  const stored = await getJson<MockDb>(storageKeys.mockDatabase);
  if (stored && stored.version === DB_VERSION && Array.isArray(stored.users) && stored.users.length > 0) {
    dbCache = stored;
    return stored;
  }
  const seeded = await createSeedDatabase();
  dbCache = seeded;
  await setJson(storageKeys.mockDatabase, seeded);
  return seeded;
}

async function persistDb(db: MockDb): Promise<void> {
  await setJson(storageKeys.mockDatabase, db);
}

async function withDb<T>(operation: (db: MockDb) => Promise<T> | T): Promise<T> {
  const run = operationQueue.then(async () => {
    const db = await loadDb();
    advanceReports(db);
    const result = await operation(db);
    await persistDb(db);
    return result;
  });
  operationQueue = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

async function requireUser(db: MockDb): Promise<MockUserRecord> {
  const token = await getAccessToken();
  if (!token) {
    throw new AppError('Your session has expired. Please sign in again.', { status: 401 });
  }
  const session = db.sessions.find((item) => item.token === token);
  if (!session) {
    throw new AppError('Your session has expired. Please sign in again.', { status: 401 });
  }
  const user = db.users.find((item) => item.id === session.userId);
  if (!user) {
    throw new AppError('Your account could not be found.', { status: 401 });
  }
  return user;
}

function findUserByPhone(db: MockDb, phone: string): MockUserRecord | undefined {
  const normalized = normalizePhoneNumber(phone);
  return db.users.find((user) => normalizePhoneNumber(user.phone) === normalized);
}

function findReportForUser(db: MockDb, userId: string, reportId: string): MockReportRecord {
  const report = db.reports.find((item) => item.id === reportId || item.reference === reportId);
  if (!report || report.citizenId !== userId) {
    throw new AppError('Report not found.', { status: 404, code: 'REPORT_NOT_FOUND' });
  }
  return report;
}

export function getMockDemoCredentials(): { phone: string; password: string } {
  return { phone: DEMO_PHONE.replace('+250', '0'), password: DEMO_PASSWORD };
}

export async function mockAuthRegister(payload: RegisterPayload): Promise<RegistrationChallenge> {
  await delay(350);
  return withDb((db) => {
    const phone = normalizePhoneNumber(payload.phone);
    if (findUserByPhone(db, phone)) {
      throw new AppError('An account with this phone number already exists.', {
        status: 409,
        code: 'PHONE_TAKEN',
      });
    }
    if (payload.email) {
      const exists = db.users.some(
        (user) => user.email?.toLowerCase() === payload.email?.trim().toLowerCase(),
      );
      if (exists) {
        throw new AppError('An account with this email already exists.', {
          status: 409,
          code: 'EMAIL_TAKEN',
        });
      }
    }

    const salt = Crypto.randomUUID();
    const code = createOtpCode();
    const now = new Date();
    const registration: MockPendingRegistration = {
      id: `verify_${Crypto.randomUUID()}`,
      fullName: payload.fullName.trim(),
      phone,
      email: payload.email?.trim() || null,
      passwordHash: '',
      salt,
      province: payload.province,
      district: payload.district,
      sector: payload.sector,
      code,
      expiresAt: new Date(now.getTime() + 10 * 60_000).toISOString(),
      createdAt: now.toISOString(),
    };

    return hashPassword(payload.password, salt).then((hash) => {
      registration.passwordHash = hash;
      db.pendingRegistrations = [
        registration,
        ...db.pendingRegistrations.filter((item) => item.phone !== phone),
      ];
      return {
        verificationId: registration.id,
        phone,
        expiresAt: registration.expiresAt,
        devCode: code,
      };
    });
  });
}

export async function mockAuthResendRegistrationCode(
  verificationId: string,
): Promise<RegistrationChallenge> {
  return withDb((db) => {
    const registration = db.pendingRegistrations.find((item) => item.id === verificationId);
    if (!registration) {
      throw new AppError('Verification request not found. Register again.', { status: 404 });
    }
    const code = createOtpCode();
    registration.code = code;
    registration.expiresAt = new Date(Date.now() + 10 * 60_000).toISOString();
    return {
      verificationId: registration.id,
      phone: registration.phone,
      expiresAt: registration.expiresAt,
      devCode: code,
    };
  });
}

export async function mockAuthVerifyPhone(
  verificationId: string,
  code: string,
): Promise<AuthSession> {
  await delay(300);
  return withDb((db) => {
    const registration = db.pendingRegistrations.find((item) => item.id === verificationId);
    if (!registration) {
      throw new AppError('Verification request not found. Register again.', { status: 404 });
    }
    if (new Date(registration.expiresAt).getTime() < Date.now()) {
      throw new AppError('The verification code has expired. Request a new code.', {
        status: 410,
        code: 'CODE_EXPIRED',
      });
    }
    if (registration.code !== code.trim()) {
      throw new AppError('The verification code is incorrect.', {
        status: 400,
        code: 'CODE_INVALID',
      });
    }

    const user: MockUserRecord = {
      id: `user_${Crypto.randomUUID()}`,
      fullName: registration.fullName,
      phone: registration.phone,
      email: registration.email,
      passwordHash: registration.passwordHash,
      salt: registration.salt,
      province: registration.province,
      district: registration.district,
      sector: registration.sector,
      avatarUri: null,
      phoneVerified: true,
      profileCompleted: false,
      language: 'en',
      createdAt: new Date().toISOString(),
    };
    db.users.push(user);
    db.pendingRegistrations = db.pendingRegistrations.filter(
      (item) => item.id !== verificationId,
    );
    const session = createSession(db, user.id);
    createNotification(db, user.id, {
      title: 'Welcome to MENYESHA SYSTEM',
      body: 'Your phone number is verified. Complete your profile to start reporting incidents.',
      type: 'system',
    });
    return {
      token: session.token,
      refreshToken: session.refreshToken,
      user: sanitizeUser(user),
    };
  });
}

export async function mockAuthLogin(payload: LoginPayload): Promise<AuthSession> {
  await delay(400);
  return withDb(async (db) => {
    const user = findUserByPhone(db, payload.phone);
    if (!user) {
      throw new AppError('Invalid phone number or password.', {
        status: 401,
        code: 'INVALID_CREDENTIALS',
      });
    }
    const passwordMatches = await verifyPassword(payload.password, user);
    if (!passwordMatches) {
      throw new AppError('Invalid phone number or password.', {
        status: 401,
        code: 'INVALID_CREDENTIALS',
      });
    }
    const session = createSession(db, user.id);
    return {
      token: session.token,
      refreshToken: session.refreshToken,
      user: sanitizeUser(user),
    };
  });
}

export async function mockAuthRequestPasswordReset(
  phoneInput: string,
): Promise<PasswordResetChallenge> {
  await delay(300);
  return withDb((db) => {
    const user = findUserByPhone(db, phoneInput);
    if (!user) {
      throw new AppError('No account was found for this phone number.', { status: 404 });
    }
    const code = createOtpCode();
    const reset: MockPasswordReset = {
      id: `reset_${Crypto.randomUUID()}`,
      userId: user.id,
      code,
      expiresAt: new Date(Date.now() + 10 * 60_000).toISOString(),
      createdAt: new Date().toISOString(),
    };
    db.passwordResets = [reset, ...db.passwordResets.filter((item) => item.userId !== user.id)];
    return {
      resetId: reset.id,
      phone: user.phone,
      expiresAt: reset.expiresAt,
      devCode: code,
    };
  });
}

export async function mockAuthResetPassword(
  resetId: string,
  code: string,
  newPassword: string,
): Promise<void> {
  return withDb(async (db) => {
    const reset = db.passwordResets.find((item) => item.id === resetId);
    if (!reset || new Date(reset.expiresAt).getTime() < Date.now()) {
      throw new AppError('The reset request has expired. Request a new code.', { status: 410 });
    }
    if (reset.code !== code.trim()) {
      throw new AppError('The reset code is incorrect.', { status: 400 });
    }
    const user = db.users.find((item) => item.id === reset.userId);
    if (!user) {
      throw new AppError('Account not found.', { status: 404 });
    }
    const salt = Crypto.randomUUID();
    user.salt = salt;
    user.passwordHash = await hashPassword(newPassword, salt);
    db.passwordResets = db.passwordResets.filter((item) => item.id !== resetId);
    db.sessions = db.sessions.filter((item) => item.userId !== user.id);
    createNotification(db, user.id, {
      title: 'Password changed',
      body: 'Your MENYESHA SYSTEM password was reset successfully.',
      type: 'system',
    });
  });
}

export async function mockAuthMe(): Promise<Citizen> {
  return withDb((db) => {
    return requireUser(db).then(sanitizeUser);
  });
}

export async function mockUpdateProfile(payload: UpdateProfilePayload): Promise<Citizen> {
  return withDb(async (db) => {
    const user = await requireUser(db);
    if (payload.fullName !== undefined) {
      user.fullName = payload.fullName.trim();
    }
    if (payload.email !== undefined) {
      user.email = payload.email?.trim() || null;
    }
    if (payload.province !== undefined) {
      user.province = payload.province;
    }
    if (payload.district !== undefined) {
      user.district = payload.district;
    }
    if (payload.sector !== undefined) {
      user.sector = payload.sector;
    }
    if (payload.avatarUri !== undefined) {
      user.avatarUri = payload.avatarUri;
    }
    if (payload.language !== undefined) {
      user.language = payload.language;
    }
    if (payload.profileCompleted !== undefined) {
      user.profileCompleted = payload.profileCompleted;
    }
    return sanitizeUser(user);
  });
}

export async function mockChangePassword(payload: ChangePasswordPayload): Promise<void> {
  return withDb(async (db) => {
    const user = await requireUser(db);
    const matches = await verifyPassword(payload.currentPassword, user);
    if (!matches) {
      throw new AppError('Your current password is incorrect.', { status: 400 });
    }
    const salt = Crypto.randomUUID();
    user.salt = salt;
    user.passwordHash = await hashPassword(payload.newPassword, salt);
  });
}

export async function mockCreateReport(input: CreateReportInput): Promise<Report> {
  await delay(500);
  return withDb((db) => {
    const user = requireUser(db);
    return user.then((currentUser) => {
      const station = input.district
        ? getStationForDistrict(input.district)
        : findNearestStation(input.latitude, input.longitude);
      const now = new Date();
      const priority = getPriorityForIncident(input.category, input.timing);
      const report: MockReportRecord = {
        id: `report_${Crypto.randomUUID()}`,
        reference: createReportReference(now),
        citizenId: currentUser.id,
        category: input.category,
        timing: input.timing,
        description: input.description.trim(),
        latitude: input.latitude,
        longitude: input.longitude,
        locationLabel:
          input.locationLabel || buildLocationLabel(currentUser.district, currentUser.sector),
        district: input.district ?? currentUser.district,
        sector: input.sector ?? currentUser.sector,
        photos: input.photos,
        priority,
        status: 'submitted',
        station,
        officerName: null,
        creditsAwarded: null,
        rejectionReason: null,
        createdAt: now.toISOString(),
        updatedAt: now.toISOString(),
        timeline: [
          buildTimelineEvent(
            'submitted',
            now.toISOString(),
            'Your report was securely received by the MENYESHA server and queued for police routing.',
            'system',
          ),
        ],
        developmentMock: true,
        simulateProgression: true,
      };
      db.reports = [report, ...db.reports];
      createNotification(db, currentUser.id, {
        title: 'Report submitted',
        body: `${report.reference} was submitted and assigned to ${station.name}.`,
        type: 'report_update',
        reportId: report.id,
      });
      return report;
    });
  });
}

function findNearestStation(latitude: number, longitude: number): PoliceStation {
  const point = { latitude, longitude };
  return POLICE_STATIONS.reduce(
    (nearest, station) => {
      const distance = distanceInKm(point, station);
      if (distance < nearest.distance) {
        return { station, distance };
      }
      return nearest;
    },
    { station: POLICE_STATIONS[0], distance: Number.POSITIVE_INFINITY },
  ).station;
}

export async function mockGetNearestStation(
  latitude: number,
  longitude: number,
): Promise<StationAssignment> {
  const station = findNearestStation(latitude, longitude);
  return {
    station,
    distanceKm: distanceInKm({ latitude, longitude }, station),
  };
}

export async function mockGetMyReports(): Promise<Report[]> {
  return withDb(async (db) => {
    const user = await requireUser(db);
    return db.reports
      .filter((report) => report.citizenId === user.id)
      .sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      );
  });
}

export async function mockGetReport(reportId: string): Promise<Report> {
  return withDb(async (db) => {
    const user = await requireUser(db);
    return findReportForUser(db, user.id, reportId);
  });
}

export async function mockGetDashboardStats(): Promise<DashboardStats> {
  return withDb(async (db) => {
    const user = await requireUser(db);
    return buildStats(db, user.id);
  });
}

export async function mockGetWallet(): Promise<RewardWallet> {
  return withDb(async (db) => {
    const user = await requireUser(db);
    return buildWallet(db, user.id);
  });
}

export async function mockGetTransactions(): Promise<RewardTransaction[]> {
  return withDb(async (db) => {
    const user = await requireUser(db);
    return db.transactions
      .filter((transaction) => transaction.userId === user.id)
      .sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      );
  });
}

export async function mockRequestRedemption(credits: number): Promise<RewardRedemptionResult> {
  return withDb(async (db) => {
    const user = await requireUser(db);
    const wallet = buildWallet(db, user.id);
    if (db.rewardConfig.conversionRate === null) {
      throw new AppError(
        'Reward conversion is not configured yet. Please try again after the administrator configures it.',
        { status: 409, code: 'CONVERSION_NOT_CONFIGURED' },
      );
    }
    if (!Number.isFinite(credits) || credits <= 0 || !Number.isInteger(credits)) {
      throw new AppError('Enter a valid number of credits.', { status: 400 });
    }
    if (credits < wallet.minimumRedemption) {
      throw new AppError(
        `The minimum redemption is ${wallet.minimumRedemption} credits.`,
        { status: 400 },
      );
    }
    if (credits > wallet.availableCredits) {
      throw new AppError('You do not have enough available credits.', { status: 400 });
    }
    const transaction: MockTransactionRecord = {
      id: createLocalId('txn'),
      userId: user.id,
      type: 'redemption',
      credits: -credits,
      status: 'pending',
      description: `Reward payout request for ${credits} credits`,
      amountRwf: Math.round(credits * db.rewardConfig.conversionRate),
      createdAt: new Date().toISOString(),
    };
    db.transactions = [transaction, ...db.transactions];
    createNotification(db, user.id, {
      title: 'Reward request received',
      body: `Your request for ${credits} credits is awaiting administrator review.`,
      type: 'reward',
    });
    return {
      transaction,
      wallet: buildWallet(db, user.id),
    };
  });
}

export async function mockGetNotifications(): Promise<AppNotification[]> {
  return withDb(async (db) => {
    const user = await requireUser(db);
    return db.notifications
      .filter((notification) => notification.userId === user.id)
      .sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      );
  });
}

export async function mockMarkNotificationRead(notificationId: string): Promise<void> {
  return withDb(async (db) => {
    const user = await requireUser(db);
    const notification = db.notifications.find(
      (item) => item.id === notificationId && item.userId === user.id,
    );
    if (notification) {
      notification.read = true;
    }
  });
}

export async function mockMarkAllNotificationsRead(): Promise<void> {
  return withDb(async (db) => {
    const user = await requireUser(db);
    db.notifications = db.notifications.map((item) =>
      item.userId === user.id ? { ...item, read: true } : item,
    );
  });
}

export async function mockGetAnnouncements(): Promise<Announcement[]> {
  return withDb((db) => {
    return [...db.announcements].sort((a, b) => {
      if (a.pinned !== b.pinned) {
        return a.pinned ? -1 : 1;
      }
      return new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime();
    });
  });
}

export async function mockRegisterPushToken(token: string): Promise<void> {
  return withDb(async (db) => {
    const user = await requireUser(db);
    db.pushTokens[user.id] = token;
  });
}

export async function mockGetDemoReports(): Promise<Report[]> {
  return withDb(async (db) => {
    const user = await requireUser(db);
    return db.reports
      .filter((report) => report.citizenId === user.id)
      .sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      );
  });
}

export async function mockDemoAdvanceReport(reportId: string): Promise<Report> {
  return withDb(async (db) => {
    const user = await requireUser(db);
    const report = findReportForUser(db, user.id, reportId);
    if (report.status === 'resolved' || report.status === 'rejected') {
      throw new AppError('This report is already closed.', { status: 400 });
    }
    const currentIndex = REPORT_PROGRESS_FLOW.indexOf(report.status);
    const nextStatus = REPORT_PROGRESS_FLOW[currentIndex + 1];
    if (!nextStatus) {
      throw new AppError('There is no next stage for this report.', { status: 400 });
    }
    applyTransition(
      db,
      report,
      nextStatus,
      new Date().toISOString(),
      `Development console advanced this report to ${getStatusMeta(nextStatus).label}.`,
    );
    return report;
  });
}

export async function mockDemoRejectReport(reportId: string, reason?: string): Promise<Report> {
  return withDb(async (db) => {
    const user = await requireUser(db);
    const report = findReportForUser(db, user.id, reportId);
    if (report.status === 'resolved' || report.status === 'rejected') {
      throw new AppError('This report is already closed.', { status: 400 });
    }
    report.rejectionReason =
      reason || 'Development console: the report could not be verified during simulated review.';
    applyTransition(db, report, 'rejected', new Date().toISOString(), report.rejectionReason);
    return report;
  });
}

async function createSeedDatabase(): Promise<MockDb> {
  const now = Date.now();
  const day = 86_400_000;
  const salt = Crypto.randomUUID();
  const passwordHash = await hashPassword(DEMO_PASSWORD, salt);
  const rewardConfig: RewardConfig = {
    currency: 'RWF',
    creditsPerRwf: 0.01,
    conversionRate: 100,
    minimumRedemption: 50,
    policy: {
      minor: 5,
      important: 10,
      high: 20,
      duplicate: 0,
    },
    monthlyProcessingNote:
      'Monthly reward payments are reviewed by MENYESHA administrators. Approved payouts are processed to the citizen’s registered mobile money number.',
    updatedAt: new Date(now - 5 * day).toISOString(),
  };

  const demoUser: MockUserRecord = {
    id: DEMO_USER_ID,
    fullName: 'Jean Bosco Habimana',
    phone: DEMO_PHONE,
    email: 'demo@menyesha.rw',
    passwordHash,
    salt,
    province: 'Kigali City',
    district: 'Gasabo',
    sector: 'Kimironko',
    avatarUri: null,
    phoneVerified: true,
    profileCompleted: true,
    language: 'en',
    createdAt: new Date(now - 120 * day).toISOString(),
  };

  const reportOneCreated = new Date(now - 12 * day).toISOString();
  const reportTwoCreated = new Date(now - 4 * day).toISOString();
  const reportThreeCreated = new Date(now - 14 * 3_600_000).toISOString();
  const station = getStationForDistrict('Gasabo');

  const reportOne: MockReportRecord = {
    id: 'report_demo_0001',
    reference: 'MYS-20261118-1042',
    citizenId: DEMO_USER_ID,
    category: 'theft',
    timing: 'previously',
    description:
      'My phone was taken by two men near the Kimironko market entrance. I reported it at the market security desk and I am providing the details for police follow-up.',
    latitude: -1.9363,
    longitude: 30.1249,
    locationLabel: 'Kimironko Market, Gasabo District',
    district: 'Gasabo',
    sector: 'Kimironko',
    photos: [],
    priority: 'minor',
    status: 'resolved',
    station,
    officerName: 'Insp. A. Mugisha',
    creditsAwarded: 5,
    rejectionReason: null,
    createdAt: reportOneCreated,
    updatedAt: new Date(now - 9 * day).toISOString(),
    timeline: buildReportTimeline(reportOneCreated, [
      {
        status: 'submitted',
        offsetMinutes: 0,
        message: 'Your report was received by the MENYESHA server.',
      },
      {
        status: 'received',
        offsetMinutes: 6,
        message: 'The report was received by Kacyiru Police Station.',
      },
      {
        status: 'under_verification',
        offsetMinutes: 45,
        message: 'An officer started verifying the report details.',
      },
      {
        status: 'verified',
        offsetMinutes: 180,
        message: 'The report was verified and approved.',
      },
      {
        status: 'officer_assigned',
        offsetMinutes: 420,
        message: 'An officer was assigned to follow up.',
      },
      {
        status: 'action_in_progress',
        offsetMinutes: 1_500,
        message: 'Police action started with the market security team.',
      },
      {
        status: 'resolved',
        offsetMinutes: 2_400,
        message: 'The report was resolved and the case was closed.',
      },
    ]),
    developmentMock: true,
    simulateProgression: false,
  };

  const reportTwo: MockReportRecord = {
    id: 'report_demo_0002',
    reference: 'MYS-20261125-2210',
    citizenId: DEMO_USER_ID,
    category: 'road_accident',
    timing: 'previously',
    description:
      'A motorcycle and a small car collided near the Kimironko junction. One rider had a minor leg injury and an ambulance was called by nearby shop owners.',
    latitude: -1.9412,
    longitude: 30.1184,
    locationLabel: 'Kimironko junction, Gasabo District',
    district: 'Gasabo',
    sector: 'Kimironko',
    photos: [],
    priority: 'important',
    status: 'verified',
    station,
    officerName: null,
    creditsAwarded: 10,
    rejectionReason: null,
    createdAt: reportTwoCreated,
    updatedAt: new Date(now - 3 * day).toISOString(),
    timeline: buildReportTimeline(reportTwoCreated, [
      {
        status: 'submitted',
        offsetMinutes: 0,
        message: 'Your report was received by the MENYESHA server.',
      },
      {
        status: 'received',
        offsetMinutes: 4,
        message: 'The report was received by Kacyiru Police Station.',
      },
      {
        status: 'under_verification',
        offsetMinutes: 30,
        message: 'Traffic officers started verifying the incident.',
      },
      {
        status: 'verified',
        offsetMinutes: 120,
        message: 'The report was verified and approved.',
      },
    ]),
    developmentMock: true,
    simulateProgression: false,
  };

  const reportThree: MockReportRecord = {
    id: 'report_demo_0003',
    reference: 'MYS-20261201-3387',
    citizenId: DEMO_USER_ID,
    category: 'suspicious_activity',
    timing: 'previously',
    description:
      'Two unfamiliar vehicles were parked outside a neighbour’s gate late at night and occupants were observed checking the property. No damage was seen.',
    latitude: -1.9488,
    longitude: 30.1152,
    locationLabel: 'Kimironko residential area, Gasabo District',
    district: 'Gasabo',
    sector: 'Kimironko',
    photos: [],
    priority: 'important',
    status: 'under_verification',
    station,
    officerName: null,
    creditsAwarded: null,
    rejectionReason: null,
    createdAt: reportThreeCreated,
    updatedAt: new Date(now - 10 * 3_600_000).toISOString(),
    timeline: buildReportTimeline(reportThreeCreated, [
      {
        status: 'submitted',
        offsetMinutes: 0,
        message: 'Your report was received by the MENYESHA server.',
      },
      {
        status: 'received',
        offsetMinutes: 3,
        message: 'The report was received by Kacyiru Police Station.',
      },
      {
        status: 'under_verification',
        offsetMinutes: 25,
        message: 'An officer started verifying the report details.',
      },
    ]),
    developmentMock: true,
    simulateProgression: false,
  };

  const transactions: MockTransactionRecord[] = [
    {
      id: 'txn_demo_001',
      userId: DEMO_USER_ID,
      type: 'report_reward',
      credits: 5,
      status: 'credited',
      reportId: reportOne.id,
      reportReference: reportOne.reference,
      description: `Credits approved for ${reportOne.reference}`,
      createdAt: new Date(now - 12 * day + 3 * 3_600_000).toISOString(),
    },
    {
      id: 'txn_demo_002',
      userId: DEMO_USER_ID,
      type: 'report_reward',
      credits: 10,
      status: 'pending',
      reportId: reportTwo.id,
      reportReference: reportTwo.reference,
      description: `Credits approved for ${reportTwo.reference}`,
      createdAt: new Date(now - 4 * day + 2 * 3_600_000).toISOString(),
    },
  ];

  const notifications: MockNotificationRecord[] = [
    {
      id: 'notification_demo_001',
      userId: DEMO_USER_ID,
      title: 'Report resolved',
      body: 'MYS-20261118-1042: The police response has been completed and the report is resolved.',
      type: 'report_update',
      reportId: reportOne.id,
      read: false,
      createdAt: new Date(now - 9 * day).toISOString(),
    },
    {
      id: 'notification_demo_002',
      userId: DEMO_USER_ID,
      title: 'Credits added to your wallet',
      body: '5 credits from MYS-20261118-1042 are now available.',
      type: 'reward',
      reportId: reportOne.id,
      read: true,
      createdAt: new Date(now - 9 * day).toISOString(),
    },
    {
      id: 'notification_demo_003',
      userId: DEMO_USER_ID,
      title: 'Report verified — credits pending',
      body: '10 credits were approved for MYS-20261125-2210. They will become available when the case is resolved.',
      type: 'reward',
      reportId: reportTwo.id,
      read: false,
      createdAt: new Date(now - 3 * day).toISOString(),
    },
    {
      id: 'notification_demo_004',
      userId: DEMO_USER_ID,
      title: 'Under verification',
      body: 'MYS-20261201-3387: An authorized officer started verifying the details of your report.',
      type: 'report_update',
      reportId: reportThree.id,
      read: false,
      createdAt: new Date(now - 10 * 3_600_000).toISOString(),
    },
    {
      id: 'notification_demo_005',
      userId: DEMO_USER_ID,
      title: 'Welcome to MENYESHA SYSTEM',
      body: 'Your citizen account is ready. Thank you for helping keep your community safe.',
      type: 'system',
      reportId: null,
      read: true,
      createdAt: new Date(now - 120 * day).toISOString(),
    },
  ];

  const announcements: Announcement[] = [
    {
      id: 'announcement_001',
      title: 'Community policing forum in Kacyiru',
      body: 'Rwanda National Police invites residents of Kacyiru and neighbouring sectors to a community policing forum this Friday at 15:00. Bring your questions about neighbourhood safety.',
      category: 'community',
      priority: 'info',
      publishedAt: new Date(now - 1 * day).toISOString(),
      pinned: true,
    },
    {
      id: 'announcement_002',
      title: 'Avoid sharing unverified crime alerts',
      body: 'Before sharing incident photos or alerts on social media, verify the information with local authorities. Unverified posts can cause fear and interfere with police work.',
      category: 'advisory',
      priority: 'warning',
      publishedAt: new Date(now - 3 * day).toISOString(),
    },
    {
      id: 'announcement_003',
      title: 'Night safety reminder',
      body: 'Stay in well-lit areas, avoid displaying valuables, and report suspicious activity to the nearest police station or call 113.',
      category: 'security',
      priority: 'info',
      publishedAt: new Date(now - 6 * day).toISOString(),
    },
  ];

  return {
    version: DB_VERSION,
    users: [demoUser],
    sessions: [],
    pendingRegistrations: [],
    passwordResets: [],
    reports: [reportOne, reportTwo, reportThree],
    notifications,
    transactions,
    announcements,
    rewardConfig,
    pushTokens: {},
    seededAt: new Date().toISOString(),
  };
}

export function getMockDatabaseSizeForDebug(): number {
  if (!dbCache) {
    return 0;
  }
  return getWalletTransactionCount(dbCache, DEMO_USER_ID);
}
