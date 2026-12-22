import { Router } from 'express';
import { z } from 'zod';
import { getAiProviderStatus, parseDisruptionMessage } from '../ai/disruptionParser.js';
import { getDb, getDbPath, resetAndSeedDatabase } from '../db/index.js';
import { getSupabaseStatus } from '../db/supabase.js';
import {
  commitRecoveryTransaction,
  createDisruption,
  createRoom,
  createTeacher,
  deleteRoom,
  deleteTeacher,
  getActiveDateMeta,
  getDisruptionById,
  getRoomById,
  getTeacherById,
  listClasses,
  listDisruptions,
  listNotifications,
  listRooms,
  listSubjects,
  listTeachers,
  listTimetableChanges,
  listTimetableEntries,
  updateDisruption,
  updateNotification,
  updateRoom,
  updateTeacher,
  updateTimetableEntryStatus,
  type ApprovedChangePayload,
} from '../db/repository.js';
import {
  authenticateUser,
  createFacultyAnnouncement,
  createStudentRequest,
  deleteSession,
  listStudentRequests,
  reviewStudentRequest,
} from '../db/authRepository.js';
import {
  listAttendance,
  listMessages,
  createMessage,
  updateAttendanceStatus,
  updateMessageStatus,
} from '../db/workspaceRepository.js';
import {
  extractBearerToken,
  requireAuth,
  requireRole,
  type AuthedRequest,
} from '../middleware/auth.js';
import { buildStudentNotice } from '../engine/notices.js';
import { buildRecoveryPlan } from '../engine/scheduler.js';
import {
  validateFullTimetable,
  validateSingleAssignment,
  type ExtraUnavailableBlock,
} from '../engine/validator.js';
import type { DashboardSummary, TimetableChange } from '../types.js';

export const apiRouter = Router();

const timeWindowSchema = z.object({
  start: z.string().regex(/^\d{2}:\d{2}$/),
  end: z.string().regex(/^\d{2}:\d{2}$/),
  reason: z.string().optional(),
});

// Health & meta (public)
apiRouter.get('/health', (_req, res) => {
  res.json({
    ok: true,
    ...getActiveDateMeta(),
    ai: getAiProviderStatus(),
    database: {
      ...getSupabaseStatus(),
      sqlitePath: getDbPath(),
    },
  });
});

