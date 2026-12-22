import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { seedAuthAndRequestsIfEmpty } from './authRepository.js';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_PATH = path.join(DATA_DIR, 'classrescue.db');

let dbInstance: DatabaseSync | null = null;

export function getTodayISO(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getDayOfWeek(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  return dt.toLocaleDateString('en-US', { weekday: 'long' });
}

export function getDbPath(): string {
  return DB_PATH;
}

export function getDb(): DatabaseSync {
  if (!dbInstance) {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    dbInstance = new DatabaseSync(DB_PATH);
    dbInstance.exec('PRAGMA foreign_keys = ON;');
    dbInstance.exec('PRAGMA journal_mode = WAL;');
    initSchema(dbInstance);
    seedIfEmpty(dbInstance);
  }
  return dbInstance;
}

export function runInTransaction<T>(fn: (db: DatabaseSync) => T): T {
  const db = getDb();
  db.exec('BEGIN IMMEDIATE;');
  try {
    const result = fn(db);
    db.exec('COMMIT;');
    return result;
  } catch (err) {
    db.exec('ROLLBACK;');
    throw err;
  }
}

function initSchema(db: DatabaseSync): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS teachers (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL UNIQUE,
      honorific TEXT NOT NULL DEFAULT 'Sir',
      department TEXT NOT NULL DEFAULT 'Computer Engineering',
      email TEXT NOT NULL DEFAULT '',
      qualifications TEXT NOT NULL DEFAULT '[]',
      qualifications_verified INTEGER NOT NULL DEFAULT 0,
      qualification_notes TEXT NOT NULL DEFAULT '',
      free_windows TEXT NOT NULL DEFAULT '[]',
      unavailable_windows TEXT NOT NULL DEFAULT '[]',
      status TEXT NOT NULL DEFAULT 'available',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS rooms (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL UNIQUE,
      type TEXT NOT NULL,
      building TEXT NOT NULL DEFAULT 'Academic Block A',
      capacity INTEGER NOT NULL DEFAULT 0,
      equipment TEXT NOT NULL DEFAULT '[]',
      computers_total INTEGER NOT NULL DEFAULT 0,
      computers_working INTEGER NOT NULL DEFAULT 0,
      equipment_verified INTEGER NOT NULL DEFAULT 0,
      free_windows TEXT NOT NULL DEFAULT '[]',
      unavailable_windows TEXT NOT NULL DEFAULT '[]',
      status TEXT NOT NULL DEFAULT 'available',
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS classes (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL UNIQUE,
      year TEXT NOT NULL,
      division TEXT NOT NULL,
      department TEXT NOT NULL DEFAULT 'Computer Engineering',
      student_count INTEGER NOT NULL DEFAULT 60
    );

    CREATE TABLE IF NOT EXISTS subjects (
      id TEXT PRIMARY KEY,
      code TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL UNIQUE,
      type TEXT NOT NULL,
      required_room_type TEXT NOT NULL,
      required_equipment TEXT NOT NULL DEFAULT '[]',
      department TEXT NOT NULL DEFAULT 'Computer Engineering'
    );

    CREATE TABLE IF NOT EXISTS disruptions (
      id TEXT PRIMARY KEY,
      raw_message TEXT NOT NULL,
      parser_source TEXT NOT NULL DEFAULT 'deterministic-nlp',
      disruption_type TEXT NOT NULL,
      resource_type TEXT NOT NULL,
      resource_id TEXT,
      resource_name TEXT NOT NULL,
      date TEXT NOT NULL,
      start_time TEXT NOT NULL,
      end_time TEXT NOT NULL,
      reason TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'reported',
      affected_count INTEGER NOT NULL DEFAULT 0,
      resolution_summary TEXT,
      reported_at TEXT NOT NULL,
      resolved_at TEXT
    );

    CREATE TABLE IF NOT EXISTS timetable (
      id TEXT PRIMARY KEY,
      date TEXT NOT NULL,
      day_of_week TEXT NOT NULL,
      start_time TEXT NOT NULL,
      end_time TEXT NOT NULL,
      class_id TEXT NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
      subject_id TEXT NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
      teacher_id TEXT NOT NULL REFERENCES teachers(id) ON DELETE RESTRICT,
      room_id TEXT NOT NULL REFERENCES rooms(id) ON DELETE RESTRICT,
      status TEXT NOT NULL DEFAULT 'normal',
      original_teacher_id TEXT REFERENCES teachers(id) ON DELETE SET NULL,
      original_room_id TEXT REFERENCES rooms(id) ON DELETE SET NULL,
      original_start_time TEXT,
      original_end_time TEXT,
      last_disruption_id TEXT REFERENCES disruptions(id) ON DELETE SET NULL,
      change_reason TEXT,
      is_modified INTEGER NOT NULL DEFAULT 0,
      version INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS timetable_changes (
      id TEXT PRIMARY KEY,
      disruption_id TEXT NOT NULL REFERENCES disruptions(id) ON DELETE CASCADE,
      timetable_id TEXT NOT NULL REFERENCES timetable(id) ON DELETE CASCADE,
      change_type TEXT NOT NULL,
      original_teacher_id TEXT NOT NULL REFERENCES teachers(id),
      original_teacher_name TEXT NOT NULL,
      new_teacher_id TEXT NOT NULL REFERENCES teachers(id),
      new_teacher_name TEXT NOT NULL,
      original_room_id TEXT NOT NULL REFERENCES rooms(id),
      original_room_name TEXT NOT NULL,
      new_room_id TEXT NOT NULL REFERENCES rooms(id),
      new_room_name TEXT NOT NULL,
      original_start_time TEXT NOT NULL,
      original_end_time TEXT NOT NULL,
      new_start_time TEXT NOT NULL,
      new_end_time TEXT NOT NULL,
      reason TEXT NOT NULL,
      validation_passed INTEGER NOT NULL DEFAULT 1,
      validation_details TEXT NOT NULL DEFAULT '[]',
      approved_by TEXT NOT NULL DEFAULT 'Dr. A. Kulkarni (Coordinator)',
      approved_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id TEXT PRIMARY KEY,
      disruption_id TEXT REFERENCES disruptions(id) ON DELETE SET NULL,
      timetable_change_id TEXT REFERENCES timetable_changes(id) ON DELETE SET NULL,
      target_class TEXT NOT NULL,
      subject_name TEXT NOT NULL,
      date TEXT NOT NULL,
      time_range TEXT NOT NULL,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'draft',
      sent_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS messages (
      id TEXT PRIMARY KEY,
      sender TEXT NOT NULL,
      sender_role TEXT NOT NULL DEFAULT '',
      channel TEXT NOT NULL DEFAULT 'WhatsApp Group',
      raw_text TEXT NOT NULL,
      timestamp TEXT NOT NULL,
      category TEXT NOT NULL,
      priority TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Pending',
      confidence INTEGER NOT NULL DEFAULT 90,
      entities TEXT NOT NULL DEFAULT '{}',
      required_action TEXT NOT NULL DEFAULT '',
      ai_summary TEXT NOT NULL DEFAULT '',
      affected_class TEXT
    );

    CREATE TABLE IF NOT EXISTS attendance (
      id TEXT PRIMARY KEY,
      student_name TEXT NOT NULL,
      roll_no TEXT NOT NULL,
      class_name TEXT NOT NULL,
      subject TEXT NOT NULL,
      date TEXT NOT NULL,
      slot TEXT NOT NULL,
      attended_classes INTEGER NOT NULL,
      total_classes INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'Present'
    );

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK (role IN ('faculty', 'student')),
      department TEXT NOT NULL DEFAULT 'Computer Engineering',
      class_name TEXT,
      roll_no TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      role TEXT NOT NULL CHECK (role IN ('faculty', 'student')),
      created_at TEXT NOT NULL,
      expires_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS student_requests (
      id TEXT PRIMARY KEY,
      student_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      student_name TEXT NOT NULL,
      roll_no TEXT NOT NULL DEFAULT '',
      class_name TEXT NOT NULL,
      subject TEXT NOT NULL,
      current_slot TEXT NOT NULL,
      requested_change TEXT NOT NULL,
      reason TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending', 'Approved', 'Rejected')),
      faculty_note TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      reviewed_by TEXT,
      reviewed_at TEXT
    );
  `);
}

function seedIfEmpty(db: DatabaseSync): void {
  const row = db.prepare('SELECT COUNT(*) AS count FROM timetable').get() as { count: number };
  if (row.count === 0) {
    seedDataset(db);
  }
  seedWorkspaceIfEmpty(db);
  seedAuthAndRequestsIfEmpty(db);
}

export function resetAndSeedDatabase(): void {
  const db = getDb();
  db.exec('BEGIN IMMEDIATE;');
  try {
    db.exec('PRAGMA foreign_keys = OFF;');
    db.exec('DELETE FROM notifications;');
    db.exec('DELETE FROM timetable_changes;');
    db.exec('DELETE FROM timetable;');
    db.exec('DELETE FROM disruptions;');
    db.exec('DELETE FROM subjects;');
    db.exec('DELETE FROM classes;');
    db.exec('DELETE FROM rooms;');
    db.exec('DELETE FROM teachers;');
    db.exec('DELETE FROM messages;');
    db.exec('DELETE FROM attendance;');
    db.exec('DELETE FROM student_requests;');
    db.exec('PRAGMA foreign_keys = ON;');
    seedDataset(db);
    seedWorkspaceIfEmpty(db);
    seedAuthAndRequestsIfEmpty(db);
    db.exec('COMMIT;');
  } catch (err) {
    db.exec('ROLLBACK;');
    throw err;
  }
}

function seedWorkspaceIfEmpty(db: DatabaseSync): void {
  const msgCount = db.prepare('SELECT COUNT(*) AS count FROM messages').get() as { count: number };
  if (msgCount.count === 0) {
    const hoursAgo = (h: number) => new Date(Date.now() - h * 60 * 60 * 1000).toISOString();
    const insMsg = db.prepare(`
      INSERT INTO messages (
        id, sender, sender_role, channel, raw_text, timestamp,
        category, priority, status, confidence, entities,
        required_action, ai_summary, affected_class
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insMsg.run(
      'msg-101', 'Prof. Patil', 'Associate Professor, CE', 'WhatsApp Group',
      'Patil sir is on leave after 11 today due to an urgent medical appointment. Please arrange a substitute for SY-B DSA lecture in Room 302 from 11 AM to 12 PM.',
      hoursAgo(0.4), 'Cancellation', 'High', 'Pending', 97,
      JSON.stringify({ subject: 'DSA', faculty: 'Prof. Patil', date: 'Today', time: '11:00 AM – 12:00 PM', classroom: 'Room 302' }),
      'Assign verified DSA substitute or reschedule SY-B lecture before 11:00 AM.',
      'Prof. Patil is unavailable after 11:00 AM today. The SY-B DSA lecture in Room 302 (11 AM–12 PM) requires immediate replacement coverage.',
      'SY-B'
    );
    insMsg.run(
      'msg-102', 'Lab Coordinator', 'Computing Wing Admin', 'Faculty Portal',
      'Alert: Lab 2 PCs are down today due to a local switch outage. SY-A DBMS Lab scheduled from 11 AM to 12 PM with Kulkarni Sir must be shifted to an operational laboratory.',
      hoursAgo(1.1), 'Rescheduling', 'High', 'In Review', 95,
      JSON.stringify({ subject: 'DBMS Lab', faculty: 'Prof. Kulkarni', date: 'Today', time: '11:00 AM – 12:00 PM', classroom: 'Lab 2' }),
      'Verify Lab 1 equipment readiness and shift SY-A DBMS Lab (no classrooms permitted).',
      'Hardware/network outage in Lab 2 impacts SY-A DBMS Lab. A verified alternate lab slot (e.g., Lab 1, 12–1 PM) is needed.',
      'SY-A'
    );
    insMsg.run(
      'msg-103', 'Prof. Joshi', 'Assistant Professor, Maths', 'LMS Notice',
      'Reminder for SY-B: Assignment 3 on Eigenvalues & Differential Equations deadline has been extended from tomorrow to Friday, Dec 26 at 5:00 PM. Submit PDF on portal.',
      hoursAgo(2.5), 'Assignment', 'Medium', 'Resolved', 93,
      JSON.stringify({ subject: 'Maths', faculty: 'Prof. Joshi', date: 'Fri, Dec 26', time: '5:00 PM', classroom: null }),
      'Notify SY-B students about the updated portal submission deadline.',
      'SY-B Maths Assignment 3 deadline moved to Friday, Dec 26 at 5:00 PM via the LMS portal.',
      'SY-B'
    );
    insMsg.run(
      'msg-104', 'HOD Office', 'Head of Department, CE', 'Department Email',
      'Mandatory attendance audit for SY-A and SY-B students with less than 75% attendance. Faculty must submit updated attendance sheets by tomorrow at 4:00 PM.',
      hoursAgo(4.2), 'Attendance', 'High', 'Pending', 91,
      JSON.stringify({ subject: 'All Subjects', faculty: 'HOD Office', date: 'Tomorrow', time: '4:00 PM', classroom: 'Department Office' }),
      'Review flagged students below 75% in Attendance view and submit signed sheets.',
      'Department requests verified attendance sheets for SY-A and SY-B shortage review by tomorrow 4:00 PM.',
      'SY-A, SY-B'
    );
    insMsg.run(
      'msg-105', 'Prof. Deshmukh', 'Senior Lecturer, CE', 'WhatsApp Group',
      'I am available between 11:00 AM and 1:00 PM today for any urgent substitution or tutorial support in Academic Block A.',
      hoursAgo(5.0), 'Announcement', 'Low', 'Resolved', 88,
      JSON.stringify({ subject: null, faculty: 'Prof. Deshmukh', date: 'Today', time: '11:00 AM – 1:00 PM', classroom: 'Academic Block A' }),
      'Verify subject qualification before assigning substitute duties.',
      'Prof. Deshmukh confirmed free availability from 11:00 AM to 1:00 PM for substitution duties.',
      null
    );
    insMsg.run(
      'msg-106', 'Prof. Kulkarni', 'Assistant Professor, CE', 'LMS Notice',
      'Extra doubt-clearing session for SY-A DBMS Lab ER-diagram modeling will be held in Lab 1 tomorrow from 12:00 PM to 1:00 PM.',
      hoursAgo(8.4), 'Rescheduling', 'Medium', 'Resolved', 92,
      JSON.stringify({ subject: 'DBMS Lab', faculty: 'Prof. Kulkarni', date: 'Tomorrow', time: '12:00 PM – 1:00 PM', classroom: 'Lab 1' }),
      'Confirm Lab 1 booking does not clash with scheduled practicals.',
      'Optional DBMS Lab doubt-clearing session scheduled for SY-A tomorrow at 12–1 PM in Lab 1.',
      'SY-A'
    );
    insMsg.run(
      'msg-107', 'Exam Cell', 'Controller of Examinations', 'Department Email',
      'Mid-semester practical schedule will be published on the notice board next Monday. Students must clear pending lab journals beforehand.',
      hoursAgo(24.0), 'Announcement', 'Medium', 'In Review', 89,
      JSON.stringify({ subject: 'Practical Exams', faculty: 'Exam Cell', date: 'Next Monday', time: null, classroom: null }),
      'Circulate journal completion reminder to SY-A and SY-B class representatives.',
      'Mid-semester practical exam timetable releases next Monday; students should complete lab journals.',
      null
    );
    insMsg.run(
      'msg-108', 'Estate Maintenance', 'Campus Facilities', 'Faculty Portal',
      'Room 301 projector bulb replacement scheduled from 1:00 PM onward today. Afternoon classes may experience brief disruption if running late.',
      hoursAgo(26.5), 'Other', 'Low', 'Resolved', 86,
      JSON.stringify({ subject: null, faculty: null, date: 'Today', time: '1:00 PM onward', classroom: 'Room 301' }),
      'No morning classes impacted; verify Room 301 readiness before tomorrow.',
      'Room 301 projector maintenance starts at 1:00 PM today with no overlap against current 10 AM–1 PM lectures.',
      null
    );
  }

  const attCount = db.prepare('SELECT COUNT(*) AS count FROM attendance').get() as { count: number };
  if (attCount.count === 0) {
    const insAtt = db.prepare(`
      INSERT INTO attendance (
        id, student_name, roll_no, class_name, subject, date, slot,
        attended_classes, total_classes, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insAtt.run('att-1', 'Aarav Sharma', 'SYA-01', 'SY-A', 'DSA', 'Today', '10:00 AM – 11:00 AM', 22, 25, 'Present');
    insAtt.run('att-2', 'Riya Deshpande', 'SYA-08', 'SY-A', 'DBMS Lab', 'Today', '11:00 AM – 12:00 PM', 14, 20, 'Absent');
    insAtt.run('att-3', 'Kabir Mehta', 'SYA-14', 'SY-A', 'DSA', 'Today', '10:00 AM – 11:00 AM', 23, 25, 'Present');
    insAtt.run('att-4', 'Ananya Nair', 'SYB-03', 'SY-B', 'DSA', 'Today', '11:00 AM – 12:00 PM', 16, 24, 'Excused');
    insAtt.run('att-5', 'Rohan Joshi', 'SYB-11', 'SY-B', 'Maths', 'Today', '12:00 PM – 1:00 PM', 20, 22, 'Present');
    insAtt.run('att-6', 'Sneha Kulkarni', 'SYB-19', 'SY-B', 'Maths', 'Today', '12:00 PM – 1:00 PM', 13, 20, 'Absent');
    insAtt.run('att-7', 'Vikram Patel', 'SYA-22', 'SY-A', 'DBMS Lab', 'Today', '11:00 AM – 12:00 PM', 18, 20, 'Late');
    insAtt.run('att-8', 'Meera Iyer', 'SYB-27', 'SY-B', 'DSA', 'Today', '11:00 AM – 12:00 PM', 24, 25, 'Present');
  }
}

function seedDataset(db: DatabaseSync): void {
  const now = new Date().toISOString();
  const today = getTodayISO();
  const dayOfWeek = getDayOfWeek(today);

  const insertClass = db.prepare(`
    INSERT INTO classes (id, name, year, division, department, student_count)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  insertClass.run('cls-sy-a', 'SY-A', 'SY', 'A', 'Computer Engineering', 62);
  insertClass.run('cls-sy-b', 'SY-B', 'SY', 'B', 'Computer Engineering', 60);

  const insertSubject = db.prepare(`
    INSERT INTO subjects (id, code, name, type, required_room_type, required_equipment, department)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  insertSubject.run(
    'sub-dsa',
    'CE201',
    'DSA',
    'lecture',
    'classroom',
    JSON.stringify(['Projector']),
    'Computer Engineering'
  );
  insertSubject.run(
    'sub-dbms-lab',
    'CE202L',
    'DBMS Lab',
    'lab',
    'lab',
    JSON.stringify(['Computers', 'DBMS Software']),
    'Computer Engineering'
  );
  insertSubject.run(
    'sub-maths',
    'CE203',
    'Maths',
    'lecture',
    'classroom',
    JSON.stringify(['Whiteboard']),
    'Applied Sciences'
  );

  // NOTE: Exact dataset compliance — do NOT assume Deshmukh or Joshi are qualified for DSA.
  const insertTeacher = db.prepare(`
    INSERT INTO teachers (
      id, name, honorific, department, email,
      qualifications, qualifications_verified, qualification_notes,
      free_windows, unavailable_windows, status, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insertTeacher.run(
    'tch-patil',
    'Patil',
    'Sir',
    'Computer Engineering',
    'patil@classrescue.edu',
    JSON.stringify(['DSA']),
    1,
    'Verified from assigned timetable (SY-A & SY-B DSA).',
    JSON.stringify([{ start: '12:00', end: '13:00' }]),
    JSON.stringify([]),
    'available',
    now,
    now
  );
  insertTeacher.run(
    'tch-kulkarni',
    'Kulkarni',
    'Sir',
    'Computer Engineering',
    'kulkarni@classrescue.edu',
    JSON.stringify(['DBMS Lab']),
    1,
    'Verified from assigned timetable (SY-A DBMS Lab). Free 12:00–13:00.',
    JSON.stringify([{ start: '12:00', end: '13:00' }]),
    JSON.stringify([]),
    'available',
    now,
    now
  );
  insertTeacher.run(
    'tch-joshi',
    'Joshi',
    'Sir',
    'Applied Sciences',
    'joshi@classrescue.edu',
    JSON.stringify(['Maths']),
    1,
    'Verified for Maths from assigned timetable. Qualification for DSA is NOT specified — verify before assigning.',
    JSON.stringify([{ start: '10:00', end: '12:00' }]),
    JSON.stringify([]),
    'available',
    now,
    now
  );
  insertTeacher.run(
    'tch-deshmukh',
    'Deshmukh',
    'Sir',
    'Computer Engineering',
    'deshmukh@classrescue.edu',
    JSON.stringify([]),
    0,
    'Subject qualifications not specified in the initial dataset. Verify qualifications in Faculty Management before assigning.',
    JSON.stringify([{ start: '11:00', end: '13:00' }]),
    JSON.stringify([]),
    'available',
    now,
    now
  );

  // NOTE: Exact dataset compliance — do NOT fabricate missing PC counts or unverified lab equipment.
  const insertRoom = db.prepare(`
    INSERT INTO rooms (
      id, name, type, building, capacity,
      equipment, computers_total, computers_working, equipment_verified,
      free_windows, unavailable_windows, status, notes, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insertRoom.run(
    'rm-301',
    '301',
    'classroom',
    'Academic Block A',
    65,
    JSON.stringify(['Projector', 'Whiteboard']),
    0,
    0,
    1,
    JSON.stringify([{ start: '11:00', end: '13:00' }]),
    JSON.stringify([]),
    'available',
    'Standard lecture classroom assigned to SY-A DSA (10:00–11:00).',
    now,
    now
  );
  insertRoom.run(
    'rm-302',
    '302',
    'classroom',
    'Academic Block A',
    65,
    JSON.stringify(['Projector', 'Whiteboard']),
    0,
    0,
    1,
    JSON.stringify([{ start: '10:00', end: '11:00' }]),
    JSON.stringify([]),
    'available',
    'Standard lecture classroom assigned to SY-B DSA (11:00–12:00) and SY-B Maths (12:00–13:00).',
    now,
    now
  );
  insertRoom.run(
    'rm-303',
    '303',
    'classroom',
    'Academic Block A',
    65,
    JSON.stringify(['Projector', 'Whiteboard']),
    0,
    0,
    1,
    JSON.stringify([{ start: '10:00', end: '13:00' }]),
    JSON.stringify([]),
    'available',
    'Free 10:00–13:00. Lecture classroom only — cannot host lab/practical sessions.',
    now,
    now
  );
  insertRoom.run(
    'rm-lab-1',
    'Lab 1',
    'lab',
    'Computing Wing',
    0,
    JSON.stringify([]),
    0,
    0,
    0,
    JSON.stringify([{ start: '12:00', end: '13:00' }]),
    JSON.stringify([]),
    'available',
    'Computer lab free 12:00–13:00. PC count & installed software not yet verified — configure in Room Management.',
    now,
    now
  );
  insertRoom.run(
    'rm-lab-2',
    'Lab 2',
    'lab',
    'Computing Wing',
    0,
    JSON.stringify(['Computers', 'DBMS Software']),
    0,
    0,
    1,
    JSON.stringify([
      { start: '10:00', end: '11:00' },
      { start: '12:00', end: '13:00' },
    ]),
    JSON.stringify([]),
    'available',
    'Database lab assigned to SY-A DBMS Lab (11:00–12:00). Configure exact PC count in Room Management.',
    now,
    now
  );

  // Exact initial timetable:
  // 10-11 | SY-A | DSA      | Patil    | 301
  // 11-12 | SY-A | DBMS Lab | Kulkarni | Lab 2
  // 11-12 | SY-B | DSA      | Patil    | 302
  // 12-1  | SY-B | Maths    | Joshi    | 302
  const insertTimetable = db.prepare(`
    INSERT INTO timetable (
      id, date, day_of_week, start_time, end_time,
      class_id, subject_id, teacher_id, room_id, status,
      is_modified, version, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'normal', 0, 1, ?, ?)
  `);
  insertTimetable.run('tt-1', today, dayOfWeek, '10:00', '11:00', 'cls-sy-a', 'sub-dsa', 'tch-patil', 'rm-301', now, now);
  insertTimetable.run('tt-2', today, dayOfWeek, '11:00', '12:00', 'cls-sy-a', 'sub-dbms-lab', 'tch-kulkarni', 'rm-lab-2', now, now);
  insertTimetable.run('tt-3', today, dayOfWeek, '11:00', '12:00', 'cls-sy-b', 'sub-dsa', 'tch-patil', 'rm-302', now, now);
  insertTimetable.run('tt-4', today, dayOfWeek, '12:00', '13:00', 'cls-sy-b', 'sub-maths', 'tch-joshi', 'rm-302', now, now);
}
