import {
  findOverlappingWindow,
  formatTimeRange,
  isCoveredByWindows,
  overlaps,
} from './time.js';
import type {
  ConflictReport,
  Room,
  Subject,
  Teacher,
  TimeWindow,
  TimetableEntry,
  ValidationCheckResult,
} from '../types.js';

export interface ProposedAssignment {
  timetableId: string;
  classId: string;
  className: string;
  subjectId: string;
  subjectName: string;
  subjectType: 'lecture' | 'lab';
  requiredRoomType: 'classroom' | 'lab';
  requiredEquipment: string[];
  teacherId: string;
  roomId: string;
  startTime: string;
  endTime: string;
  /** Keep track of original teacher/room so we don't falsely reject already-assigned lectures */
  originalTeacherId?: string;
  originalRoomId?: string;
  originalStartTime?: string;
  originalEndTime?: string;
}

export interface ExtraUnavailableBlock {
  resourceType: 'teacher' | 'room';
  resourceId: string;
  startTime: string;
  endTime: string;
  reason: string;
}

export function isTeacherQualifiedForSubject(teacher: Teacher, subjectName: string): {
  qualified: boolean;
  verified: boolean;
  reason: string;
} {
  const hasSubject = teacher.qualifications.some(
    (q) => q.trim().toLowerCase() === subjectName.trim().toLowerCase()
  );
  if (!hasSubject) {
    return {
      qualified: false,
      verified: teacher.qualificationsVerified,
      reason:
        teacher.qualifications.length === 0
          ? `${teacher.name} has no verified subject qualifications recorded yet.`
          : `${teacher.name} is verified for [${teacher.qualifications.join(', ')}], not ${subjectName}.`,
    };
  }
  if (!teacher.qualificationsVerified) {
    return {
      qualified: false,
      verified: false,
      reason: `${teacher.name}'s ${subjectName} qualification is pending coordinator verification.`,
    };
  }
  return {
    qualified: true,
    verified: true,
    reason: `${teacher.name} is verified to teach ${subjectName}.`,
  };
}

export function validateTeacherAvailability(
  teacher: Teacher,
  startTime: string,
  endTime: string,
  isOriginalSlot: boolean,
  extraUnavailable: ExtraUnavailableBlock[] = []
): ValidationCheckResult {
  const extraHit = extraUnavailable.find(
    (b) =>
      b.resourceType === 'teacher' &&
      b.resourceId === teacher.id &&
      overlaps(b.startTime, b.endTime, startTime, endTime)
  );
  if (extraHit) {
    return {
      rule: 'TEACHER_AVAILABILITY',
      label: 'Teacher Availability',
      passed: false,
      severity: 'conflict',
      message: `${teacher.name} is unavailable ${formatTimeRange(extraHit.startTime, extraHit.endTime)} (${extraHit.reason}).`,
      resolutionHint: `Select another qualified teacher free during ${formatTimeRange(startTime, endTime)}.`,
    };
  }

  const unavailHit = findOverlappingWindow(teacher.unavailableWindows, startTime, endTime);
  if (unavailHit) {
    return {
      rule: 'TEACHER_AVAILABILITY',
      label: 'Teacher Availability',
      passed: false,
      severity: 'conflict',
      message: `${teacher.name} is marked unavailable ${formatTimeRange(unavailHit.start, unavailHit.end)}${unavailHit.reason ? ` (${unavailHit.reason})` : ''}.`,
      resolutionHint: `Assign a different faculty member available during ${formatTimeRange(startTime, endTime)}.`,
    };
  }

  if (teacher.status === 'on_leave') {
    return {
      rule: 'TEACHER_AVAILABILITY',
      label: 'Teacher Availability',
      passed: false,
      severity: 'conflict',
      message: `${teacher.name} is currently marked On Leave.`,
      resolutionHint: 'Assign an available replacement teacher.',
    };
  }

  if (!isOriginalSlot && !isCoveredByWindows(teacher.freeWindows, startTime, endTime)) {
    const freeText =
      teacher.freeWindows.length > 0
        ? teacher.freeWindows.map((w) => formatTimeRange(w.start, w.end)).join(', ')
        : 'none recorded';
    return {
      rule: 'TEACHER_AVAILABILITY',
      label: 'Teacher Availability',
      passed: false,
      severity: 'conflict',
      message: `${teacher.name} is not listed as free during ${formatTimeRange(startTime, endTime)} (free windows: ${freeText}).`,
      resolutionHint: `Verify ${teacher.name}'s availability in Faculty Management or choose a teacher free in this period.`,
    };
  }

  return {
    rule: 'TEACHER_AVAILABILITY',
    label: 'Teacher Availability',
    passed: true,
    severity: 'pass',
    message: `${teacher.name} is available during ${formatTimeRange(startTime, endTime)}.`,
  };
}

