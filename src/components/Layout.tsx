import { useState, type ReactNode } from 'react';
import {
  LayoutDashboard,
  CalendarDays,
  MessageSquareWarning,
  Sparkles,
  ShieldCheck,
  Users,
  DoorOpen,
  Bell,
  History,
  Settings,
  Search,
  Menu,
  X,
  Calendar,
} from 'lucide-react';
import type { PageKey } from '../types';
import { formatDateReadable } from '../utils/format';

interface NavItem {
  key: PageKey;
  label: string;
  icon: typeof LayoutDashboard;
  badge?: number;
}

interface LayoutProps {
  activePage: PageKey;
  onNavigate: (page: PageKey) => void;
  activeDate: string;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  pendingApprovals: number;
  conflictCount: number;
  draftNotifications: number;
  children: ReactNode;
}

export function Layout({
  activePage,
  onNavigate,
  activeDate,
  searchQuery,
  onSearchChange,
  pendingApprovals,
  conflictCount,
  draftNotifications,
  children,
}: LayoutProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems: NavItem[] = [
    { key: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { key: 'timetable', label: "Today's Timetable", icon: CalendarDays },
    { key: 'report', label: 'Report Disruption', icon: MessageSquareWarning },
    {
      key: 'recovery',
      label: 'Recovery Suggestions',
      icon: Sparkles,
      badge: pendingApprovals > 0 ? pendingApprovals : undefined,
    },
    {
      key: 'conflicts',
      label: 'Conflict Checker',
      icon: ShieldCheck,
      badge: conflictCount > 0 ? conflictCount : undefined,
    },
    { key: 'faculty', label: 'Faculty Management', icon: Users },
    { key: 'rooms', label: 'Room Management', icon: DoorOpen },
    {
      key: 'notifications',
      label: 'Notifications',
      icon: Bell,
      badge: draftNotifications > 0 ? draftNotifications : undefined,
    },
    { key: 'history', label: 'Incident History', icon: History },
    { key: 'settings', label: 'Settings', icon: Settings },
  ];

  const handleNav = (key: PageKey) => {
    onNavigate(key);
    setMobileOpen(false);
  };

  return (
    <div className="min-h-screen flex bg-[#F6F8FB] text-slate-900">
      {/* Mobile backdrop */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/35 lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Persistent Left Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-[252px] bg-white border-r border-[#E5E9F0] flex flex-col transition-transform duration-200 lg:translate-x-0 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Brand */}
        <div className="h-16 px-5 flex items-center justify-between border-b border-[#E5E9F0]">
          <button
            type="button"
            onClick={() => handleNav('dashboard')}
            className="flex items-center gap-2.5 cursor-pointer text-left"
          >
            <div className="h-8 w-8 rounded-lg bg-[#272767] flex items-center justify-center shadow-sm">
              <ShieldCheck className="h-4.5 w-4.5 text-teal-300" strokeWidth={2.2} />
            </div>
            <div className="leading-tight">
              <div className="text-[15px] font-bold tracking-tight text-slate-900">
                Class<span className="text-[#0D9488]">Rescue</span>
              </div>
              <div className="text-[10px] font-medium text-slate-400 tracking-wide uppercase">
                Timetable Recovery
              </div>
            </div>
          </button>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="lg:hidden rounded-lg p-1 text-slate-400 hover:bg-slate-100"
            aria-label="Close navigation"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activePage === item.key;
            const isConflict = item.key === 'conflicts' && conflictCount > 0;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => handleNav(item.key)}
                className={`w-full flex items-center justify-between gap-2.5 rounded-lg px-3 py-2 text-[13.5px] font-medium transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-[#EEF2FF] text-[#272767] font-semibold'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <span className="flex items-center gap-2.5 truncate">
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      isActive ? 'text-[#272767]' : 'text-slate-400'
                    }`}
                  />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.badge !== undefined && (
                  <span
                    className={`inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full text-[11px] font-semibold tabular-nums ${
                      isConflict
                        ? 'bg-rose-100 text-rose-700'
                        : item.key === 'recovery'
                        ? 'bg-amber-100 text-amber-800'
                        : 'bg-sky-100 text-sky-700'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Bottom Tagline Card */}
        <div className="p-3 border-t border-[#E5E9F0]">
          <div className="rounded-lg bg-slate-50 border border-slate-200/70 px-3 py-2.5">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-700">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              Engine Guard Active
            </div>
            <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">
              Smarter Scheduling. Faster Recovery. Zero Clashes.
            </p>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-[252px] flex flex-col min-w-0">
        {/* Top Navigation Bar */}
        <header className="sticky top-0 z-20 h-16 bg-white/95 backdrop-blur-sm border-b border-[#E5E9F0] px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden rounded-lg p-2 text-slate-500 hover:bg-slate-100"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>

            <div className="flex lg:hidden items-center gap-2 shrink-0">
              <div className="h-7 w-7 rounded-md bg-[#272767] flex items-center justify-center">
                <ShieldCheck className="h-4 w-4 text-teal-300" />
              </div>
              <span className="font-bold text-sm text-slate-900">
                Class<span className="text-[#0D9488]">Rescue</span>
              </span>
            </div>

            <div className="hidden md:flex items-center gap-2 text-xs font-medium text-slate-500 bg-slate-50 border border-slate-200/80 rounded-lg px-3 py-1.5 shrink-0">
              <Calendar className="h-3.5 w-3.5 text-slate-400" />
              <span>{formatDateReadable(activeDate)}</span>
            </div>

            {/* Global Search */}
            <div className="relative hidden sm:block w-56 md:w-72 lg:w-80">
              <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Search classes, faculty, rooms..."
                className="w-full rounded-lg border border-slate-200 bg-slate-50/70 pl-9 pr-3 py-1.5 text-sm text-slate-800 placeholder:text-slate-400 focus:bg-white focus:border-[#272767]/50 focus:outline-none focus:ring-2 focus:ring-[#272767]/10 transition-all"
              />
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => handleNav('notifications')}
              className="relative rounded-lg p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
              aria-label="Student notifications"
            >
              <Bell className="h-4.5 w-4.5" />
              {draftNotifications > 0 && (
                <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-rose-500 ring-2 ring-white" />
              )}
            </button>

            <div className="h-6 w-px bg-slate-200 hidden sm:block" />

            <div className="flex items-center gap-2.5 pl-0.5">
              <div className="h-8 w-8 rounded-full bg-[#272767] text-white text-xs font-semibold flex items-center justify-center">
                AK
              </div>
              <div className="hidden sm:block leading-tight">
                <div className="text-xs font-semibold text-slate-900">Dr. A. Kulkarni</div>
                <div className="text-[11px] text-slate-500">Timetable Coordinator</div>
              </div>
            </div>
          </div>
        </header>

        {/* Page Container */}
        <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto">{children}</main>
      </div>
    </div>
  );
}
