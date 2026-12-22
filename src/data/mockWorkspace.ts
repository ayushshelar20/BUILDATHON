import type { ActivityEvent, AiInsight, AttendanceRecord, ClassMessage } from '../types/workspace';

const sampleTimestamp = '2025-03-10T09:00:00.000Z';

export const INITIAL_MESSAGES: ClassMessage[] = [
  {
    id: 'sample-room-change',
    sender: 'Computer Science Department',
    senderRole: 'Faculty',
    channel: 'Department Email',
    rawText: 'Sample notice: The Data Structures lecture has moved to Room 204.',
    timestamp: sampleTimestamp,
    category: 'Rescheduling',
    priority: 'Medium',
    status: 'Pending',
    confidence: 100,
    entities: {
      subject: 'Data Structures',
      faculty: null,
      date: null,
      time: null,
      classroom: 'Room 204',
    },
    requiredAction: 'Confirm the room change with the class.',
    aiSummary: 'The Data Structures lecture has moved to Room 204.',
  },
];

export const INITIAL_ATTENDANCE: AttendanceRecord[] = [];

export const INITIAL_ACTIVITY: ActivityEvent[] = [];

export const INITIAL_INSIGHTS: AiInsight[] = [];

export const mockWorkspace = {
  INITIAL_MESSAGES,
  INITIAL_ATTENDANCE,
  INITIAL_ACTIVITY,
  INITIAL_INSIGHTS,
};

export default mockWorkspace;