export function validateRoomAvailability(
  room: Room,
  startTime: string,
  endTime: string,
  isOriginalSlot: boolean,
  extraUnavailable: ExtraUnavailableBlock[] = []
): ValidationCheckResult {
  const displayName = room.type === 'classroom' ? `Room ${room.name}` : room.name;

  const extraHit = extraUnavailable.find(
    (b) =>
      b.resourceType === 'room' &&
      b.resourceId === room.id &&
      overlaps(b.startTime, b.endTime, startTime, endTime)
  );
  if (extraHit) {
    return {
      rule: 'ROOM_AVAILABILITY',
      label: 'Room Availability',
      passed: false,
      severity: 'conflict',
      message: `${displayName} is unavailable ${formatTimeRange(extraHit.startTime, extraHit.endTime)} (${extraHit.reason}).`,
      resolutionHint: `Move the session to another available ${room.type} or reschedule the period.`,
    };
  }

  const unavailHit = findOverlappingWindow(room.unavailableWindows, startTime, endTime);
  if (unavailHit) {
    return {
      rule: 'ROOM_AVAILABILITY',
      label: 'Room Availability',
      passed: false,
      severity: 'conflict',
      message: `${displayName} is marked unavailable ${formatTimeRange(unavailHit.start, unavailHit.end)}${unavailHit.reason ? ` (${unavailHit.reason})` : ''}.`,
      resolutionHint: `Select an alternative ${room.type} or reschedule to a free window.`,
    };
  }

  if (room.status === 'unavailable' || room.status === 'maintenance') {
    if (isOriginalSlot) {
      return {
        rule: 'ROOM_AVAILABILITY',
        label: 'Room Availability',
        passed: false,
        severity: 'conflict',
        message: `${displayName} status is currently "${room.status}".`,
        resolutionHint: `Relocate the session to an available ${room.type}.`,
      };
    }
  }

  if (!isOriginalSlot && !isCoveredByWindows(room.freeWindows, startTime, endTime)) {
    const freeText =
      room.freeWindows.length > 0
        ? room.freeWindows.map((w) => formatTimeRange(w.start, w.end)).join(', ')
        : 'none recorded';
    return {
      rule: 'ROOM_AVAILABILITY',
      label: 'Room Availability',
      passed: false,
      severity: 'conflict',
      message: `${displayName} is not free during ${formatTimeRange(startTime, endTime)} (free windows: ${freeText}).`,
      resolutionHint: `Select a room free during ${formatTimeRange(startTime, endTime)} or reschedule the lecture to ${freeText}.`,
    };
  }

  return {
    rule: 'ROOM_AVAILABILITY',
    label: 'Room Availability',
    passed: true,
    severity: 'pass',
    message: `${displayName} is available during ${formatTimeRange(startTime, endTime)}.`,
  };
}

