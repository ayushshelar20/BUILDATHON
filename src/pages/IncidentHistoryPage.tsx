import { useState } from 'react';
import { History, ArrowRight, ShieldCheck, ExternalLink } from 'lucide-react';
import type { Disruption, TimetableChange } from '../types';
import { formatDisruptionTypeLabel, formatRelativeTime, formatTimeRange } from '../utils/format';
import { DisruptionStatusBadge } from '../components/StatusBadge';

interface IncidentHistoryPageProps {
  disruptions: Disruption[];
  changes: TimetableChange[];
  searchQuery: string;
  onInspectDisruption: (id: string) => void;
}

export function IncidentHistoryPage({
  disruptions,
  changes,
  searchQuery,
  onInspectDisruption,
}: IncidentHistoryPageProps) {
  const [tab, setTab] = useState<'disruptions' | 'changes'>('disruptions');
  const q = searchQuery.trim().toLowerCase();

  const filteredDisruptions = q
    ? disruptions.filter(
        (d) =>
          d.rawMessage.toLowerCase().includes(q) ||
          d.resourceName.toLowerCase().includes(q) ||
          d.reason.toLowerCase().includes(q)
      )
    : disruptions;

  const filteredChanges = q
    ? changes.filter(
        (c) =>
          c.className.toLowerCase().includes(q) ||
          c.subjectName.toLowerCase().includes(q) ||
          c.originalTeacherName.toLowerCase().includes(q) ||
          c.newTeacherName.toLowerCase().includes(q) ||
          c.newRoomName.toLowerCase().includes(q)
      )
    : changes;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Incident History</h1>
          <p className="text-sm text-slate-500 mt-1">
            Complete audit log of reported disruptions and every transactionally approved timetable change.
          </p>
        </div>

        <div className="inline-flex rounded-lg border border-slate-200 bg-white p-1 text-xs self-start">
          <button
            type="button"
            onClick={() => setTab('disruptions')}
            className={`rounded-md px-3 py-1.5 font-semibold cursor-pointer ${
              tab === 'disruptions'
                ? 'bg-[#272767] text-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Disruptions ({disruptions.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('changes')}
            className={`rounded-md px-3 py-1.5 font-semibold cursor-pointer ${
              tab === 'changes'
                ? 'bg-[#272767] text-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Timetable Changes ({changes.length})
          </button>
        </div>
      </div>

      {tab === 'disruptions' ? (
        <div className="cr-card overflow-hidden">
          {filteredDisruptions.length === 0 ? (
            <div className="p-12 text-center">
              <History className="h-8 w-8 text-slate-300 mx-auto mb-2" />
              <p className="text-sm font-semibold text-slate-900">No disruption records yet</p>
              <p className="text-xs text-slate-500 mt-1">
                Every reported incident and its resolution outcome will be logged here.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <th className="py-3 px-5">Reported Message</th>
                    <th className="py-3 px-4">Type</th>
                    <th className="py-3 px-4">Resource</th>
                    <th className="py-3 px-4">Window</th>
                    <th className="py-3 px-4">Affected</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-5 text-right">Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {filteredDisruptions.map((d) => (
                    <tr key={d.id} className="hover:bg-slate-50/70">
                      <td className="py-3.5 px-5 max-w-xs">
                        <div className="font-medium text-slate-900">“{d.rawMessage}”</div>
                        {d.resolutionSummary && (
                          <div className="text-[11px] text-slate-500 mt-0.5 line-clamp-1">
                            {d.resolutionSummary}
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap text-slate-600">
                        {formatDisruptionTypeLabel(d.disruptionType)}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap font-semibold text-slate-800">
                        {d.resourceName}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap text-slate-600 tabular-nums">
                        {formatTimeRange(d.startTime, d.endTime)}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap tabular-nums text-slate-700">
                        {d.affectedCount}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <DisruptionStatusBadge status={d.status} />
                      </td>
                      <td className="py-3.5 px-5 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-2">
                          <span className="text-slate-400">{formatRelativeTime(d.reportedAt)}</span>
                          {['in_recovery', 'no_solution', 'reported'].includes(d.status) && (
                            <button
                              type="button"
                              onClick={() => onInspectDisruption(d.id)}
                              className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-medium text-[#272767] hover:bg-slate-50 cursor-pointer"
                            >
                              Open <ExternalLink className="h-3 w-3" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {filteredChanges.length === 0 ? (
            <div className="cr-card p-12 text-center">
              <ShieldCheck className="h-8 w-8 text-slate-300 mx-auto mb-2" />
              <p className="text-sm font-semibold text-slate-900">No timetable changes committed yet</p>
              <p className="text-xs text-slate-500 mt-1">
                Approved recovery edits are recorded with full before/after snapshots and validation results.
              </p>
            </div>
          ) : (
            filteredChanges.map((c) => (
              <div key={c.id} className="cr-card p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="rounded-md bg-[#EEF2FF] text-[#272767] px-2 py-0.5 text-xs font-semibold">
                      {c.className}
                    </span>
                    <span className="text-sm font-bold text-slate-900">{c.subjectName}</span>
                    <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-semibold uppercase text-slate-600">
                      {c.changeType.replace('_', ' ')}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                      <ShieldCheck className="h-3.5 w-3.5" />
                      Validated
                    </span>
                    <span>•</span>
                    <span>{new Date(c.approvedAt).toLocaleString()}</span>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-[1fr_auto_1fr] items-center gap-3 text-xs">
                  <div className="rounded-lg bg-slate-50 border border-slate-200 p-3">
                    <div className="text-[10px] font-semibold uppercase text-slate-400">Before</div>
                    <div className="mt-1 font-medium text-slate-700 tabular-nums">
                      {formatTimeRange(c.originalStartTime, c.originalEndTime)} ·{' '}
                      {c.originalTeacherName} · {c.originalRoomName}
                    </div>
                  </div>
                  <ArrowRight className="h-4 w-4 text-sky-600 mx-auto" />
                  <div className="rounded-lg bg-sky-50 border border-sky-200 p-3">
                    <div className="text-[10px] font-semibold uppercase text-sky-700">After</div>
                    <div className="mt-1 font-semibold text-slate-900 tabular-nums">
                      {formatTimeRange(c.newStartTime, c.newEndTime)} · {c.newTeacherName} ·{' '}
                      {c.newRoomName}
                    </div>
                  </div>
                </div>

                <div className="text-xs text-slate-500 flex flex-wrap items-center justify-between gap-2">
                  <span>{c.reason}</span>
                  <span className="text-slate-400">Approved by {c.approvedBy}</span>
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
