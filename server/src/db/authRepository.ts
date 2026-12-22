import crypto from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import { getDb } from './index.js';

export type UserRole = 'faculty' | 'student';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  department: string;
  className: string | null;
  rollNo: string | null;
  avatarInitials: string;
}

export interface StudentRequestRow {
  id: string;
  studentId: string;
  studentName: string;
  rollNo: string;
  className: string;
  subject: string;
  currentSlot: string;
  requestedChange: string;
  reason: string;
  status: 'Pending' | 'Approved' | 'Rejected';
  facultyNote: string;
  createdAt: string;
  reviewedBy: string | null;
  reviewedAt: string | null;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, originalHex] = stored.split(':');
  if (!salt || !originalHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const original = Buffer.from(originalHex, 'hex');
  if (derived.length !== original.length) return false;
  return crypto.timingSafeEqual(derived, original);
}

function initialsOf(name: string): string {
  const cleaned = name.replace(/^(Dr\.|Prof\.)\s+/i, '').trim();
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return cleaned.slice(0, 2).toUpperCase() || 'CR';
}

function mapUser(r: Record<string, unknown>): AuthUser {
  const name = String(r.name);
  return {
    id: String(r.id),
    name,
    email: String(r.email),
    role: String(r.role) as UserRole,
    department: String(r.department || 'Computer Engineering'),
    className: r.class_name ? String(r.class_name) : null,
    rollNo: r.roll_no ? String(r.roll_no) : null,
    avatarInitials: initialsOf(name),
  };
}

function mapRequest(r: Record<string, unknown>): StudentRequestRow {
  return {
    id: String(r.id),
    studentId: String(r.student_id),
    studentName: String(r.student_name),
    rollNo: String(r.roll_no || ''),
    className: String(r.class_name),
    subject: String(r.subject),
    currentSlot: String(r.current_slot),
    requestedChange: String(r.requested_change),
    reason: String(r.reason),
    status: String(r.status) as StudentRequestRow['status'],
    facultyNote: String(r.faculty_note || ''),
    createdAt: String(r.created_at),
    reviewedBy: r.reviewed_by ? String(r.reviewed_by) : null,
    reviewedAt: r.reviewed_at ? String(r.reviewed_at) : null,
  };
}