export function validateSingleAssignment(
  candidate: ProposedAssignment,
  allOtherEntries: TimetableEntry[],
  teachersMap: Map<string, Teacher>,
  roomsMap: Map<string, Room>,
  extraUnavailable: ExtraUnavailableBlock[] = []
): ValidationCheckResult[] {
  const checks: ValidationCheckResult[] = [];
  const teacher = teachersMap.get(candidate.teacherId);
  const room = roomsMap.get(candidate.roomId);
  const range = formatTimeRange(candidate.startTime, candidate.endTime);

  if (!teacher || !room) {
    checks.push({
      rule: 'TEACHER_AVAILABILITY',
      label: 'Resource Existence',
      passed: false,
      severity: 'conflict',
      timetableId: candidate.timetableId,
      message: 'Referenced teacher or room record does not exist.',
    });
    return checks;
  }

  const displayRoom = room.type === 'classroom' ? `Room ${room.name}` : room.name;
  const isOriginalTeacherSlot =
    candidate.originalTeacherId === candidate.teacherId &&
    candidate.originalStartTime === candidate.startTime &&
    candidate.originalEndTime === candidate.endTime;
  const isOriginalRoomSlot =
    candidate.originalRoomId === candidate.roomId &&
    candidate.originalStartTime === candidate.startTime &&
    candidate.originalEndTime === candidate.endTime;

  // 1. Teacher clash
  const teacherClash = allOtherEntries.find(
    (e) =>
      e.id !== candidate.timetableId &&
      e.teacherId === candidate.teacherId &&
      overlaps(e.startTime, e.endTime, candidate.startTime, candidate.endTime)
  );
  checks.push({
    rule: 'TEACHER_CLASH',
    label: 'No Teacher Clash',
    passed: !teacherClash,
    severity: teacherClash ? 'conflict' : 'pass',
    timetableId: candidate.timetableId,
    message: teacherClash
      ? `${teacher.name} is already teaching ${teacherClash.className} ${teacherClash.subjectName} (${formatTimeRange(teacherClash.startTime, teacherClash.endTime)}).`
      : `${teacher.name} has no overlapping lecture during ${range}.`,
    resolutionHint: teacherClash ? `Choose another faculty member free during ${range}.` : undefined,
  });

  // 2. Class clash
  const classClash = allOtherEntries.find(
    (e) =>
      e.id !== candidate.timetableId &&
      e.classId === candidate.classId &&
      overlaps(e.startTime, e.endTime, candidate.startTime, candidate.endTime)
  );
  checks.push({
    rule: 'CLASS_CLASH',
    label: 'No Class Clash',
    passed: !classClash,
    severity: classClash ? 'conflict' : 'pass',
    timetableId: candidate.timetableId,
    message: classClash
      ? `${candidate.className} already has ${classClash.subjectName} scheduled (${formatTimeRange(classClash.startTime, classClash.endTime)}).`
      : `${candidate.className} has no overlapping lecture during ${range}.`,
    resolutionHint: classClash ? 'Select a different period where the student batch is free.' : undefined,
  });

  // 3. Room clash
  const roomClash = allOtherEntries.find(
    (e) =>
      e.id !== candidate.timetableId &&
      e.roomId === candidate.roomId &&
      overlaps(e.startTime, e.endTime, candidate.startTime, candidate.endTime)
  );
  checks.push({
    rule: 'ROOM_CLASH',
    label: 'No Room Clash',
    passed: !roomClash,
    severity: roomClash ? 'conflict' : 'pass',
    timetableId: candidate.timetableId,
    message: roomClash
      ? `${displayRoom} is already occupied by ${roomClash.className} ${roomClash.subjectName} (${formatTimeRange(roomClash.startTime, roomClash.endTime)}).`
      : `${displayRoom} has no overlapping class during ${range}.`,
    resolutionHint: roomClash ? `Select an unoccupied ${candidate.requiredRoomType} during ${range}.` : undefined,
  });

  // 4. Teacher qualification
  const qualResult = isTeacherQualifiedForSubject(teacher, candidate.subjectName);
  checks.push({
    rule: 'TEACHER_QUALIFICATION',
    label: 'Teacher Qualification',
    passed: qualResult.qualified,
    severity: qualResult.qualified ? 'pass' : 'conflict',
    timetableId: candidate.timetableId,
    message: qualResult.reason,
    resolutionHint: qualResult.qualified
      ? undefined
      : `Verify ${teacher.name}'s qualification for ${candidate.subjectName} in Faculty Management before assigning.`,
  });

  // 5. Teacher availability
  checks.push({
    ...validateTeacherAvailability(teacher, candidate.startTime, candidate.endTime, isOriginalTeacherSlot, extraUnavailable),
    timetableId: candidate.timetableId,
  });

  // 6. Room availability
  checks.push({
    ...validateRoomAvailability(room, candidate.startTime, candidate.endTime, isOriginalRoomSlot, extraUnavailable),
    timetableId: candidate.timetableId,
  });

  // 7. Room suitability (strictly prevents classrooms for labs!)
  const isLabRequired = candidate.subjectType === 'lab' || candidate.requiredRoomType === 'lab';
  const roomSuitable = isLabRequired ? room.type === 'lab' : true;
  checks.push({
    rule: 'ROOM_SUITABILITY',
    label: 'Room Suitability',
    passed: roomSuitable,
    severity: roomSuitable ? 'pass' : 'conflict',
    timetableId: candidate.timetableId,
    message: roomSuitable
      ? isLabRequired
        ? `${displayRoom} is a designated laboratory suitable for ${candidate.subjectName}.`
        : `${displayRoom} is suitable for ${candidate.subjectName}.`
      : `${displayRoom} is a classroom and CANNOT host practical/lab session ${candidate.subjectName}.`,
    resolutionHint: roomSuitable ? undefined : 'Only a verified laboratory can be assigned to practical sessions.',
  });

  // 8. Laboratory equipment check
  if (isLabRequired) {
    const missingEq = candidate.requiredEquipment.filter(
      (req) => !room.equipment.some((eq) => eq.trim().toLowerCase() === req.trim().toLowerCase())
    );
    const pcsDown = room.computersTotal > 0 && room.computersWorking === 0;
    const passed = room.type === 'lab' && room.equipmentVerified && missingEq.length === 0 && !pcsDown;
    let message = `${displayRoom} has verified required equipment (${candidate.requiredEquipment.join(', ') || 'Lab ready'}).`;
    let resolutionHint: string | undefined;

    if (room.type !== 'lab') {
      message = `${displayRoom} does not have laboratory equipment.`;
      resolutionHint = 'Select a laboratory with verified working computers and required software.';
    } else if (pcsDown) {
      message = `${displayRoom} has 0/${room.computersTotal} working computers.`;
      resolutionHint = 'Wait for maintenance or move to another operational laboratory.';
    } else if (!room.equipmentVerified) {
      message = `${displayRoom} equipment and installed software have not yet been verified.`;
      resolutionHint = `Verify ${displayRoom} equipment (${candidate.requiredEquipment.join(', ')}) in Room Management before assigning.`;
    } else if (missingEq.length > 0) {
      message = `${displayRoom} is missing required equipment: ${missingEq.join(', ')}.`;
      resolutionHint = `Configure verified equipment or select a lab equipped with ${missingEq.join(', ')}.`;
    }

    checks.push({
      rule: 'LAB_EQUIPMENT',
      label: 'Lab Equipment Ready',
      passed,
      severity: passed ? 'pass' : 'conflict',
      timetableId: candidate.timetableId,
      message,
      resolutionHint,
    });
  } else {
    checks.push({
      rule: 'LAB_EQUIPMENT',
      label: 'Lab Equipment Ready',
      passed: true,
      severity: 'pass',
      timetableId: candidate.timetableId,
      message: `No specialized laboratory equipment required for lecture ${candidate.subjectName}.`,
    });
  }

  return checks;
}

