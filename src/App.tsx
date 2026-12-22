import { useCallback, useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { api } from './api/client';
import type {
  Disruption,
  HealthInfo,
  Room,
  Teacher,
  TimetableChange,
  TimetableEntry,
} from './types';
import type {
  ActivityEvent,
  AttendanceRecord,
  AttendanceStatus,
  ClassMessage,
  MessageStatus,
  WorkspacePageKey,
} from './types/workspace';
import {
  INITIAL_ACTIVITY,
  INITIAL_ATTENDANCE,
  INITIAL_INSIGHTS,
  INITIAL_MESSAGES,
} from './data/mockWorkspace';
import { JiraLayout } from './components/JiraLayout';
import { ToastContainer, type ToastMessage } from './components/Toast';
import { JiraDashboardPage } from './pages/JiraDashboardPage';
import { MessagesPage } from './pages/MessagesPage';
import { ClassSchedulePage } from './pages/ClassSchedulePage';
import { AttendancePage } from './pages/AttendancePage';
import { ReportsPage } from './pages/ReportsPage';
import { JiraSettingsPage } from './pages/JiraSettingsPage';

export default function App() {
  const [activePage, setActivePage] = useState<WorkspacePageKey>('dashboard');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);

  // Communication workspace state (mock-ready for drop-in backend integration)
  const [messages, setMessages] = useState<ClassMessage[]>(INITIAL_MESSAGES);
  const [selectedMessageId, setSelectedMessageId] = useState<string | null>(INITIAL_MESSAGES[0].id);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>(INITIAL_ATTENDANCE);
  const [activity, setActivity] = useState<ActivityEvent[]>(INITIAL_ACTIVITY);
  const [schedulePrompt, setSchedulePrompt] = useState('Patil sir is on leave after 11');
  const [lastUpdatedText, setLastUpdatedText] = useState(
    new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
  );

  // Live backend timetable recovery state
  const [health, setHealth] = useState<HealthInfo | null>(null);
  const [timetable, setTimetable] = useState<TimetableEntry[]>([]);
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [disruptions, setDisruptions] = useState<Disruption[]>([]);
  const [changes, setChanges] = useState<TimetableChange[]>([]);
  const [activeDate, setActiveDate] = useState(new Date().toISOString().slice(0, 10));

  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const addToast = useCallback(
    (type: ToastMessage['type'], title: string, description?: string) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev, { id, type, title, description }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4000);
    },
    []
  );

  const pushActivity = useCallback(
    (title: string, detail: string, tone: ActivityEvent['tone']) => {
      const time = new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
      setActivity((prev) => [{ id: `act-${Date.now()}-${Math.random()}`, time, title, detail, tone }, ...prev]);
      setLastUpdatedText(time);
    },
    []
  );

  const refreshBackend = useCallback(async () => {
    try {
      const [h, tt, dis, chg, msgs, att] = await Promise.all([
        api.health(),
        api.timetable(),
        api.disruptions(),
        api.changes(),
        api.messages(),
        api.attendance(),
      ]);
      setHealth(h);
      setActiveDate(tt.date);
      setTimetable(tt.entries);
      setTeachers(tt.teachers);
      setRooms(tt.rooms);
      setDisruptions(dis);
      setChanges(chg);
      if (msgs.length > 0) {
        setMessages(msgs);
        setSelectedMessageId((prev) => prev || msgs[0].id);
      }
      if (att.length > 0) {
        setAttendance(att);
      }
      setLastUpdatedText(new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }));
    } catch {
      // Graceful fallback when running pure frontend preview without Express server
      if (timetable.length === 0) {
        setTimetable([
          {
            id: 'tt-1',
            date: activeDate,
            dayOfWeek: 'Tuesday',
            startTime: '10:00',
            endTime: '11:00',
            classId: 'cls-sy-a',
            className: 'SY-A',
            subjectId: 'sub-dsa',
            subjectName: 'DSA',
            subjectCode: 'CE201',
            subjectType: 'lecture',
            requiredRoomType: 'classroom',
            requiredEquipment: [],
            teacherId: 'tch-patil',
            teacherName: 'Patil',
            teacherHonorific: 'Sir',
            roomId: 'rm-301',
            roomName: '301',
            roomType: 'classroom',
            status: 'normal',
            originalTeacherId: null,
            originalTeacherName: null,
            originalRoomId: null,
            originalRoomName: null,
            originalStartTime: null,
            originalEndTime: null,
            lastDisruptionId: null,
            changeReason: null,
            isModified: false,
            version: 1,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          },
          {
            id: 'tt-2',
            date: activeDate,
            dayOfWeek: 'Tuesday',
            startTime: '11:00',
            endTime: '12:00',
            classId: 'cls-sy-a',
            className: 'SY-A',
            subjectId: 'sub-dbms-lab',
            subjectName: 'DBMS Lab',
            subjectCode: 'CE202L',
            subjectType: 'lab',
            requiredRoomType: 'lab',
            requiredEquipment: ['Computers', 'DBMS Software'],
            teacherId: 'tch-kulkarni',
            teacherName: 'Kulkarni',
            teacherHonorific: 'Sir',
            roomId: 'rm-lab-2',
            roomName: 'Lab 2',
            roomType: 'lab',
            status: 'normal',
            originalTeacherId: null,
            originalTeacherName: null,
            originalRoomId: null,
            originalRoomName: null,
            originalStartTime: null,
            originalEndTime: null,
            lastDisruptionId: null,
            changeReason: null,
            isModified: false,
            version: 1,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          },
          {
            id: 'tt-3',
            date: activeDate,
            dayOfWeek: 'Tuesday',
            startTime: '11:00',
            endTime: '12:00',
            classId: 'cls-sy-b',
            className: 'SY-B',
            subjectId: 'sub-dsa',
            subjectName: 'DSA',
            subjectCode: 'CE201',
            subjectType: 'lecture',
            requiredRoomType: 'classroom',
            requiredEquipment: [],
            teacherId: 'tch-patil',
            teacherName: 'Patil',
            teacherHonorific: 'Sir',
            roomId: 'rm-302',
            roomName: '302',
            roomType: 'classroom',
            status: 'affected',
            originalTeacherId: null,
            originalTeacherName: null,
            originalRoomId: null,
            originalRoomName: null,
            originalStartTime: null,
            originalEndTime: null,
            lastDisruptionId: null,
            changeReason: null,
            isModified: false,
            version: 1,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          },
          {
            id: 'tt-4',
            date: activeDate,
            dayOfWeek: 'Tuesday',
            startTime: '12:00',
            endTime: '13:00',
            classId: 'cls-sy-b',
            className: 'SY-B',
            subjectId: 'sub-maths',
            subjectName: 'Maths',
            subjectCode: 'CE203',
            subjectType: 'lecture',
            requiredRoomType: 'classroom',
            requiredEquipment: [],
            teacherId: 'tch-joshi',
            teacherName: 'Joshi',
            teacherHonorific: 'Sir',
            roomId: 'rm-302',
            roomName: '302',
            roomType: 'classroom',
            status: 'normal',
            originalTeacherId: null,
            originalTeacherName: null,
            originalRoomId: null,
            originalRoomName: null,
            originalStartTime: null,
            originalEndTime: null,
            lastDisruptionId: null,
            changeReason: null,
            isModified: false,
            version: 1,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          },
        ]);
      }
    }
  }, [activeDate, timetable.length]);

  useEffect(() => {
    refreshBackend().finally(() => setLoading(false));
  }, [refreshBackend]);

  const pendingMessagesCount = messages.filter((m) => m.status === 'Pending').length;
  const classesAffectedCount = Math.max(
    timetable.filter((t) => t.status === 'affected').length,
    messages.filter(
      (m) =>
        (m.category === 'Cancellation' || m.category === 'Rescheduling') &&
        m.status !== 'Resolved'
    ).length
  );

  const handleOpenMessage = (msg: ClassMessage) => {
    setSelectedMessageId(msg.id);
    setActivePage('messages');
  };

  const handleAddMessage = async (msg: ClassMessage) => {
    setMessages((prev) => [msg, ...prev]);
    try {
      const saved = await api.createMessage(msg);
      setMessages((prev) => prev.map((m) => (m.id === msg.id ? saved : m)));
      setSelectedMessageId(saved.id);
    } catch {
      // keep optimistic state if backend unavailable
    }
    pushActivity('Message classified', `${msg.category} from ${msg.sender}`, 'blue');
  };

  const handleUpdateMessageStatus = async (id: string, status: MessageStatus) => {
    setMessages((prev) => prev.map((m) => (m.id === id ? { ...m, status } : m)));
    try {
      await api.updateMessageStatus(id, status);
      addToast('success', `Marked as ${status}`, 'Saved to database.');
    } catch {
      addToast('warning', `Marked as ${status}`, 'Updated locally.');
    }
  };

  const handleUpdateAttendance = async (id: string, status: AttendanceStatus) => {
    setAttendance((prev) => prev.map((r) => (r.id === id ? { ...r, status } : r)));
    try {
      await api.updateAttendanceStatus(id, status);
      addToast('success', 'Attendance updated', `Saved as ${status} in database.`);
    } catch {
      addToast('warning', 'Attendance updated', `Changed locally to ${status}.`);
    }
  };

  const handleSendToScheduleRecovery = (rawMessage: string) => {
    setSchedulePrompt(rawMessage);
    setActivePage('schedule');
  };

  const handleResetAll = async () => {
    setMessages(INITIAL_MESSAGES);
    setSelectedMessageId(INITIAL_MESSAGES[0].id);
    setAttendance(INITIAL_ATTENDANCE);
    setActivity(INITIAL_ACTIVITY);
    setSchedulePrompt('Patil sir is on leave after 11');
    await refreshBackend();
  };

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#F7F8FA] gap-2.5">
        <Loader2 className="h-6 w-6 animate-spin text-[#1868DB]" />
        <p className="text-[13px] font-medium text-[#626F86]">Loading ClassRescue AI…</p>
      </div>
    );
  }

  return (
    <>
      <JiraLayout
        activePage={activePage}
        onNavigate={setActivePage}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        pendingMessagesCount={pendingMessagesCount}
        lastUpdatedText={lastUpdatedText}
        onCreateDisruption={() => setActivePage('schedule')}
      >
        {activePage === 'dashboard' && (
          <JiraDashboardPage
            messages={messages}
            insights={INITIAL_INSIGHTS}
            activeDate={activeDate}
            classesAffectedCount={classesAffectedCount}
            searchQuery={searchQuery}
            onNavigate={setActivePage}
            onOpenMessage={handleOpenMessage}
          />
        )}

        {activePage === 'messages' && (
          <MessagesPage
            messages={messages}
            globalSearch={searchQuery}
            selectedMessageId={selectedMessageId}
            onSelectMessage={setSelectedMessageId}
            onAddMessage={handleAddMessage}
            onUpdateStatus={handleUpdateMessageStatus}
            onSendToScheduleRecovery={handleSendToScheduleRecovery}
            onToast={addToast}
          />
        )}

        {activePage === 'schedule' && (
          <ClassSchedulePage
            entries={timetable}
            teachers={teachers}
            rooms={rooms}
            activeDate={activeDate}
            initialPrompt={schedulePrompt}
            activity={activity}
            onPushActivity={pushActivity}
            onRefreshBackend={refreshBackend}
            onNavigate={setActivePage}
            onToast={addToast}
          />
        )}

        {activePage === 'attendance' && (
          <AttendancePage
            records={attendance}
            globalSearch={searchQuery}
            onUpdateAttendance={handleUpdateAttendance}
            onToast={addToast}
          />
        )}

        {activePage === 'reports' && (
          <ReportsPage
            messages={messages}
            disruptions={disruptions}
            changes={changes}
            onToast={addToast}
          />
        )}

        {activePage === 'settings' && (
          <JiraSettingsPage
            health={health}
            onResetAll={handleResetAll}
            onToast={addToast}
          />
        )}
      </JiraLayout>

      <ToastContainer
        toasts={toasts}
        onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
      />
    </>
  );
}
