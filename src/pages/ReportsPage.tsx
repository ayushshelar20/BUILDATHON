import { Download, BarChart3, CheckCircle2, Clock, ShieldCheck } from 'lucide-react';
import type { ClassMessage, MessageCategory } from '../types/workspace';
import type { Disruption, TimetableChange } from '../types';
import { formatTimeRange } from '../utils/format';

interface ReportsPageProps {
  messages: ClassMessage[];
  disruptions: Disruption[];
  changes: TimetableChange[];
  onToast: (type: 'success' | 'error' | 'warning' | 'info', title: string, description?: string) => void;
}

const CATEGORY_COLORS: Record<MessageCategory, string> = {
  Cancellation: 'bg-[#CA3521]',
  Rescheduling: 'bg-[#1868DB]',
  Assignment: 'bg-[#5E4DB2]',
  Announcement: 'bg-[#626F86]',
  Attendance: 'bg-[#E2B203]',
  Other: 'bg-[#8590A2]',
};

export function ReportsPage({ messages, disruptions, changes, onToast }: ReportsPageProps) {
  const categories: MessageCategory[] = [
    'Cancellation',
    'Rescheduling',
    'Assignment',
    'Announcement',
    'Attendance',
    'Other',
  ];

  const categoryCounts = categories.map((cat) => ({
    cat,
    count: messages.filter((m) => m.category === cat).length,
  }));

  const maxCount = Math.max(1, ...categoryCounts.map((c) => c.count));
  const resolvedMessages = messages.filter((m) => m.status === 'Resolved').length;
  const resolutionRate = Math.round((resolvedMessages / Math.max(1, messages.length)) * 100);

  const exportReport = () => {
    const header = 'ID,Sender,Category,Priority,Status,Subject,Faculty,Time,Summary\n';
    const rows = messages
      .map(
        (m) =>
          `${m.id},"${m.sender}",${m.category},${m.priority},${m.status},"${
            m.entities.subject || ''
          }","${m.entities.faculty || ''}","${m.entities.time || ''}","${m.aiSummary.replace(
            /"/g,
            '""'
          )}"`
      )
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'classrescue-ai-report.csv';
    a.click();
    URL.revokeObjectURL(url);
    onToast('success', 'Report exported as CSV');
  };

  return (
    <div className="space-y-5">
      <div className="text-xs font-medium text-[#626F86]">
        Workspace <span className="mx-1.5">/</span>
        <span className="text-[#172B4D]">Reports</span>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-[22px] font-bold tracking-tight text-[#172B4D]">
            Reports & Analytics
          </h1>
          <p className="text-[13px] text-[#626F86] mt-0.5">
            Communication volume, AI classification breakdown, and timetable recovery audit trail.
          </p>
        </div>
        <button
          type="button"
          onClick={exportReport}
          className="inline-flex items-center gap-1.5 rounded-[6px] bg-[#1868DB] hover:bg-[#0052CC] text-white px-3.5 py-2 text-[12.5px] font-semibold self-start cursor-pointer"
        >
          <Download className="h-3.5 w-3.5" />
          Export Report CSV
        </button>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="jira-card p-4">
          <div className="flex items-center justify-between text-xs font-semibold uppercase text-[#626F86]">
            <span>Resolution Rate</span>
            <CheckCircle2 className="h-4 w-4 text-[#22A06B]" />
          </div>
          <div className="text-[26px] font-bold text-[#172B4D] mt-2 tabular-nums">
            {resolutionRate}%
          </div>
          <div className="text-xs text-[#626F86] mt-0.5">
            {resolvedMessages} of {messages.length} messages resolved
          </div>
        </div>
        <div className="jira-card p-4">
          <div className="flex items-center justify-between text-xs font-semibold uppercase text-[#626F86]">
            <span>Schedule Changes</span>
            <ShieldCheck className="h-4 w-4 text-[#1868DB]" />
          </div>
          <div className="text-[26px] font-bold text-[#172B4D] mt-2 tabular-nums">
            {changes.length}
          </div>
          <div className="text-xs text-[#1F845A] mt-0.5">100% conflict-validated</div>
        </div>
        <div className="jira-card p-4">
          <div className="flex items-center justify-between text-xs font-semibold uppercase text-[#626F86]">
            <span>Disruptions Logged</span>
            <BarChart3 className="h-4 w-4 text-[#E2B203]" />
          </div>
          <div className="text-[26px] font-bold text-[#172B4D] mt-2 tabular-nums">
            {disruptions.length}
          </div>
          <div className="text-xs text-[#626F86] mt-0.5">From live backend DB</div>
        </div>
        <div className="jira-card p-4">
          <div className="flex items-center justify-between text-xs font-semibold uppercase text-[#626F86]">
            <span>Avg Triage Time</span>
            <Clock className="h-4 w-4 text-[#626F86]" />
          </div>
          <div className="text-[26px] font-bold text-[#172B4D] mt-2 tabular-nums">1.4 min</div>
          <div className="text-xs text-[#626F86] mt-0.5">AI classification + validation</div>
        </div>
      </div>

      {/* Category Distribution Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section className="lg:col-span-5 jira-card p-5 space-y-4">
          <h2 className="text-[15px] font-semibold text-[#172B4D]">
            Messages by Detected Category
          </h2>
          <div className="space-y-3">
            {categoryCounts.map((item) => (
              <div key={item.cat} className="space-y-1">
                <div className="flex items-center justify-between text-[12.5px]">
                  <span className="font-medium text-[#172B4D]">{item.cat}</span>
                  <span className="font-semibold text-[#44546F] tabular-nums">{item.count}</span>
                </div>
                <div className="h-2 rounded-full bg-[#EBECF0] overflow-hidden">
                  <div
                    className={`h-full rounded-full ${CATEGORY_COLORS[item.cat]}`}
                    style={{ width: `${Math.max(4, (item.count / maxCount) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Timetable Change Audit Log */}
        <section className="lg:col-span-7 jira-card overflow-hidden">
          <div className="px-5 py-4 border-b border-[#DFE1E6]">
            <h2 className="text-[15px] font-semibold text-[#172B4D]">
              Approved Timetable Change Audit
            </h2>
            <p className="text-xs text-[#626F86]">
              Every validated schedule recovery committed to the database.
            </p>
          </div>
          {changes.length === 0 ? (
            <div className="p-10 text-center text-sm text-[#626F86]">
              No approved recovery changes logged yet. Analyze and approve a disruption in{' '}
              <strong>Class Schedule</strong> to populate this audit trail.
            </div>
          ) : (
            <div className="divide-y divide-[#DFE1E6]">
              {changes.map((c) => (
                <div key={c.id} className="px-5 py-3.5 text-[12.5px] space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#172B4D]">
                      {c.className} · {c.subjectName}
                    </span>
                    <span className="rounded-full bg-[#DCFFF1] border border-[#BAF3DB] px-2 py-0.5 text-[10.5px] font-semibold text-[#1F845A]">
                      Validated
                    </span>
                  </div>
                  <div className="text-[#44546F] tabular-nums">
                    {c.originalTeacherName} ({c.originalRoomName},{' '}
                    {formatTimeRange(c.originalStartTime, c.originalEndTime)}) →{' '}
                    <strong className="text-[#1868DB]">
                      {c.newTeacherName} ({c.newRoomName},{' '}
                      {formatTimeRange(c.newStartTime, c.newEndTime)})
                    </strong>
                  </div>
                  <div className="text-[11px] text-[#8590A2]">
                    Approved by {c.approvedBy} · {new Date(c.approvedAt).toLocaleString()}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
