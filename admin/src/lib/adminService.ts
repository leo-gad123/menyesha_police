import { getSupabaseClient } from '@/lib/supabase';
import type {
  AdminAnnouncement,
  AdminAuditLog,
  AdminCategory,
  AdminCitizen,
  AdminJurisdiction,
  AdminMembership,
  AdminOfficer,
  AdminPayout,
  AdminReport,
  AdminReportPhoto,
  AdminRewardTransaction,
  AdminRolePermission,
  AdminStation,
  AdminTimelineEvent,
  AnalyticsSummary,
  AnnouncementInput,
  DashboardSummary,
  OfficerInput,
  ReportCategory,
  ReportStatus,
  StationInput,
} from '@/types';
import { isJsonRecord } from '@/types';
import type { Json } from '@/types/database';

type Client = ReturnType<typeof getSupabaseClient>;

async function checked<T>(operation: PromiseLike<{ data: T; error: { message: string } | null }>) {
  const { data, error } = await operation;
  if (error) throw new Error(error.message);
  return data;
}

async function checkedRows<T>(
  operation: PromiseLike<{ data: T[] | null; error: { message: string } | null }>,
): Promise<T[]> {
  const data = await checked(operation);
  if (data === null || data === undefined) throw new Error('Supabase returned no rows.');
  return data;
}

async function checkedOne<T>(
  operation: PromiseLike<{ data: T; error: { message: string } | null }>,
): Promise<NonNullable<T>> {
  const { data, error } = await operation;
  if (error) throw new Error(error.message);
  if (data === null || data === undefined) throw new Error('Supabase returned no record.');
  return data;
}

/**
 * Edge Function failures arrive as `FunctionsHttpError` whose default message is
 * only "Edge Function returned a non-2xx status code". The useful message is in
 * the response body, so read it before surfacing the error to the user.
 */
async function functionErrorMessage(name: string, error: unknown): Promise<string> {
  const candidate = error as {
    name?: string;
    message?: string;
    context?: unknown;
  };
  if (candidate?.name === 'FunctionsFetchError') {
    return `Could not reach the "${name}" Edge Function. Deploy it with "supabase functions deploy ${name}" and add ${window.location.origin} to ADMIN_DASHBOARD_ORIGINS.`;
  }
  const context = candidate?.context;
  if (context instanceof Response) {
    try {
      const text = await context.clone().text();
      if (text.trim()) {
        try {
          const parsed: unknown = JSON.parse(text);
          if (parsed && typeof parsed === 'object') {
            const record = parsed as Record<string, unknown>;
            const serverMessage = record.error ?? record.message;
            if (typeof serverMessage === 'string' && serverMessage.trim()) {
              return serverMessage;
            }
          }
        } catch {
          return text.trim().slice(0, 500);
        }
      }
    } catch {
      // Fall back to the SDK message below.
    }
  }
  return candidate?.message ?? `The "${name}" Edge Function failed.`;
}

async function invokeAdminFunction(
  name: string,
  body: Record<string, unknown>,
): Promise<void> {
  const { error } = await getSupabaseClient().functions.invoke(name, { body });
  if (!error) return;
  throw new Error(await functionErrorMessage(name, error));
}

export async function loadDashboardSummary(): Promise<DashboardSummary> {
  const data = await checked(getSupabaseClient().rpc('admin_dashboard_summary'));
  if (!isJsonRecord(data)) throw new Error('Dashboard summary has an invalid response shape.');
  const numberField = (key: string): number => {
    const value = data[key];
    if (typeof value !== 'number') throw new Error(`Dashboard summary is missing numeric field "${key}".`);
    return value;
  };
  const optionalNumberField = (key: string): number | null => {
    const value = data[key];
    if (value === null || typeof value === 'number') return value;
    throw new Error(`Dashboard summary has an invalid field "${key}".`);
  };
  return {
    citizens: numberField('citizens'),
    stations: numberField('stations'),
    officers: numberField('officers'),
    reports: numberField('reports'),
    pendingReports: numberField('pendingReports'),
    verifiedReports: numberField('verifiedReports'),
    activeCases: numberField('activeCases'),
    resolvedReports: numberField('resolvedReports'),
    rejectedReports: numberField('rejectedReports'),
    creditsOutstanding: optionalNumberField('creditsOutstanding'),
    pendingPayouts: optionalNumberField('pendingPayouts'),
  };
}

