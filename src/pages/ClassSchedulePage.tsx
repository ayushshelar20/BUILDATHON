import { useEffect, useState } from 'react';
import {
  Calendar,
  Zap,
  Sparkles,
  AlertTriangle,
  Users,
  ShieldCheck,
  CheckCircle2,
  Clock,
  ArrowRight,
  User,
  Loader2,
  HelpCircle,
  Copy,
  Send,
  Pencil,
} from 'lucide-react';
import { api } from '../api/client';
import type {
  DisruptionAnalysisResponse,
  Room,
  StudentNotification,
  Teacher,
  TimetableEntry,
} from '../types';
import type { ActivityEvent, WorkspacePageKey } from '../types/workspace';
import { TimetableStatusPill } from '../components/JiraBadges';
import { Modal } from '../components/Modal';
import { formatDateReadable, formatRoomLabel, formatTimeRange } from '../utils/format';

interface ClassSchedulePageProps {
  entries: TimetableEntry[];
  teachers: Teacher[];
  rooms: Room[];
  activeDate: string;
  initialPrompt: string;
  activity: ActivityEvent[];
  onPushActivity: (title: string, detail: string, tone: ActivityEvent['tone']) => void;
  onRefreshBackend: () => Promise<void>;
  onNavigate: (page: WorkspacePageKey) => void;
  onToast: (type: 'success' | 'error' | 'warning' | 'info', title: string, description?: string) => void;
}

const WEEK_DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
const SLOTS = [
  { start: '10:00', end: '11:00', label: '10 – 11' },
  { start: '11:00', end: '12:00', label: '11 – 12' },
  { start: '12:00', end: '13:00', label: '12 – 1' },
];

