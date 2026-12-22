import { useEffect, useState } from 'react';
import {
  Sparkles,
  ShieldCheck,
  AlertTriangle,
  XCircle,
  CheckCircle2,
  ArrowRight,
  ChevronDown,
  ChevronUp,
  UserCheck,
  Wrench,
  Copy,
  Send,
  CalendarDays,
  Loader2,
  X,
} from 'lucide-react';
import { api } from '../api/client';
import type {
  CandidateEvaluation,
  Disruption,
  DisruptionAnalysisResponse,
  PageKey,
  Room,
  StudentNotification,
  Teacher,
} from '../types';
import { formatRoomLabel, formatTimeRange } from '../utils/format';
import { DisruptionStatusBadge, ValidationBadge } from '../components/StatusBadge';
import { Modal } from '../components/Modal';

interface RecoverySuggestionsPageProps {
  disruptions: Disruption[];
  activeAnalysis: DisruptionAnalysisResponse | null;
  teachers: Teacher[];
  rooms: Room[];
  onSelectAnalysis: (analysis: DisruptionAnalysisResponse | null) => void;
  onRefreshAll: () => Promise<void>;
  onNavigate: (page: PageKey) => void;
  onToast: (type: 'success' | 'error' | 'warning' | 'info', title: string, description?: string) => void;
}

