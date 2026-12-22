import { useMemo, useState } from 'react';
import {
  Search,
  Sparkles,
  Plus,
  RotateCcw,
  ArrowUpDown,
  BookOpen,
  User,
  Calendar,
  Clock,
  MapPin,
  AlertCircle,
  CheckCircle2,
  Copy,
  ArrowRight,
  X,
  Inbox,
} from 'lucide-react';
import type {
  ClassMessage,
  MessageCategory,
  MessagePriority,
  MessageStatus,
} from '../types/workspace';
import {
  CategoryBadge,
  MessageStatusBadge,
  PriorityBadge,
} from '../components/JiraBadges';
import { Modal } from '../components/Modal';
import { classifyAcademicMessage } from '../utils/messageClassifier';
import { formatRelativeTime } from '../utils/format';

interface MessagesPageProps {
  messages: ClassMessage[];
  globalSearch: string;
  selectedMessageId: string | null;
  onSelectMessage: (id: string | null) => void;
  onAddMessage: (msg: ClassMessage) => void;
  onUpdateStatus: (id: string, status: MessageStatus) => void;
  onSendToScheduleRecovery: (rawMessage: string) => void;
  onToast: (type: 'success' | 'error' | 'warning' | 'info', title: string, description?: string) => void;
}

const CATEGORIES: MessageCategory[] = [
  'Cancellation',
  'Rescheduling',
  'Assignment',
  'Announcement',
  'Attendance',
  'Other',
];

const PRIORITY_RANK: Record<MessagePriority, number> = { High: 3, Medium: 2, Low: 1 };

