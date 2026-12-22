import { useState } from 'react';
import {
  Sparkles,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Loader2,
  MessageSquareWarning,
  Clock,
  HelpCircle,
  SearchCheck,
  ShieldCheck,
} from 'lucide-react';
import { api } from '../api/client';
import type {
  DisruptionAnalysisResponse,
  ParsedDisruptionResult,
  Room,
  Teacher,
} from '../types';
import { formatDisruptionTypeLabel, formatRoomLabel, formatTimeRange } from '../utils/format';

interface ReportDisruptionPageProps {
  teachers: Teacher[];
  rooms: Room[];
  activeDate: string;
  onAnalysisReady: (analysis: DisruptionAnalysisResponse) => void;
  onError: (msg: string) => void;
}

const EXAMPLE_INPUTS = [
  'Patil sir is on leave after 11.',
  "Patil sir won't be there post 11.",
  'Lab 2 PCs are down today.',
  'Room 301 is unavailable from 1 PM.',
  'Kulkarni sir is unavailable for the entire day.',
  'Patil sir is unavailable.',
];

const WORKFLOW_STEPS = [
  'Report',
  'Understand',
  'Affected Classes',
  'Find Replacement',
  'Validate',
  'Update',
  'Notice',
];

export function ReportDisruptionPage({
  teachers,
  rooms,
  activeDate,
  onAnalysisReady,
  onError,
}: ReportDisruptionPageProps) {
  const [message, setMessage] = useState('');
  const [clarificationReply, setClarificationReply] = useState('');
  const [parsing, setParsing] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [parsed, setParsed] = useState<ParsedDisruptionResult | null>(null);
  const [editStart, setEditStart] = useState('');
  const [editEnd, setEditEnd] = useState('');
  const [editResourceId, setEditResourceId] = useState('');
  const [editResourceType, setEditResourceType] = useState<'teacher' | 'room'>('teacher');
  const [editReason, setEditReason] = useState('');
  const [previewAnalysis, setPreviewAnalysis] = useState<DisruptionAnalysisResponse | null>(null);

  const handleParse = async (overrideMessage?: string) => {
    const text = (overrideMessage ?? message).trim();
    if (!text) {
      onError('Please enter a disruption message first.');
      return;
    }
    setParsing(true);
    setPreviewAnalysis(null);
    try {
      const result = await api.parseDisruption(text);
      setParsed(result);
      setEditResourceType(result.extracted.resourceType || 'teacher');
      setEditResourceId(result.extracted.resourceId || '');
      setEditStart(result.extracted.startTime || '');
      setEditEnd(result.extracted.endTime || '');
      setEditReason(result.extracted.reason || text);
      setClarificationReply('');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to parse disruption message.');
    } finally {
      setParsing(false);
    }
  };

  const handleClarifySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clarificationReply.trim()) return;
    const combined = `${message.trim()} ${clarificationReply.trim()}`;
    setMessage(combined);
    await handleParse(combined);
  };

  const handleAnalyze = async () => {
    if (!parsed) return;
    if (!editResourceId || !editStart || !editEnd) {
      onError('Please select a resource, start time, and end time before scanning the timetable.');
      return;
    }

    const resourceObj =
      editResourceType === 'teacher'
        ? teachers.find((t) => t.id === editResourceId)
        : rooms.find((r) => r.id === editResourceId);
    if (!resourceObj) {
      onError('Selected resource could not be found.');
      return;
    }

    const resourceName =
      editResourceType === 'teacher'
        ? resourceObj.name
        : formatRoomLabel(resourceObj.name, (resourceObj as Room).type);

    const disruptionType =
      parsed.extracted.disruptionType ||
      (editResourceType === 'teacher'
        ? 'faculty_leave'
        : (resourceObj as Room).type === 'lab'
        ? 'lab_equipment_failure'
        : 'room_unavailable');

    setAnalyzing(true);
    try {
      const analysis = await api.analyzeDisruption({
        rawMessage: message.trim(),
        parserSource: parsed.parserSource,
        disruptionType,
        resourceType: editResourceType,
        resourceId: editResourceId,
        resourceName,
        date: parsed.extracted.date || activeDate,
        startTime: editStart,
        endTime: editEnd,
        reason: editReason || message.trim(),
      });
      setPreviewAnalysis(analysis);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to analyze affected classes.');
    } finally {
      setAnalyzing(false);
    }
  };

  const currentStep = previewAnalysis ? 2 : parsed ? 1 : 0;

  return (
    <div className="space-y-6">
      {/* Title */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Report Disruption</h1>
        <p className="text-sm text-slate-500 mt-1">
          Describe an unexpected faculty leave, classroom outage, or lab equipment failure in plain language.
        </p>
      </div>

      {/* Workflow Stepper */}
      <div className="cr-card px-4 py-3 overflow-x-auto">
        <div className="flex items-center gap-2 min-w-max">
          {WORKFLOW_STEPS.map((label, idx) => {
            const done = idx < currentStep;
            const active = idx === currentStep;
            return (
              <div key={label} className="flex items-center gap-2">
                <div
                  className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${
                    done
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      : active
                      ? 'bg-[#EEF2FF] text-[#272767] border border-[#C7D2FE]'
                      : 'bg-slate-50 text-slate-400 border border-slate-200/70'
                  }`}
                >
                  <span className="tabular-nums font-semibold">{idx + 1}.</span>
                  {label}
                </div>
                {idx < WORKFLOW_STEPS.length - 1 && (
                  <ArrowRight className="h-3.5 w-3.5 text-slate-300" />
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Input Studio */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 space-y-5">
          <div className="cr-card p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="disruption-input"
                className="text-sm font-semibold text-slate-900 flex items-center gap-2"
              >
                <MessageSquareWarning className="h-4 w-4 text-[#272767]" />
                Natural Language Disruption Message
              </label>
              <span className="inline-flex items-center gap-1 rounded-full bg-teal-50 border border-teal-200 px-2.5 py-0.5 text-[11px] font-medium text-teal-700">
                <Sparkles className="h-3 w-3" />
                AI Extraction + Rule Guard
              </span>
            </div>

            <textarea
              id="disruption-input"
              rows={3}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder='e.g. "Patil sir is on leave after 11." or "Lab 2 PCs are down today."'
              className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-[#272767]/60 focus:outline-none focus:ring-2 focus:ring-[#272767]/10 resize-none"
            />

            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-slate-500">
                Missing details trigger a clarification question rather than guessing.
              </p>
              <button
                type="button"
                onClick={() => handleParse()}
                disabled={parsing || !message.trim()}
                className="inline-flex items-center gap-2 rounded-lg bg-[#272767] hover:bg-[#1E1E54] disabled:opacity-50 text-white px-4 py-2 text-sm font-medium transition-colors cursor-pointer"
              >
                {parsing ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Understanding...
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" />
                    Understand Disruption
                  </>
                )}
              </button>
            </div>

            {/* Example Prompts */}
            <div className="pt-3 border-t border-slate-100">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2">
                Quick Example Inputs
              </div>
              <div className="flex flex-wrap gap-2">
                {EXAMPLE_INPUTS.map((sample) => (
                  <button
                    key={sample}
                    type="button"
                    onClick={() => {
                      setMessage(sample);
                      handleParse(sample);
                    }}
                    className="rounded-lg border border-slate-200 bg-white hover:bg-slate-50 hover:border-slate-300 px-2.5 py-1.5 text-xs text-slate-700 transition-colors cursor-pointer"
                  >
                    “{sample}”
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Clarification Needed Box */}
          {parsed?.needsClarification && (
            <div className="rounded-xl bg-amber-50 border border-amber-200 p-5 space-y-3">
              <div className="flex items-start gap-3">
                <HelpCircle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <h3 className="text-sm font-semibold text-amber-950">
                    Clarification Required — No Assumptions Made
                  </h3>
                  <p className="text-sm text-amber-900 mt-1">{parsed.clarificationQuestion}</p>
                </div>
              </div>
              <form onSubmit={handleClarifySubmit} className="flex flex-col sm:flex-row gap-2.5 pt-1">
                <input
                  type="text"
                  value={clarificationReply}
                  onChange={(e) => setClarificationReply(e.target.value)}
                  placeholder='e.g. "after 11 AM" or "for the entire day"'
                  className="flex-1 rounded-lg border border-amber-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-amber-500 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={!clarificationReply.trim() || parsing}
                  className="rounded-lg bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white px-4 py-2 text-xs font-semibold cursor-pointer"
                >
                  Clarify & Re-parse
                </button>
              </form>
              <div className="flex flex-wrap gap-2 pt-1">
                {['after 11 AM', 'from 11 AM to 12 PM', 'for the entire day'].map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => {
                      const combined = `${message.trim()} ${chip}`;
                      setMessage(combined);
                      handleParse(combined);
                    }}
                    className="rounded-md bg-white border border-amber-200 hover:bg-amber-100/60 px-2.5 py-1 text-xs font-medium text-amber-900 cursor-pointer"
                  >
                    + {chip}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Affected Classes Detection Results */}
          {previewAnalysis && (
            <div className="cr-card overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-[15px] font-semibold text-slate-900 flex items-center gap-2">
                    <SearchCheck className="h-4.5 w-4.5 text-[#272767]" />
                    Affected Class Detection
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {previewAnalysis.priorChangesCheck.summary}
                  </p>
                </div>
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                    previewAnalysis.affectedCount > 0
                      ? 'bg-rose-50 text-rose-700 border border-rose-200'
                      : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                  }`}
                >
                  {previewAnalysis.affectedCount}{' '}
                  {previewAnalysis.affectedCount === 1 ? 'lecture' : 'lectures'} affected
                </span>
              </div>

              {previewAnalysis.affectedCount === 0 ? (
                <div className="p-6 text-center">
                  <CheckCircle2 className="h-8 w-8 text-emerald-500 mx-auto mb-2" />
                  <p className="text-sm font-semibold text-slate-900">No Classes Impacted</p>
                  <p className="text-xs text-slate-500 mt-1">
                    {previewAnalysis.disruption.resourceName} has no scheduled lectures during{' '}
                    {formatTimeRange(
                      previewAnalysis.disruption.startTime,
                      previewAnalysis.disruption.endTime
                    )}
                    . No timetable changes are required.
                  </p>
                </div>
              ) : (
                <>
                  <div className="divide-y divide-slate-100">
                    {previewAnalysis.plans.map((p) => (
                      <div key={p.timetableEntry.id} className="px-5 py-4 bg-rose-50/30">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="rounded-md bg-white border border-slate-200 px-2 py-0.5 text-xs font-bold text-slate-900">
                              {p.timetableEntry.className}
                            </span>
                            <span className="text-sm font-semibold text-slate-900">
                              {p.timetableEntry.subjectName}
                            </span>
                            <span className="text-xs text-slate-500 tabular-nums">
                              {formatTimeRange(p.timetableEntry.startTime, p.timetableEntry.endTime)}
                            </span>
                          </div>
                          {p.hasValidSolution ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700">
                              <ShieldCheck className="h-3 w-3" />
                              Replacement ready
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-[11px] font-medium text-amber-800">
                              <AlertTriangle className="h-3 w-3" />
                              Verification / Manual check needed
                            </span>
                          )}
                        </div>
                        <div className="mt-2 text-xs text-slate-600 grid grid-cols-1 sm:grid-cols-2 gap-1">
                          <div>
                            Faculty: <strong className="text-slate-800">{p.timetableEntry.teacherName}</strong>
                          </div>
                          <div>
                            Room:{' '}
                            <strong className="text-slate-800">
                              {formatRoomLabel(p.timetableEntry.roomName, p.timetableEntry.roomType)}
                            </strong>
                          </div>
                        </div>
                        <p className="text-xs text-rose-700 mt-1.5">{p.affectedReason}</p>
                      </div>
                    ))}
                  </div>
                  <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-100 flex items-center justify-end">
                    <button
                      type="button"
                      onClick={() => onAnalysisReady(previewAnalysis)}
                      className="inline-flex items-center gap-2 rounded-lg bg-[#272767] hover:bg-[#1E1E54] text-white px-4 py-2 text-sm font-medium cursor-pointer"
                    >
                      Open Recovery Suggestions
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  </div>
                </>
              )}
            </div>
          )}
        </div>

        {/* Confirmation Panel */}
        <div className="lg:col-span-5">
          <div className="cr-card p-5 sticky top-20 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-[15px] font-semibold text-slate-900">
                Extracted Disruption Details
              </h2>
              {parsed && (
                <span className="text-[11px] font-medium text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full">
                  {parsed.parserSource}
                </span>
              )}
            </div>

            {!parsed ? (
              <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/60 p-8 text-center">
                <Clock className="h-7 w-7 text-slate-300 mx-auto mb-2" />
                <p className="text-sm font-medium text-slate-600">
                  Awaiting disruption message
                </p>
                <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                  Enter a message on the left to extract resource, date, time window, and reason for confirmation.
                </p>
              </div>
            ) : (
              <div className="space-y-3.5">
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="rounded-lg bg-slate-50 border border-slate-200/80 p-2.5">
                    <div className="text-slate-400 font-medium">Disruption Type</div>
                    <div className="text-slate-900 font-semibold mt-0.5">
                      {parsed.extracted.disruptionType
                        ? formatDisruptionTypeLabel(parsed.extracted.disruptionType)
                        : 'Pending'}
                    </div>
                  </div>
                  <div className="rounded-lg bg-slate-50 border border-slate-200/80 p-2.5">
                    <div className="text-slate-400 font-medium">Date</div>
                    <div className="text-slate-900 font-semibold mt-0.5 tabular-nums">
                      {parsed.extracted.date}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      Resource Type
                    </label>
                    <select
                      value={editResourceType}
                      onChange={(e) => {
                        setEditResourceType(e.target.value as 'teacher' | 'room');
                        setEditResourceId('');
                      }}
                      className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs text-slate-800"
                    >
                      <option value="teacher">Faculty</option>
                      <option value="room">Room / Lab</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      Resource Name
                    </label>
                    <select
                      value={editResourceId}
                      onChange={(e) => setEditResourceId(e.target.value)}
                      className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs text-slate-800"
                    >
                      <option value="">Select resource...</option>
                      {editResourceType === 'teacher'
                        ? teachers.map((t) => (
                            <option key={t.id} value={t.id}>
                              {t.name} {t.honorific}
                            </option>
                          ))
                        : rooms.map((r) => (
                            <option key={r.id} value={r.id}>
                              {formatRoomLabel(r.name, r.type)} ({r.type})
                            </option>
                          ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      Start Time
                    </label>
                    <input
                      type="time"
                      value={editStart}
                      onChange={(e) => setEditStart(e.target.value)}
                      className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs text-slate-800 tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      End Time
                    </label>
                    <input
                      type="time"
                      value={editEnd}
                      onChange={(e) => setEditEnd(e.target.value)}
                      className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs text-slate-800 tabular-nums"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Reason
                  </label>
                  <input
                    type="text"
                    value={editReason}
                    onChange={(e) => setEditReason(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800"
                    placeholder="Reason for disruption"
                  />
                </div>

                <button
                  type="button"
                  onClick={handleAnalyze}
                  disabled={analyzing || !editResourceId || !editStart || !editEnd}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#0D9488] hover:bg-[#0F766E] disabled:opacity-50 text-white px-4 py-2.5 text-sm font-semibold transition-colors cursor-pointer"
                >
                  {analyzing ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Scanning Timetable...
                    </>
                  ) : (
                    <>
                      <SearchCheck className="h-4 w-4" />
                      Confirm & Identify Affected Classes
                    </>
                  )}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