export async function loadRecentReports(): Promise<AdminReport[]> {
  const client = getSupabaseClient();
  const reports = await checkedRows(
    client.from('reports').select('*').order('created_at', { ascending: false }).limit(8),
  );
  return attachReportDetails(client, reports);
}

async function attachReportDetails(client: Client, reports: AdminReport[]): Promise<AdminReport[]> {
  if (reports.length === 0) return [];
  const citizenIds = [...new Set(reports.map((report) => report.citizen_id))];
  const stationIds = [...new Set(reports.flatMap((report) => report.station_id ?? []))];
  const officerIds = [...new Set(reports.flatMap((report) => report.officer_id ?? []))];
  const [citizens, stations, officers] = await Promise.all([
    citizenIds.length
      ? checkedRows(client.from('profiles').select('id, full_name, email, phone').in('id', citizenIds))
      : Promise.resolve([]),
    stationIds.length
      ? checkedRows(client.from('stations').select('id, name, district').in('id', stationIds))
      : Promise.resolve([]),
    officerIds.length
      ? checkedRows(client.from('officers').select('id, full_name, badge_number').in('id', officerIds))
      : Promise.resolve([]),
  ]);
  const citizensById = new Map(citizens.map((item) => [item.id, item]));
  const stationsById = new Map(stations.map((item) => [item.id, item]));
  const officersById = new Map(officers.map((item) => [item.id, item]));
  return reports.map((report) => ({
    ...report,
    citizen: citizensById.get(report.citizen_id) ?? null,
    station: report.station_id ? stationsById.get(report.station_id) ?? null : null,
    officer: report.officer_id ? officersById.get(report.officer_id) ?? null : null,
  }));
}

export interface ReportFilters {
  search?: string;
  status?: ReportStatus | '';
  category?: ReportCategory | '';
  district?: string;
}

export async function loadReports(filters: ReportFilters = {}): Promise<AdminReport[]> {
  let query = getSupabaseClient().from('reports').select('*').order('created_at', { ascending: false }).limit(500);
  if (filters.status) query = query.eq('status', filters.status);
  if (filters.category) query = query.eq('category', filters.category);
  if (filters.district) query = query.eq('district', filters.district);
  if (filters.search?.trim()) query = query.ilike('reference', `%${filters.search.trim()}%`);
  const rows = await checkedRows(query);
  return attachReportDetails(getSupabaseClient(), rows);
}

export async function loadReportDetails(reportId: string): Promise<{
  report: AdminReport;
  timeline: AdminTimelineEvent[];
  photos: AdminReportPhoto[];
}> {
  const client = getSupabaseClient();
  const report = await checkedOne(client.from('reports').select('*').eq('id', reportId).single());
  const [timeline, photoRows, details] = await Promise.all([
    checkedRows(
      client
        .from('report_timeline')
        .select('*')
        .eq('report_id', reportId)
        .order('created_at', { ascending: true }),
    ),
    checkedRows(
      client
        .from('report_photos')
        .select('*')
        .eq('report_id', reportId)
        .order('created_at', { ascending: true }),
    ),
    attachReportDetails(client, [report]),
  ]);
  let photos: AdminReportPhoto[] = [];
  if (photoRows.length) {
    const signed = await checkedRows(
      client.storage.from('report-evidence').createSignedUrls(
        photoRows.map((photo) => photo.storage_path),
        60 * 60,
      ),
    );
    const urls = new Map<string, string>();
    for (const result of signed) {
      if (result.error || !result.path || !result.signedUrl) {
        throw new Error(result.error ?? 'Unable to create secure evidence image links.');
      }
      urls.set(result.path, result.signedUrl);
    }
    photos = photoRows.map((photo) => {
      const signedUrl = urls.get(photo.storage_path);
      if (!signedUrl) throw new Error('Supabase did not return an evidence image link.');
      return { ...photo, signed_url: signedUrl };
    });
  }
  const detailedReport = details[0];
  if (!detailedReport) throw new Error('Supabase did not return the requested report.');
  return { report: detailedReport, timeline, photos };
}

