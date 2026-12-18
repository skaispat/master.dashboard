import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  User, AtSign, Phone, Building2, Briefcase, ShieldCheck, BadgeCheck, CalendarDays, Hash,
  Factory, KeyRound, LayoutGrid, ClipboardCheck, FileText, Truck, HardHat, ArrowRight, Lock,
} from 'lucide-react';
import { useAuth } from '../Auth/AuthContext';
import { accessibleModules, isAdminRole } from '../Auth/moduleAccess';
import { supabase } from './document/lib/supabase';
import { APP_PAGES, normalizePageAccess, isSuperAdminUser } from './o2d/data/pageAccess';
import { PAGE_ACCESS as BILLET_PAGES } from './billet/lib/pages';
import { isManager as isBilletManager, accessList as billetAccessList } from './billet/lib/auth';
import { ModuleShell, ModuleToolbar, MODULE_MAIN_CLASS } from '../components/ModuleLayout';

/**
 * Profile page shown first after login: every column of the signed-in user's `users` row
 * (password is never loaded into the browser session, so it is never shown), with department
 * and firm names looked up, and the systems / pages the user can open.
 */

const MODULE_ICONS = {
  checklist: ClipboardCheck,
  documents: FileText,
  o2d: Truck,
  'health-safety': HardHat,
  billet: Factory,
};

const tokensOf = (value) =>
  String(value || '')
    .split(',')
    .map((t) => t.trim())
    .filter(Boolean);

const formatDate = (value) => {
  if (!value) return '';
  const d = new Date(value);
  return Number.isNaN(d.getTime())
    ? String(value)
    : d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
};

// "assign_task" -> "Assign Task", "dept:health-and-safety" -> "Dept: Health And Safety"
const prettyToken = (token) =>
  token
    .replace(/^dept:/, 'Dept: ')
    .replace(/[_-]+/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());

const Card = ({ title, icon: Icon, children, className = '' }) => (
  <section className={`bg-white rounded-xl border border-gray-100 shadow-sm ${className}`}>
    <header className="flex items-center gap-2 px-4 sm:px-5 py-3 border-b border-gray-100">
      {Icon && <Icon size={16} className="text-red-600 shrink-0" />}
      <h2 className="text-xs font-black uppercase tracking-widest text-gray-900">{title}</h2>
    </header>
    <div className="p-4 sm:p-5">{children}</div>
  </section>
);

const isEmpty = (value) => value === null || value === undefined || String(value).trim() === '';

// A field whose column is empty is not shown at all (no label)
const Field = ({ icon: Icon, label, value, mono = false }) => (isEmpty(value) ? null : (
  <div className="flex items-start gap-2 sm:gap-3 min-w-0">
    <div className="h-7 w-7 sm:h-9 sm:w-9 shrink-0 rounded-lg bg-gray-50 border border-gray-100 flex items-center justify-center text-gray-400 [&>svg]:h-3.5 [&>svg]:w-3.5 sm:[&>svg]:h-4 sm:[&>svg]:w-4">
      <Icon size={16} />
    </div>
    <div className="min-w-0">
      <p className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wide sm:tracking-wider text-gray-400 leading-tight">{label}</p>
      <p className={`text-[13px] sm:text-sm font-semibold text-gray-900 break-words [overflow-wrap:anywhere] leading-snug ${mono ? 'font-mono' : ''}`}>{value}</p>
    </div>
  </div>
));

const Chip = ({ children, tone = 'gray' }) => {
  const tones = {
    gray: 'bg-gray-50 text-gray-700 border-gray-200',
    red: 'bg-red-50 text-red-700 border-red-100',
    green: 'bg-emerald-50 text-emerald-700 border-emerald-100',
    blue: 'bg-sky-50 text-sky-700 border-sky-100',
  };
  return (
    <span className={`inline-flex items-center gap-1 px-2 sm:px-2.5 py-0.5 sm:py-1 rounded-md border text-[11px] sm:text-xs font-semibold max-w-full break-words ${tones[tone]}`}>
      {children}
    </span>
  );
};

