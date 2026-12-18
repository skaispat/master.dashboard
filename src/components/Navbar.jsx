import React, { useState, useEffect, useRef } from 'react';
import { Menu, X, ArrowRight, LogOut, User, ShieldCheck, ShieldUser, ClipboardCheck, FileText, Truck, HardHat, Factory, LayoutGrid, ChevronDown } from 'lucide-react';

// Mobile menu icons per module (same icon size as the module sidebars)
const MODULE_ICONS = {
  '/checklist': ClipboardCheck,
  '/documents': FileText,
  '/o2d': Truck,
  '/health-safety': HardHat,
  '/billet': Factory,
};
import { motion, AnimatePresence } from 'framer-motion';
import { useAuth } from '../Auth/AuthContext';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import LoginPage from '../Auth/LoginPage';
import { accessibleModules, roleLabel } from '../Auth/moduleAccess';
import { isSuperAdminUser } from '../pages/o2d/data/pageAccess';

// Name + position/role button that opens a popup menu: My Profile, System Access (Super Admin), Logout
const UserMenu = ({ user, solid, isActive, onLogout }) => {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  // Close on outside click and Escape (menu links close it themselves)
  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const fullName = user?.fullName || user?.full_name || user?.username || 'User';
  const designation = String(user?.position || user?.role || '').trim();
  const initials = fullName.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase() || 'U';

  const itemClass = (active) =>
    `flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-[13px] font-semibold transition-colors ${active ? 'bg-red-50 text-red-700' : 'text-gray-700 hover:bg-gray-50 hover:text-gray-900'}`;

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        className={`flex items-center gap-3 rounded-xl py-1.5 pl-1.5 pr-2.5 transition-colors ${solid ? 'hover:bg-gray-50' : 'hover:bg-white/20'} ${open ? (solid ? 'bg-gray-50' : 'bg-white/20') : ''}`}
      >
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-red-600 text-xs font-bold text-white shadow-sm">
          {initials}
        </span>
        <span className="max-w-[170px] text-left leading-tight">
          <span className={`block truncate text-[13px] font-bold ${solid ? 'text-gray-900' : 'text-red-700'}`}>{fullName}</span>
          {designation && (
            <span className={`block truncate text-[11px] font-medium ${solid ? 'text-gray-500' : 'text-red-600'}`} title={designation}>{designation}</span>
          )}
        </span>
        <ChevronDown size={16} className={`shrink-0 transition-transform duration-200 ${open ? 'rotate-180' : ''} ${solid ? 'text-gray-400' : 'text-red-600'}`} />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 top-full z-[1001] mt-2 w-64 origin-top-right overflow-hidden rounded-xl border border-gray-100 bg-white shadow-xl ring-1 ring-black/5"
        >
          <div className="flex items-center gap-3 border-b border-gray-100 bg-gray-50/70 px-4 py-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-red-600 text-sm font-bold text-white">{initials}</span>
            <div className="min-w-0 leading-tight">
              <p className="truncate text-sm font-bold text-gray-900">{fullName}</p>
              {designation && <p className="truncate text-xs text-gray-500">{designation}</p>}
            </div>
          </div>
          <div className="p-1.5">
            <Link to="/profile" role="menuitem" onClick={() => setOpen(false)} className={itemClass(isActive('/profile'))}>
              <User size={17} className={isActive('/profile') ? 'text-red-600' : 'text-gray-400'} />
              My Profile
            </Link>
            {isSuperAdminUser(user) && (
              <Link to="/system-access" role="menuitem" onClick={() => setOpen(false)} className={itemClass(isActive('/system-access'))}>
                <ShieldCheck size={17} className={isActive('/system-access') ? 'text-red-600' : 'text-gray-400'} />
                System Access
              </Link>
            )}
          </div>
          <div className="border-t border-gray-100 p-1.5">
            <button
              type="button"
              role="menuitem"
              onClick={onLogout}
              className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-[13px] font-semibold text-red-600 transition-colors hover:bg-red-50"
            >
              <LogOut size={17} />
              Logout
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

const Navbar = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [showLoginModal, setShowLoginModal] = useState(false);
  const { logout, user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    const scrollContainer = document.getElementById('main-scroll-container');

    const handleScroll = () => {
      if (scrollContainer) {
        setScrolled(scrollContainer.scrollTop > 10);
      } else {
        setScrolled(window.scrollY > 10);
      }
    };

    if (scrollContainer) {
      scrollContainer.addEventListener('scroll', handleScroll);
    }
    window.addEventListener('scroll', handleScroll);

    return () => {
      if (scrollContainer) {
        scrollContainer.removeEventListener('scroll', handleScroll);
      }
      window.removeEventListener('scroll', handleScroll);
    };
  }, [location.pathname]);

  // Close modal when user is logged in
  useEffect(() => {
    if (user && showLoginModal) {
      setShowLoginModal(false);
    }
  }, [user, showLoginModal]);

  // Force close drawer when user logs out
  useEffect(() => {
    if (!user && isOpen) {
      setIsOpen(false);
    }
  }, [user, isOpen]);

  const isLandingPage = location.pathname === '/';

  // Only the modules this user's role / position can open (single login for every module)
  const navLinks = user ? accessibleModules(user).map(({ name, href }) => ({ name, href })) : [];
  const userRoleLabel = roleLabel(user);

  const isActive = (href) => {
    if (href === '/') return location.pathname === '/';
    return location.pathname.startsWith(href);
  };

  const handleLogout = () => {
    setIsOpen(false);
    logout();
    navigate('/');
  };

  return (
    <>
      <nav
        className={`fixed top-0 left-0 w-full z-[1000] transition-all duration-300 ${(scrolled || !isLandingPage)
          ? 'h-16 md:h-20 bg-white shadow-sm border-b border-gray-100 backdrop-blur-md'
          : 'h-20 md:h-28 bg-transparent'
          }`}
      >
        <div className="container mx-auto h-full px-4 md:px-8">
          <div className="flex justify-between items-center h-full">

            {/* Logo Section */}
            <Link to="/" className="flex items-center gap-3 group relative z-[110]">
              <div className="h-10 md:h-14 transition-all duration-500">
                <img
                  src="/logo3.jpg"
                  alt="SKA ISPAT"
                  className="h-full w-auto object-contain"
                />
              </div>
            </Link>

            {/* Desktop Menu */}
            <div className="hidden lg:flex items-center gap-6 xl:gap-10">
              <div className="flex items-center gap-5 xl:gap-8">
                {navLinks.map((link) => {
                  const active = isActive(link.href);
                  return link.href.startsWith('#') ? (
                    <a
                      key={link.name}
                      href={link.href}
                      className={`text-[12px] xl:text-[14px] font-black uppercase tracking-[0.12em] xl:tracking-[0.2em] whitespace-nowrap transition-all relative group hover:text-red-600 ${active ? 'text-red-600' : (scrolled || !isLandingPage) ? 'text-gray-900' : 'text-red-600'
                        }`}
                    >
                      {link.name}
                      <span className={`absolute -bottom-1 left-0 h-0.5 bg-red-600 transition-all ${active ? 'w-full' : 'w-0 group-hover:w-full'}`}></span>
                    </a>
                  ) : (
                    <Link
                      key={link.name}
                      to={link.href}
                      className={`text-[12px] xl:text-[14px] font-black uppercase tracking-[0.12em] xl:tracking-[0.2em] whitespace-nowrap transition-all relative group hover:text-red-600 ${active ? 'text-red-600' : (scrolled || !isLandingPage) ? 'text-gray-900' : 'text-red-600'
                        }`}
                    >
                      {link.name}
                      <span className={`absolute -bottom-1 left-0 h-0.5 bg-red-600 transition-all ${active ? 'w-full' : 'w-0 group-hover:w-full'}`}></span>
                    </Link>
                  )
                })}
              </div>

              <div className="flex items-center gap-4">
                {user ? (
                  <>
                    <UserMenu
                      user={user}
                      solid={scrolled || !isLandingPage}
                      isActive={isActive}
                      onLogout={handleLogout}
                    />
                  </>
                ) : (
                  <div className="relative group/tooltip">
                    <button
                      onClick={() => setShowLoginModal(true)}
                      className={`flex items-center justify-center gap-2 px-4 h-10 rounded-xl font-black transition-all active:scale-95 ${(scrolled || !isLandingPage)
                        ? 'bg-red-600 text-white hover:bg-black shadow-lg shadow-red-900/20'
                        : 'bg-white text-red-600 hover:bg-red-50'
                        }`}
                    >
                      <ShieldUser size={22} />
                      <span className="text-[10px] uppercase tracking-widest">Login</span>
                    </button>
                    {/* Custom Tooltip */}
                    <div className="absolute top-full right-0 mt-3 px-3 py-1.5 bg-black text-white text-[10px] font-black uppercase tracking-widest rounded-lg opacity-0 translate-y-2 pointer-events-none group-hover/tooltip:opacity-100 group-hover/tooltip:translate-y-0 transition-all duration-300 whitespace-nowrap z-[1001]">
                      Login Here
                      <div className="absolute -top-1 right-5 w-2 h-2 bg-black rotate-45"></div>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Mobile Menu / Login Toggle */}
            <div className="lg:hidden flex items-center gap-4 relative z-[110]">
              {user ? (
                <button
                  className={`w-10 h-10 flex items-center justify-center rounded-xl active:scale-90 transition-all ${(scrolled || !isLandingPage || isOpen) ? 'bg-gray-50 text-red-600' : 'bg-white/20 text-white backdrop-blur-sm'
                    }`}
                  onClick={() => setIsOpen(!isOpen)}
                >
                  {isOpen ? <X size={20} /> : <Menu size={20} />}
                </button>
              ) : (
                <button
                  onClick={() => setShowLoginModal(true)}
                  className={`flex items-center gap-2 px-4 h-9 rounded-xl font-black transition-all active:scale-90 ${(scrolled || !isLandingPage) ? 'bg-red-600 text-white shadow-lg shadow-red-900/20' : 'bg-white text-red-600 shadow-lg'
                    }`}
                >
                  <ShieldUser size={22} />
                  <span className="text-[10px] uppercase tracking-widest">Login</span>
                </button>
              )}
            </div>
          </div>
        </div>

      </nav>

      {/* Mobile Menu Overlay */}
      <AnimatePresence>
        {isOpen && (
          <>
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsOpen(false)}
              className="fixed inset-0 z-[150] bg-black/60 backdrop-blur-sm lg:hidden"
            />

            {/* Slide-out Menu: same width, fonts and sizes as the module sidebars */}
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              className="fixed right-0 top-0 bottom-0 w-72 max-w-[85vw] z-[160] bg-white shadow-2xl flex flex-col lg:hidden"
            >
              {/* Drawer header */}
              <div className="h-14 shrink-0 flex items-center justify-between px-4 border-b border-gray-100">
                <span className="text-xs font-black uppercase tracking-widest text-gray-900">Menu</span>
                <button
                  onClick={() => setIsOpen(false)}
                  aria-label="Close menu"
                  className="p-2 -mr-1 rounded-lg text-gray-500 hover:bg-red-50 hover:text-red-600 transition-colors"
                >
                  <X size={20} />
                </button>
              </div>

              {user && (
                <div className="mx-3 mt-3 flex items-center gap-3 px-3 py-2.5 rounded-lg bg-gray-50 border border-gray-100">
                  <div className="h-9 w-9 shrink-0 rounded-lg bg-red-600 text-white flex items-center justify-center font-bold text-sm">
                    {(user.fullName || user.username || 'U').charAt(0).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-gray-900 truncate">{user.fullName || user.username}</p>
                    {userRoleLabel && (
                      <p className="text-[11px] font-semibold text-red-600 truncate">{userRoleLabel}</p>
                    )}
                  </div>
                </div>
              )}

              <nav className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-3 pt-3 pb-2">
                {user && (
                  <Link
                    to="/profile"
                    onClick={() => setIsOpen(false)}
                    className={`mb-3 flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-colors border-l-[3px] ${isActive('/profile')
                      ? 'bg-red-50 text-red-700 font-bold border-red-600'
                      : 'text-gray-600 font-semibold border-transparent hover:bg-gray-50 hover:text-gray-900'
                      }`}
                  >
                    <User size={18} className={isActive('/profile') ? 'text-red-600' : 'text-gray-400'} />
                    <span>My Profile</span>
                  </Link>
                )}
                {user && isSuperAdminUser(user) && (
                  <Link
                    to="/system-access"
                    onClick={() => setIsOpen(false)}
                    className={`mb-3 flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-colors border-l-[3px] ${isActive('/system-access')
                      ? 'bg-red-50 text-red-700 font-bold border-red-600'
                      : 'text-gray-600 font-semibold border-transparent hover:bg-gray-50 hover:text-gray-900'
                      }`}
                  >
                    <ShieldCheck size={18} className={isActive('/system-access') ? 'text-red-600' : 'text-gray-400'} />
                    <span>System Access</span>
                  </Link>
                )}
                {user && navLinks.length > 0 && (
                  <p className="px-3 pb-1.5 text-[11px] font-bold uppercase tracking-wider text-gray-400">Systems</p>
                )}
                <div className="flex flex-col gap-1">
                  {user && navLinks.length === 0 && (
                    <p className="px-3 py-2.5 text-sm font-medium text-gray-500">
                      No modules are assigned to your account.
                    </p>
                  )}
                  {navLinks.map((link) => {
                    const active = isActive(link.href);
                    const Icon = MODULE_ICONS[link.href] || LayoutGrid;
                    return (
                      <Link
                        key={link.name}
                        to={link.href}
                        className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-colors border-l-[3px] ${active
                          ? 'bg-red-50 text-red-700 font-bold border-red-600'
                          : 'text-gray-600 font-semibold border-transparent hover:bg-gray-50 hover:text-gray-900'
                          }`}
                        onClick={() => setIsOpen(false)}
                      >
                        <Icon size={18} className={active ? 'text-red-600' : 'text-gray-400'} />
                        <span className="truncate">{link.name}</span>
                      </Link>
                    );
                  })}
                </div>
              </nav>

              <div className="shrink-0 border-t border-gray-100 px-3 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
                {user ? (
                  <button
                    onClick={handleLogout}
                    className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-semibold text-red-600 bg-red-50 border border-red-100 hover:bg-red-100 transition-colors"
                  >
                    <LogOut size={18} />
                    <span>Logout</span>
                  </button>
                ) : (
                  <button
                    onClick={() => {
                      setIsOpen(false);
                      setShowLoginModal(true);
                    }}
                    className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg text-sm font-semibold text-white bg-red-600 hover:bg-red-700 transition-colors"
                  >
                    <ShieldUser size={18} />
                    <span>Login</span>
                  </button>
                )}
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Login Modal */}
      <AnimatePresence>
        {showLoginModal && (
          <div className="fixed inset-0 z-[2000] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowLoginModal(false)}
              className="absolute inset-0 bg-black/60 backdrop-blur-md"
            />
            <motion.div
              initial={{ scale: 0.9, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 20 }}
              className="relative w-full max-w-[850px] bg-white rounded-[2.5rem] overflow-hidden shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                onClick={() => setShowLoginModal(false)}
                className="absolute top-6 right-6 z-50 p-3 rounded-full bg-gray-50 text-gray-400 hover:text-red-600 hover:bg-red-50 transition-all active:scale-90"
              >
                <X size={20} />
              </button>
              <div className="max-h-[90vh] overflow-y-auto no-scrollbar">
                <LoginPage isModal={true} />
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
};

export default Navbar;