export async function loadAssignedReports(officerId: string): Promise<AdminReport[]> {
  return checkedRows(
    getSupabaseClient()
      .from('reports')
      .select('*')
      .eq('officer_id', officerId)
      .order('updated_at', { ascending: false })
      .limit(500),
  );
}

export async function loadAssignedReportDetails(
  officerId: string,
  reportId: string,
): Promise<{ report: AdminReport; timeline: AdminTimelineEvent[]; photos: AdminReportPhoto[] }> {
  const client = getSupabaseClient();
  const report = await checkedOne(
    client
      .from('reports')
      .select('*')
      .eq('id', reportId)
      .eq('officer_id', officerId)
      .single(),
  );
  const [timeline, photoRows] = await Promise.all([
    checkedRows(
      client
        .from('report_timeline')
        .select('*')
        .eq('report_id', reportId)
        .order('created_at', { ascending: true }),
    ),
    checkedRows(
      client
        .from('report_photos')
        .select('*')
        .eq('report_id', reportId)
        .order('created_at', { ascending: true }),
    ),
  ]);
  let photos: AdminReportPhoto[] = [];
  if (photoRows.length) {
    const signed = await checkedRows(
      client.storage.from('report-evidence').createSignedUrls(
        photoRows.map((photo) => photo.storage_path),
        60 * 60,
      ),
    );
    const urls = new Map<string, string>();
    for (const result of signed) {
      if (result.error || !result.path || !result.signedUrl) {
        throw new Error(result.error ?? 'Unable to create secure evidence image links.');
      }
      urls.set(result.path, result.signedUrl);
    }
    photos = photoRows.map((photo) => {
      const signedUrl = urls.get(photo.storage_path);
      if (!signedUrl) throw new Error('Supabase did not return an evidence image link.');
      return { ...photo, signed_url: signedUrl };
    });
  }
  return { report, timeline, photos };
}

export async function updateAssignedReport(input: {
  reportId: string;
  status: 'action_in_progress' | 'resolved';
  message: string;
}): Promise<void> {
  await checked(
    getSupabaseClient().rpc('officer_update_assigned_report', {
      p_report_id: input.reportId,
      p_status: input.status,
      p_message: input.message,
    }),
  );
}

export async function reviewReport(input: {
  reportId: string;
  status: ReportStatus;
  reason: string | null;
  stationId: string | null;
  officerId: string | null;
  message: string | null;
}): Promise<void> {
  await checked(
    getSupabaseClient().rpc('admin_review_report', {
      p_report_id: input.reportId,
      p_status: input.status,
      p_rejection_reason: input.reason,
      p_station_id: input.stationId,
      p_officer_id: input.officerId,
      p_message: input.message,
    }),
  );
}

export async function loadStations(activeOnly = false): Promise<AdminStation[]> {
  let query = getSupabaseClient().from('stations').select('*').order('district').order('name');
  if (activeOnly) query = query.eq('active', true);
  return checkedRows(query);
}

export async function loadStation(stationId: string): Promise<AdminStation> {
  return checkedOne(getSupabaseClient().from('stations').select('*').eq('id', stationId).single());
}

export async function saveStation(input: StationInput, stationId?: string): Promise<AdminStation> {
  const client = getSupabaseClient();
  const query = stationId
    ? client.from('stations').update(input).eq('id', stationId)
    : client.from('stations').insert(input);
  return checkedOne(query.select('*').single());
}

