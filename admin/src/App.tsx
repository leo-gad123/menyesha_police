import { lazy, Suspense, type ReactNode } from 'react';
import { BrowserRouter, Link, Navigate, Outlet, Route, Routes } from 'react-router-dom';

import { AdminAuthProvider, useAdminAuth } from '@/auth/AdminAuthContext';
import { AdminLayout } from '@/components/AdminLayout';
import { isSupabaseConfigured } from '@/lib/supabase';
import { useTranslation } from 'react-i18next';

const AnalyticsPage = lazy(() => import('@/pages/AnalyticsPage').then((module) => ({ default: module.AnalyticsPage })));
const AnnouncementsPage = lazy(() => import('@/pages/AnnouncementsPage').then((module) => ({ default: module.AnnouncementsPage })));
const AssignedReportsPage = lazy(() => import('@/pages/AssignedReportsPage').then((module) => ({ default: module.AssignedReportsPage })));
const AuditPage = lazy(() => import('@/pages/AuditPage').then((module) => ({ default: module.AuditPage })));
const CitizensPage = lazy(() => import('@/pages/CitizensPage').then((module) => ({ default: module.CitizensPage })));
const DashboardPage = lazy(() => import('@/pages/DashboardPage').then((module) => ({ default: module.DashboardPage })));
const FinancePage = lazy(() => import('@/pages/FinancePage').then((module) => ({ default: module.FinancePage })));
const LoginPage = lazy(() => import('@/pages/LoginPage').then((module) => ({ default: module.LoginPage })));
const MapPage = lazy(() => import('@/pages/MapPage').then((module) => ({ default: module.MapPage })));
const OfficersPage = lazy(() => import('@/pages/OfficersPage').then((module) => ({ default: module.OfficersPage })));
const ProfilePage = lazy(() => import('@/pages/ProfilePage').then((module) => ({ default: module.ProfilePage })));
const ReportsPage = lazy(() => import('@/pages/ReportsPage').then((module) => ({ default: module.ReportsPage })));
const ResetPasswordPage = lazy(() => import('@/pages/ResetPasswordPage').then((module) => ({ default: module.ResetPasswordPage })));
const SettingsPage = lazy(() => import('@/pages/SettingsPage').then((module) => ({ default: module.SettingsPage })));
const StationsPage = lazy(() => import('@/pages/StationsPage').then((module) => ({ default: module.StationsPage })));

function RequireAdmin() {
  const { initializing, identity } = useAdminAuth();
  const { t } = useTranslation();
  if (!isSupabaseConfigured()) {
    return (
      <main className="config-screen">
        <section className="config-card">
          <div className="brand-mark">M</div>
          <h1>{t('appTitle')}</h1>
          <p>{t('notConfigured')}</p>
        </section>
      </main>
    );
  }
  if (initializing) {
    return <main className="loading-screen">{t('loading')}</main>;
  }
  return identity ? <Outlet /> : <Navigate to="/login" replace />;
}

function RequireAdminRole() {
  const { identity } = useAdminAuth();
  return identity?.role === 'police_officer'
    ? <Navigate to="/officer/reports" replace />
    : <Outlet />;
}

function RequireOfficer() {
  const { identity } = useAdminAuth();
  return identity?.role === 'police_officer'
    ? <Outlet />
    : <Navigate to="/" replace />;
}

function AccessDenied() {
  const { t } = useTranslation();
  return (
    <section className="empty-state" role="alert">
      <h2>{t('accessDenied')}</h2>
      <p>{t('accessDeniedDescription')}</p>
      <Link className="text-button" to="/">{t('backToDashboard')}</Link>
    </section>
  );
}

/** Renders a page only when the signed-in role holds the required permission. */
function PermissionGate({ permission, children }: { permission: string; children: ReactNode }) {
  const { can } = useAdminAuth();
  return can(permission) ? <>{children}</> : <AccessDenied />;
}

/** Renders a page when the signed-in role holds at least one of the permissions. */
function AnyPermissionGate({ permissions, children }: { permissions: string[]; children: ReactNode }) {
  const { canAny } = useAdminAuth();
  return canAny(permissions) ? <>{children}</> : <AccessDenied />;
}

function AdminRoutes() {
  const { t } = useTranslation();
  return (
    <BrowserRouter>
      <Suspense fallback={<main className="loading-screen">{t('loading')}</main>}>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          <Route element={<RequireAdmin />}>
            <Route element={<AdminLayout />}>
              <Route element={<RequireOfficer />}>
                <Route path="officer/reports" element={<AssignedReportsPage />} />
                <Route path="officer/profile" element={<ProfilePage />} />
              </Route>
              <Route element={<RequireAdminRole />}>
                <Route index element={<PermissionGate permission="dashboard.view"><DashboardPage /></PermissionGate>} />
                <Route path="reports" element={<PermissionGate permission="reports.view"><ReportsPage /></PermissionGate>} />
                <Route path="stations" element={<PermissionGate permission="stations.view"><StationsPage /></PermissionGate>} />
                <Route path="officers" element={<PermissionGate permission="officers.view"><OfficersPage /></PermissionGate>} />
                <Route path="citizens" element={<PermissionGate permission="citizens.view"><CitizensPage /></PermissionGate>} />
                <Route path="map" element={<PermissionGate permission="reports.view"><MapPage /></PermissionGate>} />
                <Route path="finance" element={<PermissionGate permission="finance.view"><FinancePage /></PermissionGate>} />
                <Route path="analytics" element={<PermissionGate permission="analytics.view"><AnalyticsPage /></PermissionGate>} />
                <Route path="announcements" element={<PermissionGate permission="announcements.manage"><AnnouncementsPage /></PermissionGate>} />
                <Route path="settings" element={<AnyPermissionGate permissions={['settings.manage', 'admins.manage']}><SettingsPage /></AnyPermissionGate>} />
                <Route path="audit" element={<PermissionGate permission="audit.view"><AuditPage /></PermissionGate>} />
                <Route path="profile" element={<ProfilePage />} />
              </Route>
              <Route path="*" element={<Navigate to="/" replace />} />
            </Route>
          </Route>
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}

export default function App() {
  return (
    <AdminAuthProvider>
      <AdminRoutes />
    </AdminAuthProvider>
  );
}
