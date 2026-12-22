import {
  DEFAULT_SLOTS,
  formatTimeRange,
  overlaps,
} from './time.js';
import {
  getEffectiveFreeWindowText,
  validateSingleAssignment,
  type ExtraUnavailableBlock,
} from './validator.js';
import type {
  AffectedLectureRecoveryPlan,
  CandidateEvaluation,
  Disruption,
  DisruptionAnalysisResponse,
  Room,
  Teacher,
  TimetableEntry,
} from '../types.js';

export function findAffectedEntries(
  entries: TimetableEntry[],
  disruption: Disruption
): Array<{ entry: TimetableEntry; reason: string }> {
  const affected: Array<{ entry: TimetableEntry; reason: string }> = [];

  for (const entry of entries) {
    if (entry.date !== disruption.date) continue;
    const slotOverlaps = overlaps(entry.startTime, entry.endTime, disruption.startTime, disruption.endTime);
    if (!slotOverlaps) continue;

    if (disruption.resourceType === 'teacher' && disruption.resourceId === entry.teacherId) {
      affected.push({
        entry,
        reason: `${entry.teacherName} is unavailable during ${formatTimeRange(disruption.startTime, disruption.endTime)} (${disruption.reason || disruption.rawMessage}).`,
      });
    } else if (disruption.resourceType === 'room' && disruption.resourceId === entry.roomId) {
      const displayRoom = entry.roomType === 'classroom' ? `Room ${entry.roomName}` : entry.roomName;
      affected.push({
        entry,
        reason: `${displayRoom} is unavailable during ${formatTimeRange(disruption.startTime, disruption.endTime)} (${disruption.reason || disruption.rawMessage}).`,
      });
    }
  }

  return affected;
}

