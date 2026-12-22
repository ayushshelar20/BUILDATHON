import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { resetAndSeedDatabase, getTodayISO } from '../src/db/index.js';
import {
  listTeachers,
  listRooms,
  listTimetableEntries,
  listSubjects,
  updateTeacher,
  updateRoom,
  createDisruption,
  commitRecoveryTransaction,
  listNotifications,
  listTimetableChanges,
} from '../src/db/repository.js';
import { parseDisruptionDeterministic } from '../src/ai/disruptionParser.js';
import { buildRecoveryPlan, findAffectedEntries } from '../src/engine/scheduler.js';
import { validateFullTimetable, validateSingleAssignment } from '../src/engine/validator.js';
import { buildStudentNotice } from '../src/engine/notices.js';

describe('ClassRescue scheduling, validation, and recovery engine', () => {
  beforeEach(() => {
    resetAndSeedDatabase();
  });

  it('seeds the exact initial dataset without assuming DSA qualification for Deshmukh or Joshi', () => {
    const entries = listTimetableEntries();
    assert.equal(entries.length, 4);

    const teachers = listTeachers();
    const deshmukh = teachers.find((t) => t.name === 'Deshmukh')!;
    const joshi = teachers.find((t) => t.name === 'Joshi')!;
    assert.deepEqual(deshmukh.qualifications, []);
    assert.equal(deshmukh.qualificationsVerified, false);
    assert.ok(!joshi.qualifications.includes('DSA'));

    const report = validateFullTimetable(entries, teachers, listRooms(), listSubjects(), getTodayISO());
    assert.equal(report.isValid, true);
    assert.equal(report.conflictCount, 0);
  });

  it('understands paraphrased disruption messages and asks clarification when time is missing', () => {
    const teachers = listTeachers();
    const rooms = listRooms();

    const p1 = parseDisruptionDeterministic('Patil sir is on leave after 11.', teachers, rooms);
    assert.equal(p1.needsClarification, false);
    assert.equal(p1.extracted.resourceName, 'Patil');
    assert.equal(p1.extracted.startTime, '11:00');
    assert.equal(p1.extracted.endTime, '17:00');

    const p2 = parseDisruptionDeterministic("Patil sir won't be there post 11.", teachers, rooms);
    assert.equal(p2.needsClarification, false);
    assert.equal(p2.extracted.resourceId, p1.extracted.resourceId);
    assert.equal(p2.extracted.startTime, '11:00');

    const p3 = parseDisruptionDeterministic('Lab 2 PCs are down today.', teachers, rooms);
    assert.equal(p3.needsClarification, false);
    assert.equal(p3.extracted.disruptionType, 'lab_equipment_failure');
    assert.equal(p3.extracted.resourceName, 'Lab 2');

    const p4 = parseDisruptionDeterministic('Room 301 is unavailable from 1 PM.', teachers, rooms);
    assert.equal(p4.needsClarification, false);
    assert.equal(p4.extracted.startTime, '13:00');

    const p5 = parseDisruptionDeterministic('Kulkarni sir is unavailable for the entire day.', teachers, rooms);
    assert.equal(p5.needsClarification, false);
    assert.equal(p5.extracted.startTime, '10:00');
    assert.equal(p5.extracted.endTime, '17:00');

    const ambiguous = parseDisruptionDeterministic('Patil sir is unavailable.', teachers, rooms);
    assert.equal(ambiguous.needsClarification, true);
    assert.ok(ambiguous.missingFields?.includes('time_range'));
    assert.match(ambiguous.clarificationQuestion || '', /what time/i);
  });

  it('refuses to auto-assign unverified teachers for DSA (honest no-solution / verification required)', () => {
    const today = getTodayISO();
    const dis = createDisruption({
      rawMessage: 'Patil sir is on leave after 11.',
      parserSource: 'deterministic-nlp',
      disruptionType: 'faculty_leave',
      resourceType: 'teacher',
      resourceId: 'tch-patil',
      resourceName: 'Patil',
      date: today,
      startTime: '11:00',
      endTime: '17:00',
      reason: 'Leave after 11',
    });

    const entries = listTimetableEntries(today);
    const affected = findAffectedEntries(entries, dis);
    assert.equal(affected.length, 1);
    assert.equal(affected[0].entry.className, 'SY-B');
    assert.equal(affected[0].entry.subjectName, 'DSA');

    const plan = buildRecoveryPlan(dis, entries, listTeachers(), listRooms());
    assert.equal(plan.canFullyResolve, false);
    assert.equal(plan.plans[0].hasValidSolution, false);
    assert.ok(plan.plans[0].noSolutionReason?.includes('verified'));

    const deshmukhCand = plan.plans[0].suggestions.find((s) => s.teacherName === 'Deshmukh');
    assert.ok(deshmukhCand);
    assert.equal(deshmukhCand.requiresVerification, true);
    assert.equal(deshmukhCand.validationPassed, false);
  });

  it('recovers SY-B DSA with Deshmukh once verified and handles second Lab 2 disruption against updated timetable', () => {
    const today = getTodayISO();

    // Coordinator explicitly verifies Deshmukh is qualified for DSA
    updateTeacher('tch-deshmukh', {
      qualifications: ['DSA'],
      qualificationsVerified: true,
      qualificationNotes: 'Verified by HOD for test.',
    });

    // Disruption 1: Patil leave after 11
    const dis1 = createDisruption({
      rawMessage: 'Patil sir is on leave after 11.',
      parserSource: 'deterministic-nlp',
      disruptionType: 'faculty_leave',
      resourceType: 'teacher',
      resourceId: 'tch-patil',
      resourceName: 'Patil',
      date: today,
      startTime: '11:00',
      endTime: '17:00',
      reason: 'Medical leave',
    });

    const entries1 = listTimetableEntries(today);
    const plan1 = buildRecoveryPlan(dis1, entries1, listTeachers(), listRooms());
    assert.equal(plan1.canFullyResolve, true);
    const best = plan1.plans[0].suggestions[0];
    assert.equal(best.teacherName, 'Deshmukh');
    assert.equal(best.validationPassed, true);

    const notice1 = buildStudentNotice({
      entry: plan1.plans[0].timetableEntry,
      newTeacher: listTeachers().find((t) => t.id === best.teacherId)!,
      newRoom: listRooms().find((r) => r.id === best.roomId)!,
      newStartTime: best.startTime,
      newEndTime: best.endTime,
    });
    assert.match(notice1.message, /SY-B/);
    assert.match(notice1.message, /Deshmukh Sir/);

    // Commit Disruption 1 transactionally
    commitRecoveryTransaction({
      disruptionId: dis1.id,
      changes: [
        {
          timetableId: plan1.plans[0].timetableEntry.id,
          newTeacherId: best.teacherId,
          newRoomId: best.roomId,
          newStartTime: best.startTime,
          newEndTime: best.endTime,
          reason: best.reason,
          changeType: 'teacher_replacement',
          validationDetails: best.validationChecks,
        },
      ],
      notices: [{ timetableId: plan1.plans[0].timetableEntry.id, ...notice1 }],
    });

    // Confirm saved timetable reflects Deshmukh
    const afterDis1 = listTimetableEntries(today);
    const sybDsa = afterDis1.find((e) => e.id === 'tt-3')!;
    assert.equal(sybDsa.teacherName, 'Deshmukh');
    assert.equal(sybDsa.isModified, true);
    assert.equal(sybDsa.originalTeacherName, 'Patil');
    assert.equal(listNotifications().length, 1);

    // Disruption 2: Lab 2 PCs are down today
    const dis2 = createDisruption({
      rawMessage: 'Lab 2 PCs are down today.',
      parserSource: 'deterministic-nlp',
      disruptionType: 'lab_equipment_failure',
      resourceType: 'room',
      resourceId: 'rm-lab-2',
      resourceName: 'Lab 2',
      date: today,
      startTime: '10:00',
      endTime: '17:00',
      reason: 'Laboratory computers/equipment outage',
    });

    const plan2 = buildRecoveryPlan(dis2, afterDis1, listTeachers(), listRooms());
    assert.equal(plan2.affectedCount, 1);
    assert.equal(plan2.plans[0].timetableEntry.subjectName, 'DBMS Lab');
    // Earlier Deshmukh change is preserved!
    assert.equal(plan2.priorChangesCheck.preservedCount, 1);
    assert.equal(plan2.priorChangesCheck.reopenedIds.length, 0);

    // STRICT LAB RULE: Room 303 (classroom) must NEVER appear in suggestions!
    const room303Suggested = plan2.plans[0].suggestions.some((s) => s.roomName === '303');
    assert.equal(room303Suggested, false);
    const room303Rejected = plan2.plans[0].rejectedCandidates.find((c) => c.roomName === '303');
    assert.ok(room303Rejected);
    assert.match(room303Rejected.reason, /classroom/i);

    // Before verifying Lab 1 equipment, Lab 1 reschedule requires verification
    const lab1Unverified = plan2.plans[0].suggestions.find((s) => s.roomName === 'Lab 1');
    assert.ok(lab1Unverified);
    assert.equal(lab1Unverified.requiresVerification, true);
    assert.equal(lab1Unverified.startTime, '12:00');
    assert.equal(lab1Unverified.endTime, '13:00');

    // Coordinator verifies Lab 1 equipment
    updateRoom('rm-lab-1', {
      equipment: ['Computers', 'DBMS Software'],
      computersTotal: 30,
      computersWorking: 30,
      equipmentVerified: true,
    });

    const plan2Verified = buildRecoveryPlan(dis2, afterDis1, listTeachers(), listRooms());
    assert.equal(plan2Verified.canFullyResolve, true);
    const lab1Resched = plan2Verified.plans[0].suggestions[0];
    assert.equal(lab1Resched.roomName, 'Lab 1');
    assert.equal(lab1Resched.startTime, '12:00');
    assert.equal(lab1Resched.endTime, '13:00');
    assert.equal(lab1Resched.validationPassed, true);

    assert.equal(listTimetableChanges().length, 1);
  });

  it('rejects teacher clash, room clash, and classroom-for-lab programmatically', () => {
    const entries = listTimetableEntries();
    const teachersMap = new Map(listTeachers().map((t) => [t.id, t]));
    const roomsMap = new Map(listRooms().map((r) => [r.id, r]));

    // Attempt to assign Room 303 (classroom) to SY-A DBMS Lab
    const checks = validateSingleAssignment(
      {
        timetableId: 'tt-2',
        classId: 'cls-sy-a',
        className: 'SY-A',
        subjectId: 'sub-dbms-lab',
        subjectName: 'DBMS Lab',
        subjectType: 'lab',
        requiredRoomType: 'lab',
        requiredEquipment: ['Computers', 'DBMS Software'],
        teacherId: 'tch-kulkarni',
        roomId: 'rm-303',
        startTime: '11:00',
        endTime: '12:00',
        originalTeacherId: 'tch-kulkarni',
        originalStartTime: '11:00',
        originalEndTime: '12:00',
      },
      entries,
      teachersMap,
      roomsMap
    );
    assert.equal(checks.find((c) => c.rule === 'ROOM_SUITABILITY')?.passed, false);

    // Attempt to double-book Kulkarni into SY-B DSA at 11-12
    const clashChecks = validateSingleAssignment(
      {
        timetableId: 'tt-3',
        classId: 'cls-sy-b',
        className: 'SY-B',
        subjectId: 'sub-dsa',
        subjectName: 'DSA',
        subjectType: 'lecture',
        requiredRoomType: 'classroom',
        requiredEquipment: [],
        teacherId: 'tch-kulkarni',
        roomId: 'rm-302',
        startTime: '11:00',
        endTime: '12:00',
        originalRoomId: 'rm-302',
        originalStartTime: '11:00',
        originalEndTime: '12:00',
      },
      entries,
      teachersMap,
      roomsMap
    );
    assert.equal(clashChecks.find((c) => c.rule === 'TEACHER_CLASH')?.passed, false);
  });
});
