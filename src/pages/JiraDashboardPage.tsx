import { useMemo, useState } from 'react';
import {
  MessageSquareText,
  AlertTriangle,
  Clock,
  CheckCircle2,
  XCircle,
  Sparkles,
  ArrowRight,
  Calendar,
  ArrowUpDown,
  ChevronRight,
  Inbox,
} from 'lucide-react';
import { api } from '../api/client';
import type { AiInsight, ClassMessage, StudentRequest, WorkspacePageKey } from '../types/workspace';
import {
  CategoryBadge,
  MessageStatusBadge,
  PriorityBadge,
} from '../components/JiraBadges';
import { formatDateReadable, formatRelativeTime } from '../utils/format';

interface JiraDashboardPageProps {
  messages: ClassMessage[];
  insights: AiInsight[];
  requests: StudentRequest[];
  activeDate: string;
  classesAffectedCount: number;
  searchQuery: string;
  onNavigate: (page: WorkspacePageKey) => void;
  onOpenMessage: (msg: ClassMessage) => void;
  onRefresh: () => Promise<void>;
  onToast: (type: 'success' | 'error' | 'warning' | 'info', title: string, description?: string) => void;
}

type SortKey = 'timestamp' | 'priority' | 'category';

const PRIORITY_RANK = { High: 3, Medium: 2, Low: 1 };

