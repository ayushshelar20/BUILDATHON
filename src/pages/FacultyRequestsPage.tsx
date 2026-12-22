import { useState } from 'react';
import {
  CheckCircle2,
  XCircle,
  Clock,
  Send,
  Megaphone,
  Loader2,
} from 'lucide-react';
import { api } from '../api/client';
import type { StudentRequest } from '../types/workspace';
import { formatRelativeTime } from '../utils/format';

interface FacultyRequestsPageProps {
  requests: StudentRequest[];
  onRefresh: () => Promise<void>;
  onToast: (type: 'success' | 'error' | 'warning' | 'info', title: string, description?: string) => void;
}

export function FacultyRequestsPage({
  requests,
  onRefresh,
  onToast,
}: FacultyRequestsPageProps) {
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);

  // Send Announcement Form
  const [targetClass, setTargetClass] = useState('SY-A');
  const [subjectName, setSubjectName] = useState('DSA');
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);

  const handleReview = async (id: string, status: 'Approved' | 'Rejected') => {
    setBusyId(id);
    try {
      await api.reviewRequest(id, status, notes[id] || '');
      await onRefresh();
      onToast('success', `Request ${status}`, 'Student can now see your decision.');
    } catch (err) {
      onToast('error', 'Failed to update request', err instanceof Error ? err.message : undefined);
    } finally {
      setBusyId(null);
    }
  };

  const handleSendAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !message.trim()) {
      onToast('warning', 'Enter a title and announcement message');
      return;
    }
    setSending(true);
    try {
      await api.createAnnouncement({
        targetClass,
        subjectName,
        title: title.trim(),
        message: message.trim(),
      });
      await onRefresh();
      setTitle('');
      setMessage('');
      onToast('success', 'Announcement Published', `Sent to ${targetClass} students.`);
    } catch (err) {
      onToast('error', 'Failed to send announcement', err instanceof Error ? err.message : undefined);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="text-xs font-medium text-[#626F86]">
        Workspace <span className="mx-1.5">/</span>
        <span className="text-[#172B4D]">Requests & Notices</span>
      </div>

      <div>
        <h1 className="text-[22px] font-bold tracking-tight text-[#172B4D]">
          Student Requests & Announcements
        </h1>
        <p className="text-[13px] text-[#626F86] mt-0.5">
          Review timetable change requests submitted by students and broadcast official announcements.
        </p>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Student Requests Queue */}
        <section className="xl:col-span-7 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-[15px] font-semibold text-[#172B4D]">
              Student Change Requests ({requests.length})
            </h2>
            <span className="rounded-full bg-[#FFF7D6] border border-[#F5CD47] px-2.5 py-0.5 text-[11px] font-semibold text-[#7F5F01]">
              {requests.filter((r) => r.status === 'Pending').length} Pending
            </span>
          </div>

          {requests.length === 0 ? (
            <div className="jira-card p-10 text-center text-sm text-[#626F86]">
              No student requests right now.
            </div>
          ) : (
            requests.map((r) => (
              <div key={r.id} className="jira-card p-4 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded bg-[#E9F2FF] text-[#1868DB] px-2 py-0.5 text-[11px] font-semibold">
                        {r.className}
                      </span>
                      <span className="text-[13.5px] font-bold text-[#172B4D]">
                        {r.studentName} ({r.rollNo})
                      </span>
                    </div>
                    <div className="text-xs text-[#626F86] mt-0.5">
                      {r.subject} · {r.currentSlot} · {formatRelativeTime(r.createdAt)}
                    </div>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                      r.status === 'Approved'
                        ? 'bg-[#DCFFF1] border-[#BAF3DB] text-[#1F845A]'
                        : r.status === 'Rejected'
                        ? 'bg-[#FFEBE6] border-[#FFBDAD] text-[#CA3521]'
                        : 'bg-[#FFF7D6] border-[#F5CD47] text-[#7F5F01]'
                    }`}
                  >
                    {r.status === 'Approved' ? (
                      <CheckCircle2 className="h-3 w-3" />
                    ) : r.status === 'Rejected' ? (
                      <XCircle className="h-3 w-3" />
                    ) : (
                      <Clock className="h-3 w-3" />
                    )}
                    {r.status}
                  </span>
                </div>

                <div className="rounded-[6px] bg-[#F7F8FA] border border-[#DFE1E6] p-3 text-[12.5px] space-y-1">
                  <div>
                    <strong className="text-[#172B4D]">Requested Change:</strong>{' '}
                    <span className="text-[#1868DB] font-medium">{r.requestedChange}</span>
                  </div>
                  <div className="text-[#44546F]">{r.reason}</div>
                </div>

                {r.status === 'Pending' ? (
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      value={notes[r.id] || ''}
                      onChange={(e) => setNotes((prev) => ({ ...prev, [r.id]: e.target.value }))}
                      placeholder="Optional note to student..."
                      className="flex-1 h-8.5 rounded-[6px] border border-[#DFE1E6] px-3 text-xs"
                    />
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={busyId === r.id}
                        onClick={() => handleReview(r.id, 'Approved')}
                        className="inline-flex items-center gap-1 rounded-[6px] bg-[#22A06B] hover:bg-[#1F845A] text-white px-3 py-1.5 text-xs font-semibold cursor-pointer"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Approve
                      </button>
                      <button
                        type="button"
                        disabled={busyId === r.id}
                        onClick={() => handleReview(r.id, 'Rejected')}
                        className="inline-flex items-center gap-1 rounded-[6px] border border-[#FFBDAD] bg-[#FFEBE6] hover:bg-[#FFD5C8] text-[#CA3521] px-3 py-1.5 text-xs font-semibold cursor-pointer"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        Reject
                      </button>
                    </div>
                  </div>
                ) : (
                  r.facultyNote && (
                    <div className="text-xs text-[#626F86]">
                      <strong>Your note:</strong> {r.facultyNote}
                    </div>
                  )
                )}
              </div>
            ))
          )}
        </section>

        {/* Broadcast Announcement Panel */}
        <section className="xl:col-span-5 jira-card p-5 space-y-4 sticky top-[72px]">
          <div className="flex items-center gap-2">
            <Megaphone className="h-4.5 w-4.5 text-[#1868DB]" />
            <h2 className="text-[15px] font-semibold text-[#172B4D]">
              Send Announcement to Students
            </h2>
          </div>
          <p className="text-xs text-[#626F86]">
            Published notices appear immediately in the Student Portal Announcements feed.
          </p>
          <form onSubmit={handleSendAnnouncement} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Target Batch</label>
                <select
                  value={targetClass}
                  onChange={(e) => setTargetClass(e.target.value)}
                  className="w-full h-9 rounded-[6px] border border-[#DFE1E6] bg-white px-2.5 text-[13px]"
                >
                  <option value="SY-A">SY-A</option>
                  <option value="SY-B">SY-B</option>
                  <option value="All Classes (SY-A, SY-B)">All Classes</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Subject</label>
                <select
                  value={subjectName}
                  onChange={(e) => setSubjectName(e.target.value)}
                  className="w-full h-9 rounded-[6px] border border-[#DFE1E6] bg-white px-2.5 text-[13px]"
                >
                  <option value="DSA">DSA</option>
                  <option value="DBMS Lab">DBMS Lab</option>
                  <option value="Maths">Maths</option>
                  <option value="General">General</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Announcement Title</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. SY-B DSA Room Update"
                className="w-full h-9 rounded-[6px] border border-[#DFE1E6] px-3 text-[13px]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Message</label>
              <textarea
                rows={4}
                required
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Write a clear notice for students..."
                className="w-full rounded-[6px] border border-[#DFE1E6] px-3 py-2 text-[13px] resize-none"
              />
            </div>
            <button
              type="submit"
              disabled={sending}
              className="w-full inline-flex items-center justify-center gap-2 rounded-[6px] bg-[#1868DB] hover:bg-[#0052CC] disabled:opacity-60 text-white py-2 text-[13px] font-semibold cursor-pointer"
            >
              {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              Publish Announcement
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}
