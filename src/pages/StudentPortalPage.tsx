import { useState } from 'react';
import {
  LayoutDashboard,
  CalendarDays,
  Bell,
  Send,
  GraduationCap,
  Lock,
  LogOut,
  CheckCircle2,
  Clock,
  XCircle,
  Menu,
  X,
  Plus,
  Loader2,
} from 'lucide-react';
import { api } from '../api/client';
import type { StudentNotification, TimetableEntry } from '../types';
import type { AuthUser, StudentRequest } from '../types/workspace';
import { TimetableStatusPill } from '../components/JiraBadges';
import { formatDateReadable, formatRelativeTime, formatRoomLabel, formatTimeRange } from '../utils/format';

type StudentTab = 'overview' | 'timetable' | 'announcements' | 'requests';

interface StudentPortalPageProps {
  user: AuthUser;
  timetable: TimetableEntry[];
  announcements: StudentNotification[];
  requests: StudentRequest[];
  activeDate: string;
  onRefresh: () => Promise<void>;
  onLogout: () => void;
  onToast: (type: 'success' | 'error' | 'warning' | 'info', title: string, description?: string) => void;
}

export function StudentPortalPage({
  user,
  timetable,
  announcements,
  requests,
  activeDate,
  onRefresh,
  onLogout,
  onToast,
}: StudentPortalPageProps) {
  const [tab, setTab] = useState<StudentTab>('overview');
  const [mobileOpen, setMobileOpen] = useState(false);
  const [onlyMyClass, setOnlyMyClass] = useState(true);

  // Change Request Form
  const [subject, setSubject] = useState('DSA');
  const [currentSlot, setCurrentSlot] = useState('11:00 AM – 12:00 PM (Room 302)');
  const [requestedChange, setRequestedChange] = useState('');
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const visibleTimetable = onlyMyClass && user.className
    ? timetable.filter((t) => t.className === user.className)
    : timetable;

  const visibleAnnouncements = announcements.filter(
    (n) =>
      n.status === 'sent' &&
      (!user.className ||
        n.targetClass.toLowerCase().includes('all') ||
        n.targetClass.toLowerCase().includes(user.className.toLowerCase()))
  );

  const handleSubmitRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!requestedChange.trim() || !reason.trim()) {
      onToast('warning', 'Complete all required fields');
      return;
    }
    setSubmitting(true);
    try {
      await api.createRequest({
        subject,
        currentSlot,
        requestedChange: requestedChange.trim(),
        reason: reason.trim(),
      });
      await onRefresh();
      setRequestedChange('');
      setReason('');
      onToast('success', 'Request Submitted', 'Your timetable change request was sent to faculty.');
    } catch (err) {
      onToast('error', 'Submission failed', err instanceof Error ? err.message : undefined);
    } finally {
      setSubmitting(false);
    }
  };

  const navItems: Array<{ key: StudentTab; label: string; icon: typeof LayoutDashboard; badge?: number }> = [
    { key: 'overview', label: 'Dashboard', icon: LayoutDashboard },
    { key: 'timetable', label: 'My Timetable', icon: CalendarDays },
    {
      key: 'announcements',
      label: 'Announcements',
      icon: Bell,
      badge: visibleAnnouncements.length > 0 ? visibleAnnouncements.length : undefined,
    },
    {
      key: 'requests',
      label: 'Change Requests',
      icon: Send,
      badge: requests.filter((r) => r.status === 'Pending').length || undefined,
    },
  ];

  const statusBadge = (status: StudentRequest['status']) => {
    if (status === 'Approved') {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-[#DCFFF1] border border-[#BAF3DB] px-2.5 py-0.5 text-[11px] font-semibold text-[#1F845A]">
          <CheckCircle2 className="h-3 w-3" /> Approved
        </span>
      );
    }
    if (status === 'Rejected') {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-[#FFEBE6] border border-[#FFBDAD] px-2.5 py-0.5 text-[11px] font-semibold text-[#CA3521]">
          <XCircle className="h-3 w-3" /> Rejected
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-[#FFF7D6] border border-[#F5CD47] px-2.5 py-0.5 text-[11px] font-semibold text-[#7F5F01]">
        <Clock className="h-3 w-3" /> Pending
      </span>
    );
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F8FA] text-[#172B4D]">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 h-14 bg-white border-b border-[#DFE1E6] px-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="lg:hidden p-1.5 rounded text-[#626F86] hover:bg-[#F1F2F4]"
            aria-label="Open menu"
          >
            <Menu className="h-5 w-5" />
          </button>
          <div className="h-7 w-7 rounded-[6px] bg-[#1868DB] flex items-center justify-center">
            <GraduationCap className="h-4.5 w-4.5 text-white" />
          </div>
          <span className="text-[15px] font-bold tracking-tight">
            ClassRescue <span className="text-[#1868DB]">AI</span>
          </span>
          <span className="hidden sm:inline-flex items-center gap-1 rounded-full bg-[#DCFFF1] border border-[#BAF3DB] px-2.5 py-0.5 text-[11px] font-semibold text-[#1F845A]">
            <Lock className="h-3 w-3" />
            Student · Read-Only
          </span>
        </div>

        <div className="flex items-center gap-3">
          <div className="hidden sm:block text-right leading-tight">
            <div className="text-[12.5px] font-semibold text-[#172B4D]">{user.name}</div>
            <div className="text-[11px] text-[#626F86]">
              {user.className} · {user.rollNo}
            </div>
          </div>
          <div className="h-8 w-8 rounded-full bg-[#172B4D] text-white text-xs font-semibold flex items-center justify-center">
            {user.avatarInitials}
          </div>
          <button
            type="button"
            onClick={onLogout}
            className="inline-flex items-center gap-1.5 rounded-[6px] border border-[#DFE1E6] bg-white hover:bg-[#F1F2F4] px-2.5 py-1.5 text-[12px] font-medium text-[#44546F] cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Sign out</span>
          </button>
        </div>
      </header>

      <div className="flex-1 flex">
        {mobileOpen && (
          <div className="fixed inset-0 z-40 bg-[#172B4D]/35 lg:hidden" onClick={() => setMobileOpen(false)} />
        )}

        {/* Sidebar */}
        <aside
          className={`fixed lg:sticky top-0 lg:top-14 inset-y-0 lg:inset-y-auto left-0 z-50 lg:z-20 w-[230px] lg:h-[calc(100vh-3.5rem)] bg-white border-r border-[#DFE1E6] flex flex-col justify-between transition-transform duration-200 lg:translate-x-0 ${
            mobileOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          <div>
            <div className="lg:hidden h-14 px-4 flex items-center justify-between border-b border-[#DFE1E6]">
              <span className="font-bold text-sm">Student Portal</span>
              <button type="button" onClick={() => setMobileOpen(false)} className="p-1">
                <X className="h-5 w-5 text-[#626F86]" />
              </button>
            </div>
            <nav className="px-2.5 py-4 space-y-0.5">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = tab === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => {
                      setTab(item.key);
                      setMobileOpen(false);
                    }}
                    className={`relative w-full flex items-center justify-between gap-2 rounded-[6px] px-3 py-2 text-[13.5px] cursor-pointer ${
                      active
                        ? 'bg-[#E9F2FF] text-[#1868DB] font-semibold'
                        : 'text-[#44546F] font-medium hover:bg-[#F1F2F4]'
                    }`}
                  >
                    {active && <span className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r bg-[#1868DB]" />}
                    <span className="flex items-center gap-2.5">
                      <Icon className="h-4.5 w-4.5" />
                      {item.label}
                    </span>
                    {item.badge !== undefined && (
                      <span className="rounded-full bg-[#1868DB] text-white text-[10.5px] font-bold px-1.5 py-0.5">
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
          </div>
          <div className="p-3 border-t border-[#DFE1E6]">
            <div className="rounded-[6px] bg-[#F7F8FA] border border-[#DFE1E6] px-3 py-2.5 text-[11.5px] text-[#626F86]">
              <div className="font-semibold text-[#172B4D] flex items-center gap-1.5">
                <Lock className="h-3.5 w-3.5 text-[#1868DB]" />
                View-Only Permissions
              </div>
              <p className="mt-0.5 leading-snug">
                Schedule edits are restricted to Faculty accounts.
              </p>
            </div>
          </div>
        </aside>

        {/* Main Content */}
        <main className="flex-1 min-w-0 p-4 sm:p-6 max-w-[1280px] mx-auto w-full space-y-5">
          <div className="text-xs font-medium text-[#626F86]">
            Student Portal <span className="mx-1.5">/</span>
            <span className="text-[#172B4D] capitalize">{tab}</span>
          </div>

          {tab === 'overview' && (
            <div className="space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                <div>
                  <h1 className="text-[24px] font-bold text-[#172B4D]">
                    Welcome, {user.name.split(' ')[0]}!
                  </h1>
                  <p className="text-[13.5px] text-[#626F86] mt-0.5">
                    {formatDateReadable(activeDate)} · {user.className} ({user.department})
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setTab('requests')}
                  className="inline-flex items-center gap-1.5 rounded-[6px] bg-[#1868DB] hover:bg-[#0052CC] text-white px-3.5 py-2 text-[13px] font-semibold self-start cursor-pointer"
                >
                  <Plus className="h-4 w-4" />
                  Request Timetable Change
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="jira-card p-4">
                  <div className="text-xs font-semibold uppercase text-[#626F86]">My Lectures Today</div>
                  <div className="text-[26px] font-bold text-[#172B4D] mt-1.5 tabular-nums">
                    {timetable.filter((t) => t.className === user.className).length}
                  </div>
                  <div className="text-xs text-[#626F86]">Batch {user.className}</div>
                </div>
                <div className="jira-card p-4">
                  <div className="text-xs font-semibold uppercase text-[#626F86]">Faculty Notices</div>
                  <div className="text-[26px] font-bold text-[#1868DB] mt-1.5 tabular-nums">
                    {visibleAnnouncements.length}
                  </div>
                  <div className="text-xs text-[#626F86]">Published announcements</div>
                </div>
                <div className="jira-card p-4">
                  <div className="text-xs font-semibold uppercase text-[#626F86]">My Change Requests</div>
                  <div className="text-[26px] font-bold text-[#7F5F01] mt-1.5 tabular-nums">
                    {requests.length}
                  </div>
                  <div className="text-xs text-[#626F86]">
                    {requests.filter((r) => r.status === 'Pending').length} pending review
                  </div>
                </div>
              </div>

              <div className="jira-card overflow-hidden">
                <div className="px-4 py-3 border-b border-[#DFE1E6] flex items-center justify-between">
                  <h2 className="text-[14.5px] font-semibold">Today’s Classes ({user.className})</h2>
                  <button
                    type="button"
                    onClick={() => setTab('timetable')}
                    className="text-xs font-semibold text-[#1868DB] hover:underline cursor-pointer"
                  >
                    Full Timetable →
                  </button>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-[13px]">
                    <thead>
                      <tr className="bg-[#F7F8FA] border-b border-[#DFE1E6] text-[11px] uppercase text-[#626F86]">
                        <th className="py-2.5 px-4">Time</th>
                        <th className="py-2.5 px-3">Subject</th>
                        <th className="py-2.5 px-3">Faculty</th>
                        <th className="py-2.5 px-3">Room</th>
                        <th className="py-2.5 px-4">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#DFE1E6]">
                      {timetable
                        .filter((t) => t.className === user.className)
                        .map((e) => (
                          <tr key={e.id} className="hover:bg-[#F7F8FA]">
                            <td className="py-3 px-4 font-medium tabular-nums">
                              {formatTimeRange(e.startTime, e.endTime)}
                            </td>
                            <td className="py-3 px-3 font-semibold">{e.subjectName}</td>
                            <td className="py-3 px-3">{e.teacherName}</td>
                            <td className="py-3 px-3">{formatRoomLabel(e.roomName, e.roomType)}</td>
                            <td className="py-3 px-4">
                              <TimetableStatusPill status={e.status} />
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {tab === 'timetable' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h1 className="text-[22px] font-bold">Class Timetable</h1>
                  <p className="text-[13px] text-[#626F86]">
                    Read-only live schedule. Need a change? Submit a request to faculty.
                  </p>
                </div>
                <div className="inline-flex rounded-[6px] border border-[#DFE1E6] bg-white overflow-hidden text-xs font-semibold">
                  <button
                    type="button"
                    onClick={() => setOnlyMyClass(true)}
                    className={`px-3 py-1.5 cursor-pointer ${onlyMyClass ? 'bg-[#1868DB] text-white' : 'text-[#44546F]'}`}
                  >
                    My Batch ({user.className})
                  </button>
                  <button
                    type="button"
                    onClick={() => setOnlyMyClass(false)}
                    className={`px-3 py-1.5 border-l border-[#DFE1E6] cursor-pointer ${!onlyMyClass ? 'bg-[#1868DB] text-white' : 'text-[#44546F]'}`}
                  >
                    All Classes
                  </button>
                </div>
              </div>

              <div className="jira-card overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-[13.5px]">
                    <thead>
                      <tr className="bg-[#F7F8FA] border-b border-[#DFE1E6] text-[12px] font-semibold text-[#44546F]">
                        <th className="py-3 px-4">Time</th>
                        <th className="py-3 px-4">Class</th>
                        <th className="py-3 px-4">Subject</th>
                        <th className="py-3 px-4">Faculty</th>
                        <th className="py-3 px-4">Room</th>
                        <th className="py-3 px-4">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#DFE1E6]">
                      {visibleTimetable.map((e) => (
                        <tr key={e.id} className={e.isModified ? 'bg-[#E9F2FF]/50' : 'hover:bg-[#F7F8FA]'}>
                          <td className="py-3.5 px-4 font-medium tabular-nums">
                            {formatTimeRange(e.startTime, e.endTime)}
                          </td>
                          <td className="py-3.5 px-4 font-medium">{e.className}</td>
                          <td className="py-3.5 px-4 font-semibold">{e.subjectName}</td>
                          <td className="py-3.5 px-4">{e.teacherName}</td>
                          <td className="py-3.5 px-4">{formatRoomLabel(e.roomName, e.roomType)}</td>
                          <td className="py-3.5 px-4">
                            <TimetableStatusPill status={e.status} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {tab === 'announcements' && (
            <div className="space-y-4">
              <div>
                <h1 className="text-[22px] font-bold">Faculty Announcements</h1>
                <p className="text-[13px] text-[#626F86]">
                  Official timetable updates and notices published by faculty.
                </p>
              </div>
              {visibleAnnouncements.length === 0 ? (
                <div className="jira-card p-10 text-center text-sm text-[#626F86]">
                  No faculty announcements published for {user.className} yet.
                </div>
              ) : (
                <div className="space-y-3">
                  {visibleAnnouncements.map((n) => (
                    <div key={n.id} className="jira-card p-4 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="rounded bg-[#E9F2FF] text-[#1868DB] px-2 py-0.5 text-[11px] font-semibold">
                            {n.targetClass}
                          </span>
                          <span className="text-xs font-medium text-[#626F86]">{n.subjectName}</span>
                        </div>
                        <span className="text-[11px] text-[#8590A2]">
                          {formatRelativeTime(n.sentAt || n.createdAt)}
                        </span>
                      </div>
                      <h3 className="text-[14.5px] font-bold text-[#172B4D]">{n.title}</h3>
                      <p className="text-[13px] text-[#44546F] leading-relaxed">{n.message}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === 'requests' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              <div className="lg:col-span-5 jira-card p-5 space-y-4">
                <div>
                  <h2 className="text-[16px] font-bold">Submit Change Request</h2>
                  <p className="text-[12px] text-[#626F86] mt-0.5">
                    Send a timetable change request directly to faculty for review.
                  </p>
                </div>
                <form onSubmit={handleSubmitRequest} className="space-y-3">
                  <div>
                    <label className="block text-xs font-semibold mb-1">Subject</label>
                    <select
                      value={subject}
                      onChange={(e) => setSubject(e.target.value)}
                      className="w-full h-9 rounded-[6px] border border-[#DFE1E6] bg-white px-2.5 text-[13px]"
                    >
                      <option value="DSA">DSA</option>
                      <option value="DBMS Lab">DBMS Lab</option>
                      <option value="Maths">Maths</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Current Slot</label>
                    <input
                      type="text"
                      required
                      value={currentSlot}
                      onChange={(e) => setCurrentSlot(e.target.value)}
                      className="w-full h-9 rounded-[6px] border border-[#DFE1E6] px-3 text-[13px]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Requested Change</label>
                    <input
                      type="text"
                      required
                      value={requestedChange}
                      onChange={(e) => setRequestedChange(e.target.value)}
                      placeholder="e.g. Shift to Room 303 or Lab 1 at 12–1 PM"
                      className="w-full h-9 rounded-[6px] border border-[#DFE1E6] px-3 text-[13px]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Reason</label>
                    <textarea
                      rows={3}
                      required
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                      placeholder="Explain why the change is needed..."
                      className="w-full rounded-[6px] border border-[#DFE1E6] px-3 py-2 text-[13px] resize-none"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-[6px] bg-[#1868DB] hover:bg-[#0052CC] disabled:opacity-60 text-white py-2 text-[13px] font-semibold cursor-pointer"
                  >
                    {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                    Send Request to Faculty
                  </button>
                </form>
              </div>

              <div className="lg:col-span-7 space-y-3">
                <h2 className="text-[16px] font-bold">My Submitted Requests ({requests.length})</h2>
                {requests.length === 0 ? (
                  <div className="jira-card p-8 text-center text-sm text-[#626F86]">
                    You haven’t submitted any change requests yet.
                  </div>
                ) : (
                  requests.map((r) => (
                    <div key={r.id} className="jira-card p-4 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="font-semibold text-[13.5px]">
                          {r.subject} · {r.currentSlot}
                        </div>
                        {statusBadge(r.status)}
                      </div>
                      <div className="text-[12.5px] font-medium text-[#1868DB]">
                        Requested: {r.requestedChange}
                      </div>
                      <p className="text-[12.5px] text-[#44546F]">{r.reason}</p>
                      {r.facultyNote && (
                        <div className="rounded-[5px] bg-[#F7F8FA] border border-[#DFE1E6] px-3 py-2 text-[12px] text-[#172B4D]">
                          <strong>Faculty Response:</strong> {r.facultyNote}
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
