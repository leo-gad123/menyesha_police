import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';

import { useAdminAuth } from '@/auth/AdminAuthContext';
import { PageFeedback, LoadingState, EmptyState } from '@/components/PageFeedback';
import { PageHeader } from '@/components/PageHeader';
import { StatusBadge } from '@/components/StatusBadge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
  changeAdminMembership,
  inviteAdmin,
  inviteOfficer,
  loadAdminMemberships,
  loadCategories,
  loadRolePermissions,
  loadStations,
  updateCategory,
  updateRolePermission,
} from '@/lib/adminService';
import { errorMessage } from '@/lib/errors';
import type { AdminCategory, AdminMembership, AdminRolePermission, AdminStation } from '@/types';

const adminRoleOptions: AdminRolePermission['role'][] = [
  'super_admin',
  'system_admin',
  'operations_admin',
  'finance_admin',
];
type CreatableRole = AdminRolePermission['role'] | 'police_officer';
const creatableRoles: CreatableRole[] = [...adminRoleOptions, 'police_officer'];
const permissionList = [
  'dashboard.view',
  'reports.view',
  'reports.manage',
  'reports.assign',
  'stations.view',
  'stations.manage',
  'officers.view',
  'officers.manage',
  'citizens.view',
  'citizens.manage',
  'finance.view',
  'finance.manage',
  'analytics.view',
  'announcements.manage',
  'settings.manage',
  'admins.manage',
  'audit.view',
];

