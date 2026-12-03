import { useState, useEffect, useRef, TouchEvent } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Menu, X, ChevronDown, ChevronRight, User, LogOut, Shield } from 'lucide-react';
import { useAuth } from '@/lib/auth-context';

interface NavItem {
  label: string;
  to?: string;
  children?: { label: string; to: string }[];
}

const NAV_ITEMS: NavItem[] = [
  { label: 'About Us', to: '/about' },
  {
    label: 'Race Categories',
    children: [
      { label: 'Marathon', to: '/race-categories/marathon/registration-dates' },
      { label: 'Half Marathon', to: '/race-categories/half-marathon/registration-dates' },
      { label: 'Open 10K', to: '/race-categories/open-10k/registration-dates' },
      { label: 'Dream Run', to: '/race-categories/dream-run/registration-dates' },
      { label: "Senior Citizens' Run", to: '/race-categories/senior-citizens-run/registration-dates' },
      { label: 'Champions with Disability', to: '/race-categories/champions-with-disability/registration-dates' },
      { label: 'Virtual Run', to: '/race-categories/virtual-run/registration-dates' },
      { label: 'Marathon - Elite', to: '/race-categories/marathon-elite/registration-dates' },
    ],
  },
  { label: 'Events', to: '/events' },
  { label: 'Register', to: '/register' },
  {
    label: 'News & Media',
    children: [
      { label: 'Gallery', to: '/gallery' },
      { label: 'Event Media', to: '/news-media/event-media' },
      // { label: 'Event Story', to: '/news-media/event-story' },
    ],
  },
  { label: 'Winners Story', to: '/winners-story' },
];

