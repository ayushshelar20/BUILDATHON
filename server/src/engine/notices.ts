import { formatTimeRangeWords } from './time.js';
import type { Room, Teacher, TimetableEntry } from '../types.js';

export function buildStudentNotice(params: {
  entry: TimetableEntry;
  newTeacher: Teacher;
  newRoom: Room;
  newStartTime: string;
  newEndTime: string;
  reason?: string;
}): {
  targetClass: string;
  subjectName: string;
  date: string;
  timeRange: string;
  title: string;
  message: string;
} {
  const { entry, newTeacher, newRoom, newStartTime, newEndTime } = params;
  const timeMoved = newStartTime !== entry.startTime || newEndTime !== entry.endTime;
  const teacherChanged = newTeacher.id !== entry.teacherId;
  const roomChanged = newRoom.id !== entry.roomId;

  const displayRoom = newRoom.type === 'classroom' ? `Room ${newRoom.name}` : newRoom.name;
  const originalTimeWords = formatTimeRangeWords(entry.startTime, entry.endTime);
  const newTimeWords = formatTimeRangeWords(newStartTime, newEndTime);

  const teacherLabel = `${newTeacher.name} ${newTeacher.honorific}`.trim();

  let message: string;
  if (timeMoved) {
    message = `Attention ${entry.className} students: Today's ${entry.subjectName} session originally scheduled from ${originalTimeWords} has been rescheduled to ${newTimeWords} in ${displayRoom}, conducted by ${teacherLabel}.`;
  } else if (teacherChanged && roomChanged) {
    message = `Attention ${entry.className} students: Today's ${entry.subjectName} lecture from ${newTimeWords} will now be conducted by ${teacherLabel} in ${displayRoom}.`;
  } else if (teacherChanged) {
    message = `Attention ${entry.className} students: Today's ${entry.subjectName} lecture from ${newTimeWords} will now be conducted by ${teacherLabel} in ${displayRoom}.`;
  } else if (roomChanged) {
    message = `Attention ${entry.className} students: Today's ${entry.subjectName} lecture from ${newTimeWords} has been moved to ${displayRoom} and will be conducted by ${teacherLabel}.`;
  } else {
    message = `Attention ${entry.className} students: Today's ${entry.subjectName} lecture from ${newTimeWords} remains scheduled in ${displayRoom} with ${teacherLabel}.`;
  }

  return {
    targetClass: entry.className,
    subjectName: entry.subjectName,
    date: entry.date,
    timeRange: `${newStartTime}–${newEndTime}`,
    title: `${entry.className} ${entry.subjectName} — Schedule Update`,
    message,
  };
}
