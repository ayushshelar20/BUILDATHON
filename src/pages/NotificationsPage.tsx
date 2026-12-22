import { useState } from 'react';
import { Bell, Copy, CheckCircle2, Send, Pencil, Save, X } from 'lucide-react';
import { api } from '../api/client';
import type { StudentNotification } from '../types';
import { formatRelativeTime } from '../utils/format';

interface NotificationsPageProps {
  notifications: StudentNotification[];
  searchQuery: string;
  onRefresh: () => Promise<void>;
  onToast: (type: 'success' | 'error' | 'warning' | 'info', title: string, description?: string) => void;
}

export function NotificationsPage({
  notifications,
  searchQuery,
  onRefresh,
  onToast,
}: NotificationsPageProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState('');
  const [draftMessage, setDraftMessage] = useState('');
  const [filter, setFilter] = useState<'all' | 'draft' | 'sent'>('all');

  const q = searchQuery.trim().toLowerCase();
  const filtered = notifications.filter((n) => {
    if (filter !== 'all' && n.status !== filter) return false;
    if (q) {
      return (
        n.targetClass.toLowerCase().includes(q) ||
        n.subjectName.toLowerCase().includes(q) ||
        n.message.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const startEdit = (n: StudentNotification) => {
    setEditingId(n.id);
    setDraftTitle(n.title);
    setDraftMessage(n.message);
  };

  const saveEdit = async (id: string) => {
    try {
      await api.updateNotification(id, {
        title: draftTitle.trim(),
        message: draftMessage.trim(),
      });
      await onRefresh();
      setEditingId(null);
      onToast('success', 'Notice updated');
    } catch (err) {
      onToast('error', 'Failed to save notice', err instanceof Error ? err.message : undefined);
    }
  };

  const markSent = async (n: StudentNotification) => {
    try {
      await api.updateNotification(n.id, { status: 'sent' });
      await onRefresh();
      onToast('success', 'Notice Marked as Sent', `Announcement for ${n.targetClass} recorded as sent.`);
    } catch (err) {
      onToast('error', 'Update failed', err instanceof Error ? err.message : undefined);
    }
  };

  const copyText = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      onToast('success', 'Copied to clipboard');
    } catch {
      onToast('warning', 'Copy manually', 'Clipboard permission denied.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Student Notifications
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Announcements generated strictly from approved, saved timetable changes — never unapproved suggestions.
          </p>
        </div>

        <div className="inline-flex rounded-lg border border-slate-200 bg-white p-1 text-xs self-start">
          {(
            [
              { key: 'all', label: `All (${notifications.length})` },
              { key: 'draft', label: `Draft (${notifications.filter((n) => n.status === 'draft').length})` },
              { key: 'sent', label: `Sent (${notifications.filter((n) => n.status === 'sent').length})` },
            ] as const
          ).map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setFilter(t.key)}
              className={`rounded-md px-3 py-1 font-medium cursor-pointer ${
                filter === t.key ? 'bg-[#272767] text-white' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="cr-card p-12 text-center">
          <Bell className="h-8 w-8 text-slate-300 mx-auto mb-3" />
          <h2 className="text-sm font-semibold text-slate-900">No student notices yet</h2>
          <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
            When you approve a validated timetable recovery, ClassRescue automatically drafts a concise announcement ready to edit, copy, and send.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((n) => {
            const isEditing = editingId === n.id;
            return (
              <div key={n.id} className="cr-card p-5 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-md bg-[#EEF2FF] text-[#272767] px-2 py-0.5 text-xs font-semibold">
                        {n.targetClass}
                      </span>
                      <span className="text-xs font-medium text-slate-500">{n.subjectName}</span>
                      <span className="text-xs text-slate-300">•</span>
                      <span className="text-xs text-slate-500 tabular-nums">
                        {n.date} ({n.timeRange})
                      </span>
                    </div>
                    {isEditing ? (
                      <input
                        type="text"
                        value={draftTitle}
                        onChange={(e) => setDraftTitle(e.target.value)}
                        className="w-full sm:w-96 rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-semibold text-slate-900"
                      />
                    ) : (
                      <h3 className="text-[15px] font-semibold text-slate-900">{n.title}</h3>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        n.status === 'sent'
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : 'bg-amber-50 text-amber-800 border border-amber-200'
                      }`}
                    >
                      {n.status === 'sent' && <CheckCircle2 className="h-3 w-3" />}
                      {n.status === 'sent' ? 'Sent' : 'Draft'}
                    </span>
                    <span className="text-[11px] text-slate-400">
                      {formatRelativeTime(n.createdAt)}
                    </span>
                  </div>
                </div>

                {isEditing ? (
                  <textarea
                    rows={3}
                    value={draftMessage}
                    onChange={(e) => setDraftMessage(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-800 leading-relaxed"
                  />
                ) : (
                  <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3.5 text-sm text-slate-800 leading-relaxed">
                    {n.message}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                  {isEditing ? (
                    <>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 cursor-pointer"
                      >
                        <X className="h-3.5 w-3.5" />
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() => saveEdit(n.id)}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#272767] hover:bg-[#1E1E54] text-white px-3 py-1.5 text-xs font-semibold cursor-pointer"
                      >
                        <Save className="h-3.5 w-3.5" />
                        Save Notice
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => startEdit(n)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 cursor-pointer"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => copyText(n.message)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 cursor-pointer"
                      >
                        <Copy className="h-3.5 w-3.5" />
                        Copy Notice
                      </button>
                      {n.status !== 'sent' && (
                        <button
                          type="button"
                          onClick={() => markSent(n)}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#0D9488] hover:bg-[#0F766E] text-white px-3 py-1.5 text-xs font-semibold cursor-pointer"
                        >
                          <Send className="h-3.5 w-3.5" />
                          Mark as Sent
                        </button>
                      )}
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