export function buildRecoveryPlan(
  disruption: Disruption,
  entries: TimetableEntry[],
  teachers: Teacher[],
  rooms: Room[]
): DisruptionAnalysisResponse {
  const teachersMap = new Map(teachers.map((t) => [t.id, t]));
  const roomsMap = new Map(rooms.map((r) => [r.id, r]));

  const extraUnavailable: ExtraUnavailableBlock[] = [];
  if (disruption.resourceId) {
    extraUnavailable.push({
      resourceType: disruption.resourceType,
      resourceId: disruption.resourceId,
      startTime: disruption.startTime,
      endTime: disruption.endTime,
      reason: disruption.reason || disruption.rawMessage,
    });
  }

  const affectedItems = findAffectedEntries(entries, disruption);
  const affectedIds = new Set(affectedItems.map((a) => a.entry.id));

  // Verify how previously recovered lectures hold up under this new disruption
  const priorModified = entries.filter((e) => e.isModified);
  const reopenedIds = priorModified.filter((e) => affectedIds.has(e.id)).map((e) => e.id);
  const preservedCount = priorModified.length - reopenedIds.length;

  const plans: AffectedLectureRecoveryPlan[] = [];

  for (const { entry, reason: affectedReason } of affectedItems) {
    const suggestions: CandidateEvaluation[] = [];
    const rejectedCandidates: CandidateEvaluation[] = [];
    const isLab = entry.subjectType === 'lab' || entry.requiredRoomType === 'lab';

    if (disruption.resourceType === 'teacher') {
      // Try every other teacher in the same time slot and same room
      for (const teacher of teachers) {
        if (teacher.id === entry.teacherId) continue;

        const checks = validateSingleAssignment(
          {
            timetableId: entry.id,
            classId: entry.classId,
            className: entry.className,
            subjectId: entry.subjectId,
            subjectName: entry.subjectName,
            subjectType: entry.subjectType,
            requiredRoomType: entry.requiredRoomType,
            requiredEquipment: entry.requiredEquipment,
            teacherId: teacher.id,
            roomId: entry.roomId,
            startTime: entry.startTime,
            endTime: entry.endTime,
            originalRoomId: entry.roomId,
            originalStartTime: entry.startTime,
            originalEndTime: entry.endTime,
          },
          entries,
          teachersMap,
          roomsMap,
          extraUnavailable
        );

        const failedRules = checks.filter((c) => !c.passed);
        const onlyQualificationMissing =
          failedRules.length === 1 && failedRules[0].rule === 'TEACHER_QUALIFICATION';
        const room = roomsMap.get(entry.roomId)!;

        const freeText = getEffectiveFreeWindowText(teacher.freeWindows);
        const roomFreeText = `Assigned to this lecture (${formatTimeRange(entry.startTime, entry.endTime)})`;

        if (failedRules.length === 0) {
          suggestions.push({
            id: `cand-tch-${entry.id}-${teacher.id}`,
            candidateType: 'teacher',
            label: `${teacher.name} ${teacher.honorific}`,
            teacherId: teacher.id,
            teacherName: teacher.name,
            roomId: entry.roomId,
            roomName: entry.roomName,
            roomType: room.type,
            startTime: entry.startTime,
            endTime: entry.endTime,
            eligible: true,
            requiresVerification: false,
            score: 100,
            reason: `${teacher.name} ${teacher.honorific} is verified for ${entry.subjectName}, free during ${freeText}, and introduces zero conflicts in ${room.type === 'classroom' ? `Room ${room.name}` : room.name}.`,
            teacherAvailabilityText: `Available (Free: ${freeText})`,
            roomAvailabilityText: roomFreeText,
            validationPassed: true,
            validationChecks: checks,
          });
        } else if (onlyQualificationMissing) {
          suggestions.push({
            id: `cand-tch-${entry.id}-${teacher.id}`,
            candidateType: 'teacher',
            label: `${teacher.name} ${teacher.honorific} (Qualification Verification Required)`,
            teacherId: teacher.id,
            teacherName: teacher.name,
            roomId: entry.roomId,
            roomName: entry.roomName,
            roomType: room.type,
            startTime: entry.startTime,
            endTime: entry.endTime,
            eligible: false,
            requiresVerification: true,
            verificationTarget: {
              type: 'teacher_qualification',
              id: teacher.id,
              name: teacher.name,
              missingItem: entry.subjectName,
            },
            score: 60,
            reason: `${teacher.name} ${teacher.honorific} is free (${freeText}) with zero time clashes, but ${entry.subjectName} qualification is NOT verified. Do not assign until verified in Faculty Management.`,
            teacherAvailabilityText: `Available (Free: ${freeText})`,
            roomAvailabilityText: roomFreeText,
            validationPassed: false,
            validationChecks: checks,
            disqualificationReason: failedRules[0].message,
          });
        } else {
          rejectedCandidates.push({
            id: `rej-tch-${entry.id}-${teacher.id}`,
            candidateType: 'teacher',
            label: `${teacher.name} ${teacher.honorific}`,
            teacherId: teacher.id,
            teacherName: teacher.name,
            roomId: entry.roomId,
            roomName: entry.roomName,
            roomType: room.type,
            startTime: entry.startTime,
            endTime: entry.endTime,
            eligible: false,
            requiresVerification: false,
            score: 0,
            reason: failedRules.map((r) => r.message).join(' '),
            teacherAvailabilityText: `Free windows: ${freeText}`,
            roomAvailabilityText: roomFreeText,
            validationPassed: false,
            validationChecks: checks,
            disqualificationReason: failedRules[0].message,
          });
        }
      }
    } else {
      // Room / Lab disruption
      // Phase A: Same time slot, different room (keeping same teacher)
      for (const room of rooms) {
        if (room.id === entry.roomId) continue;
        const displayRoom = room.type === 'classroom' ? `Room ${room.name}` : room.name;

        const checks = validateSingleAssignment(
          {
            timetableId: entry.id,
            classId: entry.classId,
            className: entry.className,
            subjectId: entry.subjectId,
            subjectName: entry.subjectName,
            subjectType: entry.subjectType,
            requiredRoomType: entry.requiredRoomType,
            requiredEquipment: entry.requiredEquipment,
            teacherId: entry.teacherId,
            roomId: room.id,
            startTime: entry.startTime,
            endTime: entry.endTime,
            originalTeacherId: entry.teacherId,
            originalStartTime: entry.startTime,
            originalEndTime: entry.endTime,
          },
          entries,
          teachersMap,
          roomsMap,
          extraUnavailable
        );

        const failedRules = checks.filter((c) => !c.passed);
        const onlyLabEquipMissing =
          failedRules.length === 1 && failedRules[0].rule === 'LAB_EQUIPMENT' && room.type === 'lab';
        const roomFreeText = getEffectiveFreeWindowText(room.freeWindows);

        if (failedRules.length === 0) {
          suggestions.push({
            id: `cand-rm-${entry.id}-${room.id}`,
            candidateType: 'room',
            label: `Move to ${displayRoom} (${formatTimeRange(entry.startTime, entry.endTime)})`,
            teacherId: entry.teacherId,
            teacherName: entry.teacherName,
            roomId: room.id,
            roomName: room.name,
            roomType: room.type,
            startTime: entry.startTime,
            endTime: entry.endTime,
            eligible: true,
            requiresVerification: false,
            score: 100,
            reason: `${displayRoom} is a suitable ${room.type} free during ${formatTimeRange(entry.startTime, entry.endTime)} with zero clashes.`,
            teacherAvailabilityText: `Available (same period)`,
            roomAvailabilityText: `Available (Free: ${roomFreeText})`,
            validationPassed: true,
            validationChecks: checks,
          });
        } else if (onlyLabEquipMissing) {
          suggestions.push({
            id: `cand-rm-${entry.id}-${room.id}`,
            candidateType: 'room',
            label: `Move to ${displayRoom} (Equipment Verification Required)`,
            teacherId: entry.teacherId,
            teacherName: entry.teacherName,
            roomId: room.id,
            roomName: room.name,
            roomType: room.type,
            startTime: entry.startTime,
            endTime: entry.endTime,
            eligible: false,
            requiresVerification: true,
            verificationTarget: {
              type: 'room_equipment',
              id: room.id,
              name: displayRoom,
              missingItem: entry.requiredEquipment.join(', ') || 'Lab equipment',
            },
            score: 65,
            reason: `${displayRoom} is free during ${formatTimeRange(entry.startTime, entry.endTime)} with zero clashes, but its equipment/software must be verified before assigning.`,
            teacherAvailabilityText: `Available (same period)`,
            roomAvailabilityText: `Available (Free: ${roomFreeText})`,
            validationPassed: false,
            validationChecks: checks,
            disqualificationReason: failedRules[0].message,
          });
        } else {
          rejectedCandidates.push({
            id: `rej-rm-${entry.id}-${room.id}`,
            candidateType: 'room',
            label: `${displayRoom} (${formatTimeRange(entry.startTime, entry.endTime)})`,
            teacherId: entry.teacherId,
            teacherName: entry.teacherName,
            roomId: room.id,
            roomName: room.name,
            roomType: room.type,
            startTime: entry.startTime,
            endTime: entry.endTime,
            eligible: false,
            requiresVerification: false,
            score: 0,
            reason: failedRules.map((r) => r.message).join(' '),
            teacherAvailabilityText: `Assigned teacher ${entry.teacherName}`,
            roomAvailabilityText: `Free windows: ${roomFreeText}`,
            validationPassed: false,
            validationChecks: checks,
            disqualificationReason: failedRules[0].message,
          });
        }
      }

      // Phase B: Time-slot reschedule options (move to an alternative period where same teacher + suitable room are free!)
      for (const slot of DEFAULT_SLOTS) {
        if (slot.start === entry.startTime && slot.end === entry.endTime) continue;

        for (const room of rooms) {
          if (isLab && room.type !== 'lab') continue; // Never suggest classrooms as lab reschedules!
          if (room.id === entry.roomId && overlaps(slot.start, slot.end, disruption.startTime, disruption.endTime)) {
            continue;
          }

          const displayRoom = room.type === 'classroom' ? `Room ${room.name}` : room.name;
          const teacher = teachersMap.get(entry.teacherId)!;
          const teacherFreeHere = teacher.freeWindows.some(
            (w) => w.start <= slot.start && w.end >= slot.end
          );
          const roomFreeHere = room.freeWindows.some(
            (w) => w.start <= slot.start && w.end >= slot.end
          );
          if (!teacherFreeHere || !roomFreeHere) continue;

          const checks = validateSingleAssignment(
            {
              timetableId: entry.id,
              classId: entry.classId,
              className: entry.className,
              subjectId: entry.subjectId,
              subjectName: entry.subjectName,
              subjectType: entry.subjectType,
              requiredRoomType: entry.requiredRoomType,
              requiredEquipment: entry.requiredEquipment,
              teacherId: entry.teacherId,
              roomId: room.id,
              startTime: slot.start,
              endTime: slot.end,
              originalTeacherId: undefined,
              originalRoomId: undefined,
              originalStartTime: undefined,
              originalEndTime: undefined,
            },
            entries,
            teachersMap,
            roomsMap,
            extraUnavailable
          );

          const failedRules = checks.filter((c) => !c.passed);
          const onlyLabEquipMissing =
            failedRules.length === 1 && failedRules[0].rule === 'LAB_EQUIPMENT' && room.type === 'lab';
          const onlyTeacherQual =
            failedRules.length === 1 && failedRules[0].rule === 'TEACHER_QUALIFICATION';
          const slotLabel = formatTimeRange(slot.start, slot.end);

          if (failedRules.length === 0) {
            suggestions.push({
              id: `cand-resched-${entry.id}-${room.id}-${slot.start}`,
              candidateType: 'reschedule',
              label: `Reschedule to ${slotLabel} in ${displayRoom}`,
              teacherId: entry.teacherId,
              teacherName: entry.teacherName,
              roomId: room.id,
              roomName: room.name,
              roomType: room.type,
              startTime: slot.start,
              endTime: slot.end,
              eligible: true,
              requiresVerification: false,
              score: 90,
              reason: `No valid same-slot replacement was available, so rescheduling ${entry.className} ${entry.subjectName} to ${slotLabel} in ${displayRoom} with ${entry.teacherName} passes all conflict and equipment checks.`,
              teacherAvailabilityText: `${entry.teacherName} free ${slotLabel}`,
              roomAvailabilityText: `${displayRoom} free ${slotLabel}`,
              validationPassed: true,
              validationChecks: checks,
            });
          } else if (onlyLabEquipMissing && !onlyTeacherQual) {
            suggestions.push({
              id: `cand-resched-${entry.id}-${room.id}-${slot.start}`,
              candidateType: 'reschedule',
              label: `Reschedule to ${slotLabel} in ${displayRoom} (Equipment Verification Required)`,
              teacherId: entry.teacherId,
              teacherName: entry.teacherName,
              roomId: room.id,
              roomName: room.name,
              roomType: room.type,
              startTime: slot.start,
              endTime: slot.end,
              eligible: false,
              requiresVerification: true,
              verificationTarget: {
                type: 'room_equipment',
                id: room.id,
                name: displayRoom,
                missingItem: entry.requiredEquipment.join(', ') || 'Computers & DBMS Software',
              },
              score: 55,
              reason: `${entry.teacherName} and ${displayRoom} are both free during ${slotLabel} with zero clashes, but ${displayRoom}'s equipment/software must be verified in Room Management before assigning.`,
              teacherAvailabilityText: `${entry.teacherName} free ${slotLabel}`,
              roomAvailabilityText: `${displayRoom} free ${slotLabel} (equipment unverified)`,
              validationPassed: false,
              validationChecks: checks,
              disqualificationReason: failedRules[0].message,
            });
          }
        }
      }
    }

    // Sort valid eligible suggestions first, then verification-required options
    suggestions.sort((a, b) => b.score - a.score);

    const eligibleSuggestions = suggestions.filter((s) => s.eligible && s.validationPassed);
    const hasValidSolution = eligibleSuggestions.length > 0;
    const recommendedSuggestionId = hasValidSolution ? eligibleSuggestions[0].id : null;

    let noSolutionReason: string | null = null;
    if (!hasValidSolution) {
      const pendingVerifications = suggestions.filter((s) => s.requiresVerification);
      const slotLabel = formatTimeRange(entry.startTime, entry.endTime);
      if (pendingVerifications.length > 0 && disruption.resourceType === 'teacher') {
        const names = pendingVerifications.map((s) => s.teacherName).join(', ');
        noSolutionReason = `No verified replacement found for ${entry.className} ${entry.subjectName} (${slotLabel}). Free faculty (${names}) do not have verified ${entry.subjectName} qualification recorded yet.`;
      } else if (pendingVerifications.length > 0 && disruption.resourceType === 'room') {
        const names = pendingVerifications.map((s) => `${s.roomName} (${formatTimeRange(s.startTime, s.endTime)})`).join(', ');
        noSolutionReason = `No immediately verified replacement found for ${entry.className} ${entry.subjectName} (${slotLabel}). Alternative lab option (${names}) requires equipment verification before assignment. Classrooms are strictly excluded for labs.`;
      } else if (disruption.resourceType === 'teacher') {
        noSolutionReason = `No valid replacement found for ${entry.className} ${entry.subjectName}, ${slotLabel}. All qualified teachers are unavailable during this period.`;
      } else if (isLab) {
        noSolutionReason = `No valid laboratory replacement found for ${entry.className} ${entry.subjectName}, ${slotLabel}. Classrooms cannot host practical sessions and no operational lab is free.`;
      } else {
        noSolutionReason = `No available suitable room found for ${entry.className} ${entry.subjectName}, ${slotLabel}.`;
      }
    }

    plans.push({
      timetableEntry: entry,
      affectedReason,
      suggestions,
      recommendedSuggestionId,
      rejectedCandidates,
      hasValidSolution,
      noSolutionReason,
      previouslyRecoveredPreserved: entry.isModified,
    });
  }

  return {
    disruption,
    affectedCount: affectedItems.length,
    plans,
    priorChangesCheck: {
      preservedCount,
      reopenedIds,
      summary:
        priorModified.length === 0
          ? 'No prior recovery changes in today’s timetable.'
          : reopenedIds.length === 0
          ? `All ${preservedCount} earlier recovery change(s) remain valid and conflict-free.`
          : `${preservedCount} earlier change(s) remain valid; ${reopenedIds.length} previously recovered lecture(s) require re-recovery due to this new disruption.`,
    },
    canFullyResolve: plans.length > 0 && plans.every((p) => p.hasValidSolution),
  };
}
