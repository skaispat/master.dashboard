import React from 'react';
import { Menu } from 'lucide-react';

/**
 * Shared layout for every module (Checklist, Documents, O2D) so they all have the same sizes:
 *  - module area fills the space below the master navbar
 *  - module toolbar: h-14 on every screen size
 *  - sidebar: w-64 from md (768px) up; on mobile a w-72 (max 85vw) drawer
 *  - content: scrolls by itself, p-4 / md:p-6
 *
 * The shell uses transform so `fixed` drawers, overlays and modals inside a module are placed in the
 * module area below the master navbar instead of underneath it.
 */

export const MODULE_SIDEBAR_WIDTH = 'w-64';
export const MODULE_DRAWER_WIDTH = 'w-72 max-w-[85vw]';
export const MODULE_MAIN_CLASS = 'flex-1 min-h-0 overflow-y-auto p-4 md:p-6';

// Scrollable sidebar menu: scrolls on its own (also with many pages on small phones), does not drag the
// page behind it, and keeps the last item clear of the phone's home bar
export const MODULE_NAV_SCROLL = 'flex-1 min-h-0 overflow-y-auto overscroll-contain [-webkit-overflow-scrolling:touch] pb-[max(1rem,env(safe-area-inset-bottom))]';

export const ModuleShell = ({ className = '', children }) => (
  <div className={`relative flex flex-1 w-full h-full min-w-0 min-h-0 overflow-hidden bg-gray-50 [transform:translateZ(0)] ${className}`}>
    {children}
  </div>
);

// childrenAlign: 'center' (e.g. O2D firm switcher) or 'end' (e.g. H&S notifications on the right)
export const ModuleToolbar = ({ title, onMenuClick, children, childrenAlign = 'center' }) => (
  <div className="h-14 shrink-0 flex items-center gap-3 px-3 sm:px-4 md:px-6 bg-white border-b border-gray-100">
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