export function validateFullTimetable(
  entries: TimetableEntry[],
  teachers: Teacher[],
  rooms: Room[],
  subjects: Subject[],
  date: string
): ConflictReport {
  const teachersMap = new Map(teachers.map((t) => [t.id, t]));
  const roomsMap = new Map(rooms.map((r) => [r.id, r]));
  const subjectsMap = new Map(subjects.map((s) => [s.id, s]));

  const allChecks: ValidationCheckResult[] = [];
  let validAssignments = 0;

  for (const entry of entries) {
    const subject = subjectsMap.get(entry.subjectId);
    const checks = validateSingleAssignment(
      {
        timetableId: entry.id,
        classId: entry.classId,
        className: entry.className,
        subjectId: entry.subjectId,
        subjectName: entry.subjectName,
        subjectType: subject?.type || entry.subjectType,
        requiredRoomType: subject?.requiredRoomType || entry.requiredRoomType,
        requiredEquipment: subject?.requiredEquipment || entry.requiredEquipment,
        teacherId: entry.teacherId,
        roomId: entry.roomId,
        startTime: entry.startTime,
        endTime: entry.endTime,
        originalTeacherId: entry.teacherId,
        originalRoomId: entry.roomId,
        originalStartTime: entry.startTime,
        originalEndTime: entry.endTime,
      },
      entries,
      teachersMap,
      roomsMap
    );

    const hasConflict = checks.some((c) => !c.passed);
    if (!hasConflict) {
      validAssignments += 1;
    }

    for (const check of checks) {
      allChecks.push({
        ...check,
        message: `[${entry.className} • ${entry.subjectName} • ${formatTimeRange(entry.startTime, entry.endTime)}] ${check.message}`,
      });
    }
  }

  const conflicts = allChecks.filter((c) => !c.passed && c.severity === 'conflict');
  const warnings = allChecks.filter((c) => c.severity === 'warning');
  const passedChecks = allChecks.filter((c) => c.passed).length;

  return {
    checkedAt: new Date().toISOString(),
    date,
    totalEntries: entries.length,
    totalChecks: allChecks.length,
    passedChecks,
    conflictCount: conflicts.length,
    warningCount: warnings.length,
    validAssignments,
    isValid: conflicts.length === 0,
    checks: allChecks,
    conflicts,
    warnings,
  };
}

export function getEffectiveFreeWindowText(windows: TimeWindow[]): string {
  if (!windows.length) return 'None configured';
  return windows.map((w) => formatTimeRange(w.start, w.end)).join(', ');
}
