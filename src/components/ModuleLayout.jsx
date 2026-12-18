import React from 'react';
import { Menu } from 'lucide-react';

/**
 * Shared layout for every module (Checklist, Documents, O2D) so they all have the same sizes:
 *  - module area fills the space below the master navbar
 *  - module toolbar: h-14 on every screen size
 *  - sidebar: w-56 (224px) from md (768px) up; on mobile a w-64 (max 80vw) drawer
 *  - content: scrolls by itself, p-4 / md:p-6
 *
 * The shell uses transform so `fixed` drawers, overlays and modals inside a module are placed in the
 * module area below the master navbar instead of underneath it.
 */

export const MODULE_SIDEBAR_WIDTH = 'w-56';
export const MODULE_DRAWER_WIDTH = 'w-64 max-w-[80vw]';
export const MODULE_MAIN_CLASS = 'flex-1 min-h-0 overflow-y-auto p-4 md:p-6';

// Scrollable sidebar menu: scrolls on its own (also with many pages on small phones), does not drag the
// page behind it, and keeps the last item clear of the phone's home bar
export const MODULE_NAV_SCROLL = 'flex-1 min-h-0 overflow-y-auto overscroll-contain [-webkit-overflow-scrolling:touch] pb-[max(1rem,env(safe-area-inset-bottom))]';

// Shared sidebar spec (identical in every module): compact 13px semibold items, 18px icons.
// Active = soft red tint + red accent bar on the left; hover = light grey. Sub-items sit under a hairline rule.
export const MODULE_NAV_LIST = 'space-y-0.5 px-3 pt-3';
export const MODULE_NAV_ITEM = 'relative flex w-full items-center gap-2.5 rounded-md px-3 py-2 text-left text-[13px] font-semibold leading-5 transition-colors duration-150';
export const MODULE_NAV_ITEM_ACTIVE = 'bg-red-50 text-red-700 shadow-[inset_3px_0_0_0_#dc2626]';
export const MODULE_NAV_ITEM_IDLE = 'text-gray-600 hover:bg-gray-50 hover:text-gray-900';
export const MODULE_NAV_ICON = 'h-[18px] w-[18px] shrink-0';
export const MODULE_NAV_SUBLIST = 'mt-0.5 ml-5 space-y-0.5 border-l border-gray-200 pl-2.5';
export const MODULE_NAV_SUBITEM = 'flex items-center gap-2 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors duration-150';
export const MODULE_NAV_SUBITEM_ACTIVE = 'text-red-700 bg-red-50 font-semibold';
export const MODULE_NAV_SUBITEM_IDLE = 'text-gray-500 hover:text-gray-900 hover:bg-gray-50';
// Dimmed backdrop behind mobile drawers (no backdrop-blur: it makes drawers janky on low-end phones)
export const MODULE_BACKDROP = 'bg-black/40';

// Sidebar icon colour by menu name (same name = same colour in every module); unknown names get a stable colour
const NAV_ICON_TONES = [
  [/dashboard|overview/i, 'text-blue-600'],
  [/create|assign|add/i, 'text-emerald-600'],
  [/approval|verify|review/i, 'text-teal-600'],
  [/delegat/i, 'text-violet-600'],
  [/task/i, 'text-indigo-600'],
  [/observation/i, 'text-cyan-600'],
  [/fine|penalty|pendency/i, 'text-rose-600'],
  [/subscription|payment/i, 'text-purple-600'],
  [/renewal|dispatch/i, 'text-green-600'],
  [/document|report|audit/i, 'text-amber-600'],
  [/order|billet|production/i, 'text-orange-600'],
  [/lab|test/i, 'text-fuchsia-600'],
  [/receiv/i, 'text-lime-600'],
  [/visit|attendance|calendar/i, 'text-sky-600'],
  [/distributor|dealer|firm|department|user/i, 'text-pink-600'],
  [/training|video|license/i, 'text-yellow-600'],
  [/ppe|safety|health/i, 'text-red-500'],
  [/notification/i, 'text-orange-500'],
  [/setting|access|profile/i, 'text-slate-500'],
];
const NAV_ICON_FALLBACK = ['text-blue-600', 'text-emerald-600', 'text-violet-600', 'text-orange-600', 'text-pink-600', 'text-teal-600'];

export const moduleNavIconTone = (label = '') => {
  const text = String(label);
  const hit = NAV_ICON_TONES.find(([re]) => re.test(text));
  if (hit) return hit[1];
  let h = 0;
  for (let i = 0; i < text.length; i++) h = (h * 31 + text.charCodeAt(i)) >>> 0;
  return NAV_ICON_FALLBACK[h % NAV_ICON_FALLBACK.length];
};

export const moduleNavItem = (active) => `${MODULE_NAV_ITEM} ${active ? MODULE_NAV_ITEM_ACTIVE : MODULE_NAV_ITEM_IDLE}`;
export const moduleNavSubItem = (active) => `${MODULE_NAV_SUBITEM} ${active ? MODULE_NAV_SUBITEM_ACTIVE : MODULE_NAV_SUBITEM_IDLE}`;

// One font family in every module (the master's Outfit), regardless of what the module shipped with
export const ModuleShell = ({ className = '', children }) => (
  <div className={`relative flex flex-1 w-full h-full min-w-0 min-h-0 overflow-hidden bg-gray-50 font-outfit antialiased [transform:translateZ(0)] ${className}`}>
    {children}
  </div>
);

// childrenAlign: 'center' (e.g. O2D firm switcher) or 'end' (e.g. H&S notifications on the right)
// mobileOnly: the bar is only the phone header with the menu button; from md up the sidebar is always visible
export const ModuleToolbar = ({ title, onMenuClick, children, childrenAlign = 'center', mobileOnly = false }) => (
  <div className={`h-14 shrink-0 flex items-center gap-3 px-3 sm:px-4 md:px-6 bg-white border-b border-gray-100 ${mobileOnly ? 'md:hidden' : ''}`}>
    {onMenuClick && (
      <button
        type="button"
        onClick={onMenuClick}
        className="md:hidden p-2 -ml-1 rounded-lg text-gray-600 hover:text-red-600 hover:bg-red-50 transition-colors shrink-0"
        aria-label="Open menu"
        title="Menu"
      >
        <Menu className="h-5 w-5" />
      </button>
    )}
    {title && (
      <span className={`text-xs font-black uppercase tracking-widest text-gray-900 whitespace-nowrap ${children && childrenAlign === 'center' ? 'hidden sm:inline' : ''}`}>
        {title}
      </span>
    )}
    {children && (
      <div className={`flex-1 min-w-0 flex items-center ${childrenAlign === 'end' ? 'justify-end' : 'md:justify-center'}`}>
        {children}
      </div>
    )}
  </div>
);
