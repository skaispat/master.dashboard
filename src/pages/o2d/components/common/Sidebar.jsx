import React, { useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { APP_PAGES } from '../../data/pageAccess';
import { moduleNavItem, moduleNavIconTone, MODULE_NAV_ICON, MODULE_BACKDROP } from '../../../../components/ModuleLayout';
import {
  LayoutDashboard,
  ShoppingCart,
  Truck,
  Building2,
  Store,
  Settings,
  CalendarCheck,
  CalendarDays,
  MapPin,
  ChevronLeft,
  ChevronRight,
  Factory,
  ClipboardList,
  X,
} from 'lucide-react';

const MOBILE_QUERY = '(max-width: 767px)';
const isMobileViewport = () => typeof window !== 'undefined' && window.matchMedia(MOBILE_QUERY).matches;

export const Sidebar = ({ activeTab, onSelectTab, isOpen, onToggle, onClose }) => {
  const { isSuperAdmin, isDistributor, isASM, isSalesPerson, isManager, isUnauthorizedUser, pageAccess } = useAuth();

  // Pages are shown only when granted in Settings > Page Access (Super Admin sees every page + Settings).
  // Labels follow the user's data scope (e.g. distributors see "My Orders").
  const isSalesRole = isASM || isSalesPerson;

  const PAGE_ICONS = {
    dashboard: LayoutDashboard,
    orders: ShoppingCart,
    dispatch: Truck,
    pendency: ClipboardList,
    attendance: CalendarCheck,
    'sales-visits': MapPin,
    'daily-sales-visit': CalendarDays,
    distributors: Building2,
    firms: Factory,
  };

  const pageLabel = (page) => {
    if (page.id === 'orders') {
      if (isManager) return 'Project Orders';
      if (isDistributor) return 'My Orders';
      if (isSalesRole) return 'Orders & Bookings';
    }
    if (page.id === 'distributors' && isDistributor) return 'My Dealers';
    return page.label;
  };

  const navigation = isUnauthorizedUser
    ? []
    : [
      ...APP_PAGES.filter((page) => pageAccess?.[page.id] && pageAccess[page.id] !== 'none').map((page) => ({
        id: page.id,
        label: pageLabel(page),
        icon: page.id === 'distributors' && isDistributor ? Store : PAGE_ICONS[page.id],
        viewOnly: pageAccess[page.id] === 'view',
      })),
      ...(isSuperAdmin
        ? [
          {
            id: 'settings',
            label: 'Settings',
            icon: Settings,
          },
        ]
        : []),
    ];

  // Mobile drawer: lock page scroll while open, close with Escape, close when switching to desktop width
  useEffect(() => {
    if (!isOpen || !isMobileViewport()) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e) => {
      if (e.key === 'Escape' && onClose) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [isOpen, onClose]);

  const closeOnMobile = () => {
    if (isMobileViewport() && onClose) onClose();
  };

  return (
    <>
      {/* Mobile Overlay */}
      {isOpen && (
        <div
          className={`fixed inset-0 z-40 ${MODULE_BACKDROP} md:hidden`}
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      {/* Sidebar Wrapper with Centered Line Toggle Arrow */}
      <div className="relative shrink-0 z-50 md:z-40 md:h-full">
        {/* Sidebar Panel: full-height drawer on mobile, collapsible column on desktop */}
        <aside
          aria-label="Main navigation"
          className={`fixed inset-y-0 left-0 h-full w-64 max-w-[80vw] md:max-w-none md:static md:h-full border-r border-gray-100 bg-white transition-[transform,width] duration-300 ease-in-out flex flex-col overflow-y-auto overscroll-contain [-webkit-overflow-scrolling:touch] pb-[max(1rem,env(safe-area-inset-bottom))] ${isOpen
            ? 'px-3 pt-3 translate-x-0 shadow-2xl md:shadow-none md:w-56'
            : '-translate-x-full pointer-events-none md:translate-x-0 md:w-0 md:p-0 md:overflow-hidden md:border-r-0 invisible md:visible'
            }`}
        >
          {/* Mobile drawer header */}
          <div className="flex items-center justify-between pb-3 mb-2 border-b border-gray-100 md:hidden">
            <span className="text-xs font-black uppercase tracking-widest text-gray-900">Order to Dispatch</span>
            <button
              onClick={onClose}
              aria-label="Close menu"
              className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Navigation Links */}
          <div className="space-y-0.5 pt-1 flex-1">
            {navigation.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    onSelectTab(item.id);
                    closeOnMobile();
                  }}
                  className={moduleNavItem(isActive)}
                >
                  <Icon className={`${MODULE_NAV_ICON} ${moduleNavIconTone(item.label)}`} />
                  <span className="flex-1">{item.label}</span>
                  {item.viewOnly && (
                    <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-gray-100 text-gray-500 border border-gray-200">
                      View
                    </span>
                  )}
                </button>
              );
            })}
          </div>

        </aside>

        {/* Arrow Toggle Button: Center of the dividing line of the sidebar at exact same height */}
        <button
          onClick={onToggle || onClose}
          title={isOpen ? 'Collapse sidebar' : 'Expand sidebar'}
          className={`hidden md:flex absolute z-50 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full bg-white border border-slate-300 text-slate-600 hover:text-[#a81b1e] hover:border-[#a81b1e] hover:bg-red-50 shadow-sm items-center justify-center transition-all duration-300 cursor-pointer ${isOpen ? 'left-[212px]' : 'left-0'
            }`}
        >
          {isOpen ? (
            <ChevronLeft className="w-3.5 h-3.5" />
          ) : (
            <ChevronRight className="w-3.5 h-3.5" />
          )}
        </button>
      </div>
    </>
  );
};
