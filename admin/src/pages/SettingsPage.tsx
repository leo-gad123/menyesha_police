import { useCallback, useEffect, useState, type FormEvent } from 'react';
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
  loadAdminMemberships,
  loadCategories,
  loadRolePermissions,
  updateCategory,
  updateRolePermission,
} from '@/lib/adminService';
import { errorMessage } from '@/lib/errors';
import type { AdminCategory, AdminMembership, AdminRolePermission } from '@/types';

const roleOptions: AdminRolePermission['role'][] = [
  'super_admin',
  'system_admin',
  'operations_admin',
  'finance_admin',
];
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
  const [memberships, setMemberships] = useState<AdminMembership[]>([]);
  const [permissions, setPermissions] = useState<AdminRolePermission[]>([]);
  const [categories, setCategories] = useState<AdminCategory[]>([]);
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<AdminRolePermission['role']>('operations_admin');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const canManageAdmins = can('admins.manage');
  const canManageSettings = can('settings.manage');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [permissionRows, categoryRows, memberRows] = await Promise.all([
        canManageSettings ? loadRolePermissions() : Promise.resolve([]),
        canManageSettings ? loadCategories() : Promise.resolve([]),
        canManageAdmins ? loadAdminMemberships() : Promise.resolve([]),
      ]);
      setPermissions(permissionRows);
      setCategories(categoryRows);
      setMemberships(memberRows);
    } catch (reason) {
      setError(errorMessage(reason));
    } finally {
      setLoading(false);
    }
  }, [canManageAdmins, canManageSettings]);

  useEffect(() => { void load(); }, [load]);

  const submitInvite = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      await inviteAdmin(email, role);
      setEmail('');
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
      {loading ? <LoadingState /> : (
        <>
          {canManageAdmins ? (
            <Card className="mb-5">
              <div className="panel-heading"><h2>{t('administratorAccess')}</h2></div>
              <div className="panel-body">
                <form className="toolbar-group mb-4" onSubmit={(event) => void submitInvite(event)}>
                  <Input type="email" placeholder={t('emailAddress')} value={email} onChange={(event) => setEmail(event.target.value)} required />
                  <select className="field-select" aria-label={t('role')} value={role} onChange={(event) => setRole(event.target.value as AdminRolePermission['role'])}>
                    {roleOptions.filter((option) => identity?.role === 'super_admin' || !['super_admin', 'system_admin'].includes(option)).map((option) => <option key={option} value={option}>{t(option)}</option>)}
                  </select>
                  <Button type="submit" disabled={saving}>{saving ? t('saving') : t('inviteAdministrator')}</Button>
                </form>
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
                              {roleOptions.filter((option) => identity?.role === 'super_admin' || !['super_admin', 'system_admin'].includes(option)).map((option) => <option key={option} value={option}>{t(option)}</option>)}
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
                    <thead><tr><th>{t('permission')}</th>{roleOptions.map((item) => <th key={item}>{t(item)}</th>)}</tr></thead>
                    <tbody>{permissionList.map((permission) => (
                      <tr key={permission}>
                        <td className="font-semibold">{permission}</td>
                        {roleOptions.map((roleName) => {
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
          ) : (
            <Card className="p-5"><p className="text-sm text-slate-700">{t('settingsRestricted')}</p></Card>
          )}
        </>
      )}
    </div>
  );
}
