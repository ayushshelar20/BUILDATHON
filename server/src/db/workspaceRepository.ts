import crypto from 'node:crypto';
import { getDb } from './index.js';

export interface WorkspaceMessageRow {
  id: string;
  sender: string;
  senderRole: string;
  channel: string;
  rawText: string;
  timestamp: string;
  category: string;
  priority: string;
  status: string;
  confidence: number;
  entities: {
    subject: string | null;
    faculty: string | null;
    date: string | null;
    time: string | null;
    classroom: string | null;
  };
  requiredAction: string;
  aiSummary: string;
  affectedClass?: string;
}

export interface AttendanceRow {
  id: string;
  studentName: string;
  rollNo: string;
  className: string;
  subject: string;
  date: string;
  slot: string;
  attendedClasses: number;
  totalClasses: number;
  status: string;
}

function mapMessage(r: Record<string, unknown>): WorkspaceMessageRow {
  let entities = { subject: null, faculty: null, date: null, time: null, classroom: null };
  try {
    entities = JSON.parse(String(r.entities || '{}'));
  } catch {
    // keep fallback
  }
  return {
    id: String(r.id),
    sender: String(r.sender),
    senderRole: String(r.sender_role || ''),
    channel: String(r.channel || 'WhatsApp Group'),
    rawText: String(r.raw_text),
    timestamp: String(r.timestamp),
    category: String(r.category),
    priority: String(r.priority),
    status: String(r.status),
    confidence: Number(r.confidence || 90),
    entities,
    requiredAction: String(r.required_action || ''),
    aiSummary: String(r.ai_summary || ''),
    affectedClass: r.affected_class ? String(r.affected_class) : undefined,
  };
}

export function listMessages(): WorkspaceMessageRow[] {
  const rows = getDb()
    .prepare('SELECT * FROM messages ORDER BY timestamp DESC')
    .all() as Record<string, unknown>[];
  return rows.map(mapMessage);
}

export function createMessage(input: Omit<WorkspaceMessageRow, 'id'> & { id?: string }): WorkspaceMessageRow {
  const id = input.id || `msg-${crypto.randomBytes(4).toString('hex')}`;
  getDb()
    .prepare(
      `INSERT INTO messages (
        id, sender, sender_role, channel, raw_text, timestamp,
        category, priority, status, confidence, entities,
        required_action, ai_summary, affected_class
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      id,
      input.sender,
      input.senderRole,
      input.channel,
      input.rawText,
      input.timestamp || new Date().toISOString(),
      input.category,
      input.priority,
      input.status || 'Pending',
      input.confidence,
      JSON.stringify(input.entities),
      input.requiredAction,
      input.aiSummary,
      input.affectedClass || null
    );
  const row = getDb().prepare('SELECT * FROM messages WHERE id = ?').get(id) as Record<string, unknown>;
  return mapMessage(row);
}

export function updateMessageStatus(id: string, status: string): WorkspaceMessageRow | null {
  const info = getDb().prepare('UPDATE messages SET status = ? WHERE id = ?').run(status, id);
  if (info.changes === 0) return null;
  const row = getDb().prepare('SELECT * FROM messages WHERE id = ?').get(id) as Record<string, unknown>;
  return mapMessage(row);
}

export function listAttendance(): AttendanceRow[] {
  const rows = getDb()
    .prepare('SELECT * FROM attendance ORDER BY roll_no ASC')
    .all() as Record<string, unknown>[];
  return rows.map((r) => ({
    id: String(r.id),
    studentName: String(r.student_name),
    rollNo: String(r.roll_no),
    className: String(r.class_name),
    subject: String(r.subject),
    date: String(r.date),
    slot: String(r.slot),
    attendedClasses: Number(r.attended_classes),
    totalClasses: Number(r.total_classes),
    status: String(r.status),
  }));
}

export function updateAttendanceStatus(id: string, status: string): AttendanceRow | null {
  const info = getDb().prepare('UPDATE attendance SET status = ? WHERE id = ?').run(status, id);
  if (info.changes === 0) return null;
  const r = getDb().prepare('SELECT * FROM attendance WHERE id = ?').get(id) as Record<string, unknown>;
  return {
    id: String(r.id),
    studentName: String(r.student_name),
    rollNo: String(r.roll_no),
    className: String(r.class_name),
    subject: String(r.subject),
    date: String(r.date),
    slot: String(r.slot),
    attendedClasses: Number(r.attended_classes),
    totalClasses: Number(r.total_classes),
    status: String(r.status),
  };
}
