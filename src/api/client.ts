import type {
  ConflictReport,
  DashboardSummary,
  Disruption,
  DisruptionAnalysisResponse,
  HealthInfo,
  ParsedDisruptionResult,
  Room,
  StudentClass,
  StudentNotification,
  Subject,
  Teacher,
  TimeWindow,
  TimetableChange,
  TimetableEntry,
} from '../types';
import type {
  AttendanceRecord,
  AttendanceStatus,
  AuthUser,
  ClassMessage,
  MessageStatus,
  StudentRequest,
  UserRole,
} from '../types/workspace';

const TOKEN_STORAGE_KEY = 'classrescue_auth_token';

export function getAuthToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setAuthToken(token: string | null): void {
  try {
    if (token) localStorage.setItem(TOKEN_STORAGE_KEY, token);
    else localStorage.removeItem(TOKEN_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const token = getAuthToken();
  const response = await fetch(url, {
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options?.headers || {}),
    },
    ...options,
  });

  const data = (await response.json().catch(() => ({}))) as T & {
    error?: string;
    failedChecks?: Array<{ message: string }>;
  };

  if (!response.ok) {
    const err = new Error(data.error || `Request failed (${response.status})`) as Error & {
      status?: number;
      failedChecks?: Array<{ message: string }>;
    };
    err.status = response.status;
    err.failedChecks = data.failedChecks;
    throw err;
  }

  return data;
}

export const api = {
  health: () => request<HealthInfo>('/api/health'),

  login: (email: string, password: string, role: UserRole) =>
    request<{ token: string; user: AuthUser }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password, role }),
    }),
  me: () => request<{ user: AuthUser }>('/api/auth/me'),
  logout: () => request<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }),

  requests: () => request<StudentRequest[]>('/api/requests'),
  createRequest: (payload: {
    subject: string;
    currentSlot: string;
    requestedChange: string;
    reason: string;
    className?: string;
  }) =>
    request<StudentRequest>('/api/requests', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  reviewRequest: (id: string, status: 'Approved' | 'Rejected', facultyNote: string) =>
    request<StudentRequest>(`/api/requests/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status, facultyNote }),
    }),

  createAnnouncement: (payload: {
    targetClass: string;
    subjectName: string;
    title: string;
    message: string;
    timeRange?: string;
  }) =>
    request<StudentNotification>('/api/notifications', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateTimetableEntry: (
    id: string,
    payload: {
      teacherId: string;
      roomId: string;
      startTime: string;
      endTime: string;
      reason?: string;
    }
  ) =>
    request<{ ok: boolean; entry: TimetableEntry }>(`/api/timetable/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  dashboard: () =>
    request<{
      summary: DashboardSummary;
      timetable: TimetableEntry[];
      recentDisruptions: Disruption[];
      conflictReport: ConflictReport;
    }>('/api/dashboard'),

  timetable: (date?: string) =>
    request<{
      date: string;
      dayOfWeek: string;
      entries: TimetableEntry[];
      classes: StudentClass[];
      subjects: Subject[];
      teachers: Teacher[];
      rooms: Room[];
    }>(date ? `/api/timetable?date=${encodeURIComponent(date)}` : '/api/timetable'),

  updateTimetableStatus: (id: string, status: TimetableEntry['status']) =>
    request<{ ok: boolean }>(`/api/timetable/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),

  teachers: () => request<Teacher[]>('/api/teachers'),
  createTeacher: (payload: Partial<Teacher> & { name: string }) =>
    request<Teacher>('/api/teachers', { method: 'POST', body: JSON.stringify(payload) }),
  updateTeacher: (
    id: string,
    payload: Partial<{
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
  ) =>
    request<Teacher>(`/api/teachers/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  deleteTeacher: (id: string) =>
    request<{ ok: boolean }>(`/api/teachers/${id}`, { method: 'DELETE' }),

  rooms: () => request<Room[]>('/api/rooms'),
  createRoom: (payload: Partial<Room> & { name: string; type: Room['type'] }) =>
    request<Room>('/api/rooms', { method: 'POST', body: JSON.stringify(payload) }),
  updateRoom: (
    id: string,
    payload: Partial<{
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
  ) =>
    request<Room>(`/api/rooms/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  deleteRoom: (id: string) =>
    request<{ ok: boolean }>(`/api/rooms/${id}`, { method: 'DELETE' }),

  subjects: () => request<Subject[]>('/api/subjects'),
  classes: () => request<StudentClass[]>('/api/classes'),

  conflicts: () => request<ConflictReport>('/api/conflicts'),

  disruptions: () => request<Disruption[]>('/api/disruptions'),
  parseDisruption: (message: string) =>
    request<ParsedDisruptionResult>('/api/disruptions/parse', {
      method: 'POST',
      body: JSON.stringify({ message }),
    }),
  analyzeDisruption: (payload: {
    rawMessage: string;
    parserSource?: string;
    disruptionType: Disruption['disruptionType'];
    resourceType: 'teacher' | 'room';
    resourceId: string;
    resourceName: string;
    date: string;
    startTime: string;
    endTime: string;
    reason?: string;
    existingDisruptionId?: string;
  }) =>
    request<DisruptionAnalysisResponse>('/api/disruptions/analyze', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getDisruptionAnalysis: (id: string) =>
    request<DisruptionAnalysisResponse>(`/api/disruptions/${id}/analysis`),
  dismissDisruption: (id: string) =>
    request<Disruption>(`/api/disruptions/${id}/dismiss`, { method: 'POST' }),
  approveDisruption: (
    id: string,
    selections: Array<{
      timetableId: string;
      teacherId: string;
      roomId: string;
      startTime: string;
      endTime: string;
      reason?: string;
    }>
  ) =>
    request<{
      ok: boolean;
      updatedEntries: TimetableEntry[];
      createdChanges: TimetableChange[];
      createdNotifications: StudentNotification[];
      disruption: Disruption;
    }>(`/api/disruptions/${id}/approve`, {
      method: 'POST',
      body: JSON.stringify({ selections }),
    }),

  changes: () => request<TimetableChange[]>('/api/changes'),

  notifications: () => request<StudentNotification[]>('/api/notifications'),
  updateNotification: (
    id: string,
    payload: Partial<{ title: string; message: string; status: 'draft' | 'sent' }>
  ) =>
    request<StudentNotification>(`/api/notifications/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  messages: () => request<ClassMessage[]>('/api/messages'),
  createMessage: (payload: ClassMessage) =>
    request<ClassMessage>('/api/messages', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateMessageStatus: (id: string, status: MessageStatus) =>
    request<ClassMessage>(`/api/messages/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),

  attendance: () => request<AttendanceRecord[]>('/api/attendance'),
  updateAttendanceStatus: (id: string, status: AttendanceStatus) =>
    request<AttendanceRecord>(`/api/attendance/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),

  resetDemo: () => request<{ ok: boolean; message: string }>('/api/demo/reset', { method: 'POST' }),
};
