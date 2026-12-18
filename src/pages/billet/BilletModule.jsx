import BilletApp from './BilletApp'
import { ModuleShell } from '../../components/ModuleLayout'

/**
 * Mounts the Billet Tracker inside MasterDashboard at /billet/*.
 *
 * - Uses the master react-router (routes in BilletApp.jsx are relative to /billet).
 * - No Billet login: the single master login decides who gets in (module key `billet`),
 *   and users.billet_page_access decides which Billet pages they can open.
 */
export default function BilletModule() {
  return (
    <ModuleShell className="billet-root">
      <BilletApp />
    </ModuleShell>
  )
}
