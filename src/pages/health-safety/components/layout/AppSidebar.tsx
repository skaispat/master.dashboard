import React from 'react';
import { NavLink } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import {
  LayoutDashboard,
  Eye,
  PlusCircle,
  CheckSquare,
  Clock,
  BarChart3,
  Bell,
  X,
  ShieldCheck,
  GraduationCap,
  Gavel,
  HardHat
} from 'lucide-react';
import { canManageFines } from '../../utils/access';
import { hsPath } from '../../routes';
import { moduleNavIconTone } from '../../../../components/ModuleLayout';

interface AppSidebarProps {
  isOpen: boolean;
  onClose: () => void;
}

export const AppSidebar: React.FC<AppSidebarProps> = ({ isOpen, onClose }) => {
  const { isOfficer, currentUser } = useAuth();

  const isAdminOrOfficer = Boolean(
    isOfficer ||
    currentUser?.role === 'HEALTH_SAFETY_OFFICER' ||
    currentUser?.role === 'ADMIN' ||
    currentUser?.user_access === 'ADMIN' ||
    (currentUser?.position && currentUser.position.trim().toUpperCase() === 'HEALTH AND SAFETY')
  );

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `sidebar-nav-item ${isActive ? 'sidebar-nav-item-active' : ''}`;

  return (
    <>
      {/* Mobile Backdrop */}
      {isOpen && (
        <div
          onClick={onClose}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.45)',
            zIndex: 290,
          }}
          className="mobile-backdrop"
        />
      )}

      <aside className={`app-sidebar ${isOpen ? 'sidebar-open' : 'sidebar-closed'}`}>
        {/* Mobile drawer header (title + close); hidden on desktop like the other modules' sidebars */}
        <div
          className="hs-sidebar-header"
          style={{
            padding: '16px 16px 14px 16px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            borderBottom: '1px solid var(--border-subtle)',
            background: '#ffffff',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div style={{ lineHeight: 1.2 }}>
              <div style={{ fontWeight: 800, fontSize: '1rem', color: 'var(--text-primary)', letterSpacing: '-0.01em' }}>
                Health & Safety
              </div>
              <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                Industrial Management
              </div>
            </div>
          </div>

          <button
            className="btn-ghost mobile-close-btn"
            onClick={onClose}
            style={{ padding: '6px', borderRadius: '6px' }}
            aria-label="Close sidebar"
          >
            <X size={20} color="var(--text-secondary)" />
          </button>
        </div>

        {/* Navigation Links */}
        <div className="sidebar-nav-container">
          <NavLink to={hsPath('/')} end className={navLinkClass} onClick={onClose}>
            <LayoutDashboard size={20} className={moduleNavIconTone('Dashboard')} />
            <span>Dashboard</span>
          </NavLink>

          {isAdminOrOfficer ? (
            /* ================= OFFICER & ADMIN NAVIGATION ================= */
            <>
              {/* 1. Create Observation Page */}
              <NavLink to={hsPath('/observations/create')} className={navLinkClass} onClick={onClose}>
                <PlusCircle size={20} className={moduleNavIconTone('Create Observation')} />
                <span>Create Observation</span>
              </NavLink>

              {/* 2. All Observations & Tasks */}
              <NavLink to={hsPath('/observations')} className={navLinkClass} onClick={onClose}>
                <Eye size={20} className={moduleNavIconTone('Observations & Tasks')} />
                <span>Observations & Tasks</span>
              </NavLink>

              {/* 3. My Task */}
              <NavLink to={hsPath('/my-tasks')} className={navLinkClass} onClick={onClose}>
                <Clock size={20} className={moduleNavIconTone('My Task')} />
                <span>My Task</span>
              </NavLink>

              {/* 4. Safety Training Records */}
              <NavLink to={hsPath('/training')} className={navLinkClass} onClick={onClose}>
                <GraduationCap size={20} className={moduleNavIconTone('Safety Training')} />
                <span>Safety Training</span>
              </NavLink>

              {/* 5. Reports & Audits */}
              <NavLink to={hsPath('/reports')} className={navLinkClass} onClick={onClose}>
                <BarChart3 size={20} className={moduleNavIconTone('Reports & Audits')} />
                <span>Reports & Audits</span>
              </NavLink>
            </>
          ) : (
            /* ================= EMPLOYEE NAVIGATION ================= */
            <>
              <NavLink to={hsPath('/my-tasks')} end className={navLinkClass} onClick={onClose}>
                <CheckSquare size={20} className={moduleNavIconTone('My Task')} />
                <span>My Task</span>
              </NavLink>
            </>
          )}

          {/* Fine (Penalty) - Health & Safety / Super Admin */}
          {canManageFines(currentUser) && (
            <NavLink to={hsPath('/fines')} className={navLinkClass} onClick={onClose}>
              <Gavel size={20} className={moduleNavIconTone('Fine (Penalty)')} />
              <span>Fine (Penalty)</span>
            </NavLink>
          )}

          {/* PPE Issue - Health & Safety / Super Admin */}
          {canManageFines(currentUser) && (
            <NavLink to={hsPath('/ppe')} className={navLinkClass} onClick={onClose}>
              <HardHat size={20} className={moduleNavIconTone('PPE Issue')} />
              <span>PPE Issue</span>
            </NavLink>
          )}

          <NavLink to={hsPath('/notifications')} className={navLinkClass} onClick={onClose}>
            <Bell size={20} className={moduleNavIconTone('Notification Center')} />
            <span>Notification Center</span>
          </NavLink>
        </div>
      </aside>
    </>
  );
};

