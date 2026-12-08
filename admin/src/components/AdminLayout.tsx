import {
  BellRing,
  Building2,
  ChartNoAxesCombined,
  ClipboardList,
  Coins,
  FileClock,
  LayoutDashboard,
  MapPinned,
  Settings,
  Shield,
  UserCircle,
  Users,
  UserRoundCog,
} from 'lucide-react';
import { useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

import badgeUrl from '../../../assets/icon.png';
import { roleHomePath, useAdminAuth } from '@/auth/AdminAuthContext';
import type { DashboardLanguage } from '@/auth/AdminAuthContext';
import { Button } from '@/components/ui/button';
import { errorMessage } from '@/lib/errors';

import type { AdminRole } from '@/auth/AdminAuthContext';

const navigation: Array<{
  to: string;
  label: string;
  icon: typeof LayoutDashboard;
  permissions: string[];
  roles?: AdminRole[];
}> = [
  { to: '/', label: 'overview', icon: LayoutDashboard, permissions: ['dashboard.view'] },
  { to: '/reports', label: 'reports', icon: ClipboardList, permissions: ['reports.view'] },
  { to: '/officer/reports', label: 'assignedReports', icon: ClipboardList, permissions: ['officer.reports.view'], roles: ['police_officer'] },
  { to: '/stations', label: 'stations', icon: Building2, permissions: ['stations.view'] },
  { to: '/officers', label: 'officers', icon: UserRoundCog, permissions: ['officers.view'] },
  { to: '/citizens', label: 'citizens', icon: Users, permissions: ['citizens.view'] },
  { to: '/map', label: 'map', icon: MapPinned, permissions: ['reports.view'] },
  { to: '/finance', label: 'finance', icon: Coins, permissions: ['finance.view'] },
  { to: '/analytics', label: 'analytics', icon: ChartNoAxesCombined, permissions: ['analytics.view'] },
  { to: '/announcements', label: 'announcements', icon: BellRing, permissions: ['announcements.manage'] },
  { to: '/settings', label: 'settings', icon: Settings, permissions: ['settings.manage', 'admins.manage'] },
  { to: '/audit', label: 'audit', icon: FileClock, permissions: ['audit.view'] },
  { to: '/officer/profile', label: 'myProfile', icon: UserCircle, permissions: ['officer.reports.view'], roles: ['police_officer'] },
  { to: '/profile', label: 'myProfile', icon: UserCircle, permissions: ['dashboard.view', 'finance.view', 'reports.view', 'analytics.view', 'settings.manage', 'admins.manage'] },
];

export function AdminLayout() {
  const { identity, signOut, updateLanguage, canAny } = useAdminAuth();
  const { t } = useTranslation();
  const [menuOpen, setMenuOpen] = useState(false);
  const [error, setError] = useState('');
  const location = useLocation();

  const handleLanguageChange = async (value: string) => {
    if (value !== 'en' && value !== 'rw' && value !== 'sw') return;
    try {
      await updateLanguage(value as DashboardLanguage);
    } catch (reason) {
      setError(errorMessage(reason));
    }
  };

  const handleSignOut = async () => {
    try {
      await signOut();
    } catch (reason) {
      setError(errorMessage(reason));
    }
  };

  const links = navigation.filter((item) => {
    if (item.roles && (!identity || !item.roles.includes(identity.role))) return false;
    return canAny(item.permissions);
  });
  const active = navigation.find((item) => item.to === location.pathname);
  const TitleIcon = active?.icon ?? Shield;

  return (
    <div className="admin-frame">
      <aside className={`sidebar ${menuOpen ? 'sidebar-open' : ''}`}>
        <Link to={identity ? roleHomePath(identity.role) : '/'} className="sidebar-brand" onClick={() => setMenuOpen(false)}>
          <img className="brand-mark" src={badgeUrl} alt="" />
          <span>
            <strong>MENYESHA</strong>
            <small>{t('policeAdmin')}</small>
          </span>
        </Link>
        <div className="sidebar-label">{t('subtitle')}</div>
        <nav className="sidebar-nav" aria-label={t('mainNavigation')}>
          {links.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              onClick={() => setMenuOpen(false)}
              className={({ isActive }) => `nav-link ${isActive ? 'nav-link-active' : ''}`}
            >
              <Icon size={18} aria-hidden="true" />
              <span>{t(label)}</span>
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-footer">
          <div className="secure-label"><Shield size={15} /> {t('secureAdministrationLabel')}</div>
          <div className="sidebar-user">
            <span className="user-avatar">
              {(identity?.email[0] ?? 'A').toUpperCase()}
            </span>
            <span className="user-meta">
              <strong>{identity?.email}</strong>
              <small>{identity ? t(identity.role) : ''}</small>
            </span>
          </div>
        </div>
      </aside>

      {menuOpen ? (
        <button
          className="mobile-backdrop"
          aria-label={t('closeNavigation')}
          onClick={() => setMenuOpen(false)}
        />
      ) : null}
      <div className="main-column">
        <header className="topbar">
          <button
            type="button"
            className="mobile-menu-button"
            aria-label={t('openNavigation')}
            onClick={() => setMenuOpen(true)}
          >
            <span />
            <span />
            <span />
          </button>
          <div className="topbar-title">
            <TitleIcon size={19} />
            <span>{t(active?.label ?? 'overview')}</span>
          </div>
          <div className="topbar-actions">
            <label className="language-control">
              <span className="sr-only">{t('language')}</span>
              <select value={identity?.language ?? 'en'} onChange={(event) => void handleLanguageChange(event.target.value)}>
                <option value="en">EN</option>
                <option value="rw">RW</option>
                <option value="sw">SW</option>
              </select>
            </label>
            <Button variant="secondary" size="sm" onClick={() => void handleSignOut()}>
              {t('signOut')}
            </Button>
          </div>
        </header>
        {error ? <div className="inline-error" role="alert">{error}</div> : null}
        <main className="page-content"><Outlet /></main>
      </div>
    </div>
  );
}
