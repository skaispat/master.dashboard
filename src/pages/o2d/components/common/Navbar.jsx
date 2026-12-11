import React from 'react';
import { useAuth } from '../../context/AuthContext';
import { useApp } from '../../context/AppContext';
import { TMT_BRANDS } from '../../data/constants';
import { ModuleToolbar } from '../../../../components/ModuleLayout';

/**
 * O2D toolbar inside MasterDashboard (shared ModuleToolbar: same height as every module).
 * The logo, user name / position and logout are shown once in the master navbar,
 * so this bar only holds the mobile sidebar toggle, the module name and the firm switcher / firm badge.
 */
export const Navbar = ({ onToggleSidebar }) => {
  const { firmAccess, isDistributor, isASM, isUnauthorizedUser, canAccessAllFirms } = useAuth();
  const { selectedBrand, setSelectedBrand } = useApp();

  // Firms this user can switch between (all firms, or only their assigned firms)
  const switchBrands = canAccessAllFirms
    ? TMT_BRANDS
    : TMT_BRANDS.filter((b) => (firmAccess?.allowedBrands || []).includes(b.id));
  const canSwitchFirms = canAccessAllFirms || switchBrands.length > 1;

  const assignedFirmName = isASM || isDistributor ? 'Sarthak TMT' : firmAccess?.firmName || 'Assigned Firm';

  return (
    <ModuleToolbar title="Order to Dispatch" onMenuClick={onToggleSidebar}>
        {/* Brand Switcher or Restricted Firm Badge / Distributor Badge */}
        {isUnauthorizedUser ? (
          <div className="flex items-center gap-2 px-3 py-1.5 bg-amber-50 border border-amber-200 rounded-xl">
            <span className="text-xs font-bold text-amber-800">
              Access Restricted
            </span>
          </div>
        ) : canSwitchFirms ? (
          <>
            {/* Desktop / tablet: all-firms users, or users assigned to several firms, can switch between their firms */}
            <div className="hidden md:flex items-center gap-1 p-1 bg-slate-100 rounded-xl border border-slate-200">
              {canAccessAllFirms && (
                <button
                  onClick={() => setSelectedBrand('all')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${selectedBrand === 'all'
                    ? 'bg-white text-slate-900 shadow-xs border border-slate-200 font-bold'
                    : 'text-slate-600 hover:text-slate-900'
                    }`}
                >
                  All Firms
                </button>
              )}
              {switchBrands.map((brand) => (
                <button
                  key={brand.id}
                  onClick={() => setSelectedBrand(brand.id)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer whitespace-nowrap ${selectedBrand === brand.id
                    ? 'bg-white text-slate-900 shadow-xs border border-slate-200 font-bold'
                    : 'text-slate-600 hover:text-slate-900'
                    }`}
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full"
                    style={{ backgroundColor: brand.color }}
                  />
                  {brand.name}
                </button>
              ))}
            </div>

            {/* Mobile: compact, horizontally scrollable switcher next to the menu button */}
            <div className="md:hidden flex flex-1 min-w-0 items-center overflow-x-auto no-scrollbar gap-1.5">
              {canAccessAllFirms && (
                <button
                  onClick={() => setSelectedBrand('all')}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap cursor-pointer ${selectedBrand === 'all'
                    ? 'bg-white text-slate-900 shadow-xs border border-slate-200 font-bold'
                    : 'text-slate-600'
                    }`}
                >
                  All
                </button>
              )}
              {switchBrands.map((b) => (
                <button
                  key={b.id}
                  onClick={() => setSelectedBrand(b.id)}
                  className={`flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap cursor-pointer ${selectedBrand === b.id
                    ? 'bg-white text-slate-900 shadow-xs border border-slate-200 font-bold'
                    : 'text-slate-600'
                    }`}
                >
                  <span
                    className="w-1.5 h-1.5 rounded-full"
                    style={{ backgroundColor: b.color }}
                  />
                  {b.name}
                </button>
              ))}
            </div>
          </>
        ) : isASM ? (
          <div className="flex min-w-0 items-center gap-2 px-3 py-1.5 bg-red-50/80 border border-red-200 rounded-xl">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#a81b1e] whitespace-nowrap">
              Assigned Brand:
            </span>
            <span className="text-xs font-bold text-slate-900 flex items-center gap-1.5 truncate">
              <span className="w-2 h-2 rounded-full bg-[#a81b1e] shrink-0" />
              Sarthak TMT
            </span>
          </div>
        ) : isDistributor ? (
          <div className="flex min-w-0 items-center gap-2 px-3 py-1.5 bg-blue-50 border border-blue-200 rounded-xl">
            <span className="text-[10px] font-bold uppercase tracking-wider text-blue-800 whitespace-nowrap">
              Sarthak TMT
            </span>
            <span className="text-xs font-bold text-slate-900">
              Distributor
            </span>
          </div>
        ) : (
          /* All other roles (Managers, Employees, Admins without Super Admin) only see their assigned firm */
          <div className="flex min-w-0 items-center gap-2 px-3 py-1.5 bg-red-50/70 border border-red-200 rounded-xl">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#a81b1e] whitespace-nowrap">
              Assigned Firm:
            </span>
            <span className="text-xs font-bold text-slate-900 flex items-center gap-1.5 truncate">
              <span className="w-2 h-2 rounded-full bg-[#a81b1e] shrink-0" />
              {assignedFirmName}
            </span>
          </div>
        )}
    </ModuleToolbar>
  );
};
