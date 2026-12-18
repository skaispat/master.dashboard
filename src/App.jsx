import { useState, useEffect, lazy, Suspense } from "react"
import { BrowserRouter as Router, Routes, Route, Navigate, useNavigate, Outlet } from "react-router-dom"
import { Toaster } from "react-hot-toast"
import { supabase } from "./pages/document/lib/supabase"
import { AuthProvider, useAuth } from "./Auth/AuthContext"
import { canAccessModule, moduleByKey, roleLabel } from "./Auth/moduleAccess"
import { isSuperAdminUser } from "./pages/o2d/data/pageAccess"
import MainLayout from "./components/MainLayout"
import ErrorBoundary from "./components/ErrorBoundary"

// --- Lazy Load Pages ---
const Home = lazy(() => import("./pages/Home"))

// Order to Dispatch (O2D) - self-contained module with its own login, sidebar and routing
const O2DModule = lazy(() => import("./pages/o2d/O2DModule"))

// Health & Safety - self-contained module (session from the master login, own sidebar and routes)
const HealthSafetyModule = lazy(() => import("./pages/health-safety/HealthSafetyModule"))

// Billet Tracker - self-contained module (session from the master login, own sidebar and routes)
const BilletModule = lazy(() => import("./pages/billet/BilletModule"))

// Profile of the signed-in user (opened first after login)
const ProfilePage = lazy(() => import("./pages/ProfilePage"))

// Admin-only: which systems (Checklist/Documents/O2D/Health & Safety/Billet Tracker) each user can open
const SystemAccess = lazy(() => import("./pages/admin/SystemAccess"))

// Checklist
const AdminDashboard = lazy(() => import("./pages/checklist/pages/admin/Dashboard"))
const AdminAssignTask = lazy(() => import("./pages/checklist/pages/admin/AssignTask"))
const AdminApproval = lazy(() => import("./pages/checklist/pages/admin/AdminApproval"))
const License = lazy(() => import("./pages/checklist/pages/License"))
const TrainingVideo = lazy(() => import("./pages/checklist/pages/TrainingVideo"))
const SettingsChecklist = lazy(() => import("./pages/checklist/pages/admin/Settings"))
const Profile = lazy(() => import("./pages/checklist/pages/admin/Profile"))
const DelegatedTask = lazy(() => import("./pages/checklist/pages/user/DelegatedTask"))
const UserDashboard = lazy(() => import("./pages/checklist/pages/user/Dashboard"))
const UserTasks = lazy(() => import("./pages/checklist/pages/user/Tasks"))
const CalendarPage = lazy(() => import("./pages/checklist/pages/CalendarPage"))
const MillGatePass = lazy(() => import("./pages/checklist/pages/MillGatePass"))
const Observations = lazy(() => import("./pages/checklist/pages/admin/Observations"))
const HousekeepingFine = lazy(() => import("./pages/checklist/pages/admin/HousekeepingFine"))

const HouseKeepingData = lazy(() => import("./pages/checklist/components/data/HouseKeepingData"))
const StoreData = lazy(() => import("./pages/checklist/components/data/StoreData"))
const AccountData = lazy(() => import("./pages/checklist/components/data/AccountData"))
const AdminData = lazy(() => import("./pages/checklist/components/data/AdminData"))
const SecurityData = lazy(() => import("./pages/checklist/components/data/SecurityData"))
const SlagCrusherData = lazy(() => import("./pages/checklist/components/data/SlagCrusherData"))
const HRData = lazy(() => import("./pages/checklist/components/data/HRData"))
const MGMTData = lazy(() => import("./pages/checklist/components/data/MGMTData"))
const HealthAndSafetyData = lazy(() => import("./pages/checklist/components/data/HealthAndSafetyData"))

// Document
const Layout = lazy(() => import("./pages/document/components/Layout"))
const DashboardDocument = lazy(() => import("./pages/document/pages/Dashboard"))
import ProtectedRouteDocument from "./pages/document/components/ProtectedRoute"
const SettingsDocument = lazy(() => import("./pages/document/pages/Settings"))
const RenewalsManager = lazy(() => import("./pages/document/pages/renewals/RenewalsManager"))
const DocumentsManager = lazy(() => import("./pages/document/pages/document/DocumentsManager"))
const DocumentRenewal = lazy(() => import("./pages/document/pages/document/Renewal"))
const AllSubscriptions = lazy(() => import("./pages/document/pages/subscription/AllSubscriptions"))
const SubscriptionApproval = lazy(() => import("./pages/document/pages/subscription/Approval"))
const SubscriptionPayment = lazy(() => import("./pages/document/pages/subscription/Payment"))

