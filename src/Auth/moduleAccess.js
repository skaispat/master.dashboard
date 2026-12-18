import { isSuperAdminUser } from '../pages/o2d/data/pageAccess';

/**
 * Which modules a signed-in user can open, decided from `users.system_access`
 * (jsonb: { systems: ['checklist', ...], showOnlyAssigned: false }).
 * Everyone sees only their assigned systems, UNLESS they have the master admin role -
 * except the O2D "Super Admin" position, which is never bypassed here and always goes by
 * `system_access` like a regular user (Super Admin still keeps its own full access inside O2D
 * itself via sales_access - this only gates the top-level system tabs).
 * `showOnlyAssigned` lets an admin restrict themselves to only the systems they've been
 * explicitly assigned. Used by the master navbar, the profile page and the module routes.
 */
export const MODULES = [
  { key: 'checklist', name: 'Checklist', href: '/checklist' },
  { key: 'documents', name: 'Documents', href: '/documents' },
  { key: 'o2d', name: 'O2D', href: '/o2d' },
  { key: 'health-safety', name: 'Health & Safety', href: '/health-safety' },
  { key: 'billet', name: 'Billet Tracker', href: '/billet' },
];

export const isAdminRole = (user) => String(user?.role || '').toLowerCase() === 'admin';

// A row written before `showOnlyAssigned` existed may just be a bare array - accept that too.
export const getSystemAccess = (user) => {
  const raw = user?.system_access;
  if (Array.isArray(raw)) return { systems: raw, showOnlyAssigned: false };
  if (raw && typeof raw === 'object') {
    return {
      systems: Array.isArray(raw.systems) ? raw.systems : [],
      showOnlyAssigned: Boolean(raw.showOnlyAssigned),
    };
  }
  return { systems: [], showOnlyAssigned: false };
};

// Full bypass of system_access: the master admin role - but never the O2D "Super Admin"
// position, even if that person also happens to be role === 'admin'.
export const hasFullSystemAccess = (user) => isAdminRole(user) && !isSuperAdminUser(user);

export function canAccessModule(user, moduleKey) {
  if (!user) return false;
  if (String(user.status || '').trim().toLowerCase() === 'inactive') return false;

  const { systems, showOnlyAssigned } = getSystemAccess(user);

  // Admins see every system unless they've switched themselves to "only assigned" - Super Admin
  // (position) never gets this bypass and always goes by its own assigned systems.
  if (hasFullSystemAccess(user) && !showOnlyAssigned) return true;

  return systems.includes(moduleKey);
}

export const accessibleModules = (user) => MODULES.filter((m) => canAccessModule(user, m.key));

export const moduleByKey = (key) => MODULES.find((m) => m.key === key);

/** "Super Admin · admin" style label for the signed-in user. */
export const roleLabel = (user) => {
  if (!user) return '';
  const parts = [user.position, user.role].map((v) => String(v || '').trim()).filter(Boolean);
  return parts.join(' · ');
};
