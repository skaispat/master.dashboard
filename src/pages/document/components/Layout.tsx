import React, { useEffect, useState } from 'react';
import { Outlet } from 'react-router-dom';
import Sidebar from './Sidebar';
import { ModuleShell, ModuleToolbar, MODULE_MAIN_CLASS, MODULE_DRAWER_WIDTH, MODULE_BACKDROP } from '../../../components/ModuleLayout';

const Layout: React.FC = () => {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Mobile drawer: close with Escape
  useEffect(() => {
    if (!sidebarOpen) return undefined;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setSidebarOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [sidebarOpen]);

  return (
    <ModuleShell className="font-sans">
      {/* Mobile sidebar backdrop */}
      {sidebarOpen && (
        <div
          className={`absolute inset-0 z-[500] ${MODULE_BACKDROP} md:hidden`}
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar - Desktop and Mobile */}
      <div className={`
        absolute top-0 left-0 bottom-0 z-[510] ${MODULE_DRAWER_WIDTH} shrink-0 transform bg-white transition-transform duration-300 ease-in-out md:static md:max-w-none md:translate-x-0 md:w-56 md:z-0 md:shadow-none
        ${sidebarOpen ? 'translate-x-0 shadow-2xl' : '-translate-x-full'}
      `}>
        <Sidebar onClose={() => setSidebarOpen(false)} />
      </div>

      {/* Main content container */}
      <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
        {/* Module toolbar (same height in every module) */}
        <ModuleToolbar mobileOnly title="Documents" onMenuClick={() => setSidebarOpen(true)} />

        {/* Main Content Area */}
        <main className={`${MODULE_MAIN_CLASS} bg-gray-50`}>
          <Outlet />
        </main>

        {/* Minimal Footer */}
        {/* <footer className="bg-white border-t border-gray-100 py-2 px-6">
          <div className="flex justify-between items-center text-[10px] font-bold text-gray-400 uppercase tracking-widest">
            <span>&copy; 2026 Docs Manager</span>
            <div className="flex gap-4">
                <span className="text-gray-300">|</span>
                <span className="text-gray-900">v1.2.0</span>
            </div>
          </div>
        </footer> */}
      </div>
    </ModuleShell>
  );
};

export default Layout;
