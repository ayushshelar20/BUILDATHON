import { CheckCircle2, AlertTriangle, XCircle, RefreshCw, Clock, ShieldCheck } from 'lucide-react';
import type { DisruptionStatus, LectureStatus } from '../types';

export function LectureStatusBadge({ status }: { status: LectureStatus }) {
  switch (status) {
    case 'normal':
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700 border border-slate-200/80">
          <span className="h-1.5 w-1.5 rounded-full bg-slate-400" />
          Scheduled
        </span>
      );
    case 'affected':
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-medium text-rose-700 border border-rose-200">
          <AlertTriangle className="h-3 w-3" />
          Affected
        </span>
      );
    case 'rescheduled':
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-50 px-2.5 py-0.5 text-xs font-medium text-sky-700 border border-sky-200">
          <RefreshCw className="h-3 w-3" />
          Rescheduled
        </span>
      );
    case 'completed':
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700 border border-emerald-200">
          <CheckCircle2 className="h-3 w-3" />
          Completed
        </span>
      );
  }
}

export function DisruptionStatusBadge({ status }: { status: DisruptionStatus }) {
  switch (status) {
    case 'resolved':
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700 border border-emerald-200">
          <CheckCircle2 className="h-3 w-3" />
          Resolved
        </span>
      );
    case 'in_recovery':
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-800 border border-amber-200">
          <Clock className="h-3 w-3" />
          Pending Approval
        </span>
      );
    case 'no_solution':
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-medium text-rose-700 border border-rose-200">
          <XCircle className="h-3 w-3" />
          Action Needed
        </span>
      );
    case 'needs_clarification':
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-800 border border-amber-200">
          <AlertTriangle className="h-3 w-3" />
          Clarification Needed
        </span>
      );
    case 'dismissed':
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600 border border-slate-200">
          Dismissed
        </span>
      );
    default:
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-50 px-2.5 py-0.5 text-xs font-medium text-sky-700 border border-sky-200">
          Reported
        </span>
      );
  }
}

export function ValidationBadge({ passed, label }: { passed: boolean; label?: string }) {
  return passed ? (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700 border border-emerald-200">
      <ShieldCheck className="h-3.5 w-3.5" />
      {label || 'Validated — Zero Clashes'}
    </span>
  ) : (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-medium text-rose-700 border border-rose-200">
      <XCircle className="h-3.5 w-3.5" />
      {label || 'Validation Failed'}
    </span>
  );
}
