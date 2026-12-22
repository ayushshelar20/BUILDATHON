import { useMemo, useState } from 'react';
import {
  UserCheck,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Search,
  Download,
} from 'lucide-react';
import type { AttendanceRecord, AttendanceStatus } from '../types/workspace';
import { AttendanceStatusBadge } from '../components/JiraBadges';

interface AttendancePageProps {
  records: AttendanceRecord[];
  globalSearch: string;
  onUpdateAttendance: (id: string, status: AttendanceStatus) => void;
  onToast: (type: 'success' | 'error' | 'warning' | 'info', title: string, description?: string) => void;
}

export function AttendancePage({
  records,
  globalSearch,
  onUpdateAttendance,
  onToast,
}: AttendancePageProps) {
  const [search, setSearch] = useState('');
  const [classFilter, setClassFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const filtered = useMemo(() => {
    const q = (search || globalSearch).trim().toLowerCase();
    return records.filter((r) => {
      if (classFilter && r.className !== classFilter) return false;
      if (statusFilter && r.status !== statusFilter) return false;
      if (q) {
        return (
          r.studentName.toLowerCase().includes(q) ||
          r.rollNo.toLowerCase().includes(q) ||
          r.subject.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [records, search, globalSearch, classFilter, statusFilter]);

  const presentCount = records.filter((r) => r.status === 'Present').length;
  const absentCount = records.filter((r) => r.status === 'Absent').length;
  const belowThreshold = records.filter(
    (r) => Math.round((r.attendedClasses / r.totalClasses) * 100) < 75
  ).length;
  const avgPct = Math.round(
    records.reduce((acc, r) => acc + (r.attendedClasses / r.totalClasses) * 100, 0) /
      Math.max(1, records.length)
  );

  const exportCsv = () => {
    const header = 'Roll No,Student,Class,Subject,Slot,Attended,Total,Percentage,Status\n';
    const rows = filtered
      .map(
        (r) =>
          `${r.rollNo},"${r.studentName}",${r.className},${r.subject},"${r.slot}",${r.attendedClasses},${r.totalClasses},${Math.round(
            (r.attendedClasses / r.totalClasses) * 100
          )}%,${r.status}`
      )
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'classrescue-attendance.csv';
    a.click();
    URL.revokeObjectURL(url);
    onToast('success', 'Attendance CSV exported');
  };

  return (
    <div className="space-y-5">
      <div className="text-xs font-medium text-[#626F86]">
        Workspace <span className="mx-1.5">/</span>
        <span className="text-[#172B4D]">Attendance</span>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-[22px] font-bold tracking-tight text-[#172B4D]">Attendance</h1>
          <p className="text-[13px] text-[#626F86] mt-0.5">
            Track session attendance, identify students below the 75% threshold, and update records live.
          </p>
        </div>
        <button
          type="button"
          onClick={exportCsv}
          className="inline-flex items-center gap-1.5 rounded-[6px] border border-[#DFE1E6] bg-white hover:bg-[#F1F2F4] px-3 py-1.5 text-[12.5px] font-medium text-[#172B4D] self-start cursor-pointer"
        >
          <Download className="h-3.5 w-3.5" />
          Export CSV
        </button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="jira-card p-4">
          <div className="flex items-center justify-between text-xs font-semibold uppercase text-[#626F86]">
            <span>Average Attendance</span>
            <UserCheck className="h-4 w-4 text-[#1868DB]" />
          </div>
          <div className="text-[26px] font-bold text-[#172B4D] mt-2 tabular-nums">{avgPct}%</div>
          <div className="text-xs text-[#626F86] mt-0.5">Across SY-A & SY-B</div>
        </div>
        <div className="jira-card p-4">
          <div className="flex items-center justify-between text-xs font-semibold uppercase text-[#626F86]">
            <span>Marked Present</span>
            <CheckCircle2 className="h-4 w-4 text-[#22A06B]" />
          </div>
          <div className="text-[26px] font-bold text-[#1F845A] mt-2 tabular-nums">{presentCount}</div>
          <div className="text-xs text-[#626F86] mt-0.5">Today’s active roll calls</div>
        </div>
        <div className="jira-card p-4">
          <div className="flex items-center justify-between text-xs font-semibold uppercase text-[#626F86]">
            <span>Marked Absent</span>
            <XCircle className="h-4 w-4 text-[#CA3521]" />
          </div>
          <div className="text-[26px] font-bold text-[#CA3521] mt-2 tabular-nums">{absentCount}</div>
          <div className="text-xs text-[#626F86] mt-0.5">Requires follow-up</div>
        </div>
        <div className="jira-card p-4">
          <div className="flex items-center justify-between text-xs font-semibold uppercase text-[#626F86]">
            <span>Below 75% Alert</span>
            <AlertTriangle className="h-4 w-4 text-[#E2B203]" />
          </div>
          <div className="text-[26px] font-bold text-[#7F5F01] mt-2 tabular-nums">{belowThreshold}</div>
          <div className="text-xs text-[#7F5F01] mt-0.5">Flagged for HOD audit</div>
        </div>
      </div>

      {/* Filters */}
      <div className="jira-card p-3 flex flex-wrap items-center gap-2.5">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#626F86]" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search student, roll number, or subject..."
            className="w-full h-8 rounded-[6px] border border-[#DFE1E6] bg-[#F7F8FA] pl-8.5 pr-3 text-[12.5px] focus:bg-white focus:border-[#1868DB] focus:outline-none"
          />
        </div>
        <select
          value={classFilter}
          onChange={(e) => setClassFilter(e.target.value)}
          className="h-8 rounded-[6px] border border-[#DFE1E6] bg-white px-2.5 text-[12px] font-medium text-[#172B4D]"
        >
          <option value="">All Classes</option>
          <option value="SY-A">SY-A</option>
          <option value="SY-B">SY-B</option>
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="h-8 rounded-[6px] border border-[#DFE1E6] bg-white px-2.5 text-[12px] font-medium text-[#172B4D]"
        >
          <option value="">All Statuses</option>
          <option value="Present">Present</option>
          <option value="Absent">Absent</option>
          <option value="Late">Late</option>
          <option value="Excused">Excused</option>
        </select>
      </div>

      {/* Table */}
      <div className="jira-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#F7F8FA] border-b border-[#DFE1E6] text-[11px] font-semibold uppercase tracking-wider text-[#626F86]">
                <th className="py-3 px-4">Student</th>
                <th className="py-3 px-3">Class</th>
                <th className="py-3 px-3">Subject & Slot</th>
                <th className="py-3 px-3">Cumulative %</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 px-4 text-right">Quick Mark</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DFE1E6] text-[13px]">
              {filtered.map((r) => {
                const pct = Math.round((r.attendedClasses / r.totalClasses) * 100);
                const low = pct < 75;
                return (
                  <tr
                    key={r.id}
                    className={`hover:bg-[#F7F8FA] ${
                      low ? 'border-l-[3px] border-l-[#CA3521]' : 'border-l-[3px] border-l-transparent'
                    }`}
                  >
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="font-semibold text-[#172B4D]">{r.studentName}</div>
                      <div className="text-[11px] text-[#626F86] tabular-nums">{r.rollNo}</div>
                    </td>
                    <td className="py-3 px-3 font-medium text-[#172B4D]">{r.className}</td>
                    <td className="py-3 px-3">
                      <div className="font-medium text-[#172B4D]">{r.subject}</div>
                      <div className="text-[11px] text-[#626F86] tabular-nums">{r.slot}</div>
                    </td>
                    <td className="py-3 px-3 w-44">
                      <div className="flex items-center justify-between text-[11.5px] font-semibold tabular-nums mb-1">
                        <span className={low ? 'text-[#CA3521]' : 'text-[#1F845A]'}>{pct}%</span>
                        <span className="text-[#626F86] font-normal">
                          {r.attendedClasses}/{r.totalClasses}
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-[#EBECF0] overflow-hidden">
                        <div
                          className={`h-full rounded-full ${
                            low ? 'bg-[#CA3521]' : 'bg-[#22A06B]'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </td>
                    <td className="py-3 px-3">
                      <AttendanceStatusBadge status={r.status} />
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex rounded-[5px] border border-[#DFE1E6] overflow-hidden bg-white text-[11px] font-semibold">
                        {(['Present', 'Absent', 'Late'] as AttendanceStatus[]).map((st) => (
                          <button
                            key={st}
                            type="button"
                            onClick={() => onUpdateAttendance(r.id, st)}
                            className={`px-2 py-1 border-l first:border-l-0 border-[#DFE1E6] cursor-pointer transition-colors ${
                              r.status === st
                                ? st === 'Present'
                                  ? 'bg-[#22A06B] text-white'
                                  : st === 'Absent'
                                  ? 'bg-[#CA3521] text-white'
                                  : 'bg-[#E2B203] text-[#172B4D]'
                                : 'text-[#626F86] hover:bg-[#F7F8FA]'
                            }`}
                          >
                            {st}
                          </button>
                        ))}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
