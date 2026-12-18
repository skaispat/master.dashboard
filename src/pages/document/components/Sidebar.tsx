import React from "react";
import { useNavigate, useLocation } from "react-router-dom";
import {
  X,
  LayoutDashboard,
  FileText,
  RefreshCw,
  Settings as SettingsIcon,
  CreditCard
} from "lucide-react";
import useAuthStore from "../store/authStore";
import { MODULE_NAV_SCROLL, moduleNavItem, moduleNavIconTone } from "../../../components/ModuleLayout";

interface SidebarProps {
  onClose?: () => void;
}

interface MenuItem {
  label: string;
  path?: string;
  icon?: React.ReactNode;
  /** Route prefix that keeps this item highlighted (defaults to `path`) */
  match?: string;
  /** Highlight only on the exact path (used by Dashboard, whose path prefixes every other page) */
  exact?: boolean;
  subItems?: MenuItem[];
}


const Sidebar: React.FC<SidebarProps> = ({ onClose }) => {
  const { currentUser } = useAuthStore();
  const navigate = useNavigate();
  const location = useLocation();

  // Menu Configuration
  const allMenuItems: MenuItem[] = [
    {
      label: "Dashboard",
      path: "/documents/app",
      exact: true,
      icon: <LayoutDashboard size={18} />,
    },
    {
      label: "Subscriptions",
      path: "/documents/app/subscription/all",
      match: "/documents/app/subscription",
      icon: <CreditCard size={18} />,
    },
    {
      label: "Documents",
      path: "/documents/app/document",
      icon: <FileText size={18} />,
    },
    {
      label: "Renewals",
      path: "/documents/app/renewal",
      icon: <RefreshCw size={18} />,
    },
    // {
    //   label: "Settings",
    //   path: "/documents/app/settings",
    //   icon: <SettingsIcon size={18} />,
    // }
  ];

  const menuItems = allMenuItems.filter(item => {
    if (!currentUser) return false;
    if (currentUser.role === 'admin') return true;
    return currentUser.permissions?.includes(item.label);
  });

  const handleNavigation = (path: string) => {
    navigate(path);
    if (onClose) onClose();
  };


  const renderMenuItem = (item: MenuItem) => {
    const current = location.pathname.replace(/\/+$/, '') || '/';
    const base = item.match || item.path || '';
    const isActiveLink = Boolean(item.path) && (item.exact
      ? current === item.path
      : current === base || current.startsWith(`${base}/`));

    return (
      <div key={item.path || item.label}>
        <button
          onClick={() => handleNavigation(item.path!)}
          className={`${moduleNavItem(Boolean(isActiveLink))} outline-none focus-visible:ring-2 focus-visible:ring-red-300 [-webkit-tap-highlight-color:transparent]`}
          aria-current={isActiveLink ? 'page' : undefined}
        >
          <span className={`flex shrink-0 ${moduleNavIconTone(item.label)}`}>{item.icon}</span>
          <span className="whitespace-nowrap">{item.label}</span>
        </button>
      </div>
    );
  };

  return (
    <div className="flex flex-col h-full bg-white text-gray-800 border-r border-gray-100 font-sans">
      {/* Mobile Close Button */}
      {onClose && (
        <div className="flex h-14 shrink-0 items-center justify-between border-b border-gray-100 px-4 md:hidden">
          <span className="text-xs font-black uppercase tracking-widest text-gray-900">Documents</span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close menu"
            className="-mr-1.5 rounded-lg p-2 text-gray-500 transition-colors hover:bg-red-50 hover:text-red-600"
          >
            <X size={18} />
          </button>
        </div>
      )}

      {/* Navigation */}
      <div className={`${MODULE_NAV_SCROLL} pt-3 px-3 no-scrollbar`}>
        {menuItems.map(item => renderMenuItem(item))}
      </div>

    </div>
  );
};

export default Sidebar;
