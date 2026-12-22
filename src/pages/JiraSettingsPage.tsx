import { useState } from 'react';
import {
  Sparkles,
  Database,
  Bell,
  RotateCcw,
  CheckCircle2,
  Loader2,
  ShieldCheck,
} from 'lucide-react';
import { api } from '../api/client';
import type { HealthInfo } from '../types';

interface JiraSettingsPageProps {
  health: HealthInfo | null;
  onResetAll: () => Promise<void>;
  onToast: (type: 'success' | 'error' | 'warning' | 'info', title: string, description?: string) => void;
}

export function JiraSettingsPage({ health, onResetAll, onToast }: JiraSettingsPageProps) {
  const [autoClassify, setAutoClassify] = useState(true);
  const [alertLowAttendance, setAlertLowAttendance] = useState(true);
  const [strictLabRule, setStrictLabRule] = useState(true);
  const [resetting, setResetting] = useState(false);

  const handleReset = async () => {
    setResetting(true);
    try {
      await api.resetDemo();
      await onResetAll();
      onToast('success', 'Workspace Reset', 'Restored exact initial ClassRescue AI dataset.');
    } catch (err) {
      onToast('error', 'Reset failed', err instanceof Error ? err.message : undefined);
    } finally {
      setResetting(false);
    }
  };

  return (
    <div className="space-y-5 max-w-4xl">
      <div className="text-xs font-medium text-[#626F86]">
        Workspace <span className="mx-1.5">/</span>
        <span className="text-[#172B4D]">Settings</span>
      </div>

      <div>
        <h1 className="text-[22px] font-bold tracking-tight text-[#172B4D]">Settings</h1>
        <p className="text-[13px] text-[#626F86] mt-0.5">
          Manage AI classification rules, notification preferences, database status, and demo data.
        </p>
      </div>

      {/* Classification & Alerts */}
      <div className="jira-card divide-y divide-[#DFE1E6]">
        <div className="p-4 flex items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <Sparkles className="h-4.5 w-4.5 text-[#1868DB] mt-0.5" />
            <div>
              <div className="text-[13.5px] font-semibold text-[#172B4D]">
                Auto-classify incoming messages
              </div>
              <p className="text-xs text-[#626F86]">
                Automatically extract category, entities, urgency, and summary for WhatsApp/Email/LMS notices.
              </p>
            </div>
          </div>
          <input
            type="checkbox"
            checked={autoClassify}
            onChange={(e) => setAutoClassify(e.target.checked)}
            className="h-4 w-4 accent-[#1868DB] cursor-pointer"
          />
        </div>

        <div className="p-4 flex items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <Bell className="h-4.5 w-4.5 text-[#E2B203] mt-0.5" />
            <div>
              <div className="text-[13.5px] font-semibold text-[#172B4D]">
                Low attendance alerts (&lt; 75%)
              </div>
              <p className="text-xs text-[#626F86]">
                Highlight students dropping below the university attendance threshold inside Attendance.
              </p>
            </div>
          </div>
          <input
            type="checkbox"
            checked={alertLowAttendance}
            onChange={(e) => setAlertLowAttendance(e.target.checked)}
            className="h-4 w-4 accent-[#1868DB] cursor-pointer"
          />
        </div>

        <div className="p-4 flex items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <ShieldCheck className="h-4.5 w-4.5 text-[#22A06B] mt-0.5" />
            <div>
              <div className="text-[13.5px] font-semibold text-[#172B4D]">
                Strict laboratory suitability enforcement
              </div>
              <p className="text-xs text-[#626F86]">
                Prevent ordinary classrooms from ever being suggested as replacements for practical/lab sessions.
              </p>
            </div>
          </div>
          <input
            type="checkbox"
            checked={strictLabRule}
            onChange={(e) => setStrictLabRule(e.target.checked)}
            className="h-4 w-4 accent-[#1868DB] cursor-pointer"
          />
        </div>
      </div>

      {/* System Status */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="jira-card p-4 space-y-2">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-2 text-[13.5px] font-semibold text-[#172B4D]">
              <Sparkles className="h-4 w-4 text-[#1868DB]" />
              AI Extraction Engine
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-[#DCFFF1] border border-[#BAF3DB] px-2 py-0.5 text-[10.5px] font-semibold text-[#1F845A]">
              <CheckCircle2 className="h-3 w-3" /> Active
            </span>
          </div>
          <p className="text-xs text-[#626F86]">
            {health?.ai.label || 'Built-in NLP Parser (No API Key Required)'}
          </p>
        </div>

        <div className="jira-card p-4 space-y-2">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-2 text-[13.5px] font-semibold text-[#172B4D]">
              <Database className="h-4 w-4 text-[#1868DB]" />
              Database Engine
            </span>
            <span className="rounded-full bg-[#E9F2FF] border border-[#CCE0FF] px-2 py-0.5 text-[10.5px] font-semibold text-[#1868DB]">
              {health?.database.configured ? 'Supabase Ready' : 'SQLite Local'}
            </span>
          </div>
          <p className="text-xs text-[#626F86]">
            {health?.database.note || 'Running zero-config ACID transactional SQLite storage.'}
          </p>
        </div>
      </div>

      {/* Reset Demo */}
      <div className="jira-card p-4 border-[#FFBDAD] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="text-[13.5px] font-semibold text-[#172B4D]">Reset Demo Dataset</div>
          <p className="text-xs text-[#626F86] mt-0.5">
            Restore initial messages, attendance records, and the exact 4-lecture timetable.
          </p>
        </div>
        <button
          type="button"
          onClick={handleReset}
          disabled={resetting}
          className="inline-flex items-center gap-1.5 rounded-[6px] border border-[#FFBDAD] bg-[#FFEBE6] hover:bg-[#FFD5C8] px-3.5 py-2 text-xs font-semibold text-[#CA3521] shrink-0 cursor-pointer"
        >
          {resetting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RotateCcw className="h-3.5 w-3.5" />}
          Reset Demo Data
        </button>
      </div>
    </div>
  );
}
