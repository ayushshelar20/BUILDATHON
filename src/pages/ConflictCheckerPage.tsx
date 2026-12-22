import { useState } from 'react';
import {
  ShieldCheck,
  XCircle,
  CheckCircle2,
  RefreshCw,
  AlertTriangle,
  Loader2,
} from 'lucide-react';
import type { ConflictReport } from '../types';

interface ConflictCheckerPageProps {
  report: ConflictReport | null;
  onRunCheck: () => Promise<void>;
}

export function ConflictCheckerPage({ report, onRunCheck }: ConflictCheckerPageProps) {
  const [filter, setFilter] = useState<'all' | 'conflicts' | 'passed'>('all');
  const [running, setRunning] = useState(false);

  const handleRerun = async () => {
    setRunning(true);
    try {
      await onRunCheck();
    } finally {
      setRunning(false);
    }
  };

  const checks = report?.checks || [];
  const filtered = checks.filter((c) => {
    if (filter === 'conflicts') return !c.passed;
    if (filter === 'passed') return c.passed;
    return true;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Conflict Checker</h1>
          <p className="text-sm text-slate-500 mt-1">
            Independent programmatic validation across teacher, class, room, qualification, availability, and lab rules.
          </p>
        </div>
        <button
          type="button"
          onClick={handleRerun}
          disabled={running}
          className="inline-flex items-center gap-2 rounded-lg bg-[#272767] hover:bg-[#1E1E54] disabled:opacity-60 text-white px-4 py-2 text-sm font-medium self-start cursor-pointer"
        >
          {running ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <RefreshCw className="h-4 w-4" />
          )}
          Run Full Validation
        </button>
      </div>

      {/* Metrics Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="cr-card p-4">
          <div className="text-xs font-medium text-slate-500">Total Checks Performed</div>
          <div className="text-2xl font-bold text-slate-900 mt-1.5 tabular-nums">
            {report?.totalChecks ?? 0}
          </div>
          <p className="text-xs text-slate-400 mt-1">8 rules × {report?.totalEntries ?? 0} lectures</p>
        </div>
        <div className="cr-card p-4">
          <div className="text-xs font-medium text-slate-500">Valid Assignments</div>
          <div className="text-2xl font-bold text-emerald-700 mt-1.5 tabular-nums">
            {report?.validAssignments ?? 0}/{report?.totalEntries ?? 0}
          </div>
          <p className="text-xs text-emerald-600/80 mt-1">Zero constraint violations</p>
        </div>
        <div className="cr-card p-4">
          <div className="text-xs font-medium text-slate-500">Passed Rule Checks</div>
          <div className="text-2xl font-bold text-slate-900 mt-1.5 tabular-nums">
            {report?.passedChecks ?? 0}
          </div>
          <p className="text-xs text-slate-400 mt-1">Verified deterministically</p>
        </div>
        <div className="cr-card p-4">
          <div className="text-xs font-medium text-slate-500">Detected Conflicts</div>
          <div
            className={`text-2xl font-bold mt-1.5 tabular-nums ${
              (report?.conflictCount ?? 0) > 0 ? 'text-rose-600' : 'text-emerald-700'
            }`}
          >
            {report?.conflictCount ?? 0}
          </div>
          <p className="text-xs text-slate-400 mt-1">
            {(report?.conflictCount ?? 0) > 0
              ? 'Must be resolved before saving updates'
              : 'Timetable integrity confirmed'}
          </p>
        </div>
      </div>

      {/* Rules Coverage Card */}
      <div className="cr-card p-4 flex flex-wrap items-center gap-2 text-xs">
        <span className="font-semibold text-slate-700 mr-1 flex items-center gap-1.5">
          <ShieldCheck className="h-4 w-4 text-emerald-600" />
          Enforced Rules:
        </span>
        {[
          'Teacher Clash',
          'Class Clash',
          'Room Clash',
          'Teacher Qualification',
          'Teacher Availability',
          'Room Availability',
          'Room Suitability',
          'Lab Equipment',
        ].map((rule) => (
          <span
            key={rule}
            className="rounded-md bg-slate-100 border border-slate-200/80 px-2 py-0.5 text-slate-700 font-medium"
          >
            {rule}
          </span>
        ))}
      </div>

      {/* Checks Table */}
      <div className="cr-card overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs">
            {(
              [
                { key: 'all', label: `All (${checks.length})` },
                { key: 'conflicts', label: `Conflicts (${report?.conflictCount ?? 0})` },
                { key: 'passed', label: `Passed (${report?.passedChecks ?? 0})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setFilter(tab.key)}
                className={`rounded-md px-3 py-1 font-medium cursor-pointer transition-colors ${
                  filter === tab.key
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
          {report && (
            <span className="text-[11px] text-slate-400">
              Last checked {new Date(report.checkedAt).toLocaleTimeString()}
            </span>
          )}
        </div>

        <div className="divide-y divide-slate-100">
          {filtered.map((check, idx) => (
            <div
              key={`${check.rule}-${check.timetableId || idx}`}
              className={`px-5 py-3.5 flex items-start gap-3 ${
                check.passed ? 'bg-white' : 'bg-rose-50/45'
              }`}
            >
              {check.passed ? (
                <CheckCircle2 className="h-4.5 w-4.5 text-emerald-600 shrink-0 mt-0.5" />
              ) : (
                <XCircle className="h-4.5 w-4.5 text-rose-600 shrink-0 mt-0.5" />
              )}
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold text-slate-900">{check.label}</span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                      check.passed
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : 'bg-rose-100 text-rose-700 border border-rose-200'
                    }`}
                  >
                    {check.passed ? 'Pass' : 'Conflict'}
                  </span>
                </div>
                <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">{check.message}</p>
                {!check.passed && check.resolutionHint && (
                  <p className="text-xs text-amber-800 mt-1 flex items-center gap-1">
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                    Suggested resolution: {check.resolutionHint}
                  </p>
                )}
              </div>
            </div>
          ))}
          {filtered.length === 0 && (
            <div className="py-12 text-center text-sm text-slate-500">
              No checks match the selected filter.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
