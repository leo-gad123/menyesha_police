import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Outlet, Route, Routes } from 'react-router-dom';

import { AdminAuthProvider, useAdminAuth } from '@/auth/AdminAuthContext';
import { AdminLayout } from '@/components/AdminLayout';
import { isSupabaseConfigured } from '@/lib/supabase';
import { useTranslation } from 'react-i18next';

const AnalyticsPage = lazy(() => import('@/pages/AnalyticsPage').then((module) => ({ default: module.AnalyticsPage })));
const AnnouncementsPage = lazy(() => import('@/pages/AnnouncementsPage').then((module) => ({ default: module.AnnouncementsPage })));
const AuditPage = lazy(() => import('@/pages/AuditPage').then((module) => ({ default: module.AuditPage })));
const CitizensPage = lazy(() => import('@/pages/CitizensPage').then((module) => ({ default: module.CitizensPage })));
const DashboardPage = lazy(() => import('@/pages/DashboardPage').then((module) => ({ default: module.DashboardPage })));
const FinancePage = lazy(() => import('@/pages/FinancePage').then((module) => ({ default: module.FinancePage })));
const LoginPage = lazy(() => import('@/pages/LoginPage').then((module) => ({ default: module.LoginPage })));
const MapPage = lazy(() => import('@/pages/MapPage').then((module) => ({ default: module.MapPage })));
const OfficersPage = lazy(() => import('@/pages/OfficersPage').then((module) => ({ default: module.OfficersPage })));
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
              <Route index element={<DashboardPage />} />
              <Route path="reports" element={<ReportsPage />} />
              <Route path="stations" element={<StationsPage />} />
              <Route path="officers" element={<OfficersPage />} />
              <Route path="citizens" element={<CitizensPage />} />
              <Route path="map" element={<MapPage />} />
              <Route path="finance" element={<FinancePage />} />
              <Route path="analytics" element={<AnalyticsPage />} />
              <Route path="announcements" element={<AnnouncementsPage />} />
              <Route path="settings" element={<SettingsPage />} />
              <Route path="audit" element={<AuditPage />} />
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
