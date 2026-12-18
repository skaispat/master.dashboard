import React, { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { Search, ShieldCheck, Lock, User as UserIcon } from 'lucide-react';
import { supabase } from '../document/lib/supabase';
import { useAuth } from '../../Auth/AuthContext';
import { MODULES, getSystemAccess, isAdminRole } from '../../Auth/moduleAccess';
import { isSuperAdminUser } from '../o2d/data/pageAccess';
import { ModuleShell, ModuleToolbar, MODULE_MAIN_CLASS } from '../../components/ModuleLayout';

/**
 * Super Admin-only page: which of the 5 systems (Checklist / Documents / O2D / Health & Safety / Billet Tracker)
 * each user can open, stored in users.system_access ({ systems: [...], showOnlyAssigned }).
 * Only the O2D "Super Admin" position can open this page and grant access - not even a plain
 * admin can change it for themselves or anyone else. An admin row's "Full Access" switch is the
 * showOnlyAssigned flag: on = that admin bypasses and sees every system; off = they're limited to
 * the systems checked for them here, same as a regular user.
 */
const SystemAccess = () => {
  const { updateSystemAccess } = useAuth();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [savingKey, setSavingKey] = useState(null);

  const fetchUsers = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('users')
        .select('emp_id, username, full_name, role, position, department, status, system_access')
        .order('emp_id', { ascending: true });
      if (error) throw error;
      setUsers(data || []);
    } catch (err) {
      toast.error(err.message || 'Could not load users');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return users;
    return users.filter((u) =>
      u.full_name?.toLowerCase().includes(q) ||
      u.username?.toLowerCase().includes(q) ||
      u.department?.toLowerCase().includes(q)
    );
  }, [users, search]);

  const writeAccess = async (targetUser, current, nextSystemAccess, revertKey) => {
    setSavingKey(revertKey);
    // Optimistic update so the control responds immediately
    setUsers((prev) => prev.map((u) => (u.username === targetUser.username ? { ...u, system_access: nextSystemAccess } : u)));

    const result = await updateSystemAccess(targetUser.username, nextSystemAccess);
    setSavingKey(null);
    if (!result.success) {
      toast.error(result.error || 'Could not update access');
      // Revert on failure
      setUsers((prev) => prev.map((u) => (u.username === targetUser.username ? { ...u, system_access: current } : u)));
    }
  };

  const toggleSystem = (targetUser, moduleKey, checked) => {
    const current = getSystemAccess(targetUser);
    const systems = checked
      ? [...current.systems, moduleKey]
      : current.systems.filter((k) => k !== moduleKey);
    writeAccess(targetUser, current, { ...current, systems }, `${targetUser.username}:${moduleKey}`);
  };

  const toggleFullAccess = (targetUser, fullAccess) => {
    const current = getSystemAccess(targetUser);
    writeAccess(targetUser, current, { ...current, showOnlyAssigned: !fullAccess }, `${targetUser.username}:fullAccess`);
  };

  return (
    <ModuleShell>
      <div className="flex flex-1 flex-col min-w-0 overflow-hidden">
        <ModuleToolbar title="System Access" />

        <main className={MODULE_MAIN_CLASS}>
          <div className="max-w-6xl mx-auto space-y-4 md:space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h1 className="text-xl font-black text-gray-900">System Access</h1>
                <p className="text-sm text-gray-500 mt-1">
                  Super Admin only. Pick which systems each user's tab shows for. An admin's "Full Access"
                  switch decides whether that admin sees every system or only the ones checked here.
                </p>
              </div>
            </div>

            <div className="relative w-full sm:max-w-md">
              <Search className="absolute left-3.5 top-2.5 text-gray-400" size={18} />
              <input
                type="text"
                placeholder="Search by name, username or department..."
                className="w-full pl-11 pr-4 py-2 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-red-600/10 focus:border-red-600 transition-all text-sm bg-white"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
              {loading ? (
                <div className="p-10 flex flex-col items-center gap-3 text-gray-400">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-red-600"></div>
                  <p className="text-xs font-bold uppercase tracking-widest">Loading users...</p>
                </div>
              ) : filteredUsers.length === 0 ? (
                <div className="p-10 flex flex-col items-center gap-2 text-gray-400">
                  <UserIcon size={32} className="opacity-20" />
                  <p className="text-sm">No users found.</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-gray-50">
                    <thead>
                      <tr className="bg-gray-50/50">
                        <th className="px-4 sm:px-6 py-4 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">User</th>
                        <th className="px-4 py-4 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Role</th>
                        <th className="px-4 py-4 text-center text-xs font-semibold text-gray-500 uppercase tracking-wider">Full Access</th>
                        {MODULES.map((m) => (
                          <th key={m.key} className="px-4 py-4 text-center text-xs font-semibold text-gray-500 uppercase tracking-wider">
                            {m.name}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-50 bg-white">
                      {filteredUsers.map((u) => {
                        const admin = isAdminRole(u);
                        const superAdmin = isSuperAdminUser(u);
                        const { systems, showOnlyAssigned } = getSystemAccess(u);
                        // Only a plain admin (never Super Admin) can bypass the systems list at all
                        const canHaveFullAccess = admin && !superAdmin;
                        const fullAccessOn = canHaveFullAccess && !showOnlyAssigned;
                        const fullAccessKey = `${u.username}:fullAccess`;
                        return (
                          <tr key={u.username} className={u.status === 'inactive' ? 'bg-gray-50 opacity-60' : 'hover:bg-gray-50/60'}>
                            <td className="px-4 sm:px-6 py-4 whitespace-nowrap">
                              <div className="text-sm font-semibold text-gray-900">{u.full_name || u.username}</div>
                              <div className="text-xs text-gray-500">@{u.username}{u.department ? ` · ${u.department}` : ''}</div>
                            </td>
                            <td className="px-4 py-4 whitespace-nowrap">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium ${admin
                                  ? 'bg-purple-50 text-purple-700 ring-1 ring-inset ring-purple-100'
                                  : 'bg-blue-50 text-blue-700 ring-1 ring-inset ring-blue-100'
                                  }`}>
                                  {admin && <ShieldCheck size={12} />}
                                  {u.role}
                                </span>
                                {superAdmin && (
                                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium bg-amber-50 text-amber-700 ring-1 ring-inset ring-amber-100">
                                    <ShieldCheck size={12} /> Super Admin
                                  </span>
                                )}
                              </div>
                            </td>
                            <td className="px-4 py-4 text-center">
                              {canHaveFullAccess ? (
                                <label className="relative inline-flex items-center cursor-pointer" title="On: sees every system. Off: limited to the systems checked for them.">
                                  <input
                                    type="checkbox"
                                    className="sr-only peer"
                                    checked={fullAccessOn}
                                    disabled={savingKey === fullAccessKey}
                                    onChange={(e) => toggleFullAccess(u, e.target.checked)}
                                  />
                                  <div className="w-9 h-5 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-red-600 peer-disabled:opacity-50"></div>
                                </label>
                              ) : (
                                <span className="text-gray-300">—</span>
                              )}
                            </td>
                            {MODULES.map((m) => {
                              const key = `${u.username}:${m.key}`;
                              return (
                                <td key={m.key} className="px-4 py-4 text-center">
                                  <input
                                    type="checkbox"
                                    className="h-4 w-4 rounded border-gray-300 text-red-600 focus:ring-red-600/20 disabled:opacity-40"
                                    checked={systems.includes(m.key)}
                                    disabled={savingKey === key || fullAccessOn}
                                    onChange={(e) => toggleSystem(u, m.key, e.target.checked)}
                                    title={fullAccessOn ? 'Full Access is on - this admin already sees every system' : undefined}
                                  />
                                </td>
                              );
                            })}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="flex items-start gap-2 text-xs text-gray-400">
              <Lock size={14} className="shrink-0 mt-0.5" />
              <p>A user with no systems checked (and Full Access off) sees no module tabs at all.</p>
            </div>
          </div>
        </main>
      </div>
    </ModuleShell>
  );
};

export default SystemAccess;