export function Navbar() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [mobileOpenMenus, setMobileOpenMenus] = useState<Record<string, boolean>>({});
  const [scrolled, setScrolled] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [dragOffset, setDragOffset] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const { user, signOut } = useAuth();
  const location = useLocation();
  const userMenuRef = useRef<HTMLDivElement>(null);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener('scroll', onScroll);
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    setMobileOpen(false);
    setMobileOpenMenus({});
    setUserMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) {
        setUserMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (!mobileOpen) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [mobileOpen]);

  const handleTouchStart = (e: TouchEvent<HTMLElement>) => {
    const touch = e.touches[0];
    touchStartRef.current = { x: touch.clientX, y: touch.clientY };
    setIsDragging(false);
    setDragOffset(0);
  };

  const handleTouchMove = (e: TouchEvent<HTMLElement>) => {
    if (!touchStartRef.current) return;
    const touch = e.touches[0];
    const dx = touch.clientX - touchStartRef.current.x;
    const dy = touch.clientY - touchStartRef.current.y;

    if (dx > 0 && Math.abs(dx) > Math.abs(dy)) {
      setIsDragging(true);
      setDragOffset(dx);
    }
  };

  const handleTouchEnd = () => {
    if (dragOffset > 80) {
      setMobileOpen(false);
    }
    setIsDragging(false);
    setDragOffset(0);
    touchStartRef.current = null;
  };

  return (
    <>
      <header
        className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 print:hidden ${
          scrolled ? 'bg-white/95 backdrop-blur-md shadow-card' : 'bg-white/80 backdrop-blur-sm'
        }`}
      >
        <nav className="container-max flex h-16 lg:h-20 items-center justify-between gap-3">
          {/* Logo */}
          <Link to="/" className="shrink-0 group">
            <img
              src="/black logo_1.png"
              alt="Active Forever – Wellness, Events & Entertainment"
              className="h-10 sm:h-11 lg:h-14 w-auto max-w-[9.5rem] sm:max-w-[11rem] lg:max-w-[13rem] object-contain transition-transform duration-200 group-hover:scale-105"
            />
          </Link>

          {/* Desktop Nav */}
          <div className="hidden lg:flex items-center gap-1">
            {NAV_ITEMS.map((item) => (
              <div key={item.label} className="relative group">
                {item.to ? (
                  <Link
                    to={item.to}
                    className="px-4 py-2 text-sm font-semibold text-ink-700 hover:text-amber-600 transition-colors rounded-lg"
                  >
                    {item.label}
                  </Link>
                ) : (
                  <button className="flex items-center gap-1 px-4 py-2 text-sm font-semibold text-ink-700 hover:text-amber-600 transition-colors rounded-lg">
                    {item.label}
                    <ChevronDown className="h-4 w-4 transition-transform group-hover:rotate-180" />
                  </button>
                )}

                {/* Mega menu dropdown */}
                {item.children && (
                  <div className="absolute top-full left-0 pt-2 opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-200 z-50">
                    <div className="w-72 rounded-2xl bg-white p-2 shadow-card-hover border border-ink-100">
                      {item.children.map((child) => (
                        <Link
                          key={child.to}
                          to={child.to}
                          className="flex items-center justify-between px-4 py-3 rounded-xl hover:bg-ink-50 text-sm font-medium text-ink-700 hover:text-amber-600 transition-colors group/item"
                        >
                          {child.label}
                          <ChevronRight className="h-4 w-4 text-ink-300 group-hover/item:text-amber-500 group-hover/item:translate-x-0.5 transition-all" />
                        </Link>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Right actions */}
          <div className="flex items-center gap-2 sm:gap-3">
            {/* Tablet quick actions (640px - 1023px) */}
            <div className="hidden sm:flex lg:hidden items-center gap-2">
              <Link
                to="/register"
                className="inline-flex min-h-[40px] items-center justify-center rounded-full bg-amber-500 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-600 transition-colors"
              >
                Register
              </Link>
              {user && (
                <Link
                  to="/account"
                  className="inline-flex min-h-[40px] items-center gap-2 rounded-full border border-ink-200 bg-white px-3 py-1.5 text-xs font-semibold text-ink-700 hover:border-amber-400 transition-colors"
                >
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-amber-100 text-amber-700 font-bold text-xs">
                    {user.name?.[0]?.toUpperCase() || 'U'}
                  </span>
                  <span className="max-w-[7rem] truncate">{user.name || 'Account'}</span>
                </Link>
              )}
            </div>

            {/* User menu (desktop) */}
            {user && (
              <div className="relative hidden lg:block" ref={userMenuRef}>
                <button
                  onClick={() => setUserMenuOpen(!userMenuOpen)}
                  className="flex items-center gap-2 px-3 py-2 rounded-xl hover:bg-ink-50 transition-colors"
                >
                  <div className="flex h-8 w-8 items-center justify-center rounded-full bg-amber-100 text-amber-700 font-semibold text-sm">
                    {user.name?.[0]?.toUpperCase() || 'U'}
                  </div>
                  <span className="text-sm font-semibold text-ink-700">{user.name || 'Account'}</span>
                  <ChevronDown className="h-4 w-4 text-ink-400" />
                </button>
                {userMenuOpen && (
                  <div className="absolute right-0 top-full pt-2 w-56 animate-slide-down">
                    <div className="rounded-2xl bg-white p-2 shadow-card-hover border border-ink-100">
                      <Link to="/account" className="flex items-center gap-3 px-4 py-3 rounded-xl hover:bg-ink-50 text-sm font-medium text-ink-700">
                        <User className="h-4 w-4 text-ink-400" />
                        My Account
                      </Link>
                      {user.role === 'admin' || user.role === 'staff' ? (
                        <Link to="/admin" className="flex items-center gap-3 px-4 py-3 rounded-xl hover:bg-ink-50 text-sm font-medium text-ink-700">
                          <Shield className="h-4 w-4 text-ink-400" />
                          Admin Panel
                        </Link>
                      ) : null}
                      <button
                        onClick={() => signOut()}
                        className="flex w-full items-center gap-3 px-4 py-3 rounded-xl hover:bg-ink-50 text-sm font-medium text-ink-700"
                      >
                        <LogOut className="h-4 w-4 text-ink-400" />
                        Sign Out
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Mobile menu button */}
            <button
              onClick={() => setMobileOpen(!mobileOpen)}
              className="lg:hidden flex h-11 w-11 items-center justify-center rounded-xl text-ink-800 hover:bg-ink-100 active:bg-ink-200 transition-colors"
              aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={mobileOpen}
              aria-controls="mobile-drawer"
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </nav>
      </header>

      {/* Mobile Drawer Backdrop */}
      <div
        onClick={() => setMobileOpen(false)}
        className={`fixed inset-0 z-50 bg-ink-950/50 backdrop-blur-sm transition-opacity duration-300 lg:hidden print:hidden ${
          mobileOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
        aria-hidden="true"
      />

      {/* Mobile Slide-from-Right Drawer */}
      <aside
        id="mobile-drawer"
        role="dialog"
        aria-modal="true"
        aria-label="Mobile navigation"
        aria-hidden={!mobileOpen}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        style={
          mobileOpen && dragOffset > 0
            ? { transform: `translateX(${dragOffset}px)` }
            : undefined
        }
        className={`fixed inset-y-0 right-0 z-50 flex h-[100dvh] w-80 max-w-[85vw] flex-col bg-white shadow-2xl pb-[env(safe-area-inset-bottom)] lg:hidden print:hidden ${
          isDragging ? 'transition-none' : 'transition-all duration-300 ease-out'
        } ${
          mobileOpen ? 'translate-x-0 visible' : 'translate-x-full invisible pointer-events-none'
        }`}
      >
        {/* Drawer Header */}
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-ink-100 px-5">
          <Link to="/" onClick={() => setMobileOpen(false)} className="shrink-0">
            <img
              src="/black logo_1.png"
              alt="Active Forever"
              className="h-10 w-auto max-w-[9rem] object-contain"
            />
          </Link>
          <button
            onClick={() => setMobileOpen(false)}
            className="flex h-11 w-11 items-center justify-center rounded-xl text-ink-600 hover:bg-ink-100 hover:text-ink-900 transition-colors"
            aria-label="Close menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Drawer Nav Items */}
        <div className="flex-1 overflow-y-auto overscroll-contain px-4 py-4 space-y-1">
          {NAV_ITEMS.map((item) =>
            item.children ? (
              <div key={item.label}>
                <button
                  type="button"
                  aria-expanded={Boolean(mobileOpenMenus[item.label])}
                  onClick={() =>
                    setMobileOpenMenus((prev) => ({
                      ...prev,
                      [item.label]: !prev[item.label],
                    }))
                  }
                  className="flex w-full min-h-[44px] items-center justify-between px-4 py-3 rounded-xl hover:bg-ink-50 font-semibold text-ink-700 transition-colors"
                >
                  {item.label}
                  <ChevronDown
                    className={`h-4 w-4 text-ink-400 transition-transform duration-200 ${
                      mobileOpenMenus[item.label] ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {mobileOpenMenus[item.label] && (
                  <div className="pl-3 mt-1 space-y-1 border-l-2 border-ink-100 ml-4 animate-slide-down">
                    {item.children.map((child) => {
                      const childActive = location.pathname === child.to;
                      return (
                        <Link
                          key={child.to}
                          to={child.to}
                          onClick={() => setMobileOpen(false)}
                          className={`flex min-h-[44px] items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                            childActive
                              ? 'bg-amber-50 text-amber-700 font-semibold'
                              : 'text-ink-600 hover:bg-ink-50 hover:text-amber-600'
                          }`}
                        >
                          {child.label}
                          <ChevronRight className="h-4 w-4 text-ink-300 shrink-0" />
                        </Link>
                      );
                    })}
                  </div>
                )}
              </div>
            ) : (
              <Link
                key={item.label}
                to={item.to!}
                onClick={() => setMobileOpen(false)}
                className={`flex min-h-[44px] items-center px-4 py-3 rounded-xl hover:bg-ink-50 font-semibold transition-colors ${
                  location.pathname === item.to ? 'text-amber-600 bg-amber-50/70' : 'text-ink-700'
                }`}
              >
                {item.label}
              </Link>
            )
          )}
        </div>

        {/* User / Guest footer section */}
        {user ? (
          <div className="shrink-0 border-t border-ink-100 bg-ink-50/50 p-4 space-y-1">
            <div className="flex items-center gap-3 px-3 pb-2">
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-amber-100 text-amber-700 font-semibold text-sm shrink-0">
                {user.name?.[0]?.toUpperCase() || 'U'}
              </div>
              <div className="min-w-0">
                <div className="text-sm font-semibold text-ink-900 truncate">{user.name || 'Account'}</div>
                {user.email && <div className="text-xs text-ink-500 truncate">{user.email}</div>}
              </div>
            </div>
            <Link
              to="/account"
              onClick={() => setMobileOpen(false)}
              className="flex min-h-[44px] items-center gap-3 px-4 py-2.5 rounded-xl hover:bg-white font-semibold text-sm text-ink-700 transition-colors"
            >
              <User className="h-4 w-4 text-ink-400" /> My Account
            </Link>
            {user.role === 'admin' || user.role === 'staff' ? (
              <Link
                to="/admin"
                onClick={() => setMobileOpen(false)}
                className="flex min-h-[44px] items-center gap-3 px-4 py-2.5 rounded-xl hover:bg-white font-semibold text-sm text-ink-700 transition-colors"
              >
                <Shield className="h-4 w-4 text-ink-400" /> Admin Panel
              </Link>
            ) : null}
            <button
              onClick={() => {
                setMobileOpen(false);
                signOut();
              }}
              className="flex w-full min-h-[44px] items-center gap-3 px-4 py-2.5 rounded-xl hover:bg-white font-semibold text-sm text-ink-700 transition-colors"
            >
              <LogOut className="h-4 w-4 text-ink-400" /> Sign Out
            </button>
          </div>
        ) : (
          <div className="shrink-0 border-t border-ink-100 bg-ink-50/60 p-4">
            <Link
              to="/register"
              onClick={() => setMobileOpen(false)}
              className="btn-primary w-full py-2.5 px-3 text-sm"
            >
              Register
            </Link>
          </div>
        )}
      </aside>
    </>
  );
}
