import crypto from 'node:crypto';
import { getDb, getDayOfWeek, getTodayISO, runInTransaction } from './index.js';
import type {
  Disruption,
  DisruptionStatus,
  Room,
  StudentClass,
  StudentNotification,
  Subject,
  Teacher,
  TimeWindow,
  TimetableChange,
  TimetableEntry,
  ValidationCheckResult,
} from '../types.js';

function parseJson<T>(raw: unknown, fallback: T): T {
  if (typeof raw !== 'string') return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function mapTeacher(row: Record<string, unknown>): Teacher {
  return {
    id: String(row.id),
    name: String(row.name),
    honorific: String(row.honorific || 'Sir'),
    department: String(row.department || 'Computer Engineering'),
    email: String(row.email || ''),
    qualifications: parseJson<string[]>(row.qualifications, []),
    qualificationsVerified: Boolean(row.qualifications_verified),
    qualificationNotes: String(row.qualification_notes || ''),
    freeWindows: parseJson<TimeWindow[]>(row.free_windows, []),
    unavailableWindows: parseJson<TimeWindow[]>(row.unavailable_windows, []),
    status: String(row.status || 'available') as Teacher['status'],
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

export function mapRoom(row: Record<string, unknown>): Room {
  return {
    id: String(row.id),
    name: String(row.name),
    type: String(row.type) as Room['type'],
    building: String(row.building || 'Academic Block A'),
    capacity: Number(row.capacity || 0),
    equipment: parseJson<string[]>(row.equipment, []),
    computersTotal: Number(row.computers_total || 0),
    computersWorking: Number(row.computers_working || 0),
    equipmentVerified: Boolean(row.equipment_verified),
    freeWindows: parseJson<TimeWindow[]>(row.free_windows, []),
    unavailableWindows: parseJson<TimeWindow[]>(row.unavailable_windows, []),
    status: String(row.status || 'available') as Room['status'],
    notes: String(row.notes || ''),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

function mapDisruption(row: Record<string, unknown>): Disruption {
  return {
    id: String(row.id),
    rawMessage: String(row.raw_message),
    parserSource: String(row.parser_source || 'deterministic-nlp'),
    disruptionType: String(row.disruption_type) as Disruption['disruptionType'],
    resourceType: String(row.resource_type) as Disruption['resourceType'],
    resourceId: row.resource_id ? String(row.resource_id) : null,
    resourceName: String(row.resource_name),
    date: String(row.date),
    startTime: String(row.start_time),
    endTime: String(row.end_time),
    reason: String(row.reason || ''),
    status: String(row.status) as DisruptionStatus,
    affectedCount: Number(row.affected_count || 0),
    resolutionSummary: row.resolution_summary ? String(row.resolution_summary) : null,
    reportedAt: String(row.reported_at),
    resolvedAt: row.resolved_at ? String(row.resolved_at) : null,
  };
}

function mapNotification(row: Record<string, unknown>): StudentNotification {
  return {
    id: String(row.id),
    disruptionId: row.disruption_id ? String(row.disruption_id) : null,
    timetableChangeId: row.timetable_change_id ? String(row.timetable_change_id) : null,
    targetClass: String(row.target_class),
    subjectName: String(row.subject_name),
    date: String(row.date),
    timeRange: String(row.time_range),
    title: String(row.title),
    message: String(row.message),
    status: String(row.status) as StudentNotification['status'],
    sentAt: row.sent_at ? String(row.sent_at) : null,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

export function listTeachers(): Teacher[] {
  const rows = getDb().prepare('SELECT * FROM teachers ORDER BY name ASC').all() as Record<string, unknown>[];
  return rows.map(mapTeacher);
}

export function getTeacherById(id: string): Teacher | null {
  const row = getDb().prepare('SELECT * FROM teachers WHERE id = ?').get(id) as Record<string, unknown> | undefined;
  return row ? mapTeacher(row) : null;
}

export function createTeacher(input: {
  name: string;
  honorific?: string;
  department?: string;
  email?: string;
  qualifications?: string[];
  qualificationsVerified?: boolean;
  qualificationNotes?: string;
  freeWindows?: TimeWindow[];
  unavailableWindows?: TimeWindow[];
  status?: Teacher['status'];
}): Teacher {
  const now = new Date().toISOString();
  const id = `tch-${input.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${crypto.randomBytes(2).toString('hex')}`;
  getDb()
    .prepare(
      `INSERT INTO teachers (
        id, name, honorific, department, email,
        qualifications, qualifications_verified, qualification_notes,
        free_windows, unavailable_windows, status, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      id,
      input.name.trim(),
      input.honorific?.trim() || 'Sir',
      input.department?.trim() || 'Computer Engineering',
      input.email?.trim() || '',
      JSON.stringify(input.qualifications || []),
      input.qualificationsVerified ? 1 : 0,
      input.qualificationNotes?.trim() || '',
      JSON.stringify(input.freeWindows || []),
      JSON.stringify(input.unavailableWindows || []),
      input.status || 'available',
      now,
      now
    );
  return getTeacherById(id)!;
}

export function updateTeacher(
  id: string,
  input: Partial<{
    name: string;
    honorific: string;
    department: string;
    email: string;
    qualifications: string[];
    qualificationsVerified: boolean;
    qualificationNotes: string;
    freeWindows: TimeWindow[];
    unavailableWindows: TimeWindow[];
    status: Teacher['status'];
  }>
): Teacher | null {
  const existing = getTeacherById(id);
  if (!existing) return null;
  const now = new Date().toISOString();
  getDb()
    .prepare(
      `UPDATE teachers SET
        name = ?, honorific = ?, department = ?, email = ?,
        qualifications = ?, qualifications_verified = ?, qualification_notes = ?,
        free_windows = ?, unavailable_windows = ?, status = ?, updated_at = ?
      WHERE id = ?`
    )
    .run(
      input.name !== undefined ? input.name.trim() : existing.name,
      input.honorific !== undefined ? input.honorific.trim() : existing.honorific,
      input.department !== undefined ? input.department.trim() : existing.department,
      input.email !== undefined ? input.email.trim() : existing.email,
      JSON.stringify(input.qualifications !== undefined ? input.qualifications : existing.qualifications),
      (input.qualificationsVerified !== undefined ? input.qualificationsVerified : existing.qualificationsVerified) ? 1 : 0,
      input.qualificationNotes !== undefined ? input.qualificationNotes : existing.qualificationNotes,
      JSON.stringify(input.freeWindows !== undefined ? input.freeWindows : existing.freeWindows),
      JSON.stringify(input.unavailableWindows !== undefined ? input.unavailableWindows : existing.unavailableWindows),
      input.status !== undefined ? input.status : existing.status,
      now,
      id
    );
  return getTeacherById(id);
}

export function deleteTeacher(id: string): { deleted: boolean; error?: string } {
  const refs = getDb().prepare('SELECT COUNT(*) AS count FROM timetable WHERE teacher_id = ?').get(id) as { count: number };
  if (refs.count > 0) {
    return { deleted: false, error: 'Cannot delete faculty assigned to an active timetable lecture.' };
  }
  const info = getDb().prepare('DELETE FROM teachers WHERE id = ?').run(id);
  return { deleted: info.changes > 0 };
}

export function listRooms(): Room[] {
  const rows = getDb().prepare('SELECT * FROM rooms ORDER BY type ASC, name ASC').all() as Record<string, unknown>[];
  return rows.map(mapRoom);
}

export function getRoomById(id: string): Room | null {
  const row = getDb().prepare('SELECT * FROM rooms WHERE id = ?').get(id) as Record<string, unknown> | undefined;
  return row ? mapRoom(row) : null;
}

export function createRoom(input: {
  name: string;
  type: Room['type'];
  building?: string;
  capacity?: number;
  equipment?: string[];
  computersTotal?: number;
  computersWorking?: number;
  equipmentVerified?: boolean;
  freeWindows?: TimeWindow[];
  unavailableWindows?: TimeWindow[];
  status?: Room['status'];
  notes?: string;
}): Room {
  const now = new Date().toISOString();
  const id = `rm-${input.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${crypto.randomBytes(2).toString('hex')}`;
  getDb()
    .prepare(
      `INSERT INTO rooms (
        id, name, type, building, capacity,
        equipment, computers_total, computers_working, equipment_verified,
        free_windows, unavailable_windows, status, notes, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      id,
      input.name.trim(),
      input.type,
      input.building?.trim() || 'Academic Block A',
      input.capacity ?? 0,
      JSON.stringify(input.equipment || []),
      input.computersTotal ?? 0,
      input.computersWorking ?? 0,
      input.equipmentVerified ? 1 : 0,
      JSON.stringify(input.freeWindows || []),
      JSON.stringify(input.unavailableWindows || []),
      input.status || 'available',
      input.notes?.trim() || '',
      now,
      now
    );
  return getRoomById(id)!;
}

export function updateRoom(
  id: string,
  input: Partial<{
    name: string;
    type: Room['type'];
    building: string;
    capacity: number;
    equipment: string[];
    computersTotal: number;
    computersWorking: number;
    equipmentVerified: boolean;
    freeWindows: TimeWindow[];
    unavailableWindows: TimeWindow[];
    status: Room['status'];
    notes: string;
  }>
): Room | null {
  const existing = getRoomById(id);
  if (!existing) return null;
  const now = new Date().toISOString();
  getDb()
    .prepare(
      `UPDATE rooms SET
        name = ?, type = ?, building = ?, capacity = ?,
        equipment = ?, computers_total = ?, computers_working = ?, equipment_verified = ?,
        free_windows = ?, unavailable_windows = ?, status = ?, notes = ?, updated_at = ?
      WHERE id = ?`
    )
    .run(
      input.name !== undefined ? input.name.trim() : existing.name,
      input.type !== undefined ? input.type : existing.type,
      input.building !== undefined ? input.building.trim() : existing.building,
      input.capacity !== undefined ? input.capacity : existing.capacity,
      JSON.stringify(input.equipment !== undefined ? input.equipment : existing.equipment),
      input.computersTotal !== undefined ? input.computersTotal : existing.computersTotal,
      input.computersWorking !== undefined ? input.computersWorking : existing.computersWorking,
      (input.equipmentVerified !== undefined ? input.equipmentVerified : existing.equipmentVerified) ? 1 : 0,
      JSON.stringify(input.freeWindows !== undefined ? input.freeWindows : existing.freeWindows),
      JSON.stringify(input.unavailableWindows !== undefined ? input.unavailableWindows : existing.unavailableWindows),
      input.status !== undefined ? input.status : existing.status,
      input.notes !== undefined ? input.notes : existing.notes,
      now,
      id
    );
  return getRoomById(id);
}

export function deleteRoom(id: string): { deleted: boolean; error?: string } {
  const refs = getDb().prepare('SELECT COUNT(*) AS count FROM timetable WHERE room_id = ?').get(id) as { count: number };
  if (refs.count > 0) {
    return { deleted: false, error: 'Cannot delete room assigned to an active timetable lecture.' };
  }
  const info = getDb().prepare('DELETE FROM rooms WHERE id = ?').run(id);
  return { deleted: info.changes > 0 };
}

export function listClasses(): StudentClass[] {
  const rows = getDb().prepare('SELECT * FROM classes ORDER BY name ASC').all() as Record<string, unknown>[];
  return rows.map((r) => ({
    id: String(r.id),
    name: String(r.name),
    year: String(r.year),
    division: String(r.division),
    department: String(r.department),
    studentCount: Number(r.student_count),
  }));
}

export function listSubjects(): Subject[] {
  const rows = getDb().prepare('SELECT * FROM subjects ORDER BY name ASC').all() as Record<string, unknown>[];
  return rows.map((r) => ({
    id: String(r.id),
    code: String(r.code),
    name: String(r.name),
    type: String(r.type) as Subject['type'],
    requiredRoomType: String(r.required_room_type) as Subject['requiredRoomType'],
    requiredEquipment: parseJson<string[]>(r.required_equipment, []),
    department: String(r.department),
  }));
}

export function listTimetableEntries(date?: string): TimetableEntry[] {
  const targetDate = date || getTodayISO();
  const rows = getDb()
    .prepare(
      `SELECT
        tt.*,
        c.name AS class_name,
        s.name AS subject_name, s.code AS subject_code, s.type AS subject_type,
        s.required_room_type, s.required_equipment,
        t.name AS teacher_name, t.honorific AS teacher_honorific,
        r.name AS room_name, r.type AS room_type,
        ot.name AS original_teacher_name,
        orm.name AS original_room_name
      FROM timetable tt
      JOIN classes c ON c.id = tt.class_id
      JOIN subjects s ON s.id = tt.subject_id
      JOIN teachers t ON t.id = tt.teacher_id
      JOIN rooms r ON r.id = tt.room_id
      LEFT JOIN teachers ot ON ot.id = tt.original_teacher_id
      LEFT JOIN rooms orm ON orm.id = tt.original_room_id
      WHERE tt.date = ?
      ORDER BY tt.start_time ASC, c.name ASC`
    )
    .all(targetDate) as Record<string, unknown>[];

  return rows.map((r) => ({
    id: String(r.id),
    date: String(r.date),
    dayOfWeek: String(r.day_of_week),
    startTime: String(r.start_time),
    endTime: String(r.end_time),
    classId: String(r.class_id),
    className: String(r.class_name),
    subjectId: String(r.subject_id),
    subjectName: String(r.subject_name),
    subjectCode: String(r.subject_code),
    subjectType: String(r.subject_type) as TimetableEntry['subjectType'],
    requiredRoomType: String(r.required_room_type) as TimetableEntry['requiredRoomType'],
    requiredEquipment: parseJson<string[]>(r.required_equipment, []),
    teacherId: String(r.teacher_id),
    teacherName: String(r.teacher_name),
    teacherHonorific: String(r.teacher_honorific || 'Sir'),
    roomId: String(r.room_id),
    roomName: String(r.room_name),
    roomType: String(r.room_type) as TimetableEntry['roomType'],
    status: String(r.status) as TimetableEntry['status'],
    originalTeacherId: r.original_teacher_id ? String(r.original_teacher_id) : null,
    originalTeacherName: r.original_teacher_name ? String(r.original_teacher_name) : null,
    originalRoomId: r.original_room_id ? String(r.original_room_id) : null,
    originalRoomName: r.original_room_name ? String(r.original_room_name) : null,
    originalStartTime: r.original_start_time ? String(r.original_start_time) : null,
    originalEndTime: r.original_end_time ? String(r.original_end_time) : null,
    lastDisruptionId: r.last_disruption_id ? String(r.last_disruption_id) : null,
    changeReason: r.change_reason ? String(r.change_reason) : null,
    isModified: Boolean(r.is_modified),
    version: Number(r.version || 1),
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
  }));
}

export function getTimetableEntryById(id: string): TimetableEntry | null {
  const entries = listTimetableEntries();
  return entries.find((e) => e.id === id) || null;
}

export function updateTimetableEntryStatus(id: string, status: TimetableEntry['status']): void {
  const now = new Date().toISOString();
  getDb()
    .prepare('UPDATE timetable SET status = ?, updated_at = ? WHERE id = ?')
    .run(status, now, id);
}

export function listDisruptions(): Disruption[] {
  const rows = getDb()
    .prepare('SELECT * FROM disruptions ORDER BY reported_at DESC')
    .all() as Record<string, unknown>[];
  return rows.map(mapDisruption);
}

export function getDisruptionById(id: string): Disruption | null {
  const row = getDb().prepare('SELECT * FROM disruptions WHERE id = ?').get(id) as Record<string, unknown> | undefined;
  return row ? mapDisruption(row) : null;
}

export function createDisruption(input: {
  rawMessage: string;
  parserSource: string;
  disruptionType: Disruption['disruptionType'];
  resourceType: Disruption['resourceType'];
  resourceId: string | null;
  resourceName: string;
  date?: string;
  startTime: string;
  endTime: string;
  reason: string;
  status?: DisruptionStatus;
  affectedCount?: number;
}): Disruption {
  const now = new Date().toISOString();
  const id = `dis-${crypto.randomBytes(4).toString('hex')}`;
  getDb()
    .prepare(
      `INSERT INTO disruptions (
        id, raw_message, parser_source, disruption_type, resource_type, resource_id,
        resource_name, date, start_time, end_time, reason, status, affected_count,
        reported_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      id,
      input.rawMessage,
      input.parserSource,
      input.disruptionType,
      input.resourceType,
      input.resourceId,
      input.resourceName,
      input.date || getTodayISO(),
      input.startTime,
      input.endTime,
      input.reason,
      input.status || 'reported',
      input.affectedCount ?? 0,
      now
    );
  return getDisruptionById(id)!;
}

export function updateDisruption(
  id: string,
  input: Partial<{
    status: DisruptionStatus;
    affectedCount: number;
    resolutionSummary: string | null;
    resolvedAt: string | null;
  }>
): Disruption | null {
  const existing = getDisruptionById(id);
  if (!existing) return null;
  getDb()
    .prepare(
      `UPDATE disruptions SET
        status = ?, affected_count = ?, resolution_summary = ?, resolved_at = ?
      WHERE id = ?`
    )
    .run(
      input.status !== undefined ? input.status : existing.status,
      input.affectedCount !== undefined ? input.affectedCount : existing.affectedCount,
      input.resolutionSummary !== undefined ? input.resolutionSummary : existing.resolutionSummary,
      input.resolvedAt !== undefined ? input.resolvedAt : existing.resolvedAt,
      id
    );
  return getDisruptionById(id);
}

export function listTimetableChanges(): TimetableChange[] {
  const rows = getDb()
    .prepare(
      `SELECT
        tc.*,
        c.name AS class_name,
        s.name AS subject_name
      FROM timetable_changes tc
      JOIN timetable tt ON tt.id = tc.timetable_id
      JOIN classes c ON c.id = tt.class_id
      JOIN subjects s ON s.id = tt.subject_id
      ORDER BY tc.approved_at DESC`
    )
    .all() as Record<string, unknown>[];

  return rows.map((r) => ({
    id: String(r.id),
    disruptionId: String(r.disruption_id),
    timetableId: String(r.timetable_id),
    changeType: String(r.change_type) as TimetableChange['changeType'],
    className: String(r.class_name),
    subjectName: String(r.subject_name),
    originalTeacherId: String(r.original_teacher_id),
    originalTeacherName: String(r.original_teacher_name),
    newTeacherId: String(r.new_teacher_id),
    newTeacherName: String(r.new_teacher_name),
    originalRoomId: String(r.original_room_id),
    originalRoomName: String(r.original_room_name),
    newRoomId: String(r.new_room_id),
    newRoomName: String(r.new_room_name),
    originalStartTime: String(r.original_start_time),
    originalEndTime: String(r.original_end_time),
    newStartTime: String(r.new_start_time),
    newEndTime: String(r.new_end_time),
    reason: String(r.reason),
    validationPassed: Boolean(r.validation_passed),
    validationDetails: parseJson<ValidationCheckResult[]>(r.validation_details, []),
    approvedBy: String(r.approved_by),
    approvedAt: String(r.approved_at),
  }));
}

export function listNotifications(): StudentNotification[] {
  const rows = getDb()
    .prepare('SELECT * FROM notifications ORDER BY created_at DESC')
    .all() as Record<string, unknown>[];
  return rows.map(mapNotification);
}

export function getNotificationById(id: string): StudentNotification | null {
  const row = getDb().prepare('SELECT * FROM notifications WHERE id = ?').get(id) as Record<string, unknown> | undefined;
  return row ? mapNotification(row) : null;
}

export function updateNotification(
  id: string,
  input: Partial<{ title: string; message: string; status: 'draft' | 'sent' }>
): StudentNotification | null {
  const existing = getNotificationById(id);
  if (!existing) return null;
  const now = new Date().toISOString();
  const status = input.status ?? existing.status;
  const sentAt = status === 'sent' ? existing.sentAt || now : null;
  getDb()
    .prepare(
      `UPDATE notifications SET title = ?, message = ?, status = ?, sent_at = ?, updated_at = ? WHERE id = ?`
    )
    .run(
      input.title !== undefined ? input.title : existing.title,
      input.message !== undefined ? input.message : existing.message,
      status,
      sentAt,
      now,
      id
    );
  return getNotificationById(id);
}

export interface ApprovedChangePayload {
  timetableId: string;
  newTeacherId: string;
  newRoomId: string;
  newStartTime: string;
  newEndTime: string;
  reason: string;
  changeType: TimetableChange['changeType'];
  validationDetails: ValidationCheckResult[];
}

export function commitRecoveryTransaction(params: {
  disruptionId: string;
  changes: ApprovedChangePayload[];
  approvedBy?: string;
  notices: Array<{
    timetableId: string;
    targetClass: string;
    subjectName: string;
    date: string;
    timeRange: string;
    title: string;
    message: string;
  }>;
}): {
  updatedEntries: TimetableEntry[];
  createdChanges: TimetableChange[];
  createdNotifications: StudentNotification[];
} {
  return runInTransaction((db) => {
    const now = new Date().toISOString();
    const disruption = getDisruptionById(params.disruptionId);
    if (!disruption) {
      throw new Error('Disruption not found.');
    }

    // Record resource unavailability window from the approved disruption
    if (disruption.resourceType === 'teacher' && disruption.resourceId) {
      const tRow = db.prepare('SELECT unavailable_windows FROM teachers WHERE id = ?').get(disruption.resourceId) as
        | { unavailable_windows: string }
        | undefined;
      if (tRow) {
        const windows = parseJson<TimeWindow[]>(tRow.unavailable_windows, []);
        const already = windows.some(
          (w) => w.start === disruption.startTime && w.end === disruption.endTime
        );
        if (!already) {
          windows.push({
            start: disruption.startTime,
            end: disruption.endTime,
            reason: disruption.reason || disruption.rawMessage,
          });
        }
        const isFullDay = disruption.startTime <= '10:00' && disruption.endTime >= '13:00';
        db.prepare('UPDATE teachers SET unavailable_windows = ?, status = ?, updated_at = ? WHERE id = ?').run(
          JSON.stringify(windows),
          isFullDay ? 'on_leave' : 'partial_leave',
          now,
          disruption.resourceId
        );
      }
    } else if (disruption.resourceType === 'room' && disruption.resourceId) {
      const rRow = db.prepare('SELECT unavailable_windows FROM rooms WHERE id = ?').get(disruption.resourceId) as
        | { unavailable_windows: string }
        | undefined;
      if (rRow) {
        const windows = parseJson<TimeWindow[]>(rRow.unavailable_windows, []);
        const already = windows.some(
          (w) => w.start === disruption.startTime && w.end === disruption.endTime
        );
        if (!already) {
          windows.push({
            start: disruption.startTime,
            end: disruption.endTime,
            reason: disruption.reason || disruption.rawMessage,
          });
        }
        const isFullDay = disruption.startTime <= '10:00' && disruption.endTime >= '13:00';
        const nextStatus =
          disruption.disruptionType === 'lab_equipment_failure'
            ? 'maintenance'
            : isFullDay
            ? 'unavailable'
            : 'maintenance';
        db.prepare('UPDATE rooms SET unavailable_windows = ?, status = ?, updated_at = ? WHERE id = ?').run(
          JSON.stringify(windows),
          nextStatus,
          now,
          disruption.resourceId
        );
      }
    }

    const changeIdsByTimetable = new Map<string, string>();
    const createdChangeIds: string[] = [];

    for (const ch of params.changes) {
      const currentRow = db
        .prepare(
          `SELECT tt.*, t.name AS teacher_name, r.name AS room_name
           FROM timetable tt
           JOIN teachers t ON t.id = tt.teacher_id
           JOIN rooms r ON r.id = tt.room_id
           WHERE tt.id = ?`
        )
        .get(ch.timetableId) as Record<string, unknown> | undefined;

      if (!currentRow) {
        throw new Error(`Timetable entry ${ch.timetableId} not found.`);
      }

      const newTeacher = db.prepare('SELECT id, name FROM teachers WHERE id = ?').get(ch.newTeacherId) as
        | { id: string; name: string }
        | undefined;
      const newRoom = db.prepare('SELECT id, name FROM rooms WHERE id = ?').get(ch.newRoomId) as
        | { id: string; name: string }
        | undefined;
      if (!newTeacher || !newRoom) {
        throw new Error('Replacement teacher or room does not exist.');
      }

      // Preserve the very first original assignment across multiple disruptions, while also
      // storing exact step-by-step before/after in timetable_changes
      const origTeacherId = currentRow.original_teacher_id
        ? String(currentRow.original_teacher_id)
        : String(currentRow.teacher_id);
      const origRoomId = currentRow.original_room_id
        ? String(currentRow.original_room_id)
        : String(currentRow.room_id);
      const origStart = currentRow.original_start_time
        ? String(currentRow.original_start_time)
        : String(currentRow.start_time);
      const origEnd = currentRow.original_end_time
        ? String(currentRow.original_end_time)
        : String(currentRow.end_time);

      db.prepare(
        `UPDATE timetable SET
          teacher_id = ?, room_id = ?, start_time = ?, end_time = ?,
          status = 'rescheduled',
          original_teacher_id = ?, original_room_id = ?,
          original_start_time = ?, original_end_time = ?,
          last_disruption_id = ?, change_reason = ?,
          is_modified = 1, version = version + 1, updated_at = ?
        WHERE id = ?`
      ).run(
        ch.newTeacherId,
        ch.newRoomId,
        ch.newStartTime,
        ch.newEndTime,
        origTeacherId,
        origRoomId,
        origStart,
        origEnd,
        params.disruptionId,
        ch.reason,
        now,
        ch.timetableId
      );

      const changeId = `chg-${crypto.randomBytes(4).toString('hex')}`;
      createdChangeIds.push(changeId);
      changeIdsByTimetable.set(ch.timetableId, changeId);

      db.prepare(
        `INSERT INTO timetable_changes (
          id, disruption_id, timetable_id, change_type,
          original_teacher_id, original_teacher_name,
          new_teacher_id, new_teacher_name,
          original_room_id, original_room_name,
          new_room_id, new_room_name,
          original_start_time, original_end_time,
          new_start_time, new_end_time,
          reason, validation_passed, validation_details,
          approved_by, approved_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?)`
      ).run(
        changeId,
        params.disruptionId,
        ch.timetableId,
        ch.changeType,
        String(currentRow.teacher_id),
        String(currentRow.teacher_name),
        newTeacher.id,
        newTeacher.name,
        String(currentRow.room_id),
        String(currentRow.room_name),
        newRoom.id,
        newRoom.name,
        String(currentRow.start_time),
        String(currentRow.end_time),
        ch.newStartTime,
        ch.newEndTime,
        ch.reason,
        JSON.stringify(ch.validationDetails),
        params.approvedBy || 'Dr. A. Kulkarni (Coordinator)',
        now
      );
    }

    const createdNoticeIds: string[] = [];
    for (const notice of params.notices) {
      const noticeId = `ntf-${crypto.randomBytes(4).toString('hex')}`;
      createdNoticeIds.push(noticeId);
      db.prepare(
        `INSERT INTO notifications (
          id, disruption_id, timetable_change_id, target_class, subject_name,
          date, time_range, title, message, status, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'draft', ?, ?)`
      ).run(
        noticeId,
        params.disruptionId,
        changeIdsByTimetable.get(notice.timetableId) || null,
        notice.targetClass,
        notice.subjectName,
        notice.date,
        notice.timeRange,
        notice.title,
        notice.message,
        now,
        now
      );
    }

    db.prepare(
      `UPDATE disruptions SET status = 'resolved', resolution_summary = ?, resolved_at = ? WHERE id = ?`
    ).run(
      `Applied ${params.changes.length} validated change(s) transactionally and generated ${params.notices.length} student notice(s).`,
      now,
      params.disruptionId
    );

    const updatedEntries = listTimetableEntries(disruption.date);
    const createdChanges = listTimetableChanges().filter((c) => createdChangeIds.includes(c.id));
    const createdNotifications = listNotifications().filter((n) => createdNoticeIds.includes(n.id));

    return { updatedEntries, createdChanges, createdNotifications };
  });
}

export function getActiveDateMeta(): { date: string; dayOfWeek: string } {
  const date = getTodayISO();
  return { date, dayOfWeek: getDayOfWeek(date) };
}
