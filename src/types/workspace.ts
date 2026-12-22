export type WorkspacePageKey =
  | 'dashboard'
  | 'messages'
  | 'schedule'
  | 'attendance'
  | 'reports'
  | 'settings';

export type MessageCategory =
  | 'Cancellation'
  | 'Rescheduling'
  | 'Assignment'
  | 'Announcement'
  | 'Attendance'
  | 'Other';

export type MessagePriority = 'High' | 'Medium' | 'Low';
export type MessageStatus = 'Pending' | 'In Review' | 'Resolved';

export interface MessageEntities {
  subject: string | null;
  faculty: string | null;
  date: string | null;
  time: string | null;
  classroom: string | null;
}

export interface ClassMessage {
  id: string;
  sender: string;
  senderRole: string;
  channel: 'WhatsApp Group' | 'Department Email' | 'LMS Notice' | 'Faculty Portal';
  rawText: string;
  timestamp: string; // ISO string
  category: MessageCategory;
  priority: MessagePriority;
  status: MessageStatus;
  confidence: number; // 0-100
  entities: MessageEntities;
  requiredAction: string;
  aiSummary: string;
  affectedClass?: string;
}

export interface AiInsight {
  id: string;
  title: string;
  description: string;
  category: MessageCategory;
  priority: MessagePriority;
  timestamp: string;
  relatedMessageId?: string;
  targetPage: WorkspacePageKey;
  actionLabel: string;
}

export type AttendanceStatus = 'Present' | 'Absent' | 'Late' | 'Excused';

export interface AttendanceRecord {
  id: string;
  studentName: string;
  rollNo: string;
  className: string;
  subject: string;
  date: string;
  slot: string;
  attendedClasses: number;
  totalClasses: number;
  status: AttendanceStatus;
}

export interface ActivityEvent {
  id: string;
  time: string;
  title: string;
  detail: string;
  tone: 'blue' | 'green' | 'amber' | 'neutral';
}