// ==========================================
// GLOBAL AUTH PROTECTION (single login, module access by role & position)
// ==========================================

const ModuleAccessDenied = ({ moduleKey }) => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const moduleName = moduleByKey(moduleKey)?.name || 'this module';

  return (
    <div className="flex-1 w-full min-h-full flex items-center justify-center bg-gray-50 p-4 overflow-y-auto">
      <div className="bg-white p-6 sm:p-8 rounded-2xl shadow-sm border border-gray-100 max-w-md w-full text-center">
        <h2 className="text-lg sm:text-xl mb-2 font-black uppercase text-red-600">Access Denied</h2>
        <p className="text-sm text-gray-500">
          Your account does not have access to <span className="font-semibold text-gray-700">{moduleName}</span>.
          Please contact the administrator.
        </p>
        <div className="mt-4 p-3 rounded-xl bg-gray-50 border border-gray-100 text-left text-xs text-gray-600 space-y-1 break-words">
          <p><span className="font-bold">User:</span> {user?.fullName || user?.username}</p>
          <p><span className="font-bold">Role / Position:</span> {roleLabel(user) || 'Not assigned'}</p>
        </div>
        <button
          onClick={() => navigate('/')}
          className="mt-6 w-full sm:w-auto px-6 py-3 bg-red-600 text-white rounded-xl text-xs font-black uppercase tracking-widest hover:bg-black transition-all shadow-lg shadow-red-200"
        >
          Return to Home
        </button>
      </div>
    </div>
  );
};

// Signed in through the master login + allowed to open the module (no `module`: signed in is enough)
const ModuleRoute = ({ module, children }) => {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex-1 min-h-full flex items-center justify-center bg-[#f8fafc]">
        <div className="flex flex-col items-center gap-4">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-red-600"></div>
          <p className="text-xs font-black text-gray-400 uppercase tracking-widest">SKA Master Dashboard</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/" replace />;
  }

  if (module && !canAccessModule(user, module)) {
    return <ModuleAccessDenied moduleKey={module} />;
  }

  return children;
};

// System Access page: signed in through the master login and the O2D "Super Admin" position -
// only Super Admin grants system access, to regular users and admins alike.
const AdminOnlyRoute = ({ children }) => {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex-1 min-h-full flex items-center justify-center bg-[#f8fafc]">
        <div className="flex flex-col items-center gap-4">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-red-600"></div>
          <p className="text-xs font-black text-gray-400 uppercase tracking-widest">SKA Master Dashboard</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/" replace />;
  }

  if (!isSuperAdminUser(user)) {
    return <Navigate to="/profile" replace />;
  }

  return children;
};

// ==========================================
// CHECKLIST AUTH COMPONENTS (Legacy/Module specific checks)
// ==========================================

const ChecklistDashboardRedirect = () => {
  const role = sessionStorage.getItem("role")
  const targetPath = role === 'admin' ? '/checklist/dashboard/admin' : '/checklist/dashboard/user'
  return <Navigate to={targetPath} replace />
}