export async function loadOfficers(): Promise<AdminOfficer[]> {
  const client = getSupabaseClient();
  const officers = await checkedRows(client.from('officers').select('*').order('full_name').limit(1000));
  const stationIds = [...new Set(officers.flatMap((officer) => officer.station_id ?? []))];
  const stations = stationIds.length
    ? await checkedRows(client.from('stations').select('id, name, district').in('id', stationIds))
    : [];
  const byId = new Map(stations.map((station) => [station.id, station]));
  return officers.map((officer) => ({
    ...officer,
    station: officer.station_id ? byId.get(officer.station_id) ?? null : null,
  }));
}

export async function inviteOfficer(input: OfficerInput): Promise<void> {
  await invokeAdminFunction('admin-create-officer', { ...input });
}

export async function updateOfficer(
  officerId: string,
  input: { station_id?: string | null; account_status?: 'active' | 'suspended' },
): Promise<void> {
  await checked(getSupabaseClient().from('officers').update(input).eq('id', officerId));
}

export async function loadCitizens(search = ''): Promise<AdminCitizen[]> {
  const client = getSupabaseClient();
  const { data: userData, error: userError } = await client.auth.getUser();
  if (userError) throw userError;
  let query = client
    .from('profiles')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(500);
  if (userData.user) query = query.neq('id', userData.user.id);
  if (search.trim()) query = query.ilike('full_name', `%${search.trim()}%`);
  return checkedRows(query);
}

export async function setAccountStatus(
  userId: string,
  entity: 'citizen' | 'officer',
  status: 'active' | 'suspended',
): Promise<void> {
  await invokeAdminFunction('admin-set-account-status', { userId, entity, status });
}

export async function deleteCitizen(userId: string): Promise<void> {
  await invokeAdminFunction('admin-delete-citizen', { userId });
}

export async function loadReportMapData(): Promise<{
  reports: AdminReport[];
  stations: AdminStation[];
}> {
  const [reports, stations] = await Promise.all([
    loadReports(),
    loadStations(true),
  ]);
  return { reports, stations };
}

export async function loadFinanceData(): Promise<{
  transactions: AdminRewardTransaction[];
  payouts: AdminPayout[];
  policy: {
    conversion_rate: number | null;
    minimum_redemption: number;
    monthly_credit_limit: number | null;
    policy: Record<string, number>;
    monthly_processing_note: string;
  };
}> {
  const client = getSupabaseClient();
  const [transactions, payoutRows, policy] = await Promise.all([
    checkedRows(client.from('reward_transactions').select('*').order('created_at', { ascending: false }).limit(500)),
    checkedRows(client.from('payout_requests').select('*').order('requested_at', { ascending: false }).limit(500)),
    checkedOne(
      client
        .from('reward_policy')
        .select('conversion_rate, minimum_redemption, monthly_credit_limit, policy, monthly_processing_note')
        .eq('id', 1)
        .single(),
    ),
  ]);
  const citizenIds = [...new Set([
    ...transactions.map((item) => item.user_id),
    ...payoutRows.map((item) => item.user_id),
  ])];
  const [citizens, reportRewardTransactions] = await Promise.all([
    citizenIds.length
      ? checkedRows(client.from('profiles').select('id, full_name, email').in('id', citizenIds))
      : Promise.resolve([]),
    payoutRows.length
      ? checkedRows(
          client
            .from('reward_transactions')
            .select('id, credits, description')
            .in('id', payoutRows.map((item) => item.transaction_id)),
        )
      : Promise.resolve([]),
  ]);
  const citizensById = new Map(citizens.map((item) => [item.id, item]));
  const transactionsById = new Map(reportRewardTransactions.map((item) => [item.id, item]));
  if (!isJsonRecord(policy.policy)) throw new Error('Reward policy rules have an invalid format.');
  const policyObject = policy.policy;
  const rewardRule = (key: string) => {
    const value = policyObject[key];
    if (typeof value !== 'number') throw new Error(`Reward policy is missing numeric rule "${key}".`);
    return value;
  };
  return {
    transactions: transactions.map((item) => ({
      ...item,
      citizen: citizensById.get(item.user_id) ?? null,
    })),
    payouts: payoutRows.map((item) => ({
      ...item,
      citizen: citizensById.get(item.user_id) ?? null,
      transaction: transactionsById.get(item.transaction_id) ?? null,
    })),
    policy: {
      ...policy,
      policy: {
        minor: rewardRule('minor'),
        important: rewardRule('important'),
        high: rewardRule('high'),
        duplicate: rewardRule('duplicate'),
      },
    },
  };
}

