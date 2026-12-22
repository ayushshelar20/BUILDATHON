import { useState } from 'react';
import {
  Users,
  Plus,
  Pencil,
  Trash2,
  ShieldCheck,
  AlertTriangle,
  Clock,
} from 'lucide-react';
import { api } from '../api/client';
import type { Subject, Teacher, TimeWindow } from '../types';
import { formatTimeRange } from '../utils/format';
import { Modal } from '../components/Modal';

interface FacultyManagementPageProps {
  teachers: Teacher[];
  subjects: Subject[];
  searchQuery: string;
  onRefresh: () => Promise<void>;
  onToast: (type: 'success' | 'error' | 'warning' | 'info', title: string, description?: string) => void;
}

export function FacultyManagementPage({
  teachers,
  subjects,
  searchQuery,
  onRefresh,
  onToast,
}: FacultyManagementPageProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Teacher | null>(null);
  const [name, setName] = useState('');
  const [honorific, setHonorific] = useState('Sir');
  const [department, setDepartment] = useState('Computer Engineering');
  const [email, setEmail] = useState('');
  const [qualifications, setQualifications] = useState<string[]>([]);
  const [qualificationsVerified, setQualificationsVerified] = useState(false);
  const [notes, setNotes] = useState('');
  const [status, setStatus] = useState<Teacher['status']>('available');
  const [freeStart, setFreeStart] = useState('11:00');
  const [freeEnd, setFreeEnd] = useState('13:00');
  const [freeWindows, setFreeWindows] = useState<TimeWindow[]>([]);
  const [saving, setSaving] = useState(false);

  const q = searchQuery.trim().toLowerCase();
  const filtered = q
    ? teachers.filter(
        (t) =>
          t.name.toLowerCase().includes(q) ||
          t.department.toLowerCase().includes(q) ||
          t.qualifications.some((sub) => sub.toLowerCase().includes(q))
      )
    : teachers;

  const openCreate = () => {
    setEditing(null);
    setName('');
    setHonorific('Sir');
    setDepartment('Computer Engineering');
    setEmail('');
    setQualifications([]);
    setQualificationsVerified(false);
    setNotes('');
    setStatus('available');
    setFreeWindows([]);
    setModalOpen(true);
  };

  const openEdit = (t: Teacher) => {
    setEditing(t);
    setName(t.name);
    setHonorific(t.honorific);
    setDepartment(t.department);
    setEmail(t.email);
    setQualifications([...t.qualifications]);
    setQualificationsVerified(t.qualificationsVerified);
    setNotes(t.qualificationNotes);
    setStatus(t.status);
    setFreeWindows([...t.freeWindows]);
    setModalOpen(true);
  };

  const toggleQual = (subjectName: string) => {
    setQualifications((prev) =>
      prev.includes(subjectName) ? prev.filter((s) => s !== subjectName) : [...prev, subjectName]
    );
  };

  const addFreeWindow = () => {
    if (!freeStart || !freeEnd || freeStart >= freeEnd) return;
    setFreeWindows((prev) => [...prev, { start: freeStart, end: freeEnd }]);
  };

  const handleSave = async () => {
    if (!name.trim()) {
      onToast('error', 'Faculty name is required');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        name: name.trim(),
        honorific: honorific.trim() || 'Sir',
        department: department.trim(),
        email: email.trim(),
        qualifications,
        qualificationsVerified,
        qualificationNotes: notes.trim(),
        status,
        freeWindows,
      };
      if (editing) {
        await api.updateTeacher(editing.id, payload);
        onToast('success', 'Faculty Updated', `${name} details saved.`);
      } else {
        await api.createTeacher(payload);
        onToast('success', 'Faculty Added', `${name} added to roster.`);
      }
      await onRefresh();
      setModalOpen(false);
    } catch (err) {
      onToast('error', 'Save failed', err instanceof Error ? err.message : undefined);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (t: Teacher) => {
    try {
      await api.deleteTeacher(t.id);
      await onRefresh();
      onToast('success', 'Faculty removed', `${t.name} was deleted.`);
    } catch (err) {
      onToast('error', 'Cannot delete faculty', err instanceof Error ? err.message : undefined);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Faculty Management</h1>
          <p className="text-sm text-slate-500 mt-1">
            Configure verified subject qualifications and availability windows. Unverified qualifications are never assumed during recovery.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 rounded-lg bg-[#272767] hover:bg-[#1E1E54] text-white px-4 py-2 text-sm font-medium self-start cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          Add Faculty
        </button>
      </div>

      {/* Info Notice about Exact Dataset */}
      <div className="rounded-xl bg-amber-50/75 border border-amber-200 px-4 py-3 text-xs text-amber-900 flex items-start gap-2.5">
        <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
        <span>
          <strong>Dataset Integrity Rule:</strong> Deshmukh and Joshi do not have DSA qualification specified in the initial dataset. Use <strong>Edit</strong> below to record verified qualifications when confirmed.
        </span>
      </div>

      {/* Faculty Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filtered.map((t) => (
          <div key={t.id} className="cr-card cr-card-hover p-5 flex flex-col gap-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-full bg-[#EEF2FF] text-[#272767] font-bold text-sm flex items-center justify-center">
                  {t.name.slice(0, 2).toUpperCase()}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-bold text-slate-900">
                      {t.name} {t.honorific}
                    </h3>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-semibold capitalize ${
                        t.status === 'available'
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : t.status === 'partial_leave'
                          ? 'bg-amber-50 text-amber-800 border border-amber-200'
                          : 'bg-rose-50 text-rose-700 border border-rose-200'
                      }`}
                    >
                      {t.status.replace('_', ' ')}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500">{t.department}</p>
                </div>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => openEdit(t)}
                  className="rounded-lg p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                  aria-label={`Edit ${t.name}`}
                >
                  <Pencil className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(t)}
                  className="rounded-lg p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                  aria-label={`Delete ${t.name}`}
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="space-y-2.5 text-xs">
              <div>
                <div className="text-slate-400 font-medium mb-1">Verified Subject Qualifications</div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {t.qualifications.length > 0 ? (
                    t.qualifications.map((sub) => (
                      <span
                        key={sub}
                        className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-medium border ${
                          t.qualificationsVerified
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : 'bg-amber-50 text-amber-800 border-amber-200'
                        }`}
                      >
                        {t.qualificationsVerified ? (
                          <ShieldCheck className="h-3 w-3" />
                        ) : (
                          <AlertTriangle className="h-3 w-3" />
                        )}
                        {sub}
                      </span>
                    ))
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-md bg-amber-50 border border-amber-200 px-2 py-0.5 text-amber-800 font-medium">
                      <AlertTriangle className="h-3 w-3" />
                      Not yet configured
                    </span>
                  )}
                </div>
              </div>

              <div>
                <div className="text-slate-400 font-medium mb-1 flex items-center gap-1">
                  <Clock className="h-3 w-3" /> Free Availability Windows
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {t.freeWindows.length > 0 ? (
                    t.freeWindows.map((w, i) => (
                      <span
                        key={i}
                        className="rounded-md bg-slate-100 border border-slate-200/80 px-2 py-0.5 text-slate-700 font-medium tabular-nums"
                      >
                        {formatTimeRange(w.start, w.end)}
                      </span>
                    ))
                  ) : (
                    <span className="text-slate-400">None recorded</span>
                  )}
                </div>
              </div>

              {t.unavailableWindows.length > 0 && (
                <div>
                  <div className="text-rose-500 font-medium mb-1">Reported Unavailability</div>
                  <div className="flex flex-wrap gap-1.5">
                    {t.unavailableWindows.map((w, i) => (
                      <span
                        key={i}
                        className="rounded-md bg-rose-50 border border-rose-200 px-2 py-0.5 text-rose-700 font-medium tabular-nums"
                      >
                        {formatTimeRange(w.start, w.end)}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {t.qualificationNotes && (
                <p className="text-[11px] text-slate-500 leading-relaxed pt-1 border-t border-slate-100">
                  {t.qualificationNotes}
                </p>
              )}
            </div>
          </div>
        ))}
        {filtered.length === 0 && (
          <div className="md:col-span-2 cr-card p-10 text-center text-sm text-slate-500">
            <Users className="h-6 w-6 text-slate-300 mx-auto mb-2" />
            No faculty members match your search.
          </div>
        )}
      </div>

      {/* Create / Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit Faculty — ${editing.name}` : 'Add New Faculty'}
        subtitle="Update verified qualifications and free time slots used by the recovery engine."
        footer={
          <>
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-lg border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-700 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="rounded-lg bg-[#272767] hover:bg-[#1E1E54] disabled:opacity-60 text-white px-4 py-1.5 text-xs font-semibold cursor-pointer"
            >
              {saving ? 'Saving...' : 'Save Faculty'}
            </button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">Name</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                placeholder="e.g. Deshmukh"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Title</label>
              <select
                value={honorific}
                onChange={(e) => setHonorific(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-2.5 py-2 text-sm bg-white"
              >
                <option value="Sir">Sir</option>
                <option value="Ma'am">Ma'am</option>
                <option value="Prof.">Prof.</option>
                <option value="Dr.">Dr.</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Department</label>
              <input
                type="text"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as Teacher['status'])}
                className="w-full rounded-lg border border-slate-200 px-2.5 py-2 text-sm bg-white"
              >
                <option value="available">Available</option>
                <option value="partial_leave">Partial Leave</option>
                <option value="on_leave">On Leave</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Subject Qualifications
            </label>
            <div className="flex flex-wrap gap-2">
              {subjects.map((s) => {
                const selected = qualifications.includes(s.name);
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => toggleQual(s.name)}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-medium cursor-pointer transition-colors ${
                      selected
                        ? 'bg-[#EEF2FF] border-[#272767] text-[#272767]'
                        : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {selected ? '✓ ' : '+ '}
                    {s.name}
                  </button>
                );
              })}
            </div>
            <label className="flex items-center gap-2 mt-2.5 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={qualificationsVerified}
                onChange={(e) => setQualificationsVerified(e.target.checked)}
                className="rounded border-slate-300"
              />
              <span>Mark qualifications as officially verified (required before scheduling engine assignment)</span>
            </label>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Free Availability Windows
            </label>
            <div className="flex flex-wrap gap-1.5 mb-2">
              {freeWindows.map((w, i) => (
                <span
                  key={i}
                  className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-1 text-xs tabular-nums"
                >
                  {formatTimeRange(w.start, w.end)}
                  <button
                    type="button"
                    onClick={() => setFreeWindows((prev) => prev.filter((_, idx) => idx !== i))}
                    className="text-slate-400 hover:text-rose-600 cursor-pointer"
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <input
                type="time"
                value={freeStart}
                onChange={(e) => setFreeStart(e.target.value)}
                className="rounded-lg border border-slate-200 px-2 py-1.5 text-xs tabular-nums"
              />
              <span className="text-xs text-slate-400">to</span>
              <input
                type="time"
                value={freeEnd}
                onChange={(e) => setFreeEnd(e.target.value)}
                className="rounded-lg border border-slate-200 px-2 py-1.5 text-xs tabular-nums"
              />
              <button
                type="button"
                onClick={addFreeWindow}
                className="rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 px-2.5 py-1.5 text-xs font-medium cursor-pointer"
              >
                + Add Slot
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Notes</label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs resize-none"
              placeholder="Verification source or scheduling notes"
            />
          </div>
        </div>
      </Modal>
    </div>
  );
}