// We still keep the detailed permission checks for Checklist
const ChecklistProtectedRoute = ({ children, allowedRoles = [], requiredPermission = null }) => {
  const navigate = useNavigate()
  const [loading, setLoading] = useState(true)
  const [isAuthorized, setIsAuthorized] = useState(false)
  const username = sessionStorage.getItem("username")

  useEffect(() => {
    const checkAccess = async () => {
      if (!username) {
        setLoading(false)
        return
      }

      try {
        const { data: user, error } = await supabase
          .from('users')
          .select('role, user_access, status')
          .eq('username', username)
          .single()

        if (error || !user) {
          console.error("Error verifying user:", error)
          setLoading(false)
          return
        }

        if (user.status === 'inactive') {
          sessionStorage.clear()
          window.location.href = '/login' // Force full reload to auth
          return
        }

        const accessRights = user.user_access || (user.role === 'admin' ? 'all' : '')
        sessionStorage.setItem('role', user.role)
        sessionStorage.setItem('user_access', accessRights)

        let authorized = true
        if (allowedRoles.length > 0 && !allowedRoles.includes(user.role)) {
          authorized = false
        }

        if (requiredPermission && user.role !== 'admin') {
          const permissions = accessRights ? accessRights.split(',') : []
          if (!permissions.includes(requiredPermission)) {
            authorized = false
          }
        }

        setIsAuthorized(authorized)
      } catch (err) {
        console.error("Auth check failed:", err)
      } finally {
        setLoading(false)
      }
    }

    checkAccess()
  }, [username, navigate, allowedRoles, requiredPermission])

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="flex flex-col items-center gap-2">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-red-600"></div>
          <p className="text-xs text-gray-500 uppercase tracking-widest font-bold">Verifying Module Access...</p>
        </div>
      </div>
    )
  }

  if (!isAuthorized) {
    const role = sessionStorage.getItem('role')
    const dashboardPath = role === 'admin' ? '/checklist/dashboard/admin' : '/checklist/dashboard/user'

    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 text-red-600 font-bold p-4 text-center">
        <div className="bg-white p-8 rounded-2xl shadow-sm border border-gray-100 max-w-md w-full">
          <h2 className="text-xl mb-2 font-black uppercase">Access Denied</h2>
          <p className="text-sm text-gray-500 font-normal">
            You do not have permission to view the <span className="font-semibold text-gray-700">{requiredPermission || 'requested'}</span> page.
          </p>
          <button
            onClick={() => navigate('/')}
            className="mt-6 px-6 py-3 bg-red-600 text-white rounded-xl text-xs font-black uppercase tracking-widest hover:bg-black transition-all shadow-lg shadow-red-200"
          >
            Return to Home
          </button>
        </div>
      </div>
    )
  }

  return children
}



// ==========================================
// MAIN APP COMPONENT
// ==========================================

