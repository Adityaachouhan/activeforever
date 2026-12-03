import { Navigate, Outlet, Link, useLocation } from 'react-router-dom';
import {
  LayoutDashboard, Image, CalendarDays, Tags, Ticket, Images,
  Users, MessageSquare, Activity, LogOut, Menu, X, Film, Trophy,
  // BookOpen,
} from 'lucide-react';
import { useState, useEffect } from 'react';
import { useAuth } from '@/lib/auth-context';

const ADMIN_LINKS = [
  { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/admin/banners', label: 'Banners', icon: Image },
  { to: '/admin/events', label: 'Events', icon: CalendarDays },
  { to: '/admin/categories', label: 'Race Categories', icon: Tags },
  { to: '/admin/registrations', label: 'Registrations', icon: Ticket },
  { to: '/admin/gallery', label: 'Gallery', icon: Images },
  { to: '/admin/event-media', label: 'Event Media', icon: Film },
  // { to: '/admin/event-stories', label: 'Event Stories', icon: BookOpen },
  { to: '/admin/winners-stories', label: 'Winners Story', icon: Trophy },
  { to: '/admin/users', label: 'Users', icon: Users },
  { to: '/admin/testimonials', label: 'Testimonials', icon: MessageSquare },
];

export default function AdminLayout() {
  const { user, loading, signOut } = useAuth();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    if (!sidebarOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSidebarOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [sidebarOpen]);

  if (loading) {
    return (
      <div className="min-h-screen bg-ink-950 flex items-center justify-center">
        <div className="h-8 w-8 rounded-full border-4 border-amber-500 border-t-transparent animate-spin" />
      </div>
    );
  }

  if (!user) return <Navigate to="/admin/login" replace />;
  if (user.role !== 'admin' && user.role !== 'staff') return <Navigate to="/admin/login" replace />;

  return (
    <div className="min-h-screen bg-ink-50 flex">
      {/* Sidebar */}
      <aside className={`fixed inset-y-0 left-0 z-50 flex h-[100dvh] w-64 flex-col bg-ink-950 text-ink-300 transform transition-transform duration-300 lg:translate-x-0 ${
        sidebarOpen ? 'translate-x-0' : '-translate-x-full'
      }`}>
        <div className="flex shrink-0 items-center justify-between p-5 border-b border-ink-800">
          <Link to="/" className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500 text-ink-950">
              <Activity className="h-5 w-5" strokeWidth={2.5} />
            </div>
            <div>
              <div className="font-display font-extrabold text-white text-sm">Active Forever</div>
              <div className="text-xs text-ink-500">Admin Panel</div>
            </div>
          </Link>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close admin sidebar"
            className="lg:hidden flex h-10 w-10 items-center justify-center rounded-xl text-ink-400 hover:bg-ink-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto overscroll-contain p-3 space-y-1">
          {ADMIN_LINKS.map((link) => {
            const isActive = link.end ? location.pathname === link.to : location.pathname.startsWith(link.to);
            return (
              <Link
                key={link.to}
                to={link.to}
                onClick={() => setSidebarOpen(false)}
                className={`flex min-h-[44px] items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-medium transition-all ${
                  isActive ? 'bg-amber-500 text-ink-950' : 'text-ink-400 hover:bg-ink-800 hover:text-white'
                }`}
              >
                <link.icon className="h-4 w-4 shrink-0" />
                {link.label}
              </Link>
            );
          })}
        </nav>

        <div className="shrink-0 p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] border-t border-ink-800">
          <div className="flex items-center gap-3 mb-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-amber-500/20 text-amber-400 font-semibold text-sm shrink-0">
              {user.name?.[0]?.toUpperCase() || 'A'}
            </div>
            <div className="min-w-0">
              <div className="text-sm font-semibold text-white truncate">{user.name || 'Admin'}</div>
              <div className="text-xs text-ink-500 capitalize">{user.role}</div>
            </div>
          </div>
          <button onClick={() => signOut()} className="flex min-h-[40px] items-center gap-2 text-sm text-ink-400 hover:text-white transition-colors w-full">
            <LogOut className="h-4 w-4" /> Sign Out
          </button>
        </div>
      </aside>

      {/* Mobile overlay */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-40 bg-ink-950/60 backdrop-blur-xs lg:hidden" onClick={() => setSidebarOpen(false)} />
      )}

      {/* Main */}
      <div className="flex-1 min-w-0 lg:ml-64">
        {/* Mobile header */}
        <div className="lg:hidden flex items-center justify-between bg-ink-950 text-white px-4 h-14 sticky top-0 z-30 border-b border-ink-800">
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            aria-label="Open admin menu"
            className="flex h-11 w-11 -ml-2 items-center justify-center rounded-xl text-white hover:bg-ink-800"
          >
            <Menu className="h-5 w-5" />
          </button>
          <span className="font-display font-bold text-sm">Admin Panel</span>
          <div className="w-9" />
        </div>

        <Outlet />
      </div>
    </div>
  );
}