export function JiraDashboardPage({
  messages,
  insights,
  requests,
  activeDate,
  classesAffectedCount,
  searchQuery,
  onNavigate,
  onOpenMessage,
  onRefresh,
  onToast,
}: JiraDashboardPageProps) {
  const [sortKey, setSortKey] = useState<SortKey>('timestamp');
  const [sortAsc, setSortAsc] = useState(false);
  const [busyReqId, setBusyReqId] = useState<string | null>(null);
  const [reqNotes, setReqNotes] = useState<Record<string, string>>({});

  const handleReviewRequest = async (id: string, status: 'Approved' | 'Rejected') => {
    setBusyReqId(id);
    try {
      await api.reviewRequest(id, status, reqNotes[id] || '');
      await onRefresh();
      onToast(
        'success',
        status === 'Approved' ? 'Request Accepted' : 'Request Rejected',
        'Updated status is now visible in the Student Portal.'
      );
    } catch (err) {
      onToast('error', 'Unable to update request', err instanceof Error ? err.message : undefined);
    } finally {
      setBusyReqId(null);
    }
  };

  const pendingRequests = requests.filter((r) => r.status === 'Pending');
  const pendingCount =
    messages.filter((m) => m.status === 'Pending' || m.status === 'In Review').length +
    pendingRequests.length;
  const resolvedCount = messages.filter((m) => m.status === 'Resolved').length;
  const highPriorityCount = messages.filter((m) => m.priority === 'High' && m.status !== 'Resolved').length;

  const filteredMessages = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = q
      ? messages.filter(
          (m) =>
            m.sender.toLowerCase().includes(q) ||
            m.rawText.toLowerCase().includes(q) ||
            m.category.toLowerCase().includes(q) ||
            (m.entities.subject || '').toLowerCase().includes(q)
        )
      : messages;

    const sorted = [...list].sort((a, b) => {
      if (sortKey === 'priority') {
        return PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
      }
      if (sortKey === 'category') {
        return a.category.localeCompare(b.category);
      }
      return new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime();
    });

    return (sortAsc ? sorted : sorted.reverse()).slice(0, 6);
  }, [messages, searchQuery, sortKey, sortAsc]);

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortAsc((v) => !v);
    } else {
      setSortKey(key);
      setSortAsc(false);
    }
  };

  const stats = [
    {
      label: 'Total Messages',
      value: messages.length,
      icon: MessageSquareText,
      iconWrap: 'bg-[#E9F2FF] text-[#1868DB]',
      context: `${highPriorityCount} high priority active`,
      contextColor: 'text-[#626F86]',
    },
    {
      label: 'Classes Affected',
      value: classesAffectedCount,
      icon: AlertTriangle,
      iconWrap:
        classesAffectedCount > 0
          ? 'bg-[#FFEBE6] text-[#CA3521]'
          : 'bg-[#DCFFF1] text-[#22A06B]',
      context: classesAffectedCount > 0 ? 'Needs schedule recovery' : 'All classes on time',
      contextColor: classesAffectedCount > 0 ? 'text-[#CA3521]' : 'text-[#22A06B]',
    },
    {
      label: 'Pending Actions',
      value: pendingCount,
      icon: Clock,
      iconWrap: 'bg-[#FFF7D6] text-[#7F5F01]',
      context: 'Awaiting coordinator review',
      contextColor: 'text-[#7F5F01]',
    },
    {
      label: 'Resolved Issues',
      value: resolvedCount,
      icon: CheckCircle2,
      iconWrap: 'bg-[#DCFFF1] text-[#22A06B]',
      context: `${Math.round((resolvedCount / Math.max(1, messages.length)) * 100)}% completion rate`,
      contextColor: 'text-[#1F845A]',
    },
  ];

  return (
    <div className="space-y-5">
      {/* Breadcrumb */}
      <div className="text-xs font-medium text-[#626F86]">
        Workspace <span className="mx-1.5">/</span>
        <span className="text-[#172B4D]">Dashboard</span>
      </div>

      {/* Welcome Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-[24px] font-bold tracking-tight text-[#172B4D]">
            Good Afternoon!
          </h1>
          <p className="text-[14px] text-[#626F86] mt-0.5">
            Here’s what’s happening with your classes today.
          </p>
        </div>

        <div className="inline-flex items-center gap-2 rounded-[6px] border border-[#DFE1E6] bg-white px-3 py-1.5 text-[12px] font-medium text-[#44546F] self-start sm:self-auto">
          <Calendar className="h-3.5 w-3.5 text-[#626F86]" />
          <span>{formatDateReadable(activeDate)}</span>
        </div>
      </div>

      {/* Statistics Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {stats.map((card) => {
          const Icon = card.icon;
          return (
            <div key={card.label} className="jira-card jira-card-interactive p-4">
              <div className="flex items-start justify-between gap-2">
                <span className="text-[12px] font-semibold uppercase tracking-wide text-[#626F86]">
                  {card.label}
                </span>
                <div className={`h-8 w-8 rounded-[6px] flex items-center justify-center ${card.iconWrap}`}>
                  <Icon className="h-4 w-4" />
                </div>
              </div>
              <div className="text-[28px] font-bold text-[#172B4D] leading-tight mt-2 tabular-nums">
                {card.value}
              </div>
              <div className={`text-[12px] font-medium mt-1 ${card.contextColor}`}>
                {card.context}
              </div>
            </div>
          );
        })}
      </div>

      {/* Student Change Requests Card (Live from Student Portal) */}
      <section className="jira-card overflow-hidden">
        <div className="px-4 sm:px-5 py-3.5 border-b border-[#DFE1E6] flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <Inbox className="h-4.5 w-4.5 text-[#1868DB]" />
            <div>
              <h2 className="text-[15px] font-semibold text-[#172B4D]">
                Student Change Requests
              </h2>
              <p className="text-[12px] text-[#626F86]">
                Requests submitted by students appear here immediately for Accept / Reject action.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="rounded-full bg-[#FFF7D6] border border-[#F5CD47] px-2.5 py-0.5 text-[11px] font-semibold text-[#7F5F01] tabular-nums">
              {pendingRequests.length} Pending
            </span>
            <button
              type="button"
              onClick={() => onNavigate('requests')}
              className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#1868DB] hover:text-[#0052CC] cursor-pointer"
            >
              Manage all
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {requests.length === 0 ? (
          <div className="px-5 py-8 text-center text-[13px] text-[#626F86]">
            No student timetable change requests yet.
          </div>
        ) : (
          <div className="divide-y divide-[#DFE1E6]">
            {requests.slice(0, 5).map((req) => (
              <div
                key={req.id}
                className={`px-4 sm:px-5 py-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3 ${
                  req.status === 'Pending'
                    ? 'bg-[#FFFDF5] border-l-[3px] border-l-[#E2B203]'
                    : 'bg-white border-l-[3px] border-l-transparent'
                }`}
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded bg-[#E9F2FF] text-[#1868DB] px-2 py-0.5 text-[11px] font-semibold">
                      {req.className}
                    </span>
                    <span className="text-[13px] font-semibold text-[#172B4D]">
                      {req.studentName}
                    </span>
                    <span className="text-[11.5px] text-[#626F86] tabular-nums">
                      ({req.rollNo}) · {req.subject} · {req.currentSlot}
                    </span>
                    <span className="text-[11px] text-[#8590A2]">
                      {formatRelativeTime(req.createdAt)}
                    </span>
                  </div>
                  <div className="text-[12.5px] text-[#172B4D]">
                    <strong className="text-[#1868DB]">Requested:</strong> {req.requestedChange}
                    <span className="mx-2 text-[#C1C7D0]">|</span>
                    <span className="text-[#626F86]">{req.reason}</span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {req.status === 'Pending' ? (
                    <>
                      <input
                        type="text"
                        value={reqNotes[req.id] || ''}
                        onChange={(e) =>
                          setReqNotes((prev) => ({ ...prev, [req.id]: e.target.value }))
                        }
                        placeholder="Optional reply..."
                        className="h-8 w-44 rounded-[6px] border border-[#DFE1E6] bg-white px-2.5 text-[12px] text-[#172B4D] placeholder:text-[#8590A2] focus:border-[#1868DB] focus:outline-none"
                      />
                      <button
                        type="button"
                        disabled={busyReqId === req.id}
                        onClick={() => handleReviewRequest(req.id, 'Approved')}
                        className="inline-flex items-center gap-1 rounded-[6px] bg-[#22A06B] hover:bg-[#1F845A] disabled:opacity-60 text-white px-3 py-1.5 text-[12px] font-semibold cursor-pointer"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Accept
                      </button>
                      <button
                        type="button"
                        disabled={busyReqId === req.id}
                        onClick={() => handleReviewRequest(req.id, 'Rejected')}
                        className="inline-flex items-center gap-1 rounded-[6px] border border-[#FFBDAD] bg-[#FFEBE6] hover:bg-[#FFD5C8] disabled:opacity-60 text-[#CA3521] px-3 py-1.5 text-[12px] font-semibold cursor-pointer"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        Reject
                      </button>
                    </>
                  ) : (
                    <span
                      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                        req.status === 'Approved'
                          ? 'bg-[#DCFFF1] border-[#BAF3DB] text-[#1F845A]'
                          : 'bg-[#FFEBE6] border-[#FFBDAD] text-[#CA3521]'
                      }`}
                    >
                      {req.status === 'Approved' ? (
                        <>
                          <CheckCircle2 className="h-3 w-3" /> Accepted
                        </>
                      ) : (
                        <>
                          <XCircle className="h-3 w-3" /> Rejected
                        </>
                      )}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Main Content Split: Recent Messages + AI Insights */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Recent Messages Table */}
        <section className="xl:col-span-8 jira-card overflow-hidden">
          <div className="px-4 sm:px-5 py-3.5 border-b border-[#DFE1E6] flex items-center justify-between gap-2">
            <div>
              <h2 className="text-[15px] font-semibold text-[#172B4D]">Recent Messages</h2>
              <p className="text-[12px] text-[#626F86]">
                Incoming faculty, lab, and department updates classified automatically.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('messages')}
              className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#1868DB] hover:text-[#0052CC] cursor-pointer shrink-0"
            >
              View all
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#F7F8FA] border-b border-[#DFE1E6] text-[11px] font-semibold uppercase tracking-wider text-[#626F86]">
                  <th className="py-2.5 px-4">Sender</th>
                  <th className="py-2.5 px-3">Message</th>
                  <th className="py-2.5 px-3 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => toggleSort('timestamp')}
                      className="inline-flex items-center gap-1 hover:text-[#172B4D] cursor-pointer"
                    >
                      Date & Time
                      <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="py-2.5 px-3 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => toggleSort('category')}
                      className="inline-flex items-center gap-1 hover:text-[#172B4D] cursor-pointer"
                    >
                      Category
                      <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="py-2.5 px-3 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => toggleSort('priority')}
                      className="inline-flex items-center gap-1 hover:text-[#172B4D] cursor-pointer"
                    >
                      Priority
                      <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DFE1E6] text-[13px]">
                {filteredMessages.map((msg) => (
                  <tr
                    key={msg.id}
                    onClick={() => onOpenMessage(msg)}
                    className={`cursor-pointer transition-colors hover:bg-[#F7F8FA] ${
                      msg.priority === 'High' && msg.status === 'Pending'
                        ? 'border-l-[3px] border-l-[#CA3521]'
                        : 'border-l-[3px] border-l-transparent'
                    }`}
                  >
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="font-semibold text-[#172B4D]">{msg.sender}</div>
                      <div className="text-[11px] text-[#626F86]">{msg.channel}</div>
                    </td>
                    <td className="py-3 px-3 max-w-[260px]">
                      <p className="text-[#172B4D] line-clamp-2 leading-snug text-[12.5px]">
                        {msg.aiSummary}
                      </p>
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap text-[12px] text-[#626F86] tabular-nums">
                      <div>{formatRelativeTime(msg.timestamp)}</div>
                      <div className="text-[11px] text-[#8590A2]">
                        {new Date(msg.timestamp).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </div>
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <CategoryBadge category={msg.category} />
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <PriorityBadge priority={msg.priority} />
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <MessageStatusBadge status={msg.status} />
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onOpenMessage(msg);
                        }}
                        className="inline-flex items-center gap-1 rounded-[5px] border border-[#DFE1E6] bg-white hover:bg-[#F1F2F4] px-2.5 py-1 text-[12px] font-medium text-[#172B4D] cursor-pointer"
                      >
                        Inspect
                      </button>
                    </td>
                  </tr>
                ))}
                {filteredMessages.length === 0 && (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-sm text-[#626F86]">
                      No messages match “{searchQuery}”.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* AI Insights Panel */}
        <section className="xl:col-span-4 jira-card overflow-hidden">
          <div className="px-4 py-3.5 border-b border-[#DFE1E6] flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-[#1868DB]" />
              <h2 className="text-[15px] font-semibold text-[#172B4D]">AI Insights</h2>
            </div>
            <span className="rounded-full bg-[#E9F2FF] border border-[#CCE0FF] px-2 py-0.5 text-[11px] font-semibold text-[#1868DB]">
              Live Summary
            </span>
          </div>

          <div className="divide-y divide-[#DFE1E6]">
            {insights.map((ins) => (
              <div key={ins.id} className="p-4 hover:bg-[#F7F8FA] transition-colors">
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <CategoryBadge category={ins.category} />
                  <span className="text-[11px] text-[#8590A2]">{ins.timestamp}</span>
                </div>
                <h3 className="text-[13.5px] font-semibold text-[#172B4D] leading-snug">
                  {ins.title}
                </h3>
                <p className="text-[12px] text-[#626F86] mt-1 leading-relaxed">
                  {ins.description}
                </p>
                <div className="mt-2.5 flex items-center justify-between">
                  <PriorityBadge priority={ins.priority} />
                  <button
                    type="button"
                    onClick={() => {
                      if (ins.relatedMessageId && ins.targetPage === 'messages') {
                        const found = messages.find((m) => m.id === ins.relatedMessageId);
                        if (found) {
                          onOpenMessage(found);
                          return;
                        }
                      }
                      onNavigate(ins.targetPage);
                    }}
                    className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#1868DB] hover:underline cursor-pointer"
                  >
                    {ins.actionLabel}
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