export function seedAuthAndRequestsIfEmpty(db: DatabaseSync): void {
  const userCount = db.prepare('SELECT COUNT(*) AS count FROM users').get() as { count: number };
  if (userCount.count === 0) {
    const now = new Date().toISOString();
    const insUser = db.prepare(`
      INSERT INTO users (id, name, email, password_hash, role, department, class_name, roll_no, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insUser.run(
      'usr-fac-kulkarni',
      'Dr. A. Kulkarni',
      'kulkarni@classrescue.edu',
      hashPassword('faculty123'),
      'faculty',
      'Computer Engineering',
      null,
      null,
      now
    );
    insUser.run(
      'usr-fac-patil',
      'Prof. Patil',
      'patil@classrescue.edu',
      hashPassword('faculty123'),
      'faculty',
      'Computer Engineering',
      null,
      null,
      now
    );
    insUser.run(
      'usr-stu-aarav',
      'Aarav Sharma',
      'aarav@student.classrescue.edu',
      hashPassword('student123'),
      'student',
      'Computer Engineering',
      'SY-A',
      'SYA-01',
      now
    );
    insUser.run(
      'usr-stu-meera',
      'Meera Iyer',
      'meera@student.classrescue.edu',
      hashPassword('student123'),
      'student',
      'Computer Engineering',
      'SY-B',
      'SYB-27',
      now
    );
  }

  const reqCount = db.prepare('SELECT COUNT(*) AS count FROM student_requests').get() as { count: number };
  if (reqCount.count === 0) {
    const hoursAgo = (h: number) => new Date(Date.now() - h * 60 * 60 * 1000).toISOString();
    const insReq = db.prepare(`
      INSERT INTO student_requests (
        id, student_id, student_name, roll_no, class_name, subject,
        current_slot, requested_change, reason, status, faculty_note,
        created_at, reviewed_by, reviewed_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insReq.run(
      'req-101',
      'usr-stu-aarav',
      'Aarav Sharma',
      'SYA-01',
      'SY-A',
      'DBMS Lab',
      '11:00 AM – 12:00 PM (Lab 2)',
      'Move to Lab 1 at 12:00 PM – 1:00 PM',
      'Several PCs in Lab 2 are not booting since morning; our batch needs working DBMS workstations.',
      'Pending',
      '',
      hoursAgo(1.2),
      null,
      null
    );
    insReq.run(
      'req-102',
      'usr-stu-meera',
      'Meera Iyer',
      'SYB-27',
      'SY-B',
      'DSA',
      '11:00 AM – 12:00 PM (Room 302)',
      'Request substitute faculty or reschedule',
      'We heard Prof. Patil is on leave after 11 AM. Please confirm if DSA lecture is covered or shifted.',
      'Pending',
      '',
      hoursAgo(0.5),
      null,
      null
    );
    insReq.run(
      'req-103',
      'usr-stu-meera',
      'Meera Iyer',
      'SYB-27',
      'SY-B',
      'Maths',
      '12:00 PM – 1:00 PM (Room 302)',
      'Extend Assignment 3 review by 15 mins',
      'Students have questions on Eigenvalues problems before the deadline.',
      'Approved',
      'Approved — Prof. Joshi will reserve the last 15 minutes for doubt clearing.',
      hoursAgo(5.0),
      'Dr. A. Kulkarni',
      hoursAgo(3.5)
    );
  }
}

export function authenticateUser(
  email: string,
  password: string,
  expectedRole?: UserRole
): { token: string; user: AuthUser } | { error: string; status: number } {
  const row = getDb()
    .prepare('SELECT * FROM users WHERE LOWER(email) = LOWER(?)')
    .get(email.trim()) as Record<string, unknown> | undefined;

  if (!row) {
    return { error: 'Invalid email or password.', status: 401 };
  }
  if (!verifyPassword(password, String(row.password_hash))) {
    return { error: 'Invalid email or password.', status: 401 };
  }
  if (expectedRole && String(row.role) !== expectedRole) {
    return {
      error: `This account is registered as ${String(row.role) === 'faculty' ? 'Faculty' : 'Student'}. Please switch the role tab and try again.`,
      status: 403,
    };
  }

  const token = crypto.randomBytes(32).toString('hex');
  const now = new Date();
  const expires = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
  getDb()
    .prepare('INSERT INTO sessions (token, user_id, role, created_at, expires_at) VALUES (?, ?, ?, ?, ?)')
    .run(token, String(row.id), String(row.role), now.toISOString(), expires.toISOString());

  return { token, user: mapUser(row) };
}

export function getSessionUser(token: string): AuthUser | null {
  if (!token) return null;
  const row = getDb()
    .prepare(
      `SELECT u.*, s.expires_at
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token = ?`
    )
    .get(token) as Record<string, unknown> | undefined;

  if (!row) return null;
  if (new Date(String(row.expires_at)).getTime() < Date.now()) {
    getDb().prepare('DELETE FROM sessions WHERE token = ?').run(token);
    return null;
  }
  return mapUser(row);
}

export function deleteSession(token: string): void {
  if (!token) return;
  getDb().prepare('DELETE FROM sessions WHERE token = ?').run(token);
}

export function listStudentRequests(user?: AuthUser): StudentRequestRow[] {
  if (user && user.role === 'student') {
    const rows = getDb()
      .prepare('SELECT * FROM student_requests WHERE student_id = ? ORDER BY created_at DESC')
      .all(user.id) as Record<string, unknown>[];
    return rows.map(mapRequest);
  }
  const rows = getDb()
    .prepare('SELECT * FROM student_requests ORDER BY created_at DESC')
    .all() as Record<string, unknown>[];
  return rows.map(mapRequest);
}

export function createStudentRequest(input: {
  studentId: string;
  studentName: string;
  rollNo: string;
  className: string;
  subject: string;
  currentSlot: string;
  requestedChange: string;
  reason: string;
}): StudentRequestRow {
  const id = `req-${crypto.randomBytes(4).toString('hex')}`;
  const now = new Date().toISOString();
  getDb()
    .prepare(
      `INSERT INTO student_requests (
        id, student_id, student_name, roll_no, class_name, subject,
        current_slot, requested_change, reason, status, faculty_note,
        created_at, reviewed_by, reviewed_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'Pending', '', ?, NULL, NULL)`
    )
    .run(
      id,
      input.studentId,
      input.studentName,
      input.rollNo,
      input.className,
      input.subject,
      input.currentSlot,
      input.requestedChange,
      input.reason,
      now
    );
  const row = getDb().prepare('SELECT * FROM student_requests WHERE id = ?').get(id) as Record<string, unknown>;
  return mapRequest(row);
}

export function reviewStudentRequest(
  id: string,
  input: { status: 'Approved' | 'Rejected'; facultyNote?: string; reviewedBy: string }
): StudentRequestRow | null {
  const now = new Date().toISOString();
  const info = getDb()
    .prepare(
      `UPDATE student_requests
       SET status = ?, faculty_note = ?, reviewed_by = ?, reviewed_at = ?
       WHERE id = ?`
    )
    .run(input.status, input.facultyNote?.trim() || '', input.reviewedBy, now, id);
  if (info.changes === 0) return null;
  const row = getDb().prepare('SELECT * FROM student_requests WHERE id = ?').get(id) as Record<string, unknown>;
  return mapRequest(row);
}

export function createFacultyAnnouncement(input: {
  targetClass: string;
  subjectName: string;
  title: string;
  message: string;
  date: string;
  timeRange?: string;
}): Record<string, unknown> {
  const id = `ntf-${crypto.randomBytes(4).toString('hex')}`;
  const now = new Date().toISOString();
  getDb()
    .prepare(
      `INSERT INTO notifications (
        id, disruption_id, timetable_change_id, target_class, subject_name,
        date, time_range, title, message, status, sent_at, created_at, updated_at
      ) VALUES (?, NULL, NULL, ?, ?, ?, ?, ?, ?, 'sent', ?, ?, ?)`
    )
    .run(
      id,
      input.targetClass,
      input.subjectName,
      input.date,
      input.timeRange || 'All Day',
      input.title,
      input.message,
      now,
      now,
      now
    );
  return getDb().prepare('SELECT * FROM notifications WHERE id = ?').get(id) as Record<string, unknown>;
}
