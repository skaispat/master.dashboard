import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { supabase } from '../pages/document/lib/supabase';
import useAuthStore from '../pages/document/store/authStore';
import { startModuleSessions, endModuleSessions } from './moduleSessions';

/**
 * Single login for the whole MasterDashboard (Checklist, Documents, O2D, Health & Safety).
 * The `users` row read at login (role, position, status, user_access, sales_access, ...) decides
 * which modules the user can open (see moduleAccess.js), and every module session is started from it.
 */

const AuthContext = createContext();

// Full signed-in user (users row without password) for this browser tab
const MASTER_USER_KEY = 'master_user';

const toMasterUser = (data) => {
  const safe = { ...data };
  delete safe.password;
  return {
    ...safe,
    username: data.username,
    role: data.role,
    position: data.position || '',
    fullName: data.full_name,
    department: data.department,
    access: data.user_access || (data.role === 'admin' ? 'all' : ''),
  };
};

// Keys the Checklist / Documents modules already read, plus the full user for role & position
const persistMasterUser = (user) => {
  sessionStorage.setItem('username', user.username);
  sessionStorage.setItem('role', user.role);
  sessionStorage.setItem('department', user.department || '');
  sessionStorage.setItem('user_access', user.access);
  sessionStorage.setItem('position', user.position || '');
  sessionStorage.setItem(MASTER_USER_KEY, JSON.stringify(user));
};

// Sync with Document App Store
const syncDocumentStore = (user) => {
  useAuthStore.setState({
    isAuthenticated: true,
    currentUser: {
      id: user.username,
      fullName: user.fullName,
      role: user.role,
      permissions: user.access ? user.access.split(',') : [],
    },
  });
};

const readSavedUser = () => {
  const savedUsername = sessionStorage.getItem('username');
  if (!savedUsername) return null;
  try {
    const full = JSON.parse(sessionStorage.getItem(MASTER_USER_KEY) || 'null');
    if (full && full.username === savedUsername) return full;
  } catch {
    // fall through to the basic keys
  }
  // Session from before single sign-on: only the basic keys exist until the row is re-read
  return {
    username: savedUsername,
    role: sessionStorage.getItem('role'),
    position: sessionStorage.getItem('position') || '',
    department: sessionStorage.getItem('department') || '',
    access: sessionStorage.getItem('user_access') || '',
    isPartial: true,
  };
};

export const AuthProvider = ({ children }) => {
  // Restore synchronously so module sessions exist before any module mounts
  const [user, setUser] = useState(() => {
    const saved = readSavedUser();
    if (saved && !saved.isPartial) startModuleSessions(saved);
    return saved;
  });
  // A partial (old) session waits for the users row to be re-read before modules open
  const [loading, setLoading] = useState(() => Boolean(user?.isPartial));

  const applyUser = useCallback((data) => {
    const masterUser = toMasterUser(data);
    persistMasterUser(masterUser);
    syncDocumentStore(masterUser);
    startModuleSessions(data);
    setUser(masterUser);
    return masterUser;
  }, []);

  const logout = useCallback(() => {
    endModuleSessions();
    sessionStorage.clear();
    useAuthStore.setState({ isAuthenticated: false, currentUser: null });
    setUser(null);
  }, []);

  // Writes a full { systems, showOnlyAssigned } object to one user's users.system_access row.
  // Callers build `nextSystemAccess` from getSystemAccess(theirCurrentRow) merged with their change,
  // so this never has to re-fetch the row first. Used by an admin's own "show only assigned" toggle
  // and by the System Access admin page.
  const updateSystemAccess = useCallback(async (username, nextSystemAccess) => {
    try {
      if (!username) throw new Error('No user to update');

      const { data, error } = await supabase
        .from('users')
        .update({ system_access: nextSystemAccess })
        .eq('username', username)
        .select()
        .single();
      if (error) throw error;

      // Only resync the live session when it's the signed-in user's own row
      if (user?.username === username) applyUser(data);

      return { success: true, user: data };
    } catch (err) {
      return { success: false, error: err.message };
    }
  }, [user, applyUser]);

  // Re-read the users row on page load so role / position / access changes apply without re-login
  useEffect(() => {
    const savedUsername = sessionStorage.getItem('username');
    // Not signed in: nothing to refresh (loading already starts as false)
    if (!savedUsername) return;
    let cancelled = false;
    (async () => {
      try {
        const { data, error } = await supabase
          .from('users')
          .select('*')
          .eq('username', savedUsername)
          .maybeSingle();
        if (cancelled) return;
        if (error) throw error;
        if (!data || data.status === 'inactive') {
          logout();
        } else {
          applyUser(data);
        }
      } catch (err) {
        // Network / offline: keep the saved session
        console.error('Could not refresh user access:', err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [applyUser, logout]);

  // Re-read the signed-in user's row (e.g. after their own page access changed in a module)
  const refreshUser = useCallback(async () => {
    const username = sessionStorage.getItem('username');
    if (!username) return;
    const { data, error } = await supabase.from('users').select('*').eq('username', username).maybeSingle();
    if (error) return; // keep the current session if the database is unreachable
    if (!data || data.status === 'inactive') logout();
    else applyUser(data);
  }, [applyUser, logout]);

  const login = async (username, password) => {
    try {
      const cleanId = username.trim();
      let { data, error } = await supabase
        .from('users')
        .select('*')
        .eq('username', cleanId)
        .maybeSingle();

      if (error) throw error;

      // O2D users may also sign in with their mobile number
      if (!data) {
        const { data: byMobile, error: mobileError } = await supabase
          .from('users')
          .select('*')
          .eq('mobile_number', cleanId)
          .maybeSingle();
        if (mobileError) throw mobileError;
        data = byMobile;
      }

      if (!data) throw new Error('User not found');

      if (data.password === password.trim()) {
        if (data.status === 'inactive') {
          throw new Error('Account is inactive');
        }

        const masterUser = applyUser(data);
        return { success: true, user: masterUser };
      } else {
        throw new Error('Invalid password');
      }
    } catch (err) {
      return { success: false, error: err.message };
    }
  };

  return (
    <AuthContext.Provider value={{ user, login, logout, loading, updateSystemAccess, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
