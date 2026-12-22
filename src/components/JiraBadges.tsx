import type { LectureStatus } from '../types';
import type {
  MessageCategory,
  MessagePriority,
  MessageStatus,
  AttendanceStatus,
} from '../types/workspace';

export function CategoryBadge({ category }: { category: MessageCategory }) {
  const styles: Record<MessageCategory, string> = {
    Cancellation: 'bg-[#FFEBE6] text-[#CA3521] border-[#FFBDAD]',
    Rescheduling: 'bg-[#E9F2FF] text-[#1868DB] border-[#CCE0FF]',
    Assignment: 'bg-[#F3F0FF] text-[#5E4DB2] border-[#DFD8FD]',
    Announcement: 'bg-[#F1F2F4] text-[#44546F] border-[#DFE1E6]',
    Attendance: 'bg-[#FFF7D6] text-[#7F5F01] border-[#F5CD47]/70',
    Other: 'bg-[#F7F8FA] text-[#626F86] border-[#DFE1E6]',
  };
  return (
    <span
      className={`inline-flex items-center rounded-[4px] border px-2 py-0.5 text-[11px] font-semibold tracking-tight whitespace-nowrap ${styles[category]}`}
    >
      {category}
    </span>
  );
}

export function PriorityBadge({ priority }: { priority: MessagePriority }) {
  const styles: Record<MessagePriority, { wrap: string; dot: string }> = {
    High: {
      wrap: 'bg-[#FFEBE6] text-[#CA3521] border-[#FFBDAD]',
      dot: 'bg-[#CA3521]',
    },
    Medium: {
      wrap: 'bg-[#FFF7D6] text-[#7F5F01] border-[#F5CD47]/70',
      dot: 'bg-[#E2B203]',
    },
    Low: {
      wrap: 'bg-[#DCFFF1] text-[#1F845A] border-[#BAF3DB]',
      dot: 'bg-[#22A06B]',
    },
  };
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap ${styles[priority].wrap}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${styles[priority].dot}`} />
      {priority}
    </span>
  );
}

export function MessageStatusBadge({ status }: { status: MessageStatus }) {
  const styles: Record<MessageStatus, string> = {
    Pending: 'bg-[#FFF7D6] text-[#7F5F01] border-[#F5CD47]/70',
    'In Review': 'bg-[#E9F2FF] text-[#1868DB] border-[#CCE0FF]',
    Resolved: 'bg-[#DCFFF1] text-[#1F845A] border-[#BAF3DB]',
  };
  return (
    <span
      className={`inline-flex items-center rounded-[4px] border px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap ${styles[status]}`}
    >
      {status}
    </span>
  );
}

export function TimetableStatusPill({
  status,
  isAffected,
}: {
  status: LectureStatus;
  isAffected?: boolean;
}) {
  if (isAffected || status === 'affected') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FFEBE6] border border-[#FFBDAD] px-2.5 py-0.5 text-xs font-semibold text-[#CA3521] whitespace-nowrap">
        <span className="h-2 w-2 rounded-full bg-[#CA3521]" />
        Affected
      </span>
    );
  }
  if (status === 'rescheduled') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E9F2FF] border border-[#CCE0FF] px-2.5 py-0.5 text-xs font-semibold text-[#1868DB] whitespace-nowrap">
        <span className="h-2 w-2 rounded-full bg-[#1868DB]" />
        Rescheduled
      </span>
    );
  }
  if (status === 'completed') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-[#DCFFF1] border border-[#BAF3DB] px-2.5 py-0.5 text-xs font-semibold text-[#1F845A] whitespace-nowrap">
        <span className="h-2 w-2 rounded-full bg-[#22A06B]" />
        Completed
      </span>
    );
  }
  // Normal scheduled: match screenshot "On Time" green pill
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-[#DCFFF1] border border-[#BAF3DB] px-2.5 py-0.5 text-xs font-semibold text-[#1F845A] whitespace-nowrap">
      <span className="h-2 w-2 rounded-full bg-[#22A06B]" />
      On Time
    </span>
  );
}

export function AttendanceStatusBadge({ status }: { status: AttendanceStatus }) {
  const styles: Record<AttendanceStatus, string> = {
    Present: 'bg-[#DCFFF1] text-[#1F845A] border-[#BAF3DB]',
    Absent: 'bg-[#FFEBE6] text-[#CA3521] border-[#FFBDAD]',
    Late: 'bg-[#FFF7D6] text-[#7F5F01] border-[#F5CD47]/70',
    Excused: 'bg-[#E9F2FF] text-[#1868DB] border-[#CCE0FF]',
  };
  return (
    <span
      className={`inline-flex items-center rounded-[4px] border px-2 py-0.5 text-[11px] font-semibold ${styles[status]}`}
    >
      {status}
    </span>
  );
}

export type { MessageCategory, MessagePriority, MessageStatus };
