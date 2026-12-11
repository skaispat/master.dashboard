/**
 * Health & Safety module URL prefix inside MasterDashboard.
 * The original app used root paths ('/', '/observations', ...); every link and redirect goes through
 * hsPath() so the same pages live at /health-safety, /health-safety/observations, ...
 */
export const HS_BASE = '/health-safety';

export const hsPath = (path: string = '/'): string => {
  if (!path || path === '/') return HS_BASE;
  return `${HS_BASE}${path.startsWith('/') ? path : `/${path}`}`;
};
