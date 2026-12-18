import { Routes, Route, Navigate } from "react-router-dom"
import AppLayout from "./components/app-layout.jsx"
import { RequireAuth, RequirePage } from "./components/route-guards.jsx"

import DashboardPage from "./pages/dashboard.jsx"
import WorkflowEntryPage from "./pages/workflow-entry.jsx"
import PhosEntryPage from "./pages/phos-entry.jsx"
import YieldRatePage from "./pages/yield-rate.jsx"
import ConsumptionPage from "./pages/consumption.jsx"
import ReceivingPage from "./pages/receiving.jsx"
import LabTestingPage from "./pages/lab-testing.jsx"
import DataTablesPage from "./pages/data-tables.jsx"
import ReportPage from "./pages/report.jsx"
import SettingsPage from "./pages/settings.jsx"

// Billet Tracker routes, relative to /billet (mounted at billet/* in the master App.jsx).
// The master login + module access already guarantee a signed-in user; page access below is
// the per-page billet_page_access list managed from Billet Settings.
export default function BilletApp() {
  return (
    <Routes>
        <Route element={<RequireAuth />}>
          <Route element={<AppLayout />}>
            <Route index element={<RequirePage pageKey="dashboard"><DashboardPage /></RequirePage>} />
            <Route path="dashboard" element={<Navigate to="/billet" replace />} />
            <Route path="workflow" element={<Navigate to="/billet" replace />} />
            <Route path="workflow/entry" element={<WorkflowEntryPage />}>
              <Route index element={<Navigate to="phos" replace />} />
              <Route path="phos" element={<RequirePage pageKey="phos"><PhosEntryPage /></RequirePage>} />
              <Route path="yield-rate" element={<RequirePage pageKey="yield-rate"><YieldRatePage /></RequirePage>} />
              <Route path="consumption" element={<RequirePage pageKey="consumption"><ConsumptionPage /></RequirePage>} />
            </Route>
            <Route path="workflow/receiving" element={<RequirePage pageKey="receiving"><ReceivingPage /></RequirePage>} />
            <Route path="workflow/lab-testing" element={<RequirePage pageKey="lab-testing"><LabTestingPage /></RequirePage>} />
            <Route path="reports" element={<RequirePage pageKey="report"><ReportPage /></RequirePage>} />
            <Route path="tables" element={<RequirePage managerOnly><DataTablesPage /></RequirePage>} />
            <Route path="tables/:table" element={<RequirePage managerOnly><DataTablesPage /></RequirePage>} />
            <Route path="settings" element={<RequirePage managerOnly><SettingsPage /></RequirePage>} />
          </Route>
        </Route>
        <Route path="*" element={<Navigate to="/billet" replace />} />
    </Routes>
  )
}
