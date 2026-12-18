import React, { useState } from 'react';
import { Routes, Route, Navigate, useNavigate } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { ToastContainer } from './components/common/ToastContainer';
import { AppSidebar } from './components/layout/AppSidebar';
import { NotificationDropdown } from './components/layout/NotificationDropdown';
import { ModuleToolbar, MODULE_MAIN_CLASS } from '../../components/ModuleLayout';
import { hsPath } from './routes';
import { FinePage } from './pages/fines/FinePage';
import { PpeIssuePage } from './pages/ppe/PpeIssuePage';
import { canManageFines } from './utils/access';

// Pages
import { DashboardPage } from './pages/dashboard/DashboardPage';
import { AllObservationsPage } from './pages/observations/AllObservationsPage';
import { CreateObservationPage } from './pages/observations/CreateObservationPage';
import { MyObservationsPage } from './pages/observations/MyObservationsPage';
import { AllTasksPage } from './pages/tasks/AllTasksPage';
import { MyTasksPage } from './pages/tasks/MyTasksPage';
import { TrainingRecordsPage } from './pages/training/TrainingRecordsPage';
import { AddTrainingPage } from './pages/training/AddTrainingPage';
import { ReportsPage } from './pages/reports/ReportsPage';
import { NotificationsPage } from './pages/notifications/NotificationsPage';

/*
 * Health & Safety module inside MasterDashboard (mounted at /health-safety/*).
 * Sign-in / sign-out: the single MasterDashboard login starts the H&S session (Auth/moduleSessions.js)
 * with the same browser keys the H&S login used, and the master navbar logout ends it.
 * H&S role logic (Safety Officer by position, Admin by role) is unchanged in context/AuthContext.tsx.
 */

// Shown when the H&S session could not be started from the master login
const SessionUnavailable: React.FC = () => {
  const navigate = useNavigate();
  return (
    <div className="flex flex-1 items-center justify-center p-4 sm:p-6">
      <div className="max-w-md w-full rounded-2xl border border-amber-200 bg-white p-6 sm:p-8 text-center shadow-sm space-y-4">
        <div className="mx-auto w-12 h-12 rounded-full bg-amber-50 text-amber-700 flex items-center justify-center border border-amber-200">
          <ShieldAlert className="w-6 h-6" />
        </div>
        <div>
          <h2 className="text-lg font-extrabold text-slate-900">Health &amp; Safety Unavailable</h2>
          <p className="text-xs text-slate-500 mt-1">
            Your Health &amp; Safety session could not be started. Please sign out and sign in again, or contact the administrator.
          </p>
        </div>
        <button
          onClick={() => navigate('/')}
          className="w-full rounded-lg bg-[#b91c1c] hover:bg-[#991b1b] py-2 text-xs font-bold text-white transition cursor-pointer"
        >
          Back to Home
        </button>
      </div>
    </div>
  );
};

const MainLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { currentUser, loading } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  if (loading) {
    return (
      <div style={{ display: 'flex', flex: 1, alignItems: 'center', justifyContent: 'center', background: '#f8fafc' }}>
        <div style={{ fontWeight: 600, color: 'var(--text-secondary)' }}>Loading Health & Safety...</div>
      </div>
    );
  }

  if (!currentUser) {
    return <SessionUnavailable />;
  }

  return (
    <>
      <AppSidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      <div className="flex flex-1 flex-col min-w-0 overflow-hidden">
        {/* Module toolbar (same height in every module) with H&S notifications */}
        <ModuleToolbar mobileOnly title="Health & Safety" onMenuClick={() => setSidebarOpen(!sidebarOpen)} childrenAlign="end">
          <NotificationDropdown />
        </ModuleToolbar>
        <main className={MODULE_MAIN_CLASS}>
          {/* Desktop: the toolbar is hidden, so the notification bell sits at the top right of the content */}
          <div className="hidden md:flex justify-end -mt-2 mb-2">
            <NotificationDropdown />
          </div>
          {children}
        </main>
      </div>
    </>
  );
};

export const AppRoutes: React.FC = () => {
  const { isOfficer, currentUser } = useAuth();

  const isAdminOrOfficer = Boolean(
    isOfficer ||
    currentUser?.role === 'HEALTH_SAFETY_OFFICER' ||
    currentUser?.role === 'ADMIN' ||
    currentUser?.user_access === 'ADMIN' ||
    (currentUser?.position && currentUser.position.trim().toUpperCase() === 'HEALTH AND SAFETY')
  );

  // Paths are relative to /health-safety (same pages and access rules as the original app)
  return (
    <Routes>
      {/* Old H&S login URL: the master login is used for every module */}
      <Route path="login" element={<Navigate to={hsPath('/')} replace />} />

      <Route index element={<MainLayout><DashboardPage /></MainLayout>} />

      {/* Observations */}
      <Route path="observations" element={<MainLayout><AllObservationsPage /></MainLayout>} />
      <Route path="observations/create" element={<MainLayout><CreateObservationPage /></MainLayout>} />
      <Route path="observations/personal" element={<MainLayout><MyObservationsPage /></MainLayout>} />

      {/* Tasks */}
      <Route path="tasks" element={<MainLayout><AllTasksPage /></MainLayout>} />
      <Route
        path="tasks/awaiting-review"
        element={<Navigate to={hsPath('/observations?status=SUBMITTED_FOR_REVIEW')} replace />}
      />
      <Route path="tasks/rework" element={<MainLayout><AllTasksPage /></MainLayout>} />
      <Route path="tasks/overdue" element={<MainLayout><AllTasksPage /></MainLayout>} />
      <Route path="tasks/completed" element={<MainLayout><AllTasksPage /></MainLayout>} />

      {/* Employee My Tasks */}
      <Route path="my-tasks" element={<MainLayout><MyTasksPage /></MainLayout>} />

      {/* Training (Restricted to Safety Officer & Admin) */}
      <Route
        path="training"
        element={
          <MainLayout>
            {isAdminOrOfficer ? <TrainingRecordsPage /> : <Navigate to={hsPath('/')} replace />}
          </MainLayout>
        }
      />
      <Route
        path="training/add"
        element={
          <MainLayout>
            {isAdminOrOfficer ? <AddTrainingPage /> : <Navigate to={hsPath('/')} replace />}
          </MainLayout>
        }
      />

      {/* Fine (Penalty) - Health & Safety / Super Admin only */}
      <Route
        path="fines"
        element={
          <MainLayout>
            {canManageFines(currentUser) ? <FinePage /> : <Navigate to={hsPath('/')} replace />}
          </MainLayout>
        }
      />

      {/* PPE Issue - Health & Safety / Super Admin only */}
      <Route
        path="ppe"
        element={
          <MainLayout>
            {canManageFines(currentUser) ? <PpeIssuePage /> : <Navigate to={hsPath('/')} replace />}
          </MainLayout>
        }
      />

      {/* Reports & Audits */}
      <Route path="reports" element={<MainLayout><ReportsPage /></MainLayout>} />

      {/* Notifications */}
      <Route path="notifications" element={<MainLayout><NotificationsPage /></MainLayout>} />

      {/* Fallback redirect */}
      <Route path="*" element={<Navigate to={hsPath('/')} replace />} />
    </Routes>
  );
};

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <AppRoutes />
        <ToastContainer />
      </AuthProvider>
    </ToastProvider>
  );
}
