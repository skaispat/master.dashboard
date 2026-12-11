import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import O2DApp from './App';
import { ModuleShell } from '../../components/ModuleLayout';
import './index.css';

/**
 * Mounts the Order-to-Dispatch (O2D) app inside MasterDashboard at /o2d/*.
 *
 * - O2D keeps its own login, auth context, navbar, sidebar and its own URL router (routes.js).
 * - When react-router changes the URL (e.g. the "O2D" link in the master navbar), O2D's router
 *   is told to re-read window.location via its 'o2d:navigate' event.
 * - ModuleShell (shared layout) keeps O2D's `fixed` elements (modals, mobile drawer) inside the module
 *   area below the master navbar, with the same sizes as the other modules.
 */
export default function O2DModule() {
  const location = useLocation();

  useEffect(() => {
    window.dispatchEvent(new Event('o2d:navigate'));
  }, [location.pathname, location.search]);

  return (
    <ModuleShell className="o2d-root">
      <div className="flex flex-1 min-w-0 h-full overflow-y-auto">
        <O2DApp />
      </div>
    </ModuleShell>
  );
}