export function MessagesPage({
  messages,
  globalSearch,
  selectedMessageId,
  onSelectMessage,
  onAddMessage,
  onUpdateStatus,
  onSendToScheduleRecovery,
  onToast,
}: MessagesPageProps) {
  const [localSearch, setLocalSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [sortBy, setSortBy] = useState<'timestamp' | 'priority' | 'sender'>('timestamp');
  const [sortAsc, setSortAsc] = useState(false);

  // Classify New Message Modal
  const [composeOpen, setComposeOpen] = useState(false);
  const [draftSender, setDraftSender] = useState('Prof. Patil');
  const [draftChannel, setDraftChannel] = useState<ClassMessage['channel']>('WhatsApp Group');
  const [draftText, setDraftText] = useState('');
  const [previewResult, setPreviewResult] = useState<ClassMessage | null>(null);
  const [classifying, setClassifying] = useState(false);

  const selectedMessage = useMemo(
    () => messages.find((m) => m.id === selectedMessageId) || messages[0] || null,
    [messages, selectedMessageId]
  );

  const filtered = useMemo(() => {
    const q = (localSearch || globalSearch).trim().toLowerCase();
    const list = messages.filter((m) => {
      if (categoryFilter && m.category !== categoryFilter) return false;
      if (priorityFilter && m.priority !== priorityFilter) return false;
      if (statusFilter && m.status !== statusFilter) return false;
      if (dateFilter === 'today') {
        const diffHours = (Date.now() - new Date(m.timestamp).getTime()) / 3600000;
        if (diffHours > 24) return false;
      } else if (dateFilter === 'earlier') {
        const diffHours = (Date.now() - new Date(m.timestamp).getTime()) / 3600000;
        if (diffHours <= 24) return false;
      }
      if (q) {
        const hay = `${m.sender} ${m.rawText} ${m.category} ${m.entities.subject || ''} ${m.entities.classroom || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const sorted = [...list].sort((a, b) => {
      if (sortBy === 'priority') return PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
      if (sortBy === 'sender') return a.sender.localeCompare(b.sender);
      return new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime();
    });
    return sortAsc ? sorted : sorted.reverse();
  }, [messages, localSearch, globalSearch, categoryFilter, priorityFilter, statusFilter, dateFilter, sortBy, sortAsc]);

  const hasFilters = Boolean(localSearch || categoryFilter || priorityFilter || statusFilter || dateFilter);

  const resetFilters = () => {
    setLocalSearch('');
    setCategoryFilter('');
    setPriorityFilter('');
    setStatusFilter('');
    setDateFilter('');
  };

  const toggleSort = (col: typeof sortBy) => {
    if (sortBy === col) setSortAsc((v) => !v);
    else {
      setSortBy(col);
      setSortAsc(false);
    }
  };

  const handleClassifyPreview = () => {
    if (!draftText.trim()) {
      onToast('warning', 'Enter a message to classify');
      return;
    }
    setClassifying(true);
    setTimeout(() => {
      setPreviewResult(classifyAcademicMessage(draftText, draftSender, draftChannel));
      setClassifying(false);
    }, 280);
  };

  const handleSaveClassified = () => {
    if (!previewResult) return;
    onAddMessage(previewResult);
    onSelectMessage(previewResult.id);
    setComposeOpen(false);
    setDraftText('');
    setPreviewResult(null);
    onToast('success', 'Message Classified & Added', `Detected as ${previewResult.category} (${previewResult.priority} urgency).`);
  };

  const copySummary = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      onToast('success', 'Summary copied to clipboard');
    } catch {
      onToast('warning', 'Unable to copy automatically');
    }
  };

  return (
    <div className="space-y-4">
      {/* Breadcrumb + Header */}
      <div className="text-xs font-medium text-[#626F86]">
        Workspace <span className="mx-1.5">/</span>
        <span className="text-[#172B4D]">Messages</span>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-[22px] font-bold tracking-tight text-[#172B4D]">
            Messages & AI Classification
          </h1>
          <p className="text-[13px] text-[#626F86] mt-0.5">
            Triage university communications with automatic category, entity, urgency, and action extraction.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setPreviewResult(null);
            setComposeOpen(true);
          }}
          className="inline-flex items-center gap-1.5 rounded-[6px] bg-[#1868DB] hover:bg-[#0052CC] text-white px-3.5 py-2 text-[13px] font-medium self-start sm:self-auto cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          Classify New Message
        </button>
      </div>

      {/* Filters Toolbar */}
      <div className="jira-card p-3 flex flex-wrap items-center gap-2.5">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#626F86]" />
          <input
            type="search"
            value={localSearch}
            onChange={(e) => setLocalSearch(e.target.value)}
            placeholder="Filter messages by sender, keyword, or subject..."
            className="w-full h-8 rounded-[6px] border border-[#DFE1E6] bg-[#F7F8FA] pl-8.5 pr-3 text-[12.5px] text-[#172B4D] placeholder:text-[#626F86] focus:bg-white focus:border-[#1868DB] focus:outline-none"
          />
        </div>

        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="h-8 rounded-[6px] border border-[#DFE1E6] bg-white px-2.5 text-[12px] font-medium text-[#172B4D]"
          aria-label="Filter by category"
        >
          <option value="">All Categories</option>
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>

        <select
          value={priorityFilter}
          onChange={(e) => setPriorityFilter(e.target.value)}
          className="h-8 rounded-[6px] border border-[#DFE1E6] bg-white px-2.5 text-[12px] font-medium text-[#172B4D]"
          aria-label="Filter by priority"
        >
          <option value="">All Priorities</option>
          <option value="High">High</option>
          <option value="Medium">Medium</option>
          <option value="Low">Low</option>
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="h-8 rounded-[6px] border border-[#DFE1E6] bg-white px-2.5 text-[12px] font-medium text-[#172B4D]"
          aria-label="Filter by status"
        >
          <option value="">All Statuses</option>
          <option value="Pending">Pending</option>
          <option value="In Review">In Review</option>
          <option value="Resolved">Resolved</option>
        </select>

        <select
          value={dateFilter}
          onChange={(e) => setDateFilter(e.target.value)}
          className="h-8 rounded-[6px] border border-[#DFE1E6] bg-white px-2.5 text-[12px] font-medium text-[#172B4D]"
          aria-label="Filter by date"
        >
          <option value="">Any Date</option>
          <option value="today">Last 24 Hours</option>
          <option value="earlier">Earlier</option>
        </select>

        {hasFilters && (
          <button
            type="button"
            onClick={resetFilters}
            className="inline-flex items-center gap-1 text-[12px] font-medium text-[#626F86] hover:text-[#172B4D] px-2 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </button>
        )}
      </div>

      {/* Split Workspace: Table + Structured AI Detail Panel */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Table */}
        <div className="xl:col-span-7 jira-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#F7F8FA] border-b border-[#DFE1E6] text-[11px] font-semibold uppercase tracking-wider text-[#626F86]">
                  <th className="py-2.5 px-4">
                    <button
                      type="button"
                      onClick={() => toggleSort('sender')}
                      className="inline-flex items-center gap-1 hover:text-[#172B4D] cursor-pointer"
                    >
                      Sender
                      <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="py-2.5 px-3">Message Preview</th>
                  <th className="py-2.5 px-3 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => toggleSort('timestamp')}
                      className="inline-flex items-center gap-1 hover:text-[#172B4D] cursor-pointer"
                    >
                      Time
                      <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="py-2.5 px-3">Category</th>
                  <th className="py-2.5 px-3">
                    <button
                      type="button"
                      onClick={() => toggleSort('priority')}
                      className="inline-flex items-center gap-1 hover:text-[#172B4D] cursor-pointer"
                    >
                      Status
                      <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DFE1E6] text-[13px]">
                {filtered.map((msg) => {
                  const isActive = selectedMessage?.id === msg.id;
                  return (
                    <tr
                      key={msg.id}
                      onClick={() => onSelectMessage(msg.id)}
                      className={`cursor-pointer transition-colors ${
                        isActive
                          ? 'bg-[#E9F2FF]/70 border-l-[3px] border-l-[#1868DB]'
                          : 'hover:bg-[#F7F8FA] border-l-[3px] border-l-transparent'
                      }`}
                    >
                      <td className="py-3 px-4 whitespace-nowrap align-top">
                        <div className="font-semibold text-[#172B4D]">{msg.sender}</div>
                        <div className="text-[11px] text-[#626F86]">{msg.channel}</div>
                      </td>
                      <td className="py-3 px-3 align-top">
                        <p className="text-[12.5px] text-[#172B4D] line-clamp-2 leading-snug">
                          {msg.rawText}
                        </p>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap align-top text-[11.5px] text-[#626F86] tabular-nums">
                        {formatRelativeTime(msg.timestamp)}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap align-top">
                        <div className="flex flex-col items-start gap-1">
                          <CategoryBadge category={msg.category} />
                          <PriorityBadge priority={msg.priority} />
                        </div>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap align-top">
                        <MessageStatusBadge status={msg.status} />
                      </td>
                    </tr>
                  );
                })}
                {filtered.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-14 text-center">
                      <Inbox className="h-8 w-8 text-[#C1C7D0] mx-auto mb-2" />
                      <div className="text-sm font-semibold text-[#172B4D]">No messages found</div>
                      <p className="text-xs text-[#626F86] mt-0.5">
                        Try clearing your filters or classify a new message.
                      </p>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Message Detail & Structured AI Classification Panel */}
        <div className="xl:col-span-5 jira-card sticky top-[72px] overflow-hidden">
          {!selectedMessage ? (
            <div className="p-10 text-center text-sm text-[#626F86]">
              Select a message to view its AI classification details.
            </div>
          ) : (
            <div>
              {/* Detail Header */}
              <div className="px-5 py-4 border-b border-[#DFE1E6] flex items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2 mb-1">
                    <CategoryBadge category={selectedMessage.category} />
                    <PriorityBadge priority={selectedMessage.priority} />
                    <MessageStatusBadge status={selectedMessage.status} />
                  </div>
                  <h2 className="text-[15px] font-bold text-[#172B4D]">{selectedMessage.sender}</h2>
                  <p className="text-[12px] text-[#626F86]">
                    {selectedMessage.senderRole} · {selectedMessage.channel} ·{' '}
                    {formatRelativeTime(selectedMessage.timestamp)}
                  </p>
                </div>
                {selectedMessageId && (
                  <button
                    type="button"
                    onClick={() => onSelectMessage(null)}
                    className="p-1 rounded text-[#626F86] hover:bg-[#F1F2F4] cursor-pointer"
                    aria-label="Reset selection"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>

              <div className="p-5 space-y-4">
                {/* Original Message */}
                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-[#626F86] mb-1.5">
                    Original Message
                  </div>
                  <div className="rounded-[6px] bg-[#F7F8FA] border border-[#DFE1E6] p-3 text-[13px] text-[#172B4D] leading-relaxed">
                    {selectedMessage.rawText}
                  </div>
                </div>

                {/* AI Summary */}
                <div className="rounded-[6px] bg-[#E9F2FF]/65 border border-[#CCE0FF] p-3.5 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#1868DB]">
                      <Sparkles className="h-3.5 w-3.5" />
                      AI Summary
                    </span>
                    <span className="text-[11px] font-semibold text-[#1868DB] tabular-nums">
                      {selectedMessage.confidence}% confidence
                    </span>
                  </div>
                  <p className="text-[12.5px] text-[#172B4D] leading-relaxed">
                    {selectedMessage.aiSummary}
                  </p>
                </div>

                {/* Extracted Entities Grid */}
                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-[#626F86] mb-2">
                    Extracted Entities
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-[12px]">
                    <div className="rounded-[6px] border border-[#DFE1E6] bg-white p-2.5 flex items-start gap-2">
                      <BookOpen className="h-3.5 w-3.5 text-[#626F86] mt-0.5 shrink-0" />
                      <div>
                        <div className="text-[10.5px] text-[#626F86] font-medium">Subject</div>
                        <div className="font-semibold text-[#172B4D]">
                          {selectedMessage.entities.subject || 'Not specified'}
                        </div>
                      </div>
                    </div>
                    <div className="rounded-[6px] border border-[#DFE1E6] bg-white p-2.5 flex items-start gap-2">
                      <User className="h-3.5 w-3.5 text-[#626F86] mt-0.5 shrink-0" />
                      <div>
                        <div className="text-[10.5px] text-[#626F86] font-medium">Faculty</div>
                        <div className="font-semibold text-[#172B4D]">
                          {selectedMessage.entities.faculty || 'Not specified'}
                        </div>
                      </div>
                    </div>
                    <div className="rounded-[6px] border border-[#DFE1E6] bg-white p-2.5 flex items-start gap-2">
                      <Calendar className="h-3.5 w-3.5 text-[#626F86] mt-0.5 shrink-0" />
                      <div>
                        <div className="text-[10.5px] text-[#626F86] font-medium">Date</div>
                        <div className="font-semibold text-[#172B4D]">
                          {selectedMessage.entities.date || 'Not specified'}
                        </div>
                      </div>
                    </div>
                    <div className="rounded-[6px] border border-[#DFE1E6] bg-white p-2.5 flex items-start gap-2">
                      <Clock className="h-3.5 w-3.5 text-[#626F86] mt-0.5 shrink-0" />
                      <div>
                        <div className="text-[10.5px] text-[#626F86] font-medium">Time</div>
                        <div className="font-semibold text-[#172B4D] tabular-nums">
                          {selectedMessage.entities.time || 'Not specified'}
                        </div>
                      </div>
                    </div>
                    <div className="col-span-2 rounded-[6px] border border-[#DFE1E6] bg-white p-2.5 flex items-start gap-2">
                      <MapPin className="h-3.5 w-3.5 text-[#626F86] mt-0.5 shrink-0" />
                      <div>
                        <div className="text-[10.5px] text-[#626F86] font-medium">Classroom / Lab</div>
                        <div className="font-semibold text-[#172B4D]">
                          {selectedMessage.entities.classroom || 'Not specified'}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Required Action */}
                <div className="rounded-[6px] border border-[#F5CD47]/70 bg-[#FFF7D6]/60 p-3 flex items-start gap-2.5">
                  <AlertCircle className="h-4 w-4 text-[#7F5F01] shrink-0 mt-0.5" />
                  <div className="text-[12px]">
                    <div className="font-semibold text-[#7F5F01]">Required Action</div>
                    <p className="text-[#172B4D] mt-0.5 leading-relaxed">
                      {selectedMessage.requiredAction}
                    </p>
                  </div>
                </div>

                {/* Actions */}
                <div className="pt-2 border-t border-[#DFE1E6] flex flex-wrap items-center gap-2">
                  {(selectedMessage.category === 'Cancellation' ||
                    selectedMessage.category === 'Rescheduling') && (
                    <button
                      type="button"
                      onClick={() => onSendToScheduleRecovery(selectedMessage.rawText)}
                      className="inline-flex items-center gap-1.5 rounded-[6px] bg-[#1868DB] hover:bg-[#0052CC] text-white px-3 py-1.5 text-[12px] font-semibold cursor-pointer"
                    >
                      Open in Schedule Recovery
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  )}
                  {selectedMessage.status !== 'Resolved' && (
                    <button
                      type="button"
                      onClick={() => onUpdateStatus(selectedMessage.id, 'Resolved')}
                      className="inline-flex items-center gap-1.5 rounded-[6px] bg-[#22A06B] hover:bg-[#1F845A] text-white px-3 py-1.5 text-[12px] font-semibold cursor-pointer"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Mark Resolved
                    </button>
                  )}
                  {selectedMessage.status === 'Pending' && (
                    <button
                      type="button"
                      onClick={() => onUpdateStatus(selectedMessage.id, 'In Review')}
                      className="rounded-[6px] border border-[#DFE1E6] bg-white hover:bg-[#F1F2F4] px-3 py-1.5 text-[12px] font-medium text-[#172B4D] cursor-pointer"
                    >
                      Move to In Review
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => copySummary(selectedMessage.aiSummary)}
                    className="inline-flex items-center gap-1 rounded-[6px] border border-[#DFE1E6] bg-white hover:bg-[#F1F2F4] px-2.5 py-1.5 text-[12px] font-medium text-[#44546F] ml-auto cursor-pointer"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    Copy Summary
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Classify New Message Modal */}
      <Modal
        open={composeOpen}
        onClose={() => setComposeOpen(false)}
        title="AI Message Classifier"
        subtitle="Paste any faculty WhatsApp, email, or LMS message to extract structured metadata."
        maxWidth="max-w-xl"
        footer={
          <>
            <button
              type="button"
              onClick={() => setComposeOpen(false)}
              className="rounded-[6px] border border-[#DFE1E6] bg-white px-3.5 py-1.5 text-xs font-medium text-[#172B4D] cursor-pointer"
            >
              Cancel
            </button>
            {!previewResult ? (
              <button
                type="button"
                onClick={handleClassifyPreview}
                disabled={classifying || !draftText.trim()}
                className="inline-flex items-center gap-1.5 rounded-[6px] bg-[#1868DB] hover:bg-[#0052CC] disabled:opacity-50 text-white px-4 py-1.5 text-xs font-semibold cursor-pointer"
              >
                <Sparkles className="h-3.5 w-3.5" />
                {classifying ? 'Classifying...' : 'Analyze Message'}
              </button>
            ) : (
              <button
                type="button"
                onClick={handleSaveClassified}
                className="rounded-[6px] bg-[#22A06B] hover:bg-[#1F845A] text-white px-4 py-1.5 text-xs font-semibold cursor-pointer"
              >
                Save to Messages Inbox
              </button>
            )}
          </>
        }
      >
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#172B4D] mb-1">Sender</label>
              <input
                type="text"
                value={draftSender}
                onChange={(e) => setDraftSender(e.target.value)}
                className="w-full rounded-[6px] border border-[#DFE1E6] px-3 py-1.5 text-[13px]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#172B4D] mb-1">Channel</label>
              <select
                value={draftChannel}
                onChange={(e) => setDraftChannel(e.target.value as ClassMessage['channel'])}
                className="w-full rounded-[6px] border border-[#DFE1E6] px-2.5 py-1.5 text-[13px] bg-white"
              >
                <option value="WhatsApp Group">WhatsApp Group</option>
                <option value="Department Email">Department Email</option>
                <option value="LMS Notice">LMS Notice</option>
                <option value="Faculty Portal">Faculty Portal</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#172B4D] mb-1">
              Raw Message Text
            </label>
            <textarea
              rows={3}
              value={draftText}
              onChange={(e) => {
                setDraftText(e.target.value);
                setPreviewResult(null);
              }}
              placeholder="e.g. Patil sir is on leave after 11 today. SY-B DSA in Room 302 needs coverage."
              className="w-full rounded-[6px] border border-[#DFE1E6] px-3 py-2 text-[13px] resize-none focus:border-[#1868DB] focus:outline-none"
            />
            <div className="flex flex-wrap gap-1.5 mt-2">
              {[
                'SY-B Maths assignment deadline shifted to Friday 5 PM.',
                'Lab 2 PCs are down today. Shift SY-A DBMS Lab to Lab 1 at 12 PM.',
                'Mandatory attendance check for SY-A tomorrow at 10 AM.',
              ].map((ex) => (
                <button
                  key={ex}
                  type="button"
                  onClick={() => {
                    setDraftText(ex);
                    setPreviewResult(null);
                  }}
                  className="rounded border border-[#DFE1E6] bg-[#F7F8FA] hover:bg-[#EBECF0] px-2 py-1 text-[11px] text-[#44546F] cursor-pointer"
                >
                  Use example
                </button>
              ))}
            </div>
          </div>

          {previewResult && (
            <div className="rounded-[6px] border border-[#CCE0FF] bg-[#E9F2FF]/50 p-3.5 space-y-2.5 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <CategoryBadge category={previewResult.category} />
                <PriorityBadge priority={previewResult.priority} />
                <span className="ml-auto font-semibold text-[#1868DB] tabular-nums">
                  {previewResult.confidence}% match
                </span>
              </div>
              <p className="text-[#172B4D] font-medium">{previewResult.aiSummary}</p>
              <div className="grid grid-cols-2 gap-1.5 text-[11px] text-[#44546F]">
                <span><strong>Subject:</strong> {previewResult.entities.subject || '—'}</span>
                <span><strong>Faculty:</strong> {previewResult.entities.faculty || '—'}</span>
                <span><strong>Date:</strong> {previewResult.entities.date || '—'}</span>
                <span><strong>Time:</strong> {previewResult.entities.time || '—'}</span>
                <span><strong>Room:</strong> {previewResult.entities.classroom || '—'}</span>
              </div>
            </div>
          )}
        </div>
      </Modal>
    </div>
  );
}
