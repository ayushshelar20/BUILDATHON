import { useMemo, useState } from 'react';
import {
  CalendarDays,
  CheckCircle2,
  Filter,
  ArrowRight,
  RefreshCw,
  RotateCcw,
  Eye,
} from 'lucide-react';
import type { Room, StudentClass, Subject, Teacher, TimetableEntry } from '../types';
import { formatRoomLabel, formatTimeRange } from '../utils/format';
import { LectureStatusBadge } from '../components/StatusBadge';
import { Modal } from '../components/Modal';

interface TimetablePageProps {
  entries: TimetableEntry[];
  classes: StudentClass[];
  subjects: Subject[];
  teachers: Teacher[];
  rooms: Room[];
  activeDate: string;
  searchQuery: string;
  onUpdateStatus: (id: string, status: TimetableEntry['status']) => Promise<void>;
}

const WEEK_DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
const TIME_SLOTS = [
  { start: '10:00', end: '11:00' },
  { start: '11:00', end: '12:00' },
  { start: '12:00', end: '13:00' },
];

export function TimetablePage({
  entries,
  classes,
  subjects,
  teachers,
  rooms,
  activeDate,
  searchQuery,
  onUpdateStatus,
}: TimetablePageProps) {
  const [viewMode, setViewMode] = useState<'daily' | 'weekly'>('daily');
  const [classFilter, setClassFilter] = useState('');
  const [facultyFilter, setFacultyFilter] = useState('');
  const [roomFilter, setRoomFilter] = useState('');
  const [subjectFilter, setSubjectFilter] = useState('');
  const [selectedEntry, setSelectedEntry] = useState<TimetableEntry | null>(null);

  const activeDayName = entries[0]?.dayOfWeek || new Date(activeDate).toLocaleDateString('en-US', { weekday: 'long' });

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return entries.filter((e) => {
      if (classFilter && e.classId !== classFilter) return false;
      if (facultyFilter && e.teacherId !== facultyFilter) return false;
      if (roomFilter && e.roomId !== roomFilter) return false;
      if (subjectFilter && e.subjectId !== subjectFilter) return false;
      if (q) {
        const hit =
          e.className.toLowerCase().includes(q) ||
          e.subjectName.toLowerCase().includes(q) ||
          e.teacherName.toLowerCase().includes(q) ||
          e.roomName.toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [entries, classFilter, facultyFilter, roomFilter, subjectFilter, searchQuery]);

  const hasFilters = Boolean(classFilter || facultyFilter || roomFilter || subjectFilter);
  const modifiedCount = entries.filter((e) => e.isModified).length;

  const resetFilters = () => {
    setClassFilter('');
    setFacultyFilter('');
    setRoomFilter('');
    setSubjectFilter('');
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Today’s Timetable</h1>
          <p className="text-sm text-slate-500 mt-1">
            Inspect active sessions, filter by resource, and review original vs. revised lecture details.
            {modifiedCount > 0 && (
              <span className="ml-2 inline-flex items-center gap-1 rounded-full bg-sky-50 border border-sky-200 px-2 py-0.5 text-xs font-medium text-sky-700">
                <RefreshCw className="h-3 w-3" />
                {modifiedCount} modified today
              </span>
            )}
          </p>
        </div>

        {/* Daily / Weekly Toggle */}
        <div className="inline-flex rounded-lg border border-slate-200 bg-white p-1 self-start">
          <button
            type="button"
            onClick={() => setViewMode('daily')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
              viewMode === 'daily'
                ? 'bg-[#272767] text-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Daily View
          </button>
          <button
            type="button"
            onClick={() => setViewMode('weekly')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
              viewMode === 'weekly'
                ? 'bg-[#272767] text-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Weekly View
          </button>
        </div>
      </div>

      {/* Filters Bar */}
      <div className="cr-card p-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-500 mr-1">
            <Filter className="h-3.5 w-3.5" />
            Filters
          </div>

          <select
            value={classFilter}
            onChange={(e) => setClassFilter(e.target.value)}
            className="rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-1.5 text-xs font-medium text-slate-700 focus:bg-white focus:border-[#272767]/50 focus:outline-none"
            aria-label="Filter by class"
          >
            <option value="">All Classes</option>
            {classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          <select
            value={facultyFilter}
            onChange={(e) => setFacultyFilter(e.target.value)}
            className="rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-1.5 text-xs font-medium text-slate-700 focus:bg-white focus:border-[#272767]/50 focus:outline-none"
            aria-label="Filter by faculty"
          >
            <option value="">All Faculty</option>
            {teachers.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name} {t.honorific}
              </option>
            ))}
          </select>

          <select
            value={roomFilter}
            onChange={(e) => setRoomFilter(e.target.value)}
            className="rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-1.5 text-xs font-medium text-slate-700 focus:bg-white focus:border-[#272767]/50 focus:outline-none"
            aria-label="Filter by room"
          >
            <option value="">All Rooms & Labs</option>
            {rooms.map((r) => (
              <option key={r.id} value={r.id}>
                {formatRoomLabel(r.name, r.type)}
              </option>
            ))}
          </select>

          <select
            value={subjectFilter}
            onChange={(e) => setSubjectFilter(e.target.value)}
            className="rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-1.5 text-xs font-medium text-slate-700 focus:bg-white focus:border-[#272767]/50 focus:outline-none"
            aria-label="Filter by subject"
          >
            <option value="">All Subjects</option>
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>

          {hasFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-800 ml-auto cursor-pointer"
            >
              <RotateCcw className="h-3 w-3" />
              Clear filters
            </button>
          )}
        </div>
      </div>

      {/* Daily Table View */}
      {viewMode === 'daily' ? (
        <div className="cr-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-3.5 px-5">Time Slot</th>
                  <th className="py-3.5 px-4">Class</th>
                  <th className="py-3.5 px-4">Subject</th>
                  <th className="py-3.5 px-4">Faculty</th>
                  <th className="py-3.5 px-4">Room</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filtered.map((entry) => {
                  const rowAccent = entry.isModified
                    ? 'bg-sky-50/60 border-l-4 border-l-sky-500'
                    : entry.status === 'affected'
                    ? 'bg-rose-50/60 border-l-4 border-l-rose-500'
                    : entry.status === 'completed'
                    ? 'bg-emerald-50/40 border-l-4 border-l-emerald-500'
                    : 'border-l-4 border-l-transparent hover:bg-slate-50/70';

                  return (
                    <tr key={entry.id} className={`transition-colors ${rowAccent}`}>
                      <td className="py-4 px-5 whitespace-nowrap">
                        <div className="font-semibold text-slate-900 tabular-nums">
                          {formatTimeRange(entry.startTime, entry.endTime)}
                        </div>
                        {entry.isModified &&
                          entry.originalStartTime &&
                          (entry.originalStartTime !== entry.startTime ||
                            entry.originalEndTime !== entry.endTime) && (
                            <div className="text-[11px] text-slate-400 line-through tabular-nums">
                              Orig: {formatTimeRange(entry.originalStartTime, entry.originalEndTime || entry.endTime)}
                            </div>
                          )}
                      </td>
                      <td className="py-4 px-4 whitespace-nowrap">
                        <span className="inline-flex items-center rounded-md bg-white border border-slate-200 px-2.5 py-0.5 text-xs font-semibold text-slate-800">
                          {entry.className}
                        </span>
                      </td>
                      <td className="py-4 px-4">
                        <div className="font-semibold text-slate-900">{entry.subjectName}</div>
                        <div className="text-xs text-slate-500">
                          {entry.subjectCode} · {entry.subjectType === 'lab' ? 'Laboratory' : 'Lecture'}
                        </div>
                      </td>
                      <td className="py-4 px-4 whitespace-nowrap">
                        <div className="font-medium text-slate-900">
                          {entry.teacherName} {entry.teacherHonorific}
                        </div>
                        {entry.isModified &&
                          entry.originalTeacherName &&
                          entry.originalTeacherName !== entry.teacherName && (
                            <div className="text-[11px] font-medium text-sky-700 mt-0.5">
                              {entry.originalTeacherName} → {entry.teacherName}
                            </div>
                          )}
                      </td>
                      <td className="py-4 px-4 whitespace-nowrap">
                        <div className="font-medium text-slate-800">
                          {formatRoomLabel(entry.roomName, entry.roomType)}
                        </div>
                        {entry.isModified &&
                          entry.originalRoomName &&
                          entry.originalRoomName !== entry.roomName && (
                            <div className="text-[11px] font-medium text-sky-700 mt-0.5">
                              {entry.originalRoomName} → {entry.roomName}
                            </div>
                          )}
                      </td>
                      <td className="py-4 px-4 whitespace-nowrap">
                        <LectureStatusBadge status={entry.status} />
                      </td>
                      <td className="py-4 px-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setSelectedEntry(entry)}
                            className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white hover:bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 cursor-pointer"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            {entry.isModified ? 'Compare' : 'Details'}
                          </button>
                          {entry.status !== 'completed' && (
                            <button
                              type="button"
                              onClick={() => onUpdateStatus(entry.id, 'completed')}
                              className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 px-2 py-1 text-xs font-medium text-emerald-700 cursor-pointer"
                              title="Mark lecture as completed"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {filtered.length === 0 && (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-sm text-slate-500">
                      No timetable entries match your selected filters.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* Weekly Matrix View */
        <div className="cr-card overflow-hidden">
          <div className="px-5 py-3.5 bg-slate-50/70 border-b border-slate-200/80 flex items-center justify-between gap-2 text-xs text-slate-600">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <CalendarDays className="h-3.5 w-3.5 text-[#272767]" />
              Showing active timetable template across the week — live modifications reflect on today’s active column ({activeDayName}).
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4 text-left w-32">Time</th>
                  {WEEK_DAYS.map((day) => {
                    const isTodayCol = day === activeDayName || (!WEEK_DAYS.includes(activeDayName) && day === 'Monday');
                    return (
                      <th
                        key={day}
                        className={`py-3 px-3 text-left border-l border-slate-100 ${
                          isTodayCol ? 'bg-[#EEF2FF] text-[#272767]' : ''
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span>{day}</span>
                          {isTodayCol && (
                            <span className="rounded bg-[#272767] text-white px-1.5 py-0.5 text-[10px] font-semibold">
                              Active
                            </span>
                          )}
                        </div>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {TIME_SLOTS.map((slot) => {
                  const slotItems = filtered.filter((e) => e.startTime === slot.start);
                  return (
                    <tr key={slot.start} className="align-top">
                      <td className="py-4 px-4 text-xs font-semibold text-slate-700 tabular-nums whitespace-nowrap bg-slate-50/40">
                        {formatTimeRange(slot.start, slot.end)}
                      </td>
                      {WEEK_DAYS.map((day) => {
                        const isTodayCol = day === activeDayName || (!WEEK_DAYS.includes(activeDayName) && day === 'Monday');
                        return (
                          <td
                            key={day}
                            className={`p-2 border-l border-slate-100 space-y-2 ${
                              isTodayCol ? 'bg-[#F5F7FF]/60' : ''
                            }`}
                          >
                            {slotItems.map((entry) => (
                              <button
                                key={`${day}-${entry.id}`}
                                type="button"
                                onClick={() => setSelectedEntry(entry)}
                                className={`w-full text-left rounded-lg border p-2.5 transition-all cursor-pointer ${
                                  isTodayCol && entry.isModified
                                    ? 'bg-sky-50 border-sky-200 hover:border-sky-300'
                                    : 'bg-white border-slate-200 hover:border-slate-300'
                                }`}
                              >
                                <div className="flex items-center justify-between gap-1">
                                  <span className="text-xs font-semibold text-slate-900">
                                    {entry.className} · {entry.subjectName}
                                  </span>
                                  {isTodayCol && entry.isModified && (
                                    <span className="h-2 w-2 rounded-full bg-sky-500 shrink-0" />
                                  )}
                                </div>
                                <div className="text-[11px] text-slate-500 mt-1">
                                  {entry.teacherName} · {formatRoomLabel(entry.roomName, entry.roomType)}
                                </div>
                              </button>
                            ))}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Original vs Revised Modal */}
      <Modal
        open={Boolean(selectedEntry)}
        onClose={() => setSelectedEntry(null)}
        title={
          selectedEntry
            ? `${selectedEntry.className} — ${selectedEntry.subjectName}`
            : 'Lecture Details'
        }
        subtitle={
          selectedEntry
            ? selectedEntry.isModified
              ? 'Modified entry — showing original vs. revised assignment.'
              : 'No modifications applied to this scheduled lecture.'
            : ''
        }
        footer={
          selectedEntry && (
            <>
              {selectedEntry.status !== 'completed' && (
                <button
                  type="button"
                  onClick={async () => {
                    await onUpdateStatus(selectedEntry.id, 'completed');
                    setSelectedEntry(null);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white px-3.5 py-1.5 text-xs font-medium cursor-pointer"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Mark Completed
                </button>
              )}
              <button
                type="button"
                onClick={() => setSelectedEntry(null)}
                className="rounded-lg border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Close
              </button>
            </>
          )
        }
      >
        {selectedEntry && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <LectureStatusBadge status={selectedEntry.status} />
              <span className="text-xs text-slate-400">Version {selectedEntry.version}</span>
            </div>

            {selectedEntry.isModified ? (
              <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto_1fr] items-stretch gap-3">
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 space-y-1.5">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Original
                  </div>
                  <div className="text-sm font-semibold text-slate-700 tabular-nums">
                    {formatTimeRange(
                      selectedEntry.originalStartTime || selectedEntry.startTime,
                      selectedEntry.originalEndTime || selectedEntry.endTime
                    )}
                  </div>
                  <div className="text-xs text-slate-600">
                    Faculty: {selectedEntry.originalTeacherName || selectedEntry.teacherName}
                  </div>
                  <div className="text-xs text-slate-600">
                    Room: {selectedEntry.originalRoomName || selectedEntry.roomName}
                  </div>
                </div>
                <div className="flex items-center justify-center text-sky-600">
                  <ArrowRight className="h-5 w-5" />
                </div>
                <div className="rounded-xl bg-sky-50 border border-sky-200 p-3.5 space-y-1.5">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-sky-700">
                    Revised (Saved)
                  </div>
                  <div className="text-sm font-semibold text-slate-900 tabular-nums">
                    {formatTimeRange(selectedEntry.startTime, selectedEntry.endTime)}
                  </div>
                  <div className="text-xs text-slate-800 font-medium">
                    Faculty: {selectedEntry.teacherName}
                  </div>
                  <div className="text-xs text-slate-800 font-medium">
                    Room: {formatRoomLabel(selectedEntry.roomName, selectedEntry.roomType)}
                  </div>
                </div>
              </div>
            ) : (
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 grid grid-cols-2 gap-3 text-sm">
                <div>
                  <div className="text-xs text-slate-500">Time Slot</div>
                  <div className="font-semibold text-slate-900 tabular-nums">
                    {formatTimeRange(selectedEntry.startTime, selectedEntry.endTime)}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">Room</div>
                  <div className="font-semibold text-slate-900">
                    {formatRoomLabel(selectedEntry.roomName, selectedEntry.roomType)}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">Faculty</div>
                  <div className="font-semibold text-slate-900">
                    {selectedEntry.teacherName} {selectedEntry.teacherHonorific}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">Session Type</div>
                  <div className="font-semibold text-slate-900 capitalize">
                    {selectedEntry.subjectType}
                  </div>
                </div>
              </div>
            )}

            {selectedEntry.changeReason && (
              <div className="rounded-lg bg-slate-50 border border-slate-200/80 p-3">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Change Reason
                </div>
                <p className="text-xs text-slate-700 mt-1 leading-relaxed">
                  {selectedEntry.changeReason}
                </p>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