export function RecoverySuggestionsPage({
  disruptions,
  activeAnalysis,
  teachers,
  rooms,
  onSelectAnalysis,
  onRefreshAll,
  onNavigate,
  onToast,
}: RecoverySuggestionsPageProps) {
  const [selectedByTimetable, setSelectedByTimetable] = useState<Record<string, string>>({});
  const [rejectedByTimetable, setRejectedByTimetable] = useState<Record<string, boolean>>({});
  const [expandedRejected, setExpandedRejected] = useState<Record<string, boolean>>({});
  const [loadingDisruptionId, setLoadingDisruptionId] = useState<string | null>(null);
  const [approving, setApproving] = useState(false);

  // Verification modal for honest missing qualification / lab equipment verification
  const [verifyModal, setVerifyModal] = useState<CandidateEvaluation['verificationTarget'] | null>(null);
  const [verifyConfirmed, setVerifyConfirmed] = useState(false);
  const [verifyPcCount, setVerifyPcCount] = useState('30');
  const [verifyNote, setVerifyNote] = useState('');
  const [verifying, setVerifying] = useState(false);

  // Post-approval notice preview modal
  const [createdNotices, setCreatedNotices] = useState<StudentNotification[]>([]);
  const [showNoticeModal, setShowNoticeModal] = useState(false);

  const openDisruptions = disruptions.filter(
    (d) => d.status === 'in_recovery' || d.status === 'no_solution' || d.status === 'reported'
  );

  // Auto-select recommended valid suggestion when analysis changes
  useEffect(() => {
    if (!activeAnalysis) {
      setSelectedByTimetable({});
      setRejectedByTimetable({});
      return;
    }
    const defaults: Record<string, string> = {};
    for (const plan of activeAnalysis.plans) {
      if (plan.recommendedSuggestionId) {
        defaults[plan.timetableEntry.id] = plan.recommendedSuggestionId;
      }
    }
    setSelectedByTimetable(defaults);
    setRejectedByTimetable({});
  }, [activeAnalysis?.disruption.id, activeAnalysis?.canFullyResolve]);

  const loadAnalysis = async (id: string) => {
    setLoadingDisruptionId(id);
    try {
      const res = await api.getDisruptionAnalysis(id);
      onSelectAnalysis(res);
    } catch (err) {
      onToast('error', 'Failed to load analysis', err instanceof Error ? err.message : undefined);
    } finally {
      setLoadingDisruptionId(null);
    }
  };

  const handleConfirmVerification = async () => {
    if (!verifyModal || !verifyConfirmed || !activeAnalysis) return;
    setVerifying(true);
    try {
      if (verifyModal.type === 'teacher_qualification') {
        const teacher = teachers.find((t) => t.id === verifyModal.id);
        if (teacher) {
          const nextQuals = Array.from(new Set([...teacher.qualifications, verifyModal.missingItem]));
          await api.updateTeacher(teacher.id, {
            qualifications: nextQuals,
            qualificationsVerified: true,
            qualificationNotes: verifyNote.trim() || `Verified for ${verifyModal.missingItem} by coordinator.`,
          });
          onToast(
            'success',
            'Qualification Verified',
            `${teacher.name} is now verified for ${verifyModal.missingItem}. Re-running validation engine...`
          );
        }
      } else {
        const room = rooms.find((r) => r.id === verifyModal.id);
        if (room) {
          const required = verifyModal.missingItem
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean);
          const pcs = Math.max(0, Number(verifyPcCount) || 0);
          await api.updateRoom(room.id, {
            equipment: Array.from(new Set([...room.equipment, ...required])),
            computersTotal: pcs,
            computersWorking: pcs,
            equipmentVerified: true,
            notes: verifyNote.trim() || `Verified ready for practical sessions (${pcs} working PCs).`,
          });
          onToast(
            'success',
            'Laboratory Equipment Verified',
            `${room.name} equipment verified. Re-running validation engine...`
          );
        }
      }

      await onRefreshAll();
      const updated = await api.getDisruptionAnalysis(activeAnalysis.disruption.id);
      onSelectAnalysis(updated);
      setVerifyModal(null);
      setVerifyConfirmed(false);
      setVerifyNote('');
    } catch (err) {
      onToast('error', 'Verification failed', err instanceof Error ? err.message : undefined);
    } finally {
      setVerifying(false);
    }
  };

  const chosenChanges = (activeAnalysis?.plans || [])
    .map((plan) => {
      if (rejectedByTimetable[plan.timetableEntry.id]) return null;
      const candId = selectedByTimetable[plan.timetableEntry.id];
      const cand = plan.suggestions.find((s) => s.id === candId && s.eligible && s.validationPassed);
      if (!cand) return null;
      return { plan, candidate: cand };
    })
    .filter((x): x is NonNullable<typeof x> => Boolean(x));

  const handleApproveAll = async () => {
    if (!activeAnalysis || chosenChanges.length === 0) return;
    setApproving(true);
    try {
      const res = await api.approveDisruption(
        activeAnalysis.disruption.id,
        chosenChanges.map(({ plan, candidate }) => ({
          timetableId: plan.timetableEntry.id,
          teacherId: candidate.teacherId,
          roomId: candidate.roomId,
          startTime: candidate.startTime,
          endTime: candidate.endTime,
          reason: candidate.reason,
        }))
      );
      await onRefreshAll();
      setCreatedNotices(res.createdNotifications);
      setShowNoticeModal(true);
      onSelectAnalysis(null);
      onToast(
        'success',
        'Timetable Updated & Saved',
        `${res.createdChanges.length} change(s) validated and committed transactionally.`
      );
    } catch (err) {
      onToast(
        'error',
        'Approval Rejected by Validator',
        err instanceof Error ? err.message : 'Validation failed.'
      );
    } finally {
      setApproving(false);
    }
  };

  const handleRejectDisruption = async () => {
    if (!activeAnalysis) return;
    try {
      await api.dismissDisruption(activeAnalysis.disruption.id);
      await onRefreshAll();
      onSelectAnalysis(null);
      onToast('info', 'Changes Rejected', 'Original timetable left unchanged.');
    } catch (err) {
      onToast('error', 'Failed to dismiss', err instanceof Error ? err.message : undefined);
    }
  };

  const copyNotice = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      onToast('success', 'Copied to clipboard');
    } catch {
      onToast('warning', 'Copy manually', 'Clipboard access is unavailable in this browser context.');
    }
  };

  const markSent = async (notice: StudentNotification) => {
    try {
      const updated = await api.updateNotification(notice.id, { status: 'sent' });
      setCreatedNotices((prev) => prev.map((n) => (n.id === updated.id ? updated : n)));
      await onRefreshAll();
      onToast('success', 'Notice marked as sent');
    } catch (err) {
      onToast('error', 'Failed to update notice', err instanceof Error ? err.message : undefined);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Recovery Suggestions
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Every suggestion is independently validated by the deterministic scheduling engine before approval.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('report')}
          className="inline-flex items-center gap-2 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 self-start cursor-pointer"
        >
          Report Another Disruption
        </button>
      </div>

      {/* Queue of pending disruptions */}
      {openDisruptions.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {openDisruptions.map((d) => {
            const isSelected = activeAnalysis?.disruption.id === d.id;
            return (
              <button
                key={d.id}
                type="button"
                onClick={() => loadAnalysis(d.id)}
                disabled={loadingDisruptionId === d.id}
                className={`inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-[#EEF2FF] border-[#272767]/40 text-[#272767]'
                    : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                {loadingDisruptionId === d.id && <Loader2 className="h-3 w-3 animate-spin" />}
                <span className="truncate max-w-[200px]">“{d.rawMessage}”</span>
                <DisruptionStatusBadge status={d.status} />
              </button>
            );
          })}
        </div>
      )}

      {/* Empty State */}
      {!activeAnalysis ? (
        <div className="cr-card p-10 text-center">
          <Sparkles className="h-8 w-8 text-slate-300 mx-auto mb-3" />
          <h2 className="text-base font-semibold text-slate-900">
            {openDisruptions.length > 0
              ? 'Select a disruption above to review recovery options'
              : 'No pending recovery plans'}
          </h2>
          <p className="text-sm text-slate-500 mt-1 max-w-md mx-auto">
            {openDisruptions.length > 0
              ? 'Choose any active disruption chip above to inspect affected classes, validate candidates, and approve updates.'
              : 'Report a faculty absence, classroom outage, or lab failure to generate conflict-free recovery suggestions.'}
          </p>
          <button
            type="button"
            onClick={() => onNavigate('report')}
            className="mt-5 inline-flex items-center gap-2 rounded-lg bg-[#272767] hover:bg-[#1E1E54] text-white px-4 py-2 text-sm font-medium cursor-pointer"
          >
            Report New Disruption
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Active Disruption Context Banner */}
          <div className="cr-card p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Active Incident
                </span>
                <DisruptionStatusBadge status={activeAnalysis.disruption.status} />
              </div>
              <h2 className="text-base font-semibold text-slate-900">
                “{activeAnalysis.disruption.rawMessage}”
              </h2>
              <p className="text-xs text-slate-500">
                {activeAnalysis.disruption.resourceName} ·{' '}
                {formatTimeRange(
                  activeAnalysis.disruption.startTime,
                  activeAnalysis.disruption.endTime
                )}{' '}
                · {activeAnalysis.priorChangesCheck.summary}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleRejectDisruption}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-600 cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
                Dismiss
              </button>
            </div>
          </div>

          {/* Per-Lecture Recovery Plans */}
          {activeAnalysis.plans.map((plan) => {
            const entry = plan.timetableEntry;
            const isRejected = Boolean(rejectedByTimetable[entry.id]);
            const selectedCandId = selectedByTimetable[entry.id];

            return (
              <div key={entry.id} className="cr-card overflow-hidden">
                {/* Affected Lecture Header */}
                <div className="px-5 py-4 bg-slate-50/80 border-b border-slate-200/80 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-md bg-[#272767] text-white px-2 py-0.5 text-xs font-semibold">
                        {entry.className}
                      </span>
                      <span className="text-sm font-bold text-slate-900">{entry.subjectName}</span>
                      <span className="text-xs font-medium text-slate-600 tabular-nums">
                        {formatTimeRange(entry.startTime, entry.endTime)}
                      </span>
                      <span className="text-xs text-slate-400">•</span>
                      <span className="text-xs text-slate-600">
                        {entry.teacherName} · {formatRoomLabel(entry.roomName, entry.roomType)}
                      </span>
                    </div>
                    <p className="text-xs text-rose-700 mt-1">{plan.affectedReason}</p>
                  </div>
                  {plan.hasValidSolution ? (
                    <ValidationBadge passed label="Verified Solution Available" />
                  ) : (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-50 border border-rose-200 px-2.5 py-0.5 text-xs font-semibold text-rose-700">
                      <AlertTriangle className="h-3.5 w-3.5" />
                      No Verified Solution Yet
                    </span>
                  )}
                </div>

                {/* No-Solution Transparent Alert */}
                {!plan.hasValidSolution && plan.noSolutionReason && (
                  <div className="mx-5 mt-4 rounded-xl bg-rose-50/80 border border-rose-200 p-4 flex items-start gap-3">
                    <XCircle className="h-5 w-5 text-rose-600 shrink-0 mt-0.5" />
                    <div>
                      <div className="text-sm font-semibold text-rose-900">
                        No Valid Replacement Found
                      </div>
                      <p className="text-xs text-rose-800 mt-1 leading-relaxed">
                        {plan.noSolutionReason}
                      </p>
                      <p className="text-[11px] text-rose-700/80 mt-1.5">
                        ClassRescue never invents qualifications, rooms, or availability. Original timetable remains unchanged unless a verified candidate is approved.
                      </p>
                    </div>
                  </div>
                )}

                {/* Candidate Suggestions List */}
                <div className="p-5 space-y-3">
                  {plan.suggestions.length === 0 ? (
                    <p className="text-xs text-slate-500 py-2">
                      No available or verification-pending replacement candidates were found.
                    </p>
                  ) : (
                    plan.suggestions.map((cand) => {
                      const isPicked = selectedCandId === cand.id && !isRejected;
                      return (
                        <div
                          key={cand.id}
                          className={`rounded-xl border p-4 transition-all ${
                            isPicked
                              ? 'border-emerald-400 bg-emerald-50/35 ring-1 ring-emerald-200'
                              : cand.requiresVerification
                              ? 'border-amber-200 bg-amber-50/35'
                              : 'border-slate-200 bg-white'
                          }`}
                        >
                          <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                            <div className="space-y-2 flex-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-sm font-semibold text-slate-900">
                                  {cand.label}
                                </span>
                                {cand.eligible && cand.validationPassed ? (
                                  <ValidationBadge passed label="All 8 Rules Passed" />
                                ) : (
                                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 border border-amber-200 px-2.5 py-0.5 text-[11px] font-semibold text-amber-900">
                                    <AlertTriangle className="h-3 w-3" />
                                    Verification Required
                                  </span>
                                )}
                                <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600 capitalize">
                                  {cand.candidateType === 'reschedule'
                                    ? 'Slot Reschedule'
                                    : `${cand.candidateType} Swap`}
                                </span>
                              </div>

                              <p className="text-xs text-slate-700 leading-relaxed">{cand.reason}</p>

                              <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-[11px] text-slate-500">
                                <span>
                                  <strong className="text-slate-700">Teacher:</strong>{' '}
                                  {cand.teacherAvailabilityText}
                                </span>
                                <span>
                                  <strong className="text-slate-700">Room:</strong>{' '}
                                  {cand.roomAvailabilityText}
                                </span>
                                <span className="tabular-nums">
                                  <strong className="text-slate-700">Slot:</strong>{' '}
                                  {formatTimeRange(cand.startTime, cand.endTime)}
                                </span>
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-2 shrink-0">
                              {cand.requiresVerification && cand.verificationTarget ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setVerifyModal(cand.verificationTarget!);
                                    setVerifyConfirmed(false);
                                    setVerifyNote('');
                                  }}
                                  className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white px-3 py-1.5 text-xs font-semibold cursor-pointer"
                                >
                                  {cand.verificationTarget.type === 'teacher_qualification' ? (
                                    <UserCheck className="h-3.5 w-3.5" />
                                  ) : (
                                    <Wrench className="h-3.5 w-3.5" />
                                  )}
                                  Verify{' '}
                                  {cand.verificationTarget.type === 'teacher_qualification'
                                    ? 'Qualification'
                                    : 'Equipment'}
                                </button>
                              ) : (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setRejectedByTimetable((prev) => ({
                                        ...prev,
                                        [entry.id]: false,
                                      }));
                                      setSelectedByTimetable((prev) => ({
                                        ...prev,
                                        [entry.id]: cand.id,
                                      }));
                                    }}
                                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer transition-colors ${
                                      isPicked
                                        ? 'bg-emerald-600 text-white'
                                        : 'bg-white border border-emerald-300 text-emerald-700 hover:bg-emerald-50'
                                    }`}
                                  >
                                    <CheckCircle2 className="h-3.5 w-3.5" />
                                    {isPicked ? 'Accepted' : 'Accept Suggestion'}
                                  </button>
                                  {isPicked && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setRejectedByTimetable((prev) => ({
                                          ...prev,
                                          [entry.id]: true,
                                        }))
                                      }
                                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-600 cursor-pointer"
                                    >
                                      Reject
                                    </button>
                                  )}
                                </>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}

                  {/* Rejected Candidates Transparency Accordion */}
                  {plan.rejectedCandidates.length > 0 && (
                    <div className="pt-2">
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedRejected((prev) => ({
                            ...prev,
                            [entry.id]: !prev[entry.id],
                          }))
                        }
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-800 cursor-pointer"
                      >
                        {expandedRejected[entry.id] ? (
                          <ChevronUp className="h-3.5 w-3.5" />
                        ) : (
                          <ChevronDown className="h-3.5 w-3.5" />
                        )}
                        View {plan.rejectedCandidates.length} disqualified candidate(s) & rule reasons
                      </button>
                      {expandedRejected[entry.id] && (
                        <div className="mt-2 space-y-2">
                          {plan.rejectedCandidates.map((rej) => (
                            <div
                              key={rej.id}
                              className="rounded-lg bg-slate-50 border border-slate-200/80 px-3.5 py-2.5 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                            >
                              <div>
                                <span className="font-semibold text-slate-700">{rej.label}</span>
                                <span className="text-slate-500 ml-2">{rej.reason}</span>
                              </div>
                              <span className="rounded bg-rose-50 text-rose-700 border border-rose-200 px-2 py-0.5 text-[10px] font-semibold shrink-0">
                                Rejected by Engine
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })}

          {/* Before-and-After Comparison & Approval Bar */}
          {chosenChanges.length > 0 && (
            <div className="cr-card overflow-hidden border-[#272767]/25">
              <div className="px-5 py-4 bg-[#EEF2FF]/60 border-b border-[#C7D2FE]/60 flex items-center justify-between gap-3">
                <div>
                  <h3 className="text-[15px] font-semibold text-slate-900">
                    Before & After Comparison ({chosenChanges.length} Approved Selection
                    {chosenChanges.length > 1 ? 's' : ''})
                  </h3>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Review every change below. Clicking Approve commits changes transactionally and generates student notices.
                  </p>
                </div>
                <ValidationBadge passed label="Ready to Commit" />
              </div>

              <div className="p-5 space-y-3">
                {chosenChanges.map(({ plan, candidate }) => {
                  const e = plan.timetableEntry;
                  return (
                    <div
                      key={e.id}
                      className="grid grid-cols-1 md:grid-cols-[1fr_auto_1fr] items-center gap-3 rounded-xl border border-slate-200 p-4"
                    >
                      <div className="space-y-1">
                        <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                          Original Assignment
                        </div>
                        <div className="text-sm font-semibold text-slate-700">
                          {e.className} · {e.subjectName}
                        </div>
                        <div className="text-xs text-slate-500 tabular-nums">
                          {formatTimeRange(e.startTime, e.endTime)} · {e.teacherName} ·{' '}
                          {formatRoomLabel(e.roomName, e.roomType)}
                        </div>
                      </div>
                      <ArrowRight className="h-5 w-5 text-sky-600 mx-auto" />
                      <div className="rounded-lg bg-sky-50 border border-sky-200 p-3 space-y-1">
                        <div className="text-[11px] font-semibold uppercase tracking-wider text-sky-700">
                          Revised Assignment
                        </div>
                        <div className="text-sm font-semibold text-slate-900">
                          {e.className} · {e.subjectName}
                        </div>
                        <div className="text-xs text-slate-800 font-medium tabular-nums">
                          {formatTimeRange(candidate.startTime, candidate.endTime)} ·{' '}
                          {candidate.teacherName} ·{' '}
                          {formatRoomLabel(candidate.roomName, candidate.roomType)}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="px-5 py-4 bg-slate-50 border-t border-slate-200/80 flex flex-wrap items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => onNavigate('timetable')}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 cursor-pointer"
                >
                  <CalendarDays className="h-3.5 w-3.5" />
                  View Full Timetable
                </button>
                <button
                  type="button"
                  onClick={handleRejectDisruption}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-white hover:bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 cursor-pointer"
                >
                  Reject Changes
                </button>
                <button
                  type="button"
                  onClick={handleApproveAll}
                  disabled={approving}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#272767] hover:bg-[#1E1E54] disabled:opacity-60 text-white px-5 py-2 text-sm font-semibold shadow-sm cursor-pointer"
                >
                  {approving ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Validating & Saving...
                    </>
                  ) : (
                    <>
                      <ShieldCheck className="h-4 w-4" />
                      Approve Changes & Save
                    </>
                  )}
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Explicit Verification Modal */}
      <Modal
        open={Boolean(verifyModal)}
        onClose={() => setVerifyModal(null)}
        title={
          verifyModal?.type === 'teacher_qualification'
            ? `Verify Faculty Qualification`
            : `Verify Laboratory Equipment`
        }
        subtitle="ClassRescue does not assume missing dataset details. Confirm verified information below."
        footer={
          <>
            <button
              type="button"
              onClick={() => setVerifyModal(null)}
              className="rounded-lg border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-700 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleConfirmVerification}
              disabled={!verifyConfirmed || verifying}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0D9488] hover:bg-[#0F766E] disabled:opacity-50 text-white px-4 py-1.5 text-xs font-semibold cursor-pointer"
            >
              {verifying && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Save Verification & Re-validate
            </button>
          </>
        }
      >
        {verifyModal && (
          <div className="space-y-4">
            <div className="rounded-lg bg-amber-50 border border-amber-200 p-3 text-xs text-amber-900">
              {verifyModal.type === 'teacher_qualification' ? (
                <>
                  Confirming that <strong>{verifyModal.name}</strong> is officially qualified to teach{' '}
                  <strong>{verifyModal.missingItem}</strong>.
                </>
              ) : (
                <>
                  Confirming that <strong>{verifyModal.name}</strong> is operational and equipped with{' '}
                  <strong>{verifyModal.missingItem}</strong>.
                </>
              )}
            </div>

            {verifyModal.type === 'room_equipment' && (
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Verified Working Computers
                </label>
                <input
                  type="number"
                  min={1}
                  value={verifyPcCount}
                  onChange={(e) => setVerifyPcCount(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm tabular-nums"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Verification Note (optional)
              </label>
              <input
                type="text"
                value={verifyNote}
                onChange={(e) => setVerifyNote(e.target.value)}
                placeholder="e.g. Confirmed with HOD / Lab assistant"
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>

            <label className="flex items-start gap-2.5 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={verifyConfirmed}
                onChange={(e) => setVerifyConfirmed(e.target.checked)}
                className="mt-0.5 rounded border-slate-300"
              />
              <span>
                I confirm this information has been verified and should be saved to the database before re-running conflict validation.
              </span>
            </label>
          </div>
        )}
      </Modal>

      {/* Post-Approval Student Notice Modal */}
      <Modal
        open={showNoticeModal}
        onClose={() => setShowNoticeModal(false)}
        title="Changes Saved — Student Notice Ready"
        subtitle="Generated strictly from the committed timetable update in the database."
        maxWidth="max-w-xl"
        footer={
          <>
            <button
              type="button"
              onClick={() => {
                setShowNoticeModal(false);
                onNavigate('notifications');
              }}
              className="rounded-lg border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-700 cursor-pointer"
            >
              Open All Notices
            </button>
            <button
              type="button"
              onClick={() => {
                setShowNoticeModal(false);
                onNavigate('timetable');
              }}
              className="rounded-lg bg-[#272767] hover:bg-[#1E1E54] text-white px-4 py-1.5 text-xs font-semibold cursor-pointer"
            >
              View Updated Timetable
            </button>
          </>
        }
      >
        <div className="space-y-3">
          {createdNotices.map((notice) => (
            <div key={notice.id} className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-emerald-900">{notice.title}</span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                    notice.status === 'sent'
                      ? 'bg-emerald-200 text-emerald-900'
                      : 'bg-amber-100 text-amber-800'
                  }`}
                >
                  {notice.status}
                </span>
              </div>
              <p className="text-sm text-slate-800 leading-relaxed bg-white rounded-lg border border-slate-200/80 p-3">
                {notice.message}
              </p>
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => copyNotice(notice.message)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 cursor-pointer"
                >
                  <Copy className="h-3.5 w-3.5" />
                  Copy
                </button>
                {notice.status !== 'sent' && (
                  <button
                    type="button"
                    onClick={() => markSent(notice)}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#0D9488] hover:bg-[#0F766E] text-white px-2.5 py-1 text-xs font-medium cursor-pointer"
                  >
                    <Send className="h-3.5 w-3.5" />
                    Mark Sent
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </Modal>
    </div>
  );
}