function AppRoutes() {
  return (
    <Routes>
      {/* --- Public Landing Page --- */}
      <Route path="/" element={<MainLayout />}>
        <Route index element={<Home />} />

        {/* --- Profile of the signed-in user (first page after login) --- */}
        <Route path="profile" element={<ModuleRoute><ProfilePage /></ModuleRoute>} />

        {/* --- Admin-only: assign which systems each user can open --- */}
        <Route path="system-access" element={<AdminOnlyRoute><SystemAccess /></AdminOnlyRoute>} />

        {/* --- Protected Checklist Module --- */}
        <Route path="checklist" element={<ModuleRoute module="checklist"><Outlet /></ModuleRoute>}>
          <Route index element={<ChecklistDashboardRedirect />} />
          <Route path="dashboard" element={<ChecklistDashboardRedirect />} />

          <Route path="dashboard/admin" element={
            <ChecklistProtectedRoute requiredPermission="dashboard" allowedRoles={['admin']}>
              <AdminDashboard />
            </ChecklistProtectedRoute>
          } />

          <Route path="dashboard/user" element={
            <ChecklistProtectedRoute requiredPermission="dashboard">
              <UserDashboard />
            </ChecklistProtectedRoute>
          } />

          <Route path="dashboard/user/tasks" element={
            <ChecklistProtectedRoute requiredPermission="dashboard">
              <UserTasks />
            </ChecklistProtectedRoute>
          } />

          {/* Checklist Data Routes */}
          <Route path="dashboard/data/housekeeping" element={<ChecklistProtectedRoute requiredPermission="dashboard"><HouseKeepingData /></ChecklistProtectedRoute>} />
          <Route path="dashboard/data/store" element={<ChecklistProtectedRoute requiredPermission="dashboard"><StoreData /></ChecklistProtectedRoute>} />
          <Route path="dashboard/data/account" element={<ChecklistProtectedRoute requiredPermission="dashboard"><AccountData /></ChecklistProtectedRoute>} />
          <Route path="dashboard/data/admin" element={<ChecklistProtectedRoute requiredPermission="dashboard"><AdminData /></ChecklistProtectedRoute>} />
          <Route path="dashboard/data/security" element={<ChecklistProtectedRoute requiredPermission="dashboard"><SecurityData /></ChecklistProtectedRoute>} />
          <Route path="dashboard/data/slag-crusher" element={<ChecklistProtectedRoute requiredPermission="dashboard"><SlagCrusherData /></ChecklistProtectedRoute>} />
          <Route path="dashboard/data/hr" element={<ChecklistProtectedRoute requiredPermission="dashboard"><HRData /></ChecklistProtectedRoute>} />
          <Route path="dashboard/data/mgmt" element={<ChecklistProtectedRoute requiredPermission="dashboard"><MGMTData /></ChecklistProtectedRoute>} />
          <Route path="dashboard/data/health-and-safety" element={<ChecklistProtectedRoute requiredPermission="dashboard"><HealthAndSafetyData /></ChecklistProtectedRoute>} />

          {/* Checklist Admin Routes */}
          <Route path="dashboard/assign-task" element={<ChecklistProtectedRoute requiredPermission="assign_task"><AdminAssignTask /></ChecklistProtectedRoute>} />
          <Route path="dashboard/admin/approval" element={<ChecklistProtectedRoute requiredPermission="assign_task" allowedRoles={['admin']}><AdminApproval /></ChecklistProtectedRoute>} />
          <Route path="dashboard/license" element={<ChecklistProtectedRoute requiredPermission="license"><License /></ChecklistProtectedRoute>} />
          <Route path="dashboard/traning-video" element={<ChecklistProtectedRoute requiredPermission="training"><TrainingVideo /></ChecklistProtectedRoute>} />
          <Route path="dashboard/profile" element={<ChecklistProtectedRoute requiredPermission="profile"><Profile /></ChecklistProtectedRoute>} />
          <Route path="dashboard/delegated-tasks" element={<ChecklistProtectedRoute requiredPermission="delegated_tasks"><DelegatedTask /></ChecklistProtectedRoute>} />
          <Route path="dashboard/settings" element={<ChecklistProtectedRoute requiredPermission="settings"><SettingsChecklist /></ChecklistProtectedRoute>} />
          <Route path="dashboard/calendar" element={<ChecklistProtectedRoute requiredPermission="dashboard"><CalendarPage /></ChecklistProtectedRoute>} />
          <Route path="dashboard/mill-gate-pass" element={<ChecklistProtectedRoute requiredPermission="dashboard"><MillGatePass /></ChecklistProtectedRoute>} />
          <Route path="dashboard/housekeeping-fine" element={<ChecklistProtectedRoute requiredPermission="housekeeping_fine"><HousekeepingFine /></ChecklistProtectedRoute>} />
          <Route path="dashboard/observations" element={<ChecklistProtectedRoute requiredPermission="observations" allowedRoles={['admin']}><Observations /></ChecklistProtectedRoute>} />
        </Route>

        {/* --- Protected Document Module --- */}
        <Route path="documents" element={<ModuleRoute module="documents"><Outlet /></ModuleRoute>}>
          <Route index element={<Navigate to="app" replace />} />

          <Route path="app" element={
            <ProtectedRouteDocument>
              <Layout />
            </ProtectedRouteDocument>
          }>
            <Route index element={<DashboardDocument />} />
            <Route path="document">
              <Route index element={<DocumentsManager />} />
              <Route path="renewal" element={<DocumentRenewal />} />
            </Route>
            <Route path="renewal" element={<RenewalsManager />} />
            <Route path="subscription">
              <Route index element={<Navigate to="all" replace />} />
              <Route path="all" element={<AllSubscriptions />} />
              <Route path="approval" element={<SubscriptionApproval />} />
              <Route path="payment" element={<SubscriptionPayment />} />
            </Route>
            <Route path="settings" element={<SettingsDocument />} />
          </Route>
        </Route>

        {/* Redirect old module login pages to main home if already logged in */}
        <Route path="checklist/login" element={<Navigate to="/" replace />} />
        <Route path="documents/login" element={<Navigate to="/" replace />} />

        {/* --- Protected Order to Dispatch (O2D) Module --- */}
        <Route path="o2d/*" element={<ModuleRoute module="o2d"><O2DModule /></ModuleRoute>} />

        {/* --- Protected Health & Safety Module --- */}
        <Route path="health-safety/*" element={<ModuleRoute module="health-safety"><HealthSafetyModule /></ModuleRoute>} />

        {/* --- Protected Billet Tracker Module --- */}
        <Route path="billet/*" element={<ModuleRoute module="billet"><BilletModule /></ModuleRoute>} />
      </Route>

      {/* Catch all */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

const FallbackLoader = () => (
  <div className="min-h-screen flex items-center justify-center bg-gray-50">
    <div className="flex flex-col items-center gap-4">
      <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-red-600"></div>
      <p className="text-xs font-black text-gray-400 uppercase tracking-widest">Loading...</p>
    </div>
  </div>
);

function App() {
  return (
    <ErrorBoundary>
      <Router future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <AuthProvider>
          <Toaster position="top-right" />
          <Suspense fallback={<FallbackLoader />}>
            <AppRoutes />
          </Suspense>
        </AuthProvider>
      </Router>
    </ErrorBoundary>
  )
}

export default App;