export function ClassSchedulePage({
  entries,
  teachers,
  rooms,
  activeDate,
  initialPrompt,
  activity,
  onPushActivity,
  onRefreshBackend,
  onNavigate,
  onToast,
}: ClassSchedulePageProps) {
  const [viewMode, setViewMode] = useState<'day' | 'week'>('day');
  const [promptText, setPromptText] = useState(initialPrompt || 'Patil sir is on leave after 11');
  const [analyzing, setAnalyzing] = useState(false);
  const [clarification, setClarification] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<DisruptionAnalysisResponse | null>(null);

  // Verification & Approval Modal
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [verifyCheck, setVerifyCheck] = useState(false);
  const [pcCount, setPcCount] = useState('30');
  const [submitting, setSubmitting] = useState(false);

  // Notice modal after approval
  const [notice, setNotice] = useState<StudentNotification | null>(null);

  // Direct Faculty Timetable Edit Modal
  const [editingEntry, setEditingEntry] = useState<TimetableEntry | null>(null);
  const [editTeacherId, setEditTeacherId] = useState('');
  const [editRoomId, setEditRoomId] = useState('');
  const [editStartTime, setEditStartTime] = useState('');
  const [editEndTime, setEditEndTime] = useState('');
  const [editReason, setEditReason] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  const openDirectEdit = (entry: TimetableEntry) => {
    setEditingEntry(entry);
    setEditTeacherId(entry.teacherId);
    setEditRoomId(entry.roomId);
    setEditStartTime(entry.startTime);
    setEditEndTime(entry.endTime);
    setEditReason('');
  };

  const handleSaveDirectEdit = async () => {
    if (!editingEntry) return;
    setSavingEdit(true);
    try {
      await api.updateTimetableEntry(editingEntry.id, {
        teacherId: editTeacherId,
        roomId: editRoomId,
        startTime: editStartTime,
        endTime: editEndTime,
        reason: editReason.trim() || undefined,
      });
      await onRefreshBackend();
      onPushActivity(
        'Timetable edited directly',
        `${editingEntry.className} ${editingEntry.subjectName} updated by faculty`,
        'blue'
      );
      setEditingEntry(null);
      onToast('success', 'Timetable Updated', 'Change validated and saved to database.');
    } catch (err) {
      onToast('error', 'Schedule update rejected', err instanceof Error ? err.message : undefined);
    } finally {
      setSavingEdit(false);
    }
  };

  useEffect(() => {
    if (initialPrompt) {
      setPromptText(initialPrompt);
    }
  }, [initialPrompt]);

  // Run initial non-destructive preview check for default demo prompt only once if user hasn't analyzed
  const runAnalyze = async (textOverride?: string) => {
    const text = (textOverride ?? promptText).trim();
    if (!text) {
      onToast('warning', 'Describe the disruption first');
      return;
    }
    setAnalyzing(true);
    setClarification(null);
    try {
      const parsed = await api.parseDisruption(text);
      if (parsed.needsClarification) {
        setClarification(
          parsed.clarificationQuestion ||
            'Please include the affected faculty/room and a time window.'
        );
        setAnalysis(null);
        onPushActivity('Clarification requested', parsed.clarificationQuestion || 'Missing time window', 'amber');
        return;
      }

      const result = await api.analyzeDisruption({
        rawMessage: text,
        parserSource: parsed.parserSource,
        disruptionType: parsed.extracted.disruptionType || 'other',
        resourceType: parsed.extracted.resourceType || 'teacher',
        resourceId: parsed.extracted.resourceId || '',
        resourceName: parsed.extracted.resourceName || '',
        date: parsed.extracted.date || activeDate,
        startTime: parsed.extracted.startTime || '11:00',
        endTime: parsed.extracted.endTime || '17:00',
        reason: parsed.extracted.reason || text,
      });

      setAnalysis(result);
      await onRefreshBackend();
      onPushActivity('Disruption reported', `“${text}”`, 'blue');
      onPushActivity(
        'AI analysis completed',
        `${result.affectedCount} affected ${result.affectedCount === 1 ? 'class' : 'classes'} identified`,
        'neutral'
      );

      const firstPlan = result.plans[0];
      const topCand = firstPlan?.suggestions[0];
      if (topCand) {
        onPushActivity(
          'Recovery suggestion ready',
          topCand.requiresVerification
            ? `${topCand.teacherName} suggested (needs verification)`
            : `${topCand.label} validated with zero clashes`,
          topCand.requiresVerification ? 'amber' : 'green'
        );
      } else if (result.affectedCount === 0) {
        onToast('info', 'No Classes Affected', 'No scheduled lectures overlap that time window.');
      }
    } catch (err) {
      onToast('error', 'Analysis failed', err instanceof Error ? err.message : undefined);
    } finally {
      setAnalyzing(false);
    }
  };

  const primaryPlan = analysis?.plans[0] || null;
  const affectedIds = new Set((analysis?.plans || []).map((p) => p.timetableEntry.id));
  const topCandidate = primaryPlan?.suggestions[0] || null;

  const teacherCheck = topCandidate?.validationChecks.find((c) => c.rule === 'TEACHER_CLASH');
  const classCheck = topCandidate?.validationChecks.find((c) => c.rule === 'CLASS_CLASH');
  const roomCheck = topCandidate?.validationChecks.find((c) => c.rule === 'ROOM_CLASH');

  const formatShortSlot = (start: string, end: string) => {
    const sh = Number(start.slice(0, 2));
    const eh = Number(end.slice(0, 2));
    const s = sh > 12 ? sh - 12 : sh;
    const e = eh > 12 ? eh - 12 : eh;
    return `${s} – ${e}`;
  };

  const handleVerifyAndRevalidate = async () => {
    if (!topCandidate?.verificationTarget || !analysis || !verifyCheck) return;
    setSubmitting(true);
    try {
      const target = topCandidate.verificationTarget;
      if (target.type === 'teacher_qualification') {
        const t = teachers.find((x) => x.id === target.id);
        if (t) {
          await api.updateTeacher(t.id, {
            qualifications: Array.from(new Set([...t.qualifications, target.missingItem])),
            qualificationsVerified: true,
            qualificationNotes: `Verified for ${target.missingItem} via Class Schedule recovery.`,
          });
        }
      } else {
        const r = rooms.find((x) => x.id === target.id);
        if (r) {
          const required = target.missingItem
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean);
          const pcs = Math.max(0, Number(pcCount) || 0);
          await api.updateRoom(r.id, {
            equipment: Array.from(new Set([...r.equipment, ...required])),
            computersTotal: pcs,
            computersWorking: pcs,
            equipmentVerified: true,
          });
        }
      }

      await onRefreshBackend();
      const updated = await api.getDisruptionAnalysis(analysis.disruption.id);
      setAnalysis(updated);
      setVerifyCheck(false);
      onPushActivity(
        'Verification saved',
        `${target.name} verified — all rules passed`,
        'green'
      );
      onToast('success', 'Verified & Re-validated', `${target.name} is now cleared for assignment.`);
    } catch (err) {
      onToast('error', 'Verification failed', err instanceof Error ? err.message : undefined);
    } finally {
      setSubmitting(false);
    }
  };

  const handleApproveRecovery = async () => {
    if (!analysis || !primaryPlan || !topCandidate || !topCandidate.validationPassed) return;
    setSubmitting(true);
    try {
      const res = await api.approveDisruption(analysis.disruption.id, [
        {
          timetableId: primaryPlan.timetableEntry.id,
          teacherId: topCandidate.teacherId,
          roomId: topCandidate.roomId,
          startTime: topCandidate.startTime,
          endTime: topCandidate.endTime,
          reason: topCandidate.reason,
        },
      ]);
      await onRefreshBackend();
      setDetailsOpen(false);
      setAnalysis(null);
      if (res.createdNotifications[0]) {
        setNotice(res.createdNotifications[0]);
      }
      onPushActivity(
        'Timetable updated',
        `${primaryPlan.timetableEntry.className} ${primaryPlan.timetableEntry.subjectName} recovered`,
        'green'
      );
      onToast('success', 'Timetable Updated', 'Change saved transactionally and notice drafted.');
    } catch (err) {
      onToast('error', 'Approval rejected', err instanceof Error ? err.message : undefined);
    } finally {
      setSubmitting(false);
    }
  };

  const activeDayName = entries[0]?.dayOfWeek || 'Monday';

  return (
    <div className="space-y-4">
      {/* Breadcrumb matching screenshot */}
      <div className="text-xs font-medium text-[#626F86]">
        Workspace <span className="mx-1.5">/</span>
        <span className="text-[#172B4D]">Timetable</span>
      </div>

      {/* Exact 2-Column Jira Screenshot Layout */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* LEFT MAIN COLUMN (8/12) */}
        <div className="xl:col-span-8 space-y-4">
          {/* Header + Day/Week Toggle */}
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <h1 className="text-[24px] font-bold tracking-tight text-[#172B4D]">
                Today’s timetable
              </h1>
              <div className="flex items-center gap-1.5 text-[13px] text-[#44546F] mt-1 font-medium">
                <span>{formatDateReadable(activeDate)}</span>
                <Calendar className="h-3.5 w-3.5 text-[#626F86]" />
              </div>
            </div>

            <div className="inline-flex rounded-[6px] border border-[#DFE1E6] bg-white overflow-hidden self-start sm:self-auto">
              <button
                type="button"
                onClick={() => setViewMode('day')}
                className={`px-4 py-1.5 text-[13px] font-semibold transition-colors cursor-pointer ${
                  viewMode === 'day'
                    ? 'bg-[#1868DB] text-white'
                    : 'bg-white text-[#44546F] hover:bg-[#F7F8FA]'
                }`}
              >
                Day
              </button>
              <button
                type="button"
                onClick={() => setViewMode('week')}
                className={`px-4 py-1.5 text-[13px] font-semibold border-l border-[#DFE1E6] transition-colors cursor-pointer ${
                  viewMode === 'week'
                    ? 'bg-[#1868DB] text-white'
                    : 'bg-white text-[#44546F] hover:bg-[#F7F8FA]'
                }`}
              >
                Week
              </button>
            </div>
          </div>

          {/* Timetable Table (Day or Week) */}
          {viewMode === 'day' ? (
            <div className="jira-card overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-[#F7F8FA] border-b border-[#DFE1E6] text-[12px] font-semibold text-[#44546F]">
                      <th className="py-3 px-4">Time</th>
                      <th className="py-3 px-4">Class</th>
                      <th className="py-3 px-4">Subject</th>
                      <th className="py-3 px-4">Faculty</th>
                      <th className="py-3 px-4">Room</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4 text-right">Edit</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#DFE1E6] text-[13.5px]">
                    {entries.map((entry) => {
                      const isAffected = affectedIds.has(entry.id);
                      const isModified = entry.isModified && !isAffected;
                      return (
                        <tr
                          key={entry.id}
                          className={`transition-colors ${
                            isAffected
                              ? 'bg-[#FFEBE6]/70 border-l-[3px] border-l-[#CA3521]'
                              : isModified
                              ? 'bg-[#E9F2FF]/65 border-l-[3px] border-l-[#1868DB]'
                              : 'bg-white hover:bg-[#F7F8FA] border-l-[3px] border-l-transparent'
                          }`}
                        >
                          <td className="py-3.5 px-4 font-medium text-[#172B4D] tabular-nums whitespace-nowrap">
                            {formatShortSlot(entry.startTime, entry.endTime)}
                          </td>
                          <td className="py-3.5 px-4 font-medium text-[#172B4D] whitespace-nowrap">
                            {entry.className}
                          </td>
                          <td className="py-3.5 px-4 font-medium text-[#172B4D]">
                            {entry.subjectName}
                          </td>
                          <td className="py-3.5 px-4 text-[#172B4D] whitespace-nowrap">
                            <span>{entry.teacherName}</span>
                            {isModified &&
                              entry.originalTeacherName &&
                              entry.originalTeacherName !== entry.teacherName && (
                                <span className="ml-1.5 text-[11px] font-medium text-[#1868DB]">
                                  (was {entry.originalTeacherName})
                                </span>
                              )}
                          </td>
                          <td className="py-3.5 px-4 text-[#172B4D] whitespace-nowrap">
                            <span>{entry.roomName}</span>
                            {isModified &&
                              entry.originalRoomName &&
                              entry.originalRoomName !== entry.roomName && (
                                <span className="ml-1.5 text-[11px] font-medium text-[#1868DB]">
                                  (was {entry.originalRoomName})
                                </span>
                              )}
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <TimetableStatusPill status={entry.status} isAffected={isAffected} />
                          </td>
                          <td className="py-3.5 px-4 text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => openDirectEdit(entry)}
                              className="inline-flex items-center gap-1 rounded-[5px] border border-[#DFE1E6] bg-white hover:bg-[#F1F2F4] px-2.5 py-1 text-[11.5px] font-medium text-[#44546F] hover:text-[#172B4D] cursor-pointer"
                              title="Edit class timing, faculty, or room"
                            >
                              <Pencil className="h-3 w-3" />
                              Edit
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div className="jira-card overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[680px] border-collapse">
                  <thead>
                    <tr className="bg-[#F7F8FA] border-b border-[#DFE1E6] text-[12px] font-semibold text-[#44546F]">
                      <th className="py-3 px-4 text-left w-24">Time</th>
                      {WEEK_DAYS.map((d) => {
                        const active = d === activeDayName || (!WEEK_DAYS.includes(activeDayName) && d === 'Monday');
                        return (
                          <th
                            key={d}
                            className={`py-3 px-3 text-left border-l border-[#DFE1E6] ${
                              active ? 'bg-[#E9F2FF] text-[#1868DB]' : ''
                            }`}
                          >
                            {d}
                          </th>
                        );
                      })}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#DFE1E6]">
                    {SLOTS.map((slot) => (
                      <tr key={slot.start} className="align-top">
                        <td className="py-3 px-4 text-xs font-semibold text-[#44546F] tabular-nums bg-[#F7F8FA]/60">
                          {slot.label}
                        </td>
                        {WEEK_DAYS.map((d) => {
                          const active = d === activeDayName || (!WEEK_DAYS.includes(activeDayName) && d === 'Monday');
                          const items = entries.filter((e) => e.startTime === slot.start);
                          return (
                            <td
                              key={d}
                              className={`p-2 border-l border-[#DFE1E6] space-y-1.5 ${
                                active ? 'bg-[#E9F2FF]/25' : ''
                              }`}
                            >
                              {items.map((e) => (
                                <div
                                  key={`${d}-${e.id}`}
                                  className={`rounded-[5px] border px-2 py-1.5 text-[11.5px] ${
                                    active && affectedIds.has(e.id)
                                      ? 'bg-[#FFEBE6] border-[#FFBDAD]'
                                      : active && e.isModified
                                      ? 'bg-[#E9F2FF] border-[#CCE0FF]'
                                      : 'bg-white border-[#DFE1E6]'
                                  }`}
                                >
                                  <div className="font-semibold text-[#172B4D]">
                                    {e.className} · {e.subjectName}
                                  </div>
                                  <div className="text-[#626F86]">
                                    {e.teacherName} · {e.roomName}
                                  </div>
                                </div>
                              ))}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Affected classes Card */}
          <div className="jira-card overflow-hidden">
            <div className="px-4 py-3 border-b border-[#DFE1E6] flex items-center justify-between">
              <div className="flex items-center gap-2 text-[14px] font-semibold text-[#172B4D]">
                <AlertTriangle
                  className={`h-4 w-4 ${
                    primaryPlan ? 'text-[#CA3521]' : 'text-[#22A06B]'
                  }`}
                />
                Affected classes
              </div>
              <span className="rounded-full bg-[#F1F2F4] border border-[#DFE1E6] px-2.5 py-0.5 text-[11.5px] font-medium text-[#44546F] tabular-nums">
                {analysis ? `${analysis.affectedCount} ${analysis.affectedCount === 1 ? 'class' : 'classes'} found` : 'Run analysis →'}
              </span>
            </div>
            <div className="px-4 py-3.5 text-[13.5px] text-[#172B4D]">
              {!analysis ? (
                <span className="text-[#626F86] text-[13px]">
                  Click <strong>Analyze Disruption →</strong> on the right to identify affected classes using our deterministic scheduling engine.
                </span>
              ) : analysis.affectedCount === 0 ? (
                <span className="text-[#1F845A] font-medium">
                  No lectures are impacted during {formatTimeRange(analysis.disruption.startTime, analysis.disruption.endTime)}.
                </span>
              ) : (
                <div className="space-y-2">
                  {analysis.plans.map((p) => (
                    <div key={p.timetableEntry.id} className="font-semibold text-[#172B4D] tabular-nums">
                      {p.timetableEntry.className}
                      <span className="mx-2 text-[#8590A2] font-normal">/</span>
                      {p.timetableEntry.subjectName}
                      <span className="mx-2 text-[#8590A2] font-normal">/</span>
                      {formatShortSlot(p.timetableEntry.startTime, p.timetableEntry.endTime)}
                      <span className="mx-2 text-[#8590A2] font-normal">/</span>
                      {p.timetableEntry.teacherName}
                      <span className="mx-2 text-[#8590A2] font-normal">/</span>
                      {formatRoomLabel(p.timetableEntry.roomName, p.timetableEntry.roomType)}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Recovery candidate Card */}
          <div className="jira-card overflow-hidden">
            <div className="px-4 py-3 border-b border-[#DFE1E6] flex items-center gap-2 text-[14px] font-semibold text-[#172B4D]">
              <Users className="h-4 w-4 text-[#172B4D]" />
              Recovery candidate
            </div>
            <div className="px-4 py-4">
              {!topCandidate ? (
                <p className="text-[13px] text-[#626F86]">
                  {analysis && analysis.affectedCount > 0
                    ? primaryPlan?.noSolutionReason || 'No valid candidate found without violating constraints.'
                    : 'Candidate recommendations appear here immediately after disruption analysis.'}
                </p>
              ) : (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-center gap-3.5">
                    <div className="h-12 w-12 rounded-full bg-[#E9F2FF] text-[#1868DB] flex items-center justify-center shrink-0">
                      <User className="h-6 w-6" />
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[15px] font-bold text-[#172B4D]">
                          {topCandidate.candidateType === 'teacher'
                            ? topCandidate.teacherName
                            : `${formatRoomLabel(topCandidate.roomName, topCandidate.roomType)}`}
                        </span>
                        {topCandidate.requiresVerification ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#FFF7D6] border border-[#F5CD47] px-2.5 py-0.5 text-[11.5px] font-semibold text-[#7F5F01]">
                            Needs verification
                            <HelpCircle className="h-3 w-3" />
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#DCFFF1] border border-[#BAF3DB] px-2.5 py-0.5 text-[11.5px] font-semibold text-[#1F845A]">
                            <CheckCircle2 className="h-3 w-3" />
                            Verified & ready
                          </span>
                        )}
                      </div>
                      <div className="text-[12.5px] text-[#44546F] mt-1 tabular-nums">
                        {topCandidate.teacherAvailabilityText}
                        <span className="mx-2 text-[#C1C7D0]">|</span>
                        {topCandidate.requiresVerification ? (
                          <span className="font-medium text-[#7F5F01]">Qualified: ?</span>
                        ) : (
                          <span className="font-medium text-[#1F845A]">All 8 rules passed</span>
                        )}
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setDetailsOpen(true)}
                    className="inline-flex items-center justify-center gap-1.5 rounded-[6px] border border-[#DFE1E6] bg-white hover:bg-[#F7F8FA] px-3.5 py-2 text-[13px] font-medium text-[#172B4D] transition-colors shrink-0 cursor-pointer"
                  >
                    View Details
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Validation status Card */}
          <div className="jira-card overflow-hidden">
            <div className="px-4 py-3 border-b border-[#DFE1E6] flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-[14px] font-semibold text-[#172B4D]">
                <ShieldCheck className="h-4 w-4 text-[#172B4D]" />
                Validation status
              </div>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11.5px] font-semibold border ${
                  topCandidate?.validationPassed
                    ? 'bg-[#DCFFF1] border-[#BAF3DB] text-[#1F845A]'
                    : 'bg-[#E9F2FF] border-[#CCE0FF] text-[#1868DB]'
                }`}
              >
                {topCandidate?.validationPassed ? 'Validated — Zero Clashes' : 'Pending validation'}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-[#DFE1E6]">
              {[
                {
                  label: 'Teacher Clash',
                  passed: teacherCheck ? teacherCheck.passed : true,
                  pending: !topCandidate,
                },
                {
                  label: 'Class Clash',
                  passed: classCheck ? classCheck.passed : true,
                  pending: !topCandidate,
                },
                {
                  label: 'Room Clash',
                  passed: roomCheck ? roomCheck.passed : true,
                  pending: !topCandidate || Boolean(topCandidate.requiresVerification),
                },
              ].map((item) => (
                <div key={item.label} className="px-4 py-3.5 flex items-start gap-2.5">
                  {item.pending ? (
                    <Clock className="h-4.5 w-4.5 text-[#626F86] shrink-0 mt-0.5" />
                  ) : item.passed ? (
                    <CheckCircle2 className="h-4.5 w-4.5 text-[#22A06B] shrink-0 mt-0.5" />
                  ) : (
                    <AlertTriangle className="h-4.5 w-4.5 text-[#CA3521] shrink-0 mt-0.5" />
                  )}
                  <div>
                    <div className="text-[13px] font-semibold text-[#172B4D]">{item.label}</div>
                    <div
                      className={`text-[12px] ${
                        item.pending
                          ? 'text-[#626F86]'
                          : item.passed
                          ? 'text-[#1F845A]'
                          : 'text-[#CA3521]'
                      }`}
                    >
                      {item.pending ? 'Pending...' : item.passed ? 'No Issues' : 'Conflict found'}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* RIGHT RAIL (4/12) matching screenshot */}
        <div className="xl:col-span-4 space-y-4">
          {/* Report a disruption Card */}
          <div className="jira-card p-4 space-y-3">
            <div className="flex items-center gap-2 text-[15px] font-bold text-[#172B4D]">
              <Zap className="h-4.5 w-4.5 text-[#172B4D]" strokeWidth={2.2} />
              Report a disruption
            </div>
            <label htmlFor="schedule-disruption-box" className="block text-[12.5px] text-[#44546F]">
              Describe the issue in simple English...
            </label>
            <textarea
              id="schedule-disruption-box"
              rows={4}
              maxLength={500}
              value={promptText}
              onChange={(e) => setPromptText(e.target.value)}
              placeholder="e.g. Patil sir is on leave after 11"
              className="w-full rounded-[6px] border border-[#DFE1E6] bg-white px-3 py-2.5 text-[13.5px] text-[#172B4D] placeholder:text-[#8590A2] focus:border-[#1868DB] focus:outline-none focus:ring-2 focus:ring-[#1868DB]/15 resize-none"
            />
            <div className="text-right text-[11px] text-[#8590A2] tabular-nums -mt-1.5">
              {promptText.length}/500
            </div>

            {clarification && (
              <div className="rounded-[6px] bg-[#FFF7D6] border border-[#F5CD47] p-2.5 text-[12px] text-[#7F5F01] flex items-start gap-2">
                <HelpCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{clarification}</span>
              </div>
            )}

            <button
              type="button"
              onClick={() => runAnalyze()}
              disabled={analyzing}
              className="w-full inline-flex items-center justify-center gap-2 rounded-[6px] bg-[#1868DB] hover:bg-[#0052CC] disabled:opacity-60 text-white py-2.5 text-[13.5px] font-semibold transition-colors cursor-pointer"
            >
              {analyzing ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Analyzing...
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  Analyze Disruption
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>

            <div className="flex flex-wrap gap-1.5 pt-1">
              {[
                'Patil sir is on leave after 11',
                'Lab 2 PCs are down today',
                'Patil sir is unavailable.',
              ].map((ex) => (
                <button
                  key={ex}
                  type="button"
                  onClick={() => {
                    setPromptText(ex);
                    runAnalyze(ex);
                  }}
                  className="rounded border border-[#DFE1E6] bg-[#F7F8FA] hover:bg-[#EBECF0] px-2 py-1 text-[11px] text-[#44546F] cursor-pointer"
                >
                  {ex}
                </button>
              ))}
            </div>
          </div>

          {/* Recent Activity Timeline Card */}
          <div className="jira-card overflow-hidden">
            <div className="px-4 py-3 border-b border-[#DFE1E6] flex items-center justify-between">
              <div className="flex items-center gap-2 text-[14px] font-semibold text-[#172B4D]">
                <Clock className="h-4 w-4 text-[#172B4D]" />
                Recent Activity
              </div>
              <button
                type="button"
                onClick={() => onNavigate('reports')}
                className="text-[12px] font-semibold text-[#1868DB] hover:underline cursor-pointer"
              >
                View all →
              </button>
            </div>
            <div className="p-4">
              <ol className="relative space-y-4">
                {activity.slice(0, 6).map((item, idx) => {
                  const dotColor =
                    item.tone === 'blue'
                      ? 'bg-[#1868DB]'
                      : item.tone === 'green'
                      ? 'bg-[#22A06B]'
                      : item.tone === 'amber'
                      ? 'bg-[#E2B203]'
                      : 'bg-[#C1C7D0]';
                  return (
                    <li key={item.id} className="relative pl-12">
                      {idx < activity.slice(0, 6).length - 1 && (
                        <span className="absolute left-[4.25rem] top-5 bottom-[-16px] w-px bg-[#DFE1E6]" />
                      )}
                      <span className="absolute left-0 top-0.5 text-[11px] font-medium text-[#626F86] tabular-nums w-12">
                        {item.time}
                      </span>
                      <div className="flex items-start gap-3">
                        <span className={`mt-1.5 h-2.5 w-2.5 rounded-full shrink-0 ${dotColor}`} />
                        <div className="min-w-0">
                          <div className="text-[12.5px] font-semibold text-[#172B4D]">
                            {item.title}
                          </div>
                          <div className="text-[12px] text-[#626F86] mt-0.5 leading-snug">
                            {item.detail}
                          </div>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ol>
            </div>
          </div>
        </div>
      </div>

      {/* Candidate Verification & Approval Modal */}
      <Modal
        open={detailsOpen && Boolean(topCandidate)}
        onClose={() => setDetailsOpen(false)}
        title="Recovery Candidate Details"
        subtitle={
          primaryPlan
            ? `${primaryPlan.timetableEntry.className} · ${primaryPlan.timetableEntry.subjectName} · ${formatTimeRange(
                primaryPlan.timetableEntry.startTime,
                primaryPlan.timetableEntry.endTime
              )}`
            : ''
        }
        footer={
          <>
            <button
              type="button"
              onClick={() => setDetailsOpen(false)}
              className="rounded-[6px] border border-[#DFE1E6] bg-white px-3.5 py-1.5 text-xs font-medium text-[#172B4D] cursor-pointer"
            >
              Close
            </button>
            {topCandidate?.requiresVerification ? (
              <button
                type="button"
                onClick={handleVerifyAndRevalidate}
                disabled={!verifyCheck || submitting}
                className="rounded-[6px] bg-[#1868DB] hover:bg-[#0052CC] disabled:opacity-50 text-white px-4 py-1.5 text-xs font-semibold cursor-pointer"
              >
                {submitting ? 'Verifying...' : 'Confirm Verification & Re-validate'}
              </button>
            ) : (
              <button
                type="button"
                onClick={handleApproveRecovery}
                disabled={submitting || !topCandidate?.validationPassed}
                className="rounded-[6px] bg-[#22A06B] hover:bg-[#1F845A] disabled:opacity-50 text-white px-4 py-1.5 text-xs font-semibold cursor-pointer"
              >
                {submitting ? 'Saving...' : 'Approve & Update Timetable'}
              </button>
            )}
          </>
        }
      >
        {topCandidate && (
          <div className="space-y-4 text-[13px]">
            <div className="rounded-[6px] bg-[#F7F8FA] border border-[#DFE1E6] p-3">
              <div className="font-semibold text-[#172B4D]">{topCandidate.label}</div>
              <p className="text-[12px] text-[#626F86] mt-1 leading-relaxed">
                {topCandidate.reason}
              </p>
            </div>

            <div className="space-y-1.5">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[#626F86]">
                Deterministic Rule Checks
              </div>
              {topCandidate.validationChecks.map((check) => (
                <div
                  key={check.rule}
                  className={`flex items-start justify-between gap-2 rounded-[5px] border px-3 py-2 text-[12px] ${
                    check.passed
                      ? 'bg-[#DCFFF1]/45 border-[#BAF3DB]'
                      : 'bg-[#FFF7D6]/60 border-[#F5CD47]'
                  }`}
                >
                  <div>
                    <div className="font-semibold text-[#172B4D]">{check.label}</div>
                    <div className="text-[#44546F]">{check.message}</div>
                  </div>
                  <span
                    className={`text-[10.5px] font-bold uppercase shrink-0 ${
                      check.passed ? 'text-[#1F845A]' : 'text-[#7F5F01]'
                    }`}
                  >
                    {check.passed ? 'PASS' : 'NEEDS CHECK'}
                  </span>
                </div>
              ))}
            </div>

            {topCandidate.requiresVerification && topCandidate.verificationTarget && (
              <div className="rounded-[6px] border border-[#F5CD47] bg-[#FFF7D6]/50 p-3 space-y-2.5">
                {topCandidate.verificationTarget.type === 'room_equipment' && (
                  <div>
                    <label className="block text-[11.5px] font-semibold text-[#172B4D] mb-1">
                      Working PCs Verified
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={pcCount}
                      onChange={(e) => setPcCount(e.target.value)}
                      className="w-32 rounded-[5px] border border-[#DFE1E6] bg-white px-2.5 py-1 text-xs tabular-nums"
                    />
                  </div>
                )}
                <label className="flex items-start gap-2 text-xs text-[#172B4D] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={verifyCheck}
                    onChange={(e) => setVerifyCheck(e.target.checked)}
                    className="mt-0.5"
                  />
                  <span>
                    I confirm <strong>{topCandidate.verificationTarget.name}</strong> has verified{' '}
                    <strong>{topCandidate.verificationTarget.missingItem}</strong>.
                  </span>
                </label>
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* Post-Approval Student Notice Modal */}
      <Modal
        open={Boolean(notice)}
        onClose={() => setNotice(null)}
        title="Timetable Updated — Student Notice Generated"
        subtitle="Generated strictly from the committed database update."
        footer={
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="rounded-[6px] bg-[#1868DB] hover:bg-[#0052CC] text-white px-4 py-1.5 text-xs font-semibold cursor-pointer"
          >
            Done
          </button>
        }
      >
        {notice && (
          <div className="space-y-3">
            <div className="rounded-[6px] bg-[#DCFFF1]/60 border border-[#BAF3DB] p-3.5 text-[13px] text-[#172B4D] leading-relaxed">
              {notice.message}
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={async () => {
                  await navigator.clipboard.writeText(notice.message).catch(() => {});
                  onToast('success', 'Student notice copied');
                }}
                className="inline-flex items-center gap-1 rounded-[6px] border border-[#DFE1E6] bg-white px-3 py-1.5 text-xs font-medium cursor-pointer"
              >
                <Copy className="h-3.5 w-3.5" />
                Copy
              </button>
              <button
                type="button"
                onClick={async () => {
                  await api.updateNotification(notice.id, { status: 'sent' });
                  setNotice(null);
                  onToast('success', 'Notice marked as sent');
                }}
                className="inline-flex items-center gap-1 rounded-[6px] bg-[#22A06B] text-white px-3 py-1.5 text-xs font-semibold cursor-pointer"
              >
                <Send className="h-3.5 w-3.5" />
                Mark Sent
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Direct Faculty Edit Timetable Modal */}
      <Modal
        open={Boolean(editingEntry)}
        onClose={() => setEditingEntry(null)}
        title={
          editingEntry
            ? `Edit ${editingEntry.className} — ${editingEntry.subjectName}`
            : 'Edit Lecture'
        }
        subtitle="Faculty-only edit. Teacher, class, room, and lab suitability clashes are blocked automatically."
        footer={
          <>
            <button
              type="button"
              onClick={() => setEditingEntry(null)}
              className="rounded-[6px] border border-[#DFE1E6] bg-white px-3.5 py-1.5 text-xs font-medium text-[#172B4D] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSaveDirectEdit}
              disabled={savingEdit}
              className="rounded-[6px] bg-[#1868DB] hover:bg-[#0052CC] disabled:opacity-60 text-white px-4 py-1.5 text-xs font-semibold cursor-pointer"
            >
              {savingEdit ? 'Validating...' : 'Save Changes'}
            </button>
          </>
        }
      >
        {editingEntry && (
          <div className="space-y-3.5 text-[13px]">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Start Time</label>
                <input
                  type="time"
                  value={editStartTime}
                  onChange={(e) => setEditStartTime(e.target.value)}
                  className="w-full h-9 rounded-[6px] border border-[#DFE1E6] px-2.5 tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">End Time</label>
                <input
                  type="time"
                  value={editEndTime}
                  onChange={(e) => setEditEndTime(e.target.value)}
                  className="w-full h-9 rounded-[6px] border border-[#DFE1E6] px-2.5 tabular-nums"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Assigned Faculty</label>
              <select
                value={editTeacherId}
                onChange={(e) => setEditTeacherId(e.target.value)}
                className="w-full h-9 rounded-[6px] border border-[#DFE1E6] bg-white px-2.5"
              >
                {teachers.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} {t.honorific}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Assigned Room / Lab</label>
              <select
                value={editRoomId}
                onChange={(e) => setEditRoomId(e.target.value)}
                className="w-full h-9 rounded-[6px] border border-[#DFE1E6] bg-white px-2.5"
              >
                {rooms.map((r) => (
                  <option key={r.id} value={r.id}>
                    {formatRoomLabel(r.name, r.type)} ({r.type})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Reason for Change (optional)</label>
              <input
                type="text"
                value={editReason}
                onChange={(e) => setEditReason(e.target.value)}
                placeholder="e.g. Faculty substitution or room shift"
                className="w-full h-9 rounded-[6px] border border-[#DFE1E6] px-3"
              />
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
