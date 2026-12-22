import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  LayoutDashboard,
  MessageSquareText,
  CalendarDays,
  Inbox,
  UserCheck,
  BarChart3,
  Settings,
  Search,
  Bell,
  HelpCircle,
  Plus,
  ChevronDown,
  Menu,
  X,
  GraduationCap,
  LayoutGrid,
  CheckCircle2,
  LogOut,
  User,
  Sparkles,
} from 'lucide-react';
import type { AuthUser, WorkspacePageKey } from '../types/workspace';
import { Modal } from './Modal';

interface JiraLayoutProps {
  user: AuthUser;
  activePage: WorkspacePageKey;
  onNavigate: (page: WorkspacePageKey) => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  pendingMessagesCount: number;
  pendingRequestsCount: number;
  lastUpdatedText: string;
  onCreateDisruption: () => void;
  onLogout: () => void;
  children: ReactNode;
}

export function JiraLayout({
  user,
  activePage,
  onNavigate,
  searchQuery,
  onSearchChange,
  pendingMessagesCount,
  pendingRequestsCount,
  lastUpdatedText,
  onCreateDisruption,
  onLogout,
  children,
}: JiraLayoutProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const profileRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileOpen(false);
      }
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const navItems: Array<{
    key: WorkspacePageKey;
    label: string;
    icon: typeof LayoutDashboard;
    badge?: number;
  }> = [
    { key: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    {
      key: 'messages',
      label: 'Messages',
      icon: MessageSquareText,
      badge: pendingMessagesCount > 0 ? pendingMessagesCount : undefined,
    },
    { key: 'schedule', label: 'Class Schedule', icon: CalendarDays },
    {
      key: 'requests',
      label: 'Requests & Notices',
      icon: Inbox,
      badge: pendingRequestsCount > 0 ? pendingRequestsCount : undefined,
    },
    { key: 'attendance', label: 'Attendance', icon: UserCheck },
    { key: 'reports', label: 'Reports', icon: BarChart3 },
    { key: 'settings', label: 'Settings', icon: Settings },
  ];

  const handleNav = (key: WorkspacePageKey) => {
    onNavigate(key);
    setMobileOpen(false);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F8FA] text-[#172B4D]">
      {/* Global Jira-Style Top Navigation Bar */}
      <header className="sticky top-0 z-30 h-14 bg-white border-b border-[#DFE1E6] px-3 sm:px-4 flex items-center justify-between gap-3">
        {/* Left: Switcher + Logo */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="lg:hidden rounded-md p-1.5 text-[#626F86] hover:bg-[#F1F2F4] hover:text-[#172B4D]"
            aria-label="Open navigation menu"
          >
            <Menu className="h-5 w-5" />
          </button>

          <button
            type="button"
            onClick={() => handleNav('dashboard')}
            className="hidden sm:flex rounded-md p-1.5 text-[#626F86] hover:bg-[#F1F2F4] hover:text-[#172B4D] transition-colors cursor-pointer"
            aria-label="Workspace apps"
            title="ClassRescue AI Workspace"
          >
            <LayoutGrid className="h-4.5 w-4.5" />
          </button>

          <button
            type="button"
            onClick={() => handleNav('dashboard')}
            className="flex items-center gap-2 cursor-pointer"
          >
            <div className="h-7 w-7 rounded-[6px] bg-[#1868DB] flex items-center justify-center shadow-xs">
              <GraduationCap className="h-4.5 w-4.5 text-white" strokeWidth={2.2} />
            </div>
            <span className="text-[15px] font-bold tracking-tight text-[#172B4D]">
              ClassRescue <span className="text-[#1868DB]">AI</span>
            </span>
          </button>
        </div>

        {/* Center: Global Search */}
        <div className="flex-1 max-w-md mx-2 hidden md:block">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#626F86]" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search messages, classes, faculty, rooms..."
              className="w-full h-8.5 rounded-[6px] border border-[#DFE1E6] bg-[#F7F8FA] pl-9 pr-3 text-[13px] text-[#172B4D] placeholder:text-[#626F86] focus:bg-white focus:border-[#1868DB] focus:outline-none focus:ring-2 focus:ring-[#1868DB]/15 transition-all"
            />
          </div>
        </div>

        {/* Right: Create Button + Notifications + Help + Avatar Dropdown */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={onCreateDisruption}
            className="inline-flex items-center gap-1.5 h-8.5 rounded-[6px] bg-[#1868DB] hover:bg-[#0052CC] text-white px-3 text-[13px] font-medium transition-colors cursor-pointer"
          >
            <Plus className="h-4 w-4" strokeWidth={2.3} />
            <span className="hidden sm:inline">Create Disruption</span>
            <span className="sm:hidden">Create</span>
          </button>

          {/* Notifications Dropdown */}
          <div className="relative" ref={notifRef}>
            <button
              type="button"
              onClick={() => setNotifOpen((v) => !v)}
              className="relative rounded-full p-2 text-[#44546F] hover:bg-[#F1F2F4] hover:text-[#172B4D] transition-colors cursor-pointer"
              aria-label="Notifications"
            >
              <Bell className="h-4.5 w-4.5" />
              {pendingMessagesCount > 0 && (
                <span className="absolute top-1 right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#CA3521] px-1 text-[10px] font-bold text-white ring-2 ring-white tabular-nums">
                  {pendingMessagesCount}
                </span>
              )}
            </button>

            {notifOpen && (
              <div className="absolute right-0 mt-1.5 w-80 rounded-[8px] bg-white border border-[#DFE1E6] shadow-lg overflow-hidden z-50">
                <div className="px-4 py-3 border-b border-[#DFE1E6] flex items-center justify-between">
                  <span className="text-[13px] font-semibold text-[#172B4D]">Notifications</span>
                  <button
                    type="button"
                    onClick={() => {
                      setNotifOpen(false);
                      handleNav('messages');
                    }}
                    className="text-xs font-medium text-[#1868DB] hover:underline cursor-pointer"
                  >
                    View all
                  </button>
                </div>
                <div className="divide-y divide-[#DFE1E6] text-xs">
                  <div className="px-4 py-3 hover:bg-[#F7F8FA]">
                    <div className="font-semibold text-[#172B4D]">
                      SY-B DSA Lecture Affected
                    </div>
                    <p className="text-[#626F86] mt-0.5">
                      Prof. Patil on leave after 11:00 AM. Candidate Deshmukh awaits verification.
                    </p>
                  </div>
                  <div className="px-4 py-3 hover:bg-[#F7F8FA]">
                    <div className="font-semibold text-[#172B4D]">Lab 2 Switch Outage</div>
                    <p className="text-[#626F86] mt-0.5">
                      SY-A DBMS Lab requires an operational laboratory replacement.
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Help Button */}
          <button
            type="button"
            onClick={() => setHelpOpen(true)}
            className="hidden sm:flex rounded-full p-2 text-[#44546F] hover:bg-[#F1F2F4] hover:text-[#172B4D] transition-colors cursor-pointer"
            aria-label="Help & guide"
          >
            <HelpCircle className="h-4.5 w-4.5" />
          </button>

          {/* Profile Avatar & Dropdown */}
          <div className="relative" ref={profileRef}>
            <button
              type="button"
              onClick={() => setProfileOpen((v) => !v)}
              className="flex items-center gap-1 rounded-full pl-0.5 pr-1.5 py-0.5 hover:bg-[#F1F2F4] transition-colors cursor-pointer"
              aria-label="User profile menu"
            >
              <div className="h-7.5 w-7.5 rounded-full bg-[#172B4D] text-white text-xs font-semibold flex items-center justify-center">
                {user.avatarInitials}
              </div>
              <ChevronDown className="h-3.5 w-3.5 text-[#626F86]" />
            </button>

            {profileOpen && (
              <div className="absolute right-0 mt-1.5 w-60 rounded-[8px] bg-white border border-[#DFE1E6] shadow-lg overflow-hidden z-50">
                <div className="px-4 py-3 border-b border-[#DFE1E6]">
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-[13px] font-semibold text-[#172B4D] truncate">
                      {user.name}
                    </div>
                    <span className="rounded-full bg-[#E9F2FF] text-[#1868DB] px-2 py-0.5 text-[10px] font-semibold uppercase">
                      {user.role}
                    </span>
                  </div>
                  <div className="text-[11px] text-[#626F86] truncate mt-0.5">{user.email}</div>
                </div>
                <div className="py-1 text-[13px]">
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      handleNav('settings');
                    }}
                    className="w-full flex items-center gap-2.5 px-4 py-2 text-[#172B4D] hover:bg-[#F7F8FA] cursor-pointer"
                  >
                    <User className="h-4 w-4 text-[#626F86]" />
                    Workspace Profile
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      handleNav('settings');
                    }}
                    className="w-full flex items-center gap-2.5 px-4 py-2 text-[#172B4D] hover:bg-[#F7F8FA] cursor-pointer"
                  >
                    <Settings className="h-4 w-4 text-[#626F86]" />
                    Preferences
                  </button>
                  <div className="my-1 border-t border-[#DFE1E6]" />
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      onLogout();
                    }}
                    className="w-full flex items-center gap-2.5 px-4 py-2 text-[#CA3521] hover:bg-[#FFEBE6]/60 font-medium cursor-pointer"
                  >
                    <LogOut className="h-4 w-4" />
                    Sign out
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Body Grid: Sidebar + Main Workspace */}
      <div className="flex-1 flex min-h-0">
        {/* Mobile Drawer Backdrop */}
        {mobileOpen && (
          <div
            className="fixed inset-0 z-40 bg-[#172B4D]/35 lg:hidden"
            onClick={() => setMobileOpen(false)}
          />
        )}

        {/* Left Sidebar */}
        <aside
          className={`fixed lg:sticky top-0 lg:top-14 inset-y-0 lg:inset-y-auto left-0 z-50 lg:z-20 w-[236px] lg:h-[calc(100vh-3.5rem)] bg-white border-r border-[#DFE1E6] flex flex-col justify-between transition-transform duration-200 lg:translate-x-0 shrink-0 ${
            mobileOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          <div>
            {/* Mobile Brand Header */}
            <div className="lg:hidden h-14 px-4 flex items-center justify-between border-b border-[#DFE1E6]">
              <div className="flex items-center gap-2">
                <div className="h-7 w-7 rounded-[6px] bg-[#1868DB] flex items-center justify-center">
                  <GraduationCap className="h-4 w-4 text-white" />
                </div>
                <span className="text-[15px] font-bold text-[#172B4D]">
                  ClassRescue <span className="text-[#1868DB]">AI</span>
                </span>
              </div>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="p-1 text-[#626F86] hover:bg-[#F1F2F4] rounded"
                aria-label="Close menu"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <nav className="px-2.5 py-4 space-y-0.5" aria-label="Primary navigation">
              {navItems.map((item) => {
                const Icon = item.icon;
                const isActive = activePage === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => handleNav(item.key)}
                    className={`relative w-full flex items-center justify-between gap-2.5 rounded-[6px] px-3 py-2 text-[13.5px] transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-[#E9F2FF] text-[#1868DB] font-semibold'
                        : 'text-[#44546F] font-medium hover:bg-[#F1F2F4] hover:text-[#172B4D]'
                    }`}
                  >
                    {isActive && (
                      <span className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r bg-[#1868DB]" />
                    )}
                    <span className="flex items-center gap-2.5 truncate">
                      <Icon
                        className={`h-4.5 w-4.5 shrink-0 ${
                          isActive ? 'text-[#1868DB]' : 'text-[#626F86]'
                        }`}
                        strokeWidth={isActive ? 2.2 : 1.9}
                      />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {item.badge !== undefined && (
                      <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#CA3521] px-1.5 text-[11px] font-bold text-white tabular-nums">
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
          </div>

          {/* Footer System Status matching screenshot */}
          <div className="p-3 border-t border-[#DFE1E6]">
            <div className="rounded-[6px] bg-[#F1F2F4]/80 border border-[#DFE1E6] px-3 py-2.5">
              <div className="flex items-center gap-2 text-[12px] font-semibold text-[#1F845A]">
                <span className="h-2 w-2 rounded-full bg-[#22A06B]" />
                System Online
              </div>
              <div className="text-[11px] text-[#626F86] mt-0.5 tabular-nums">
                Last updated: {lastUpdatedText}
              </div>
            </div>
          </div>
        </aside>

        {/* Main Scrollable Workspace */}
        <main className="flex-1 min-w-0 p-4 sm:p-6 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Help Modal */}
      <Modal
        open={helpOpen}
        onClose={() => setHelpOpen(false)}
        title="ClassRescue AI — Quick Guide"
        subtitle="University communication triage & deterministic timetable recovery"
        footer={
          <button
            type="button"
            onClick={() => setHelpOpen(false)}
            className="rounded-[6px] bg-[#1868DB] hover:bg-[#0052CC] text-white px-4 py-1.5 text-xs font-semibold cursor-pointer"
          >
            Got it
          </button>
        }
      >
        <div className="space-y-4 text-[13px] text-[#172B4D]">
          <div className="flex items-start gap-2.5">
            <Sparkles className="h-4.5 w-4.5 text-[#1868DB] shrink-0 mt-0.5" />
            <div>
              <div className="font-semibold">AI Message Classification</div>
              <p className="text-[#626F86] text-xs mt-0.5">
                Messages from WhatsApp, Email, and LMS portals are automatically classified into Cancellation, Rescheduling, Assignment, Announcement, Attendance, or Other — extracting Subject, Faculty, Date, Time, Classroom, Urgency, and Required Action.
              </p>
            </div>
          </div>
          <div className="flex items-start gap-2.5">
            <CheckCircle2 className="h-4.5 w-4.5 text-[#22A06B] shrink-0 mt-0.5" />
            <div>
              <div className="font-semibold">Zero-Clash Recovery Validation</div>
              <p className="text-[#626F86] text-xs mt-0.5">
                In Class Schedule, report any disruption in simple English. Our independent backend engine validates Teacher, Class, Room, Qualification, and Lab Equipment rules before allowing any timetable change.
              </p>
            </div>
          </div>
        </div>
      </Modal>
    </div>
  );
}
