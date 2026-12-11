import React from 'react';
import HealthSafetyApp from './App';
import { ModuleShell } from '../../components/ModuleLayout';
import './index.css';

/**
 * Mounts the Health & Safety app inside MasterDashboard at /health-safety/*.
 *
 * - Uses the master react-router (routes in App.tsx are relative to /health-safety).
 * - Session comes from the single master login (Auth/moduleSessions.js); no H&S login / logout UI.
 * - `.hs-root` scopes the H&S stylesheet to this module; ModuleShell gives it the shared module
 *   sizes and keeps its modals / drawers / toasts inside the module area below the master navbar.
 */
export default function HealthSafetyModule() {
  return (
    <ModuleShell className="hs-root">
      <HealthSafetyApp />
    </ModuleShell>
  );
}