export async function saveRewardPolicy(input: {
  conversion_rate: number | null;
  minimum_redemption: number;
  monthly_credit_limit: number | null;
  policy: Record<string, number>;
  monthly_processing_note: string;
}): Promise<void> {
  await checked(getSupabaseClient().from('reward_policy').update(input).eq('id', 1));
}

export async function decideReward(transactionId: string, approve: boolean, note: string): Promise<void> {
  await checked(
    getSupabaseClient().rpc('admin_decide_report_reward', {
      p_transaction_id: transactionId,
      p_approve: approve,
      p_note: note || null,
    }),
  );
}

export async function decidePayout(payoutId: string, approve: boolean, note: string): Promise<void> {
  await checked(
    getSupabaseClient().rpc('admin_decide_payout', {
      p_payout_id: payoutId,
      p_approve: approve,
      p_note: note || null,
    }),
  );
}

export async function loadAnalytics(from: string, to: string): Promise<AnalyticsSummary> {
  const data = await checked(
    getSupabaseClient().rpc('admin_analytics_summary', { p_from: from, p_to: to }),
  );
  if (!isJsonRecord(data)) throw new Error('Analytics response has an invalid shape.');
  const getNumber = (key: string) => {
    const value = data[key];
    if (typeof value !== 'number') throw new Error(`Analytics response is missing numeric field "${key}".`);
    return value;
  };
  const objectArray = (key: string) => {
    const value = data[key];
    if (!Array.isArray(value)) throw new Error(`Analytics response is missing array field "${key}".`);
    return value.map((item) => {
      if (!isJsonRecord(item)) throw new Error(`Analytics response has an invalid item in "${key}".`);
      return item;
    });
  };
  const stringField = (record: { [key: string]: Json | undefined }, key: string) => {
    const value = record[key];
    if (typeof value !== 'string') throw new Error(`Analytics response has an invalid "${key}" value.`);
    return value;
  };
  const numericField = (record: { [key: string]: Json | undefined }, key: string) => {
    const value = record[key];
    if (typeof value !== 'number') throw new Error(`Analytics response has an invalid "${key}" value.`);
    return value;
  };
  return {
    dailyReports: objectArray('dailyReports').map((item) => ({
      day: stringField(item, 'day'),
      reports: numericField(item, 'reports'),
    })),
    categories: objectArray('categories').map((item) => ({
      category: stringField(item, 'category'),
      reports: numericField(item, 'reports'),
    })),
    stations: objectArray('stations').map((item) => ({
      station: stringField(item, 'station'),
      district: stringField(item, 'district'),
      reports: numericField(item, 'reports'),
      resolved: numericField(item, 'resolved'),
    })),
    totalReports: getNumber('totalReports'),
    verificationRate: getNumber('verificationRate'),
    resolutionRate: getNumber('resolutionRate'),
    averageResolutionHours: getNumber('averageResolutionHours'),
  };
}

export async function loadAnnouncements(): Promise<AdminAnnouncement[]> {
  return checkedRows(
    getSupabaseClient()
      .from('announcements')
      .select('*')
      .order('published_at', { ascending: false })
      .limit(500),
  );
}

export async function createAnnouncement(input: AnnouncementInput): Promise<void> {
  await checked(getSupabaseClient().from('announcements').insert(input));
}

export async function publishAnnouncement(id: string, published: boolean): Promise<void> {
  await checked(
    getSupabaseClient().rpc('admin_decide_announcement', {
      p_announcement_id: id,
      p_publish: published,
    }),
  );
}

