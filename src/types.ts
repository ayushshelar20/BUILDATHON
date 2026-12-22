export type PageKey =
  | 'dashboard'
  | 'timetable'
  | 'report'
  | 'recovery'
  | 'conflicts'
  | 'faculty'
  | 'rooms'
  | 'notifications'
  | 'history'
  | 'settings';

export interface TimeWindow {
  start: string;
  end: string;
  reason?: string;
}

export type TeacherStatus = 'available' | 'partial_leave' | 'on_leave';
export type RoomType = 'classroom' | 'lab';
export type RoomStatus = 'available' | 'maintenance' | 'unavailable';
export type LectureStatus = 'normal' | 'affected' | 'rescheduled' | 'completed';
export type DisruptionType = 'faculty_leave' | 'room_unavailable' | 'lab_equipment_failure' | 'other';
export type DisruptionStatus =
  | 'needs_clarification'
  | 'reported'
  | 'in_recovery'
  | 'resolved'
  | 'no_solution'
  | 'dismissed';

export interface Teacher {
  id: string;
  name: string;
  honorific: string;
  department: string;
  email: string;
  qualifications: string[];
  qualificationsVerified: boolean;
  qualificationNotes: string;
  freeWindows: TimeWindow[];
  unavailableWindows: TimeWindow[];
  status: TeacherStatus;
  createdAt: string;
  updatedAt: string;
}

export interface Room {
  id: string;
  name: string;
  type: RoomType;
  building: string;
  capacity: number;
  equipment: string[];
  computersTotal: number;
  computersWorking: number;
  equipmentVerified: boolean;
  freeWindows: TimeWindow[];
  unavailableWindows: TimeWindow[];
  status: RoomStatus;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface StudentClass {
  id: string;
  name: string;
  year: string;
  division: string;
  department: string;
  studentCount: number;
}

export interface Subject {
  id: string;
  code: string;
  name: string;
  type: 'lecture' | 'lab';
  requiredRoomType: RoomType;
  requiredEquipment: string[];
  department: string;
}

export interface TimetableEntry {
  id: string;
  date: string;
  dayOfWeek: string;
  startTime: string;
  endTime: string;
  classId: string;
  className: string;
  subjectId: string;
  subjectName: string;
  subjectCode: string;
  subjectType: 'lecture' | 'lab';
  requiredRoomType: RoomType;
  requiredEquipment: string[];
  teacherId: string;
  teacherName: string;
  teacherHonorific: string;
  roomId: string;
  roomName: string;
  roomType: RoomType;
  status: LectureStatus;
  originalTeacherId: string | null;
  originalTeacherName: string | null;
  originalRoomId: string | null;
  originalRoomName: string | null;
  originalStartTime: string | null;
  originalEndTime: string | null;
  lastDisruptionId: string | null;
  changeReason: string | null;
  isModified: boolean;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface Disruption {
  id: string;
  rawMessage: string;
  parserSource: string;
  disruptionType: DisruptionType;
  resourceType: 'teacher' | 'room';
  resourceId: string | null;
  resourceName: string;
  date: string;
  startTime: string;
  endTime: string;
  reason: string;
  status: DisruptionStatus;
  affectedCount: number;
  resolutionSummary: string | null;
  reportedAt: string;
  resolvedAt: string | null;
}

export interface ValidationCheckResult {
  rule: string;
  label: string;
  passed: boolean;
  severity: 'pass' | 'conflict' | 'warning';
  timetableId?: string;
  message: string;
  resolutionHint?: string;
}

export interface ConflictReport {
  checkedAt: string;
  date: string;
  totalEntries: number;
  totalChecks: number;
  passedChecks: number;
  conflictCount: number;
  warningCount: number;
  validAssignments: number;
  isValid: boolean;
  checks: ValidationCheckResult[];
  conflicts: ValidationCheckResult[];
  warnings: ValidationCheckResult[];
}

export interface CandidateEvaluation {
  id: string;
  candidateType: 'teacher' | 'room' | 'reschedule';
  label: string;
  teacherId: string;
  teacherName: string;
  roomId: string;
  roomName: string;
  roomType: RoomType;
  startTime: string;
  endTime: string;
  eligible: boolean;
  requiresVerification: boolean;
  verificationTarget?: {
    type: 'teacher_qualification' | 'room_equipment';
    id: string;
    name: string;
    missingItem: string;
  };
  score: number;
  reason: string;
  teacherAvailabilityText: string;
  roomAvailabilityText: string;
  validationPassed: boolean;
  validationChecks: ValidationCheckResult[];
  disqualificationReason?: string;
}

export interface AffectedLectureRecoveryPlan {
  timetableEntry: TimetableEntry;
  affectedReason: string;
  suggestions: CandidateEvaluation[];
  recommendedSuggestionId: string | null;
  rejectedCandidates: CandidateEvaluation[];
  hasValidSolution: boolean;
  noSolutionReason: string | null;
  previouslyRecoveredPreserved?: boolean;
}

export interface DisruptionAnalysisResponse {
  disruption: Disruption;
  affectedCount: number;
  plans: AffectedLectureRecoveryPlan[];
  priorChangesCheck: {
    preservedCount: number;
    reopenedIds: string[];
    summary: string;
  };
  canFullyResolve: boolean;
}

export interface TimetableChange {
  id: string;
  disruptionId: string;
  timetableId: string;
  changeType: 'teacher_replacement' | 'room_replacement' | 'slot_reschedule' | 'combined';
  className: string;
  subjectName: string;
  originalTeacherId: string;
  originalTeacherName: string;
  newTeacherId: string;
  newTeacherName: string;
  originalRoomId: string;
  originalRoomName: string;
  newRoomId: string;
  newRoomName: string;
  originalStartTime: string;
  originalEndTime: string;
  newStartTime: string;
  newEndTime: string;
  reason: string;
  validationPassed: boolean;
  validationDetails: ValidationCheckResult[];
  approvedBy: string;
  approvedAt: string;
}

export interface StudentNotification {
  id: string;
  disruptionId: string | null;
  timetableChangeId: string | null;
  targetClass: string;
  subjectName: string;
  date: string;
  timeRange: string;
  title: string;
  message: string;
  status: 'draft' | 'sent';
  sentAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ParsedDisruptionResult {
  needsClarification: boolean;
  clarificationQuestion?: string;
  missingFields?: string[];
  confidence: 'high' | 'medium' | 'low';
  parserSource: 'gemini' | 'openai' | 'deterministic-nlp';
  extracted: {
    disruptionType: DisruptionType | null;
    resourceType: 'teacher' | 'room' | null;
    resourceId: string | null;
    resourceName: string | null;
    date: string;
    startTime: string | null;
    endTime: string | null;
    reason: string;
  };
  warnings: string[];
}

export interface DashboardSummary {
  date: string;
  dayOfWeek: string;
  totalLecturesToday: number;
  facultyTotal: number;
  facultyAvailable: number;
  activeDisruptions: number;
  recoveredLectures: number;
  pendingApprovals: number;
  completedLectures: number;
  conflictCount: number;
  unreadNotifications: number;
}

export interface HealthInfo {
  ok: boolean;
  date: string;
  dayOfWeek: string;
  ai: {
    provider: 'gemini' | 'openai' | 'deterministic-nlp';
    llmConfigured: boolean;
    label: string;
  };
  database: {
    configured: boolean;
    url: string | null;
    activeEngine: 'sqlite-local' | 'supabase-ready';
    note: string;
    sqlitePath: string;
  };
}