export function SettingsPage() {
  const { t } = useTranslation();
  const { identity, can } = useAdminAuth();
  const canManageAdmins = can('admins.manage');
  const canManageOfficers = can('officers.manage');
  const canManageSettings = can('settings.manage');
  const canCreateAccounts = canManageAdmins || canManageOfficers;

  const [memberships, setMemberships] = useState<AdminMembership[]>([]);
  const [permissions, setPermissions] = useState<AdminRolePermission[]>([]);
  const [categories, setCategories] = useState<AdminCategory[]>([]);
  const [stations, setStations] = useState<AdminStation[]>([]);
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<CreatableRole>(canManageAdmins ? 'operations_admin' : 'police_officer');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [badgeNumber, setBadgeNumber] = useState('');
  const [rank, setRank] = useState('');
  const [stationId, setStationId] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const visibleCreateRoles = useMemo(
    () =>
      creatableRoles.filter((option) => {
        if (option === 'police_officer') return canManageOfficers;
        if (!canManageAdmins) return false;
        if (option === 'super_admin' || option === 'system_admin') return identity?.role === 'super_admin';
        return true;
      }),
    [canManageAdmins, canManageOfficers, identity?.role],
  );

  useEffect(() => {
    if (visibleCreateRoles.length > 0 && !visibleCreateRoles.includes(role)) {
      setRole(visibleCreateRoles[0]);
    }
  }, [role, visibleCreateRoles]);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [permissionRows, categoryRows, memberRows, stationRows] = await Promise.all([
        canManageSettings ? loadRolePermissions() : Promise.resolve([]),
        canManageSettings ? loadCategories() : Promise.resolve([]),
        canManageAdmins ? loadAdminMemberships() : Promise.resolve([]),
        canManageOfficers ? loadStations(true) : Promise.resolve([]),
      ]);
      setPermissions(permissionRows);
      setCategories(categoryRows);
      setMemberships(memberRows);
      setStations(stationRows);
    } catch (reason) {
      setError(errorMessage(reason));
    } finally {
      setLoading(false);
    }
  }, [canManageAdmins, canManageOfficers, canManageSettings]);

  useEffect(() => { void load(); }, [load]);

  const submitCreate = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    setSuccess('');
    try {
      if (role === 'police_officer') {
        if (!fullName.trim() || !badgeNumber.trim() || !rank.trim() || !stationId) {
          setError(t('officerFieldsRequired'));
          return;
        }
        await inviteOfficer({
          fullName: fullName.trim(),
          email: email.trim(),
          phone: phone.trim() || null,
          badgeNumber: badgeNumber.trim(),
          rank: rank.trim(),
          stationId,
        });
      } else {
        await inviteAdmin(email.trim(), role);
      }
      setEmail('');
      setFullName('');
      setPhone('');
      setBadgeNumber('');
      setRank('');
      setStationId('');
      setSuccess(t('accountCreated'));
      await load();
    } catch (reason) {
      setError(errorMessage(reason));
    } finally {
      setSaving(false);
    }
  };

  const changePermission = async (item: AdminRolePermission, enabled: boolean) => {
    setSaving(true);
    setError('');
    setSuccess('');
    try {
      await updateRolePermission(item.role, item.permission, enabled);
      await load();
    } catch (reason) {
      setError(errorMessage(reason));
    } finally {
      setSaving(false);
    }
  };

  const changeMembership = async (member: AdminMembership, nextRole: string, active: boolean) => {
    setSaving(true);
    setError('');
    setSuccess('');
    try {
      await changeAdminMembership({ userId: member.user_id, role: nextRole, active });
      await load();
    } catch (reason) {
      setError(errorMessage(reason));
    } finally {
      setSaving(false);
    }
  };

  const toggleCategory = async (category: AdminCategory) => {
    setSaving(true);
    setError('');
    setSuccess('');
    try {
      await updateCategory(category.key, !category.active);
      await load();
    } catch (reason) {
      setError(errorMessage(reason));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <PageHeader
        title={t('settings')}
        description={t('settingsDescription')}
      />
      {error ? <PageFeedback error={error} onRetry={() => void load()} /> : null}
      {success ? <p className="form-message form-success" role="status">{success}</p> : null}
      {loading ? <LoadingState /> : (
        <>
          {canCreateAccounts && visibleCreateRoles.length > 0 ? (
            <Card className="mb-5">
              <div className="panel-heading"><h2>{t('userAccounts')}</h2></div>
              <div className="panel-body">
                <p className="text-muted mb-3">{t('createUserDescription')}</p>
                <form onSubmit={(event) => void submitCreate(event)}>
                  <div className="form-grid">
                    <div>
                      <label className="field-label" htmlFor="new-user-email">{t('emailAddress')}</label>
                      <Input
                        id="new-user-email"
                        type="email"
                        value={email}
                        onChange={(event) => setEmail(event.target.value)}
                        required
                      />
                    </div>
                    <div>
                      <label className="field-label" htmlFor="new-user-role">{t('role')}</label>
                      <select
                        id="new-user-role"
                        className="field-select"
                        value={role}
                        onChange={(event) => setRole(event.target.value as CreatableRole)}
                      >
                        {visibleCreateRoles.map((option) => (
                          <option key={option} value={option}>{t(option)}</option>
                        ))}
                      </select>
                    </div>
                    {role === 'police_officer' ? (
                      <>
                        <div>
                          <label className="field-label" htmlFor="new-officer-name">{t('name')}</label>
                          <Input
                            id="new-officer-name"
                            value={fullName}
                            onChange={(event) => setFullName(event.target.value)}
                            required
                          />
                        </div>
                        <div>
                          <label className="field-label" htmlFor="new-officer-phone">{t('phone')}</label>
                          <Input
                            id="new-officer-phone"
                            value={phone}
                            onChange={(event) => setPhone(event.target.value)}
                          />
                        </div>
                        <div>
                          <label className="field-label" htmlFor="new-officer-badge">{t('badgeNumber')}</label>
                          <Input
                            id="new-officer-badge"
                            value={badgeNumber}
                            onChange={(event) => setBadgeNumber(event.target.value)}
                            required
                          />
                        </div>
                        <div>
                          <label className="field-label" htmlFor="new-officer-rank">{t('rank')}</label>
                          <Input
                            id="new-officer-rank"
                            value={rank}
                            onChange={(event) => setRank(event.target.value)}
                            required
                          />
                        </div>
                        <div>
                          <label className="field-label" htmlFor="new-officer-station">{t('assignedStation')}</label>
                          <select
                            id="new-officer-station"
                            className="field-select"
                            value={stationId}
                            onChange={(event) => setStationId(event.target.value)}
                            required
                          >
                            <option value="">{t('selectStation')}</option>
                            {stations.map((station) => (
                              <option key={station.id} value={station.id}>{station.name}</option>
                            ))}
                          </select>
                        </div>
                      </>
                    ) : null}
                  </div>
                  <p className="text-muted mt-3">{t('roleDescription')}</p>
                  <div className="inline-actions mt-4 justify-end">
                    <Button type="submit" disabled={saving}>{saving ? t('saving') : t('createAccount')}</Button>
                  </div>
                </form>
              </div>
            </Card>
          ) : null}

          {canManageAdmins ? (
            <Card className="mb-5">
              <div className="panel-heading"><h2>{t('administratorAccess')}</h2></div>
              <div className="panel-body">
                <p className="text-muted mb-3">{t('inviteInstructions')}</p>
                {memberships.length ? (
                  <div className="data-table-wrap">
                    <table className="data-table">
                      <thead><tr><th>{t('emailAddress')}</th><th>{t('role')}</th><th>{t('status')}</th><th>{t('date')}</th></tr></thead>
                      <tbody>{memberships.map((member) => (
                        <tr key={member.user_id}>
                          <td>{member.email ?? member.user_id}</td>
                          <td>
                            <select
                              className="field-select"
                              value={member.role}
                              disabled={saving || member.user_id === identity?.userId || (identity?.role !== 'super_admin' && ['super_admin', 'system_admin'].includes(member.role))}
                              onChange={(event) => void changeMembership(member, event.target.value, member.active)}
                            >
                              {adminRoleOptions.filter((option) => identity?.role === 'super_admin' || !['super_admin', 'system_admin'].includes(option)).map((option) => <option key={option} value={option}>{t(option)}</option>)}
                            </select>
                          </td>
                          <td><StatusBadge status={member.active ? 'active' : 'suspended'} /></td>
                          <td>
                            <Button
                              size="sm"
                              variant={member.active ? 'destructive' : 'default'}
                              disabled={saving || member.user_id === identity?.userId || (identity?.role !== 'super_admin' && ['super_admin', 'system_admin'].includes(member.role))}
                              onClick={() => void changeMembership(member, member.role, !member.active)}
                            >
                              {member.active ? t('deactivate') : t('activate')}
                            </Button>
                          </td>
                        </tr>
                      ))}</tbody>
                    </table>
                  </div>
                ) : <EmptyState />}
              </div>
            </Card>
          ) : null}

          {canManageSettings ? (
            <>
              <Card className="mb-5">
                <div className="panel-heading"><h2>{t('permissions')}</h2></div>
                <div className="panel-body overflow-x-auto">
                  <table className="data-table min-w-[700px]">
                    <thead><tr><th>{t('permission')}</th>{adminRoleOptions.map((item) => <th key={item}>{t(item)}</th>)}</tr></thead>
                    <tbody>{permissionList.map((permission) => (
                      <tr key={permission}>
                        <td className="font-semibold">{permission}</td>
                        {adminRoleOptions.map((roleName) => {
                          const item = permissions.find((entry) => entry.role === roleName && entry.permission === permission);
                          const restricted = roleName === 'super_admin'
                            || (permission === 'admins.manage' && identity?.role !== 'super_admin');
                          return (
                            <td key={roleName}>
                              <input
                                type="checkbox"
                                aria-label={`${permission} for ${t(roleName)}`}
                                checked={item?.enabled ?? false}
                                disabled={!item || restricted || saving}
                                onChange={(event) => item && void changePermission(item, event.target.checked)}
                              />
                            </td>
                          );
                        })}
                      </tr>
                    ))}</tbody>
                  </table>
                  <p className="text-muted mt-3">{t('superAdminPermissionsNote')}</p>
                </div>
              </Card>

              <Card>
                <div className="panel-heading"><h2>{t('incidentCategories')}</h2></div>
                {categories.length ? (
                  <div className="data-table-wrap" style={{ border: 0, borderRadius: 0 }}>
                    <table className="data-table">
                      <thead><tr><th>{t('category')}</th><th>{t('english')}</th><th>{t('kinyarwanda')}</th><th>{t('kiswahili')}</th><th>{t('status')}</th><th>{t('actions')}</th></tr></thead>
                      <tbody>{categories.map((category) => (
                        <tr key={category.key}>
                          <td>{category.key}</td><td>{category.label_en}</td><td>{category.label_rw}</td><td>{category.label_sw}</td>
                          <td><StatusBadge status={category.active ? 'active' : 'inactive'} /></td>
                          <td><Button size="sm" variant={category.active ? 'destructive' : 'default'} disabled={saving} onClick={() => void toggleCategory(category)}>{category.active ? t('deactivate') : t('activate')}</Button></td>
                        </tr>
                      ))}</tbody>
                    </table>
                  </div>
                ) : <EmptyState />}
              </Card>
            </>
          ) : !canCreateAccounts ? (
            <Card className="p-5"><p className="text-sm text-slate-700">{t('settingsRestricted')}</p></Card>
          ) : null}
        </>
      )}
    </div>
  );
}