export async function loadRolePermissions(): Promise<AdminRolePermission[]> {
  return checkedRows(
    getSupabaseClient()
      .from('admin_role_permissions')
      .select('*')
      .order('role')
      .order('permission'),
  );
}

export async function updateRolePermission(
  role: AdminRolePermission['role'],
  permission: string,
  enabled: boolean,
): Promise<void> {
  await checked(
    getSupabaseClient().rpc('admin_update_role_permission', {
      p_role: role,
      p_permission: permission,
      p_enabled: enabled,
    }),
  );
}

export async function loadCategories(): Promise<AdminCategory[]> {
  return checkedRows(getSupabaseClient().from('incident_categories').select('*').order('sort_order'));
}

export async function updateCategory(key: string, active: boolean): Promise<void> {
  await checked(getSupabaseClient().from('incident_categories').update({ active }).eq('key', key));
}

export async function loadJurisdictions(): Promise<AdminJurisdiction[]> {
  const client = getSupabaseClient();
  const [rows, stations] = await Promise.all([
    checkedRows(client.from('station_jurisdictions').select('*').order('district').order('sector')),
    checkedRows(client.from('stations').select('id, name, district')),
  ]);
  const byId = new Map(stations.map((station) => [station.id, station]));
  return rows.map((row) => ({
    ...row,
    station: byId.get(row.station_id) ?? null,
  }));
}

export async function saveJurisdiction(input: {
  station_id: string;
  district: string;
  sector: string | null;
}, id?: string): Promise<void> {
  const client = getSupabaseClient();
  const query = id
    ? client.from('station_jurisdictions').update(input).eq('id', id)
    : client.from('station_jurisdictions').insert(input);
  await checked(query);
}

export async function deleteJurisdiction(id: string): Promise<void> {
  await checked(getSupabaseClient().from('station_jurisdictions').delete().eq('id', id));
}

export async function inviteAdmin(email: string, role: string): Promise<void> {
  await invokeAdminFunction('admin-invite', { email, role });
}

export async function loadAdminMemberships(): Promise<AdminMembership[]> {
  const client = getSupabaseClient();
  const memberships = await checkedRows(
    client.from('admin_memberships').select('*').order('created_at', { ascending: false }),
  );
  const userIds = memberships.map((member) => member.user_id);
  const profiles = userIds.length
    ? await checkedRows(client.from('profiles').select('id, email').in('id', userIds))
    : [];
  const emails = new Map(profiles.map((profile) => [profile.id, profile.email]));
  return memberships.map((member) => ({ ...member, email: emails.get(member.user_id) ?? null }));
}

export async function changeAdminMembership(input: {
  userId: string;
  role: string;
  active: boolean;
}): Promise<void> {
  const { error } = await getSupabaseClient().functions.invoke('admin-manage-membership', {
    body: input,
  });
  if (error) throw new Error(await functionErrorMessage('admin-manage-membership', error));
}

export async function loadAuditLogs(): Promise<AdminAuditLog[]> {
  const client = getSupabaseClient();
  const logs = await checkedRows(
    client.from('admin_audit_logs').select('*').order('created_at', { ascending: false }).limit(500),
  );
  const actorIds = [...new Set(logs.flatMap((row) => row.actor_id ?? []))];
  const profiles = actorIds.length
    ? await checkedRows(client.from('profiles').select('id, email').in('id', actorIds))
    : [];
  const emails = new Map(profiles.map((profile) => [profile.id, profile.email]));
  return logs.map((row) => ({ ...row, actor_email: row.actor_id ? emails.get(row.actor_id) ?? null : null }));
}

export async function addRealtimeListener(
  table: 'reports' | 'announcements',
  onChange: () => void,
): Promise<() => void> {
  const client = getSupabaseClient();
  const channel = client
    .channel(`admin-${table}-${crypto.randomUUID()}`)
    .on('postgres_changes', { event: '*', schema: 'public', table }, onChange)
    .subscribe((status, error) => {
      if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
        console.error(`Realtime ${table} subscription failed:`, error);
      }
    });
  return () => {
    void client.removeChannel(channel);
  };
}
