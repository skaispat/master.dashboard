import React from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Navbar from './Navbar';

const MainLayout = () => {
  const location = useLocation();
  // Root route is now just the login gate (or an instant redirect to /profile) - no public
  // homepage, so there is nothing for a navbar to sit above here.
  const isLoginGate = location.pathname === '/';

  return (
    // h-app-screen: visible screen height (100dvh) so mobile browser bars never hide the bottom of a sidebar
    <div className="h-app-screen flex flex-col bg-[#f8fafc] overflow-hidden">
      {/* Fixed Main Navbar - hidden on the login gate */}
      {!isLoginGate && <Navbar />}

      {/* Main Content Area - Offset by Navbar height for dashboard pages, no offset on the login gate */}
      <div
        id="main-scroll-container"
        className={`flex-1 flex overflow-hidden ${isLoginGate ? 'pt-0 overflow-y-auto' : 'pt-16 md:pt-20'}`}
      >
        <Outlet />
      </div>
    </div>
  );
};

export default MainLayout;
