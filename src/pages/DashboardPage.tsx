import {
  CalendarDays,
  Users,
  AlertTriangle,
  CheckCircle2,
  Clock,
  PlusCircle,
  ShieldCheck,
  ArrowRight,
  RefreshCw,
} from 'lucide-react';
import type {
  ConflictReport,
  DashboardSummary,
  Disruption,
  PageKey,
  TimetableEntry,
} from '../types';
import {
  formatRelativeTime,
  formatRoomLabel,
  formatTimeRange,
} from '../utils/format';
import { DisruptionStatusBadge, LectureStatusBadge } from '../components/StatusBadge';

interface DashboardPageProps {
  summary: DashboardSummary | null;
  timetable: TimetableEntry[];
  recentDisruptions: Disruption[];
  conflictReport: ConflictReport | null;
  searchQuery: string;
  onNavigate: (page: PageKey) => void;
  onInspectDisruption: (id: string) => void;
}

export function DashboardPage({
  summary,
  timetable,
  recentDisruptions,
  conflictReport,
  searchQuery,
  onNavigate,
  onInspectDisruption,
}: DashboardPageProps) {
  const q = searchQuery.trim().toLowerCase();
  const filteredTimetable = q
    ? timetable.filter(
        (e) =>
          e.className.toLowerCase().includes(q) ||
          e.subjectName.toLowerCase().includes(q) ||
          e.teacherName.toLowerCase().includes(q) ||
          e.roomName.toLowerCase().includes(q)
      )
    : timetable;

  const kpis = [
    {
      label: 'Total Lectures Today',
      value: summary?.totalLecturesToday ?? timetable.length,
      icon: CalendarDays,
      tone: 'text-slate-700 bg-slate-100',
      sub: `${summary?.completedLectures ?? 0} completed`,
    },
    {
      label: 'Faculty Available',
      value: `${summary?.facultyAvailable ?? 0}/${summary?.facultyTotal ?? 0}`,
      icon: Users,
      tone: 'text-teal-700 bg-teal-50',
      sub: 'Active roster today',
    },
    {
      label: 'Active Disruptions',
      value: summary?.activeDisruptions ?? 0,
      icon: AlertTriangle,
      tone:
        (summary?.activeDisruptions ?? 0) > 0
          ? 'text-rose-700 bg-rose-50'
          : 'text-slate-600 bg-slate-100',
      sub:
        (summary?.activeDisruptions ?? 0) > 0 ? 'Requires coordinator attention' : 'All clear today',
    },
    {
      label: 'Recovered Lectures',
      value: summary?.recoveredLectures ?? 0,
      icon: CheckCircle2,
      tone: 'text-emerald-700 bg-emerald-50',
      sub: 'Saved & conflict-free',
    },
    {
      label: 'Pending Approvals',
      value: summary?.pendingApprovals ?? 0,
      icon: Clock,
      tone:
        (summary?.pendingApprovals ?? 0) > 0
          ? 'text-amber-700 bg-amber-50'
          : 'text-slate-600 bg-slate-100',
      sub: 'Awaiting your sign-off',
    },
  ];

  const rowBg = (entry: TimetableEntry) => {
    if (entry.status === 'affected') return 'bg-rose-50/55 hover:bg-rose-50/80';
    if (entry.status === 'rescheduled' || entry.isModified) return 'bg-sky-50/55 hover:bg-sky-50/85';
    if (entry.status === 'completed') return 'bg-emerald-50/40 hover:bg-emerald-50/70';
    return 'hover:bg-slate-50/80';
  };

  return (
    <div className="space-y-6">
      {/* Header + Quick Actions */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Operations Dashboard
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Monitor today’s college schedule, detect disruptions, and recover lectures with zero clashes.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => onNavigate('report')}
            className="inline-flex items-center gap-2 rounded-lg bg-[#272767] hover:bg-[#1E1E54] text-white px-4 py-2 text-sm font-medium shadow-sm transition-colors cursor-pointer"
          >
            <PlusCircle className="h-4 w-4" />
            Report New Disruption
          </button>
          <button
            type="button"
            onClick={() => onNavigate('timetable')}
            className="inline-flex items-center gap-2 rounded-lg bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 px-3.5 py-2 text-sm font-medium transition-colors cursor-pointer"
          >
            <CalendarDays className="h-4 w-4 text-slate-500" />
            View Timetable
          </button>
          <button
            type="button"
            onClick={() => onNavigate('conflicts')}
            className="inline-flex items-center gap-2 rounded-lg bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 px-3.5 py-2 text-sm font-medium transition-colors cursor-pointer"
          >
            <ShieldCheck className="h-4 w-4 text-emerald-600" />
            Check Conflicts
          </button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div key={kpi.label} className="cr-card cr-card-hover p-4">
              <div className="flex items-start justify-between gap-2">
                <span className="text-xs font-medium text-slate-500">{kpi.label}</span>
                <div className={`rounded-lg p-1.5 ${kpi.tone}`}>
                  <Icon className="h-4 w-4" />
                </div>
              </div>
              <div className="text-2xl font-bold text-slate-900 mt-2.5 tabular-nums">
                {kpi.value}
              </div>
              <p className="text-xs text-slate-500 mt-1">{kpi.sub}</p>
            </div>
          );
        })}
      </div>

      {/* Validation Integrity Banner */}
      <div
        className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border px-4 py-3 ${
          conflictReport?.isValid ?? true
            ? 'bg-emerald-50/70 border-emerald-200/80 text-emerald-900'
            : 'bg-rose-50 border-rose-200 text-rose-900'
        }`}
      >
        <div className="flex items-center gap-2.5 text-sm">
          <ShieldCheck
            className={`h-4.5 w-4.5 shrink-0 ${
              conflictReport?.isValid ?? true ? 'text-emerald-600' : 'text-rose-600'
            }`}
          />
          <span>
            {conflictReport?.isValid ?? true ? (
              <>
                <strong className="font-semibold">Schedule Verified:</strong>{' '}
                {conflictReport?.passedChecks ?? 0} programmatic checks passed across{' '}
                {conflictReport?.totalEntries ?? timetable.length} lectures. Zero teacher, class, or room clashes.
              </>
            ) : (
              <>
                <strong className="font-semibold">Conflicts Detected:</strong>{' '}
                {conflictReport?.conflictCount} validation issue(s) need attention before approval.
              </>
            )}
          </span>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('conflicts')}
          className="inline-flex items-center gap-1 text-xs font-semibold underline-offset-2 hover:underline shrink-0 cursor-pointer"
        >
          Open Conflict Checker
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Main Split Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Today's Timetable Preview */}
        <section className="xl:col-span-8 cr-card overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-3">
            <div>
              <h2 className="text-[15px] font-semibold text-slate-900">Today’s Timetable</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Live saved schedule with visual indicators for modified and recovered sessions.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('timetable')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#272767] hover:text-[#1E1E54] cursor-pointer"
            >
              Full Schedule
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50/80 border-b border-slate-100 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-5">Time</th>
                  <th className="py-3 px-4">Class</th>
                  <th className="py-3 px-4">Subject</th>
                  <th className="py-3 px-4">Faculty</th>
                  <th className="py-3 px-4">Room</th>
                  <th className="py-3 px-5 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredTimetable.map((entry) => (
                  <tr key={entry.id} className={`transition-colors ${rowBg(entry)}`}>
                    <td className="py-3.5 px-5 font-medium text-slate-900 tabular-nums whitespace-nowrap">
                      {formatTimeRange(entry.startTime, entry.endTime)}
                      {entry.isModified &&
                        entry.originalStartTime &&
                        entry.originalStartTime !== entry.startTime && (
                          <div className="text-[11px] font-normal text-slate-400 line-through">
                            {formatTimeRange(entry.originalStartTime, entry.originalEndTime || entry.endTime)}
                          </div>
                        )}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span className="inline-flex items-center rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-800">
                        {entry.className}
                      </span>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-medium text-slate-900">{entry.subjectName}</div>
                      <div className="text-[11px] text-slate-500">
                        {entry.subjectType === 'lab' ? 'Practical / Lab' : 'Theory Lecture'}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <div className="text-slate-900 font-medium">{entry.teacherName}</div>
                      {entry.isModified &&
                        entry.originalTeacherName &&
                        entry.originalTeacherName !== entry.teacherName && (
                          <div className="text-[11px] text-sky-700 flex items-center gap-1">
                            <RefreshCw className="h-2.5 w-2.5" />
                            was {entry.originalTeacherName}
                          </div>
                        )}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span className="text-slate-700">
                        {formatRoomLabel(entry.roomName, entry.roomType)}
                      </span>
                      {entry.isModified &&
                        entry.originalRoomName &&
                        entry.originalRoomName !== entry.roomName && (
                          <div className="text-[11px] text-sky-700">
                            was {entry.originalRoomName}
                          </div>
                        )}
                    </td>
                    <td className="py-3.5 px-5 text-right whitespace-nowrap">
                      <LectureStatusBadge status={entry.status} />
                    </td>
                  </tr>
                ))}
                {filteredTimetable.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-sm text-slate-500">
                      No lectures match “{searchQuery}”.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <div className="px-5 py-2.5 bg-slate-50/60 border-t border-slate-100 flex flex-wrap items-center gap-4 text-[11px] text-slate-500">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-slate-400" /> Scheduled
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-rose-500" /> Affected
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-sky-500" /> Rescheduled / Modified
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-emerald-500" /> Completed
            </span>
          </div>
        </section>

        {/* Disruption Overview */}
        <section className="xl:col-span-4 cr-card flex flex-col">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-[15px] font-semibold text-slate-900">Disruption Overview</h2>
              <p className="text-xs text-slate-500 mt-0.5">Recently reported schedule incidents.</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('history')}
              className="text-xs font-semibold text-[#272767] hover:text-[#1E1E54] cursor-pointer"
            >
              History
            </button>
          </div>

          <div className="flex-1 divide-y divide-slate-100">
            {recentDisruptions.length === 0 ? (
              <div className="p-8 text-center">
                <div className="mx-auto h-10 w-10 rounded-full bg-emerald-50 flex items-center justify-center mb-3">
                  <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                </div>
                <p className="text-sm font-medium text-slate-900">No disruptions reported</p>
                <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                  Report a faculty absence, room issue, or lab outage in natural language to launch recovery.
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate('report')}
                  className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-[#272767] hover:bg-[#1E1E54] text-white px-3.5 py-1.5 text-xs font-medium cursor-pointer"
                >
                  <PlusCircle className="h-3.5 w-3.5" />
                  Try Example Disruption
                </button>
              </div>
            ) : (
              recentDisruptions.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => onInspectDisruption(d.id)}
                  className="w-full text-left px-5 py-3.5 hover:bg-slate-50/80 transition-colors cursor-pointer"
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-medium text-slate-900 line-clamp-1">
                      “{d.rawMessage}”
                    </p>
                    <span className="text-[11px] text-slate-400 shrink-0">
                      {formatRelativeTime(d.reportedAt)}
                    </span>
                  </div>
                  <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                    <span className="font-medium text-slate-700">{d.resourceName}</span>
                    <span>•</span>
                    <span className="tabular-nums">
                      {d.affectedCount} {d.affectedCount === 1 ? 'class' : 'classes'} affected
                    </span>
                  </div>
                  <div className="mt-2">
                    <DisruptionStatusBadge status={d.status} />
                  </div>
                </button>
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
