/**
 * Single sign-on for the modules that keep their own session in the browser.
 * The master login reads the user's row from `users` once, then writes each module's session
 * in exactly the shape that module's old login used to write, so module code keeps working unchanged.
 * The master logout ends all of them.
 */

// O2D: same key and shape as pages/o2d/api/authApi.js (full users row without the password)
export const O2D_SESSION_KEY = 'skai_auth_session';

// Browser keys left by the removed Retail module; cleared on logout
const LEGACY_RETAIL_KEYS = ['isAuthenticated', 'currentUser', 'userType'];

const withoutPassword = (record) => {
  const safe = { ...(record || {}) };
  delete safe.password;
  return safe;
};

function writeO2DSession(record) {
  const safe = withoutPassword(record);
  localStorage.setItem(O2D_SESSION_KEY, JSON.stringify({ ...safe, name: safe.full_name || safe.username }));
}

// Health & Safety: same keys and user shape as pages/health-safety/context/AuthContext.tsx login()
// (its AuthProvider restores the user from these keys and re-derives the role from the users table)
const HS_KEYS = {
  ACTIVE_USER_ID: 'ehs_active_user_id',
  LOGGED_IN_EMP_ID: 'ehs_logged_in_emp_id',
  USER_ROLE: 'ehs_user_role',
  USER_DATA: 'ehs_user_data',
};

// Same role rule as the H&S login: admin role/username -> ADMIN, position HEALTH AND SAFETY -> officer
function hsRoleOf(record) {
  const rawDbRole = String(record.role || '').trim();
  const isDbAdmin = rawDbRole.toLowerCase() === 'admin' || String(record.username || '').toLowerCase() === 'admin';
  const isOfficerRole = String(record.position || '').trim().toUpperCase() === 'HEALTH AND SAFETY';
  return isDbAdmin ? 'ADMIN' : (isOfficerRole ? 'HEALTH_SAFETY_OFFICER' : (rawDbRole || 'EMPLOYEE'));
}

function writeHealthSafetySession(record) {
  const rawEmpId = record.emp_id ?? record.id ?? record.employee_id;
  const empId = Number(rawEmpId);
  // H&S identifies users by emp_id; its AuthProvider also matches by username when emp_id is missing
  const sessionId = Number.isFinite(empId) && rawEmpId !== null && rawEmpId !== undefined ? String(empId) : String(record.username);
  const role = hsRoleOf(record);

  const userObj = {
    emp_id: empId,
    id: String(empId),
    employee_id: String(empId),
    full_name: record.full_name || record.name || '',
    username: record.username || '',
    email: record.email || record.username || '',
    // password is never stored in the browser
    department: record.department,
    department_name: typeof record.department === 'string' ? record.department : (record.department?.name || null),
    role,
    raw_role: record.role,
    status: record.status || 'active',
    is_active: record.status !== 'inactive',
    user_access: record.user_access,
    dept_id: record.dept_id ? Number(record.dept_id) : null,
    mobile_number: record.mobile_number,
    phone: record.mobile_number,
    position: record.position,
    created_at: record.created_at || new Date().toISOString(),
    updated_at: record.created_at || new Date().toISOString(),
    profile_photo: `https://ui-avatars.com/api/?name=${encodeURIComponent(record.full_name || 'User')}&background=b91c1c&color=fff`,
  };

  localStorage.setItem(HS_KEYS.ACTIVE_USER_ID, sessionId);
  localStorage.setItem(HS_KEYS.LOGGED_IN_EMP_ID, sessionId);
  localStorage.setItem(HS_KEYS.USER_ROLE, role);
  localStorage.setItem(HS_KEYS.USER_DATA, JSON.stringify(userObj));
}

/** Starts (or refreshes) every module session from the users row. */
export function startModuleSessions(record) {
  if (!record?.username) return;
  try {
    writeO2DSession(record);
  } catch (err) {
    console.error('Could not start O2D session:', err);
  }
  try {
    writeHealthSafetySession(record);
  } catch (err) {
    console.error('Could not start Health & Safety session:', err);
  }
}

/** Ends every module session (called by the single master logout). */
export function endModuleSessions() {
  try {
    localStorage.removeItem(O2D_SESSION_KEY);
    Object.values(HS_KEYS).forEach((key) => localStorage.removeItem(key));
    LEGACY_RETAIL_KEYS.forEach((key) => localStorage.removeItem(key));
  } catch (err) {
    console.error('Could not clear module sessions:', err);
  }
}