// Authentication (public login)
apiRouter.post('/auth/login', (req, res) => {
  const schema = z.object({
    email: z.string().email(),
    password: z.string().min(1),
    role: z.enum(['faculty', 'student']).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please enter a valid email and password.' });
    return;
  }
  const result = authenticateUser(parsed.data.email, parsed.data.password, parsed.data.role);
  if ('error' in result) {
    res.status(result.status).json({ error: result.error });
    return;
  }
  res.json(result);
});

// All routes below require a valid authenticated session token
apiRouter.use(requireAuth);

apiRouter.get('/auth/me', (req: AuthedRequest, res) => {
  res.json({ user: req.user });
});

apiRouter.post('/auth/logout', (req: AuthedRequest, res) => {
  const token = extractBearerToken(req);
  deleteSession(token);
  res.json({ ok: true });
});

// Student Requests (accessible to both roles; scoped by role)
apiRouter.get('/requests', (req: AuthedRequest, res) => {
  res.json(listStudentRequests(req.user));
});

apiRouter.post('/requests', (req: AuthedRequest, res) => {
  const schema = z.object({
    className: z.string().min(1).optional(),
    subject: z.string().min(1),
    currentSlot: z.string().min(1),
    requestedChange: z.string().min(3),
    reason: z.string().min(3),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please fill in all request fields.' });
    return;
  }
  const user = req.user!;
  const created = createStudentRequest({
    studentId: user.id,
    studentName: user.name,
    rollNo: user.rollNo || '',
    className: user.className || parsed.data.className || 'SY-A',
    subject: parsed.data.subject.trim(),
    currentSlot: parsed.data.currentSlot.trim(),
    requestedChange: parsed.data.requestedChange.trim(),
    reason: parsed.data.reason.trim(),
  });
  res.status(201).json(created);
});

// Strict RBAC guard: students are read-only on all resources below (only Faculty can mutate!)
const STUDENT_ALLOWED_GET_PATHS = new Set([
  '/timetable',
  '/notifications',
  '/messages',
  '/classes',
  '/subjects',
  '/teachers',
  '/rooms',
]);

apiRouter.use((req: AuthedRequest, res, next) => {
  if (req.user?.role === 'faculty') {
    next();
    return;
  }
  if (req.method === 'GET' && STUDENT_ALLOWED_GET_PATHS.has(req.path)) {
    next();
    return;
  }
  res.status(403).json({
    error: 'Forbidden: Student accounts have read-only access and cannot modify timetable or faculty records.',
  });
});

// Faculty review of student timetable change requests
apiRouter.patch('/requests/:id', requireRole('faculty'), (req: AuthedRequest, res) => {
  const schema = z.object({
    status: z.enum(['Approved', 'Rejected']),
    facultyNote: z.string().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid review payload.' });
    return;
  }
  const updated = reviewStudentRequest(String(req.params.id), {
    status: parsed.data.status,
    facultyNote: parsed.data.facultyNote,
    reviewedBy: req.user!.name,
  });
  if (!updated) {
    res.status(404).json({ error: 'Request not found.' });
    return;
  }
  res.json(updated);
});

// Faculty direct announcement sender (persisted as sent notification visible to students)
apiRouter.post('/notifications', requireRole('faculty'), (req, res) => {
  const schema = z.object({
    targetClass: z.string().min(1),
    subjectName: z.string().min(1),
    title: z.string().min(2),
    message: z.string().min(3),
    date: z.string().optional(),
    timeRange: z.string().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please complete title, class, subject, and message.' });
    return;
  }
  const created = createFacultyAnnouncement({
    targetClass: parsed.data.targetClass.trim(),
    subjectName: parsed.data.subjectName.trim(),
    title: parsed.data.title.trim(),
    message: parsed.data.message.trim(),
    date: parsed.data.date || getActiveDateMeta().date,
    timeRange: parsed.data.timeRange || 'Notice',
  });
  res.status(201).json(created);
});

// Dashboard summary
apiRouter.get('/dashboard', (_req, res) => {
  const { date, dayOfWeek } = getActiveDateMeta();
  const entries = listTimetableEntries(date);
  const teachers = listTeachers();
  const rooms = listRooms();
  const subjects = listSubjects();
  const disruptions = listDisruptions();
  const notifications = listNotifications();

  const report = validateFullTimetable(entries, teachers, rooms, subjects, date);
  const summary: DashboardSummary = {
    date,
    dayOfWeek,
    totalLecturesToday: entries.length,
    facultyTotal: teachers.length,
    facultyAvailable: teachers.filter((t) => t.status === 'available').length,
    activeDisruptions: disruptions.filter((d) =>
      ['reported', 'in_recovery', 'needs_clarification', 'no_solution'].includes(d.status)
    ).length,
    recoveredLectures: entries.filter((e) => e.isModified && e.status === 'rescheduled').length,
    pendingApprovals: disruptions.filter((d) => d.status === 'in_recovery').length,
    completedLectures: entries.filter((e) => e.status === 'completed').length,
    conflictCount: report.conflictCount,
    unreadNotifications: notifications.filter((n) => n.status === 'draft').length,
  };

  res.json({
    summary,
    timetable: entries,
    recentDisruptions: disruptions.slice(0, 6),
    conflictReport: report,
  });
});

// Timetable
apiRouter.get('/timetable', (req, res) => {
  const date = typeof req.query.date === 'string' ? req.query.date : getActiveDateMeta().date;
  res.json({
    date,
    dayOfWeek: getActiveDateMeta().dayOfWeek,
    entries: listTimetableEntries(date),
    classes: listClasses(),
    subjects: listSubjects(),
    teachers: listTeachers(),
    rooms: listRooms(),
  });
});

apiRouter.patch('/timetable/:id/status', (req, res) => {
  const schema = z.object({ status: z.enum(['normal', 'affected', 'rescheduled', 'completed']) });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid status value.' });
    return;
  }
  updateTimetableEntryStatus(req.params.id, parsed.data.status);
  res.json({ ok: true });
});

// Direct faculty timetable edit (validates clashes before saving!)
apiRouter.patch('/timetable/:id', requireRole('faculty'), (req: AuthedRequest, res) => {
  const schema = z.object({
    teacherId: z.string().min(1),
    roomId: z.string().min(1),
    startTime: z.string().regex(/^\d{2}:\d{2}$/),
    endTime: z.string().regex(/^\d{2}:\d{2}$/),
    reason: z.string().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid timetable update payload.' });
    return;
  }
  if (parsed.data.startTime >= parsed.data.endTime) {
    res.status(400).json({ error: 'End time must be after start time.' });
    return;
  }
  const entries = listTimetableEntries();
  const existing = entries.find((e) => e.id === req.params.id);
  if (!existing) {
    res.status(404).json({ error: 'Timetable entry not found.' });
    return;
  }
  const teachers = listTeachers();
  const rooms = listRooms();
  const teachersMap = new Map(teachers.map((t) => [t.id, t]));
  const roomsMap = new Map(rooms.map((r) => [r.id, r]));

  const checks = validateSingleAssignment(
    {
      timetableId: existing.id,
      classId: existing.classId,
      className: existing.className,
      subjectId: existing.subjectId,
      subjectName: existing.subjectName,
      subjectType: existing.subjectType,
      requiredRoomType: existing.requiredRoomType,
      requiredEquipment: existing.requiredEquipment,
      teacherId: parsed.data.teacherId,
      roomId: parsed.data.roomId,
      startTime: parsed.data.startTime,
      endTime: parsed.data.endTime,
      originalTeacherId:
        existing.teacherId === parsed.data.teacherId &&
        existing.startTime === parsed.data.startTime &&
        existing.endTime === parsed.data.endTime
          ? existing.teacherId
          : undefined,
      originalRoomId:
        existing.roomId === parsed.data.roomId &&
        existing.startTime === parsed.data.startTime &&
        existing.endTime === parsed.data.endTime
          ? existing.roomId
          : undefined,
      originalStartTime: existing.startTime,
      originalEndTime: existing.endTime,
    },
    entries,
    teachersMap,
    roomsMap
  );

  // Block hard clashes (teacher/class/room clash + classroom-for-lab)
  const hardFails = checks.filter(
    (c) =>
      !c.passed &&
      ['TEACHER_CLASH', 'CLASS_CLASH', 'ROOM_CLASH', 'ROOM_SUITABILITY'].includes(c.rule)
  );
  if (hardFails.length > 0) {
    res.status(422).json({
      error: `Schedule update rejected: ${hardFails[0].message}`,
      failedChecks: hardFails,
    });
    return;
  }

  const now = new Date().toISOString();
  getDb()
    .prepare(
      `UPDATE timetable SET
        teacher_id = ?, room_id = ?, start_time = ?, end_time = ?,
        status = 'rescheduled',
        original_teacher_id = COALESCE(original_teacher_id, ?),
        original_room_id = COALESCE(original_room_id, ?),
        original_start_time = COALESCE(original_start_time, ?),
        original_end_time = COALESCE(original_end_time, ?),
        change_reason = ?,
        is_modified = 1,
        version = version + 1,
        updated_at = ?
      WHERE id = ?`
    )
    .run(
      parsed.data.teacherId,
      parsed.data.roomId,
      parsed.data.startTime,
      parsed.data.endTime,
      existing.teacherId,
      existing.roomId,
      existing.startTime,
      existing.endTime,
      parsed.data.reason?.trim() || `Updated directly by ${req.user!.name}`,
      now,
      existing.id
    );

  const updated = listTimetableEntries().find((e) => e.id === existing.id);
  res.json({ ok: true, entry: updated });
});

// Reference entities
apiRouter.get('/classes', (_req, res) => res.json(listClasses()));
apiRouter.get('/subjects', (_req, res) => res.json(listSubjects()));

// Teachers CRUD
apiRouter.get('/teachers', (_req, res) => res.json(listTeachers()));

apiRouter.post('/teachers', (req, res) => {
  const schema = z.object({
    name: z.string().min(2),
    honorific: z.string().optional(),
    department: z.string().optional(),
    email: z.string().optional(),
    qualifications: z.array(z.string()).optional(),
    qualificationsVerified: z.boolean().optional(),
    qualificationNotes: z.string().optional(),
    freeWindows: z.array(timeWindowSchema).optional(),
    unavailableWindows: z.array(timeWindowSchema).optional(),
    status: z.enum(['available', 'partial_leave', 'on_leave']).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid teacher payload.', details: parsed.error.flatten() });
    return;
  }
  try {
    const teacher = createTeacher(parsed.data);
    res.status(201).json(teacher);
  } catch (err) {
    res.status(409).json({ error: err instanceof Error ? err.message : 'Teacher already exists.' });
  }
});

apiRouter.patch('/teachers/:id', (req, res) => {
  const schema = z.object({
    name: z.string().min(2).optional(),
    honorific: z.string().optional(),
    department: z.string().optional(),
    email: z.string().optional(),
    qualifications: z.array(z.string()).optional(),
    qualificationsVerified: z.boolean().optional(),
    qualificationNotes: z.string().optional(),
    freeWindows: z.array(timeWindowSchema).optional(),
    unavailableWindows: z.array(timeWindowSchema).optional(),
    status: z.enum(['available', 'partial_leave', 'on_leave']).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid update payload.', details: parsed.error.flatten() });
    return;
  }
  const updated = updateTeacher(req.params.id, parsed.data);
  if (!updated) {
    res.status(404).json({ error: 'Teacher not found.' });
    return;
  }
  res.json(updated);
});

apiRouter.delete('/teachers/:id', (req, res) => {
  const result = deleteTeacher(req.params.id);
  if (!result.deleted) {
    res.status(result.error ? 409 : 404).json({ error: result.error || 'Teacher not found.' });
    return;
  }
  res.json({ ok: true });
});

// Rooms CRUD
apiRouter.get('/rooms', (_req, res) => res.json(listRooms()));

apiRouter.post('/rooms', (req, res) => {
  const schema = z.object({
    name: z.string().min(1),
    type: z.enum(['classroom', 'lab']),
    building: z.string().optional(),
    capacity: z.number().int().min(0).optional(),
    equipment: z.array(z.string()).optional(),
    computersTotal: z.number().int().min(0).optional(),
    computersWorking: z.number().int().min(0).optional(),
    equipmentVerified: z.boolean().optional(),
    freeWindows: z.array(timeWindowSchema).optional(),
    unavailableWindows: z.array(timeWindowSchema).optional(),
    status: z.enum(['available', 'maintenance', 'unavailable']).optional(),
    notes: z.string().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid room payload.', details: parsed.error.flatten() });
    return;
  }
  try {
    const room = createRoom(parsed.data);
    res.status(201).json(room);
  } catch (err) {
    res.status(409).json({ error: err instanceof Error ? err.message : 'Room already exists.' });
  }
});

apiRouter.patch('/rooms/:id', (req, res) => {
  const schema = z.object({
    name: z.string().min(1).optional(),
    type: z.enum(['classroom', 'lab']).optional(),
    building: z.string().optional(),
    capacity: z.number().int().min(0).optional(),
    equipment: z.array(z.string()).optional(),
    computersTotal: z.number().int().min(0).optional(),
    computersWorking: z.number().int().min(0).optional(),
    equipmentVerified: z.boolean().optional(),
    freeWindows: z.array(timeWindowSchema).optional(),
    unavailableWindows: z.array(timeWindowSchema).optional(),
    status: z.enum(['available', 'maintenance', 'unavailable']).optional(),
    notes: z.string().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid update payload.', details: parsed.error.flatten() });
    return;
  }
  const updated = updateRoom(req.params.id, parsed.data);
  if (!updated) {
    res.status(404).json({ error: 'Room not found.' });
    return;
  }
  res.json(updated);
});

apiRouter.delete('/rooms/:id', (req, res) => {
  const result = deleteRoom(req.params.id);
  if (!result.deleted) {
    res.status(result.error ? 409 : 404).json({ error: result.error || 'Room not found.' });
    return;
  }
  res.json({ ok: true });
});

// Conflict Checker
apiRouter.get('/conflicts', (req, res) => {
  const date = typeof req.query.date === 'string' ? req.query.date : getActiveDateMeta().date;
  const report = validateFullTimetable(
    listTimetableEntries(date),
    listTeachers(),
    listRooms(),
    listSubjects(),
    date
  );
  res.json(report);
});

// Disruptions
apiRouter.get('/disruptions', (_req, res) => {
  res.json(listDisruptions());
});

apiRouter.post('/disruptions/parse', async (req, res) => {
  const schema = z.object({ message: z.string().min(2) });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please enter a disruption description.' });
    return;
  }
  const result = await parseDisruptionMessage(parsed.data.message, listTeachers(), listRooms());
  res.json(result);
});

apiRouter.post('/disruptions/analyze', (req, res) => {
  const schema = z.object({
    rawMessage: z.string().min(1),
    parserSource: z.string().optional(),
    disruptionType: z.enum(['faculty_leave', 'room_unavailable', 'lab_equipment_failure', 'other']),
    resourceType: z.enum(['teacher', 'room']),
    resourceId: z.string().min(1),
    resourceName: z.string().min(1),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    startTime: z.string().regex(/^\d{2}:\d{2}$/),
    endTime: z.string().regex(/^\d{2}:\d{2}$/),
    reason: z.string().optional(),
    existingDisruptionId: z.string().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Missing or invalid disruption parameters.', details: parsed.error.flatten() });
    return;
  }

  if (parsed.data.startTime >= parsed.data.endTime) {
    res.status(400).json({ error: 'End time must be after start time.' });
    return;
  }

  const entries = listTimetableEntries(parsed.data.date);
  const teachers = listTeachers();
  const rooms = listRooms();

  let disruption = parsed.data.existingDisruptionId
    ? getDisruptionById(parsed.data.existingDisruptionId)
    : null;

  if (!disruption) {
    disruption = createDisruption({
      rawMessage: parsed.data.rawMessage,
      parserSource: parsed.data.parserSource || 'deterministic-nlp',
      disruptionType: parsed.data.disruptionType,
      resourceType: parsed.data.resourceType,
      resourceId: parsed.data.resourceId,
      resourceName: parsed.data.resourceName,
      date: parsed.data.date,
      startTime: parsed.data.startTime,
      endTime: parsed.data.endTime,
      reason: parsed.data.reason || parsed.data.rawMessage,
      status: 'in_recovery',
    });
  }

  const analysis = buildRecoveryPlan(disruption, entries, teachers, rooms);
  const nextStatus =
    analysis.affectedCount === 0
      ? 'resolved'
      : analysis.canFullyResolve
      ? 'in_recovery'
      : 'no_solution';

  const summary =
    analysis.affectedCount === 0
      ? 'No scheduled lectures overlap with this disruption window. Zero changes required.'
      : analysis.canFullyResolve
      ? `${analysis.affectedCount} lecture(s) affected. Validated recovery suggestions are ready for approval.`
      : `${analysis.affectedCount} lecture(s) affected. One or more lectures lack a verified conflict-free replacement.`;

  const updatedDisruption = updateDisruption(disruption.id, {
    affectedCount: analysis.affectedCount,
    status: nextStatus,
    resolutionSummary: summary,
    resolvedAt: analysis.affectedCount === 0 ? new Date().toISOString() : null,
  })!;

  res.json({
    ...analysis,
    disruption: updatedDisruption,
  });
});

// Re-run analysis on an existing disruption (e.g., after coordinator verifies faculty qualification or lab equipment!)
apiRouter.get('/disruptions/:id/analysis', (req, res) => {
  const disruption = getDisruptionById(req.params.id);
  if (!disruption) {
    res.status(404).json({ error: 'Disruption not found.' });
    return;
  }
  const entries = listTimetableEntries(disruption.date);
  const teachers = listTeachers();
  const rooms = listRooms();
  const analysis = buildRecoveryPlan(disruption, entries, teachers, rooms);

  if (disruption.status !== 'resolved' && disruption.status !== 'dismissed') {
    const nextStatus =
      analysis.affectedCount === 0
        ? 'resolved'
        : analysis.canFullyResolve
        ? 'in_recovery'
        : 'no_solution';
    const updated = updateDisruption(disruption.id, {
      affectedCount: analysis.affectedCount,
      status: nextStatus,
    });
    if (updated) {
      analysis.disruption = updated;
    }
  }

  res.json(analysis);
});

apiRouter.post('/disruptions/:id/dismiss', (req, res) => {
  const updated = updateDisruption(req.params.id, {
    status: 'dismissed',
    resolutionSummary: 'Dismissed by coordinator. Timetable unchanged.',
  });
  if (!updated) {
    res.status(404).json({ error: 'Disruption not found.' });
    return;
  }
  res.json(updated);
});

// Independent transactional approval endpoint
apiRouter.post('/disruptions/:id/approve', (req, res) => {
  const schema = z.object({
    approvedBy: z.string().optional(),
    selections: z
      .array(
        z.object({
          timetableId: z.string().min(1),
          teacherId: z.string().min(1),
          roomId: z.string().min(1),
          startTime: z.string().regex(/^\d{2}:\d{2}$/),
          endTime: z.string().regex(/^\d{2}:\d{2}$/),
          reason: z.string().optional(),
        })
      )
      .min(1),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please select at least one valid recovery change to approve.' });
    return;
  }

  const disruption = getDisruptionById(req.params.id);
  if (!disruption) {
    res.status(404).json({ error: 'Disruption not found.' });
    return;
  }

  const entries = listTimetableEntries(disruption.date);
  const teachers = listTeachers();
  const rooms = listRooms();
  const teachersMap = new Map(teachers.map((t) => [t.id, t]));
  const roomsMap = new Map(rooms.map((r) => [r.id, r]));

  const extraUnavailable: ExtraUnavailableBlock[] = disruption.resourceId
    ? [
        {
          resourceType: disruption.resourceType,
          resourceId: disruption.resourceId,
          startTime: disruption.startTime,
          endTime: disruption.endTime,
          reason: disruption.reason || disruption.rawMessage,
        },
      ]
    : [];

  // Create a virtual copy of the timetable to validate ALL proposed changes together!
  const virtualEntries = entries.map((e) => ({ ...e }));
  const payloads: ApprovedChangePayload[] = [];
  const notices: Array<{
    timetableId: string;
    targetClass: string;
    subjectName: string;
    date: string;
    timeRange: string;
    title: string;
    message: string;
  }> = [];

  for (const sel of parsed.data.selections) {
    const target = virtualEntries.find((e) => e.id === sel.timetableId);
    if (!target) {
      res.status(404).json({ error: `Timetable entry ${sel.timetableId} not found.` });
      return;
    }
    target.teacherId = sel.teacherId;
    target.roomId = sel.roomId;
    target.startTime = sel.startTime;
    target.endTime = sel.endTime;
  }

  for (const sel of parsed.data.selections) {
    const original = entries.find((e) => e.id === sel.timetableId)!;
    const newTeacher = getTeacherById(sel.teacherId);
    const newRoom = getRoomById(sel.roomId);
    if (!newTeacher || !newRoom) {
      res.status(400).json({ error: 'Invalid teacher or room selection.' });
      return;
    }

    const isOriginalTeacherSlot =
      original.teacherId === sel.teacherId &&
      original.startTime === sel.startTime &&
      original.endTime === sel.endTime;
    const isOriginalRoomSlot =
      original.roomId === sel.roomId &&
      original.startTime === sel.startTime &&
      original.endTime === sel.endTime;

    const checks = validateSingleAssignment(
      {
        timetableId: original.id,
        classId: original.classId,
        className: original.className,
        subjectId: original.subjectId,
        subjectName: original.subjectName,
        subjectType: original.subjectType,
        requiredRoomType: original.requiredRoomType,
        requiredEquipment: original.requiredEquipment,
        teacherId: sel.teacherId,
        roomId: sel.roomId,
        startTime: sel.startTime,
        endTime: sel.endTime,
        originalTeacherId: isOriginalTeacherSlot ? original.teacherId : undefined,
        originalRoomId: isOriginalRoomSlot ? original.roomId : undefined,
        originalStartTime: original.startTime,
        originalEndTime: original.endTime,
      },
      virtualEntries,
      teachersMap,
      roomsMap,
      extraUnavailable
    );

    const failed = checks.filter((c) => !c.passed);
    if (failed.length > 0) {
      res.status(422).json({
        error: `Validation failed for ${original.className} ${original.subjectName}. Timetable update rejected.`,
        failedChecks: failed,
        allChecks: checks,
      });
      return;
    }

    const teacherChanged = sel.teacherId !== original.teacherId;
    const roomChanged = sel.roomId !== original.roomId;
    const timeChanged = sel.startTime !== original.startTime || sel.endTime !== original.endTime;
    const changeType: TimetableChange['changeType'] =
      (teacherChanged && roomChanged) || (teacherChanged && timeChanged) || (roomChanged && timeChanged)
        ? 'combined'
        : timeChanged
        ? 'slot_reschedule'
        : teacherChanged
        ? 'teacher_replacement'
        : 'room_replacement';

    payloads.push({
      timetableId: original.id,
      newTeacherId: sel.teacherId,
      newRoomId: sel.roomId,
      newStartTime: sel.startTime,
      newEndTime: sel.endTime,
      reason: sel.reason || `Recovered from disruption: ${disruption.rawMessage}`,
      changeType,
      validationDetails: checks,
    });

    notices.push({
      timetableId: original.id,
      ...buildStudentNotice({
        entry: original,
        newTeacher,
        newRoom,
        newStartTime: sel.startTime,
        newEndTime: sel.endTime,
        reason: sel.reason,
      }),
    });
  }

  try {
    const result = commitRecoveryTransaction({
      disruptionId: disruption.id,
      changes: payloads,
      approvedBy: parsed.data.approvedBy || 'Dr. A. Kulkarni (Coordinator)',
      notices,
    });
    res.json({
      ok: true,
      ...result,
      disruption: getDisruptionById(disruption.id),
    });
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Transactional update failed and was rolled back.',
    });
  }
});

// Change history
apiRouter.get('/changes', (_req, res) => {
  res.json(listTimetableChanges());
});

// Notifications
apiRouter.get('/notifications', (_req, res) => {
  res.json(listNotifications());
});

apiRouter.patch('/notifications/:id', (req, res) => {
  const schema = z.object({
    title: z.string().min(1).optional(),
    message: z.string().min(1).optional(),
    status: z.enum(['draft', 'sent']).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid notification update payload.' });
    return;
  }
  const updated = updateNotification(req.params.id, parsed.data);
  if (!updated) {
    res.status(404).json({ error: 'Notification not found.' });
    return;
  }
  res.json(updated);
});

// Messages (Persisted AI Classification Inbox)
apiRouter.get('/messages', (_req, res) => {
  res.json(listMessages());
});

apiRouter.post('/messages', (req, res) => {
  const schema = z.object({
    id: z.string().optional(),
    sender: z.string().min(1),
    senderRole: z.string().optional(),
    channel: z.string().optional(),
    rawText: z.string().min(1),
    timestamp: z.string().optional(),
    category: z.enum(['Cancellation', 'Rescheduling', 'Assignment', 'Announcement', 'Attendance', 'Other']),
    priority: z.enum(['High', 'Medium', 'Low']),
    status: z.enum(['Pending', 'In Review', 'Resolved']).optional(),
    confidence: z.number().min(0).max(100).optional(),
    entities: z.object({
      subject: z.string().nullable(),
      faculty: z.string().nullable(),
      date: z.string().nullable(),
      time: z.string().nullable(),
      classroom: z.string().nullable(),
    }),
    requiredAction: z.string().optional(),
    aiSummary: z.string().optional(),
    affectedClass: z.string().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid message payload.', details: parsed.error.flatten() });
    return;
  }
  const created = createMessage({
    id: parsed.data.id,
    sender: parsed.data.sender,
    senderRole: parsed.data.senderRole || 'Reported via Classifier',
    channel: parsed.data.channel || 'WhatsApp Group',
    rawText: parsed.data.rawText,
    timestamp: parsed.data.timestamp || new Date().toISOString(),
    category: parsed.data.category,
    priority: parsed.data.priority,
    status: parsed.data.status || 'Pending',
    confidence: parsed.data.confidence ?? 90,
    entities: parsed.data.entities,
    requiredAction: parsed.data.requiredAction || '',
    aiSummary: parsed.data.aiSummary || '',
    affectedClass: parsed.data.affectedClass,
  });
  res.status(201).json(created);
});

apiRouter.patch('/messages/:id', (req, res) => {
  const schema = z.object({
    status: z.enum(['Pending', 'In Review', 'Resolved']),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid status payload.' });
    return;
  }
  const updated = updateMessageStatus(req.params.id, parsed.data.status);
  if (!updated) {
    res.status(404).json({ error: 'Message not found.' });
    return;
  }
  res.json(updated);
});

// Attendance (Persisted)
apiRouter.get('/attendance', (_req, res) => {
  res.json(listAttendance());
});

apiRouter.patch('/attendance/:id', (req, res) => {
  const schema = z.object({
    status: z.enum(['Present', 'Absent', 'Late', 'Excused']),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid attendance status.' });
    return;
  }
  const updated = updateAttendanceStatus(req.params.id, parsed.data.status);
  if (!updated) {
    res.status(404).json({ error: 'Attendance record not found.' });
    return;
  }
  res.json(updated);
});

// Reset demo dataset
apiRouter.post('/demo/reset', (_req, res) => {
  resetAndSeedDatabase();
  res.json({
    ok: true,
    message: 'Reset database to the exact initial ClassRescue dataset.',
  });
});