const ProfilePage = () => {
  const { user } = useAuth();
  const [department, setDepartment] = useState(null);
  const [firms, setFirms] = useState([]);

  // Department name (users.dept_id -> departments) and firm names (users.firm_id -> firms)
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const firmIds = tokensOf(user?.firm_id);
        const [deptRes, firmRes] = await Promise.all([
          user?.dept_id
            ? supabase.from('departments').select('dept_id, dept_name, dept_code, location').eq('dept_id', user.dept_id).maybeSingle()
            : Promise.resolve({ data: null }),
          firmIds.length
            ? supabase.from('firms').select('id, name, type').in('id', firmIds)
            : Promise.resolve({ data: [] }),
        ]);
        if (cancelled) return;
        setDepartment(deptRes?.data || null);
        setFirms(firmRes?.data || []);
      } catch (err) {
        console.error('Could not load profile details:', err);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [user?.dept_id, user?.firm_id]);

  const modules = useMemo(() => accessibleModules(user), [user]);
  const checklistPermissions = useMemo(() => tokensOf(user?.user_access ?? user?.access), [user]);
  const isSuperAdmin = isSuperAdminUser(user);
  const o2dPages = useMemo(() => {
    const access = normalizePageAccess(user?.sales_access);
    return APP_PAGES.filter((p) => access[p.id]).map((p) => ({ label: p.label, level: access[p.id] }));
  }, [user]);

  const billetPages = useMemo(() => {
    if (!user) return [];
    const keys = isBilletManager(user) ? BILLET_PAGES.map((p) => p.key) : billetAccessList(user);
    return BILLET_PAGES.filter((p) => keys.includes(p.key)).map((p) => p.label);
  }, [user]);

  if (!user) return null;

  const isActive = String(user.status || '').toLowerCase() === 'active';
  const displayName = user.full_name || user.fullName || user.username;
  const firmIds = tokensOf(user.firm_id);
  const departmentLabel = department
    ? [department.dept_name, department.dept_code && `(${department.dept_code})`].filter(Boolean).join(' ')
    : user.department;

  return (
    <ModuleShell>
      <div className="flex flex-1 flex-col min-w-0 overflow-hidden">
        <ModuleToolbar title="My Profile" />

        <main className={MODULE_MAIN_CLASS}>
          <div className="max-w-6xl mx-auto space-y-4 md:space-y-6">
            {/* Header: avatar beside name on every screen; badges below (full width on phones) */}
            <section className="bg-white rounded-xl border border-gray-100 shadow-sm p-4 sm:p-6 grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 gap-y-3 sm:gap-x-4 sm:gap-y-2">
              <div className="h-12 w-12 sm:h-16 sm:w-16 sm:row-span-2 shrink-0 rounded-xl bg-red-600 text-white flex items-center justify-center text-xl sm:text-2xl font-black shadow-md shadow-red-900/20">
                {String(displayName || 'U').charAt(0).toUpperCase()}
              </div>
              <div className="min-w-0 sm:self-end">
                <h1 className="text-base sm:text-xl font-black text-gray-900 leading-tight truncate" title={displayName}>{displayName}</h1>
                <p className="text-xs sm:text-sm text-gray-500 font-medium truncate" title={`@${user.username}`}>@{user.username}</p>
              </div>
              <div className="col-span-2 sm:col-span-1 sm:col-start-2 sm:self-start flex flex-wrap gap-1.5 sm:gap-2">
                {user.position && <Chip tone="red">{user.position}</Chip>}
                <Chip tone={isAdminRole(user) ? 'blue' : 'gray'}>Role: {user.role || 'user'}</Chip>
                <Chip tone={isActive ? 'green' : 'gray'}>
                  <span className={`h-1.5 w-1.5 rounded-full ${isActive ? 'bg-emerald-500' : 'bg-gray-400'}`} />
                  {isActive ? 'Active' : user.status || 'Unknown'}
                </Chip>
              </div>
            </section>

            {/* Details from the users table */}
            <Card title="Profile Details" icon={User}>
              <div className="grid grid-cols-2 xl:grid-cols-3 gap-x-3 gap-y-4 sm:gap-5">
                <Field icon={Hash} label="Employee ID" value={user.emp_id != null ? `#${user.emp_id}` : ''} mono />
                <Field icon={User} label="Full Name" value={displayName} />
                <Field icon={AtSign} label="Username" value={user.username} />
                <Field icon={Phone} label="Mobile Number" value={user.mobile_number} />
                <Field icon={Building2} label="Department" value={departmentLabel} />
                <Field icon={Building2} label="Department Location" value={department?.location} />
                <Field icon={Briefcase} label="Position" value={user.position} />
                <Field icon={ShieldCheck} label="Role" value={user.role} />
                <Field icon={BadgeCheck} label="Status" value={user.status} />
                <Field icon={CalendarDays} label="Member Since" value={formatDate(user.created_at)} />
                <Field
                  icon={Factory}
                  label="Firm Access"
                  value={
                    firmIds.length === 0
                      ? ''
                      : firms.length
                        ? firms.map((f) => f.name).join(', ')
                        : firmIds.map((id) => `Firm #${id}`).join(', ')
                  }
                />
                <Field icon={Lock} label="Password" value="Hidden for security" />
              </div>
            </Card>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 md:gap-6">
              {/* Systems */}
              <Card title="My Systems" icon={LayoutGrid}>
                {modules.length === 0 ? (
                  <p className="text-sm text-gray-500">No systems are assigned to your account. Please contact the administrator.</p>
                ) : (
                  <div className="grid grid-cols-2 gap-2">
                    {modules.map((m) => {
                      const Icon = MODULE_ICONS[m.key] || LayoutGrid;
                      return (
                        <Link
                          key={m.key}
                          to={m.href}
                          className="group flex items-center gap-2 sm:gap-3 px-2.5 sm:px-3 py-2.5 rounded-lg border border-gray-100 bg-gray-50 hover:bg-red-50 hover:border-red-100 transition-colors min-w-0"
                        >
                          <Icon size={18} className="text-gray-400 group-hover:text-red-600 shrink-0" />
                          <span className="flex-1 min-w-0 text-[13px] sm:text-sm font-semibold text-gray-700 group-hover:text-red-700 truncate">{m.name}</span>
                          <ArrowRight size={14} className="hidden sm:block text-gray-300 group-hover:text-red-600 shrink-0" />
                        </Link>
                      );
                    })}
                  </div>
                )}
              </Card>

              {/* Access (groups with no permissions are not shown; card hidden when there are none) */}
              {(checklistPermissions.length > 0 || isSuperAdmin || o2dPages.length > 0 || billetPages.length > 0) && (
                <Card title="Access & Permissions" icon={KeyRound}>
                  <div className="space-y-4">
                    {checklistPermissions.length > 0 && (
                      <div>
                        <p className="text-[11px] font-bold uppercase tracking-wider text-gray-400 mb-2">Checklist / Documents (user_access)</p>
                        <div className="flex flex-wrap gap-1.5">
                          {checklistPermissions.map((p) => (
                            <Chip key={p} tone={p === 'all' ? 'red' : 'gray'}>{p === 'all' ? 'All permissions' : prettyToken(p)}</Chip>
                          ))}
                        </div>
                      </div>
                    )}

                    {(isSuperAdmin || o2dPages.length > 0) && (
                      <div>
                        <p className="text-[11px] font-bold uppercase tracking-wider text-gray-400 mb-2">O2D Pages (sales_access)</p>
                        {isSuperAdmin ? (
                          <Chip tone="red">Super Admin: full access to every page</Chip>
                        ) : (
                          <div className="flex flex-wrap gap-1.5">
                            {o2dPages.map((p) => (
                              <Chip key={p.label} tone={p.level === 'edit' ? 'blue' : 'gray'}>
                                {p.label} · {p.level === 'edit' ? 'Edit' : 'View'}
                              </Chip>
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    {billetPages.length > 0 && (
                      <div>
                        <p className="text-[11px] font-bold uppercase tracking-wider text-gray-400 mb-2">Billet Tracker Pages (billet_page_access)</p>
                        <div className="flex flex-wrap gap-1.5">
                          {billetPages.map((label) => (
                            <Chip key={label} tone="gray">{label}</Chip>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </Card>
              )}
            </div>
          </div>
        </main>
      </div>
    </ModuleShell>
  );
};

export default ProfilePage;
