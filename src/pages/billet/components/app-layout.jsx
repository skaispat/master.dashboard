import { useEffect, useState } from "react"
import { NavLink, Outlet, useLocation } from "react-router-dom"
import { BarChart3, Factory, FlaskConical, LayoutDashboard, PackageCheck, Settings, X } from "lucide-react"
import { canOpen, isManager, useAuth } from "../lib/auth.jsx"
import {
  ModuleToolbar, MODULE_MAIN_CLASS, MODULE_SIDEBAR_WIDTH, MODULE_DRAWER_WIDTH, MODULE_NAV_SCROLL, MODULE_NAV_LIST,
  MODULE_NAV_ICON, MODULE_NAV_SUBLIST, MODULE_BACKDROP, moduleNavIconTone, moduleNavItem, moduleNavSubItem,
} from "../../../components/ModuleLayout"
import { cn } from "../lib/utils.jsx"

// `access` is the page key (see lib/pages.js) a user needs to see the item
const NAVIGATION = [
  { name: "Dashboard", href: "/billet", icon: LayoutDashboard, exact: true, access: "dashboard" },
  {
    name: "Billet Production",
    href: "/billet/workflow/entry",
    icon: Factory,
    children: [
      { name: "Phos Entry", href: "/billet/workflow/entry/phos", access: "phos" },
      { name: "Yield & Rate", href: "/billet/workflow/entry/yield-rate", access: "yield-rate" },
      { name: "Consumption", href: "/billet/workflow/entry/consumption", access: "consumption" },
    ],
  },
  { name: "Lab Testing", href: "/billet/workflow/lab-testing", icon: FlaskConical, access: "lab-testing" },
  { name: "Billet Receiving", href: "/billet/workflow/receiving", icon: PackageCheck, access: "receiving" },
  { name: "Liquid Report", href: "/billet/reports", icon: BarChart3, access: "report" },
  { name: "Settings", href: "/billet/settings", icon: Settings, managerOnly: true },
]

function SidebarContent({ items, pathname }) {
  return (
    <nav className={cn(MODULE_NAV_SCROLL, MODULE_NAV_LIST, "scrollbar-hide h-full")}>
      {items.map((item) => {
        const isGroupActive = item.children && pathname.startsWith(item.href)
        return (
          <div key={item.href} className="space-y-1.5">
            <NavLink
              to={item.children ? item.children[0].href : item.href}
              end={item.exact}
              className={({ isActive }) => moduleNavItem(isGroupActive || isActive)}
            >
              <item.icon className={`${MODULE_NAV_ICON} ${moduleNavIconTone(item.name)}`} />
              {item.name}
            </NavLink>
            {item.children && (
              <div className={MODULE_NAV_SUBLIST}>
                {item.children.map((child) => (
                  <NavLink
                    key={child.href}
                    to={child.href}
                    end={child.exact}
                    className={({ isActive }) => moduleNavSubItem(isActive)}
                  >
                    {child.name}
                  </NavLink>
                ))}
              </div>
            )}
          </div>
        )
      })}
    </nav>
  )
}

export default function AppLayout() {
  const location = useLocation()
  const { user } = useAuth()
  const [mobileOpen, setMobileOpen] = useState(false)

  const allowed = (item) => (item.managerOnly ? isManager(user) : !item.access || canOpen(user, item.access))
  const navigation = NAVIGATION.map((item) =>
    item.children ? { ...item, children: item.children.filter(allowed) } : item,
  ).filter((item) => (item.children ? item.children.length > 0 : allowed(item)))

  const matches = (item) =>
    item.href === "/billet"
      ? location.pathname === "/billet" || location.pathname === "/billet/"
      : location.pathname === item.href || location.pathname.startsWith(`${item.href}/`)
  const current = navigation.flatMap((item) => item.children || [item]).find(matches) || navigation.find(matches)

  // Close the mobile drawer on navigation and on Escape
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => setMobileOpen(false), [location.pathname])
  useEffect(() => {
    if (!mobileOpen) return
    const onKey = (e) => e.key === "Escape" && setMobileOpen(false)
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [mobileOpen])

  const sidebar = <SidebarContent items={navigation} pathname={location.pathname} />

  return (
    <>
      {/* Desktop sidebar */}
      <aside className={cn("hidden shrink-0 border-r border-gray-100 bg-white md:block", MODULE_SIDEBAR_WIDTH)}>
        {sidebar}
      </aside>

      {/* Mobile drawer (stays inside the module area, below the master navbar) */}
      <div className={cn("absolute inset-0 z-40 md:hidden", mobileOpen ? "" : "pointer-events-none")}>
        <div
          className={cn(
            "absolute inset-0 transition-opacity",
            MODULE_BACKDROP,
            mobileOpen ? "opacity-100" : "opacity-0",
          )}
          onClick={() => setMobileOpen(false)}
          aria-hidden="true"
        />
        <aside
          className={cn(
            "absolute inset-y-0 left-0 bg-white shadow-xl transition-transform duration-200",
            MODULE_DRAWER_WIDTH,
            mobileOpen ? "translate-x-0" : "-translate-x-full",
          )}
        >
          <button
            onClick={() => setMobileOpen(false)}
            className="absolute right-2 top-3 rounded-md p-1.5 text-slate-500 hover:bg-slate-100"
            aria-label="Close menu"
          >
            <X className="h-4 w-4" />
          </button>
          {sidebar}
        </aside>
      </div>

      <div className="flex min-w-0 flex-1 flex-col">
        <ModuleToolbar mobileOnly title={current?.name || "Billet Tracker"} onMenuClick={() => setMobileOpen(true)} />
        <main className={cn(MODULE_MAIN_CLASS, "text-sm text-slate-800")}>
          <div className="mx-auto w-full max-w-7xl">
            <Outlet />
          </div>
        </main>
      </div>
    </>
  )
}
