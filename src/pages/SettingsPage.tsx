import { useState } from 'react';
import { Database, Sparkles, RotateCcw, ShieldCheck, CheckCircle2, Loader2 } from 'lucide-react';
import { api } from '../api/client';
import type { HealthInfo } from '../types';

interface SettingsPageProps {
  health: HealthInfo | null;
  onAfterReset: () => Promise<void>;
  onToast: (type: 'success' | 'error' | 'warning' | 'info', title: string, description?: string) => void;
}

export function SettingsPage({ health, onAfterReset, onToast }: SettingsPageProps) {
  const [resetting, setResetting] = useState(false);

  const handleReset = async () => {
    setResetting(true);
    try {
      await api.resetDemo();
      await onAfterReset();
      onToast(
        'success',
        'Demo Dataset Restored',
        'Timetable, faculty, rooms, disruptions, and notices reset to the exact initial dataset.'
      );
    } catch (err) {
      onToast('error', 'Reset failed', err instanceof Error ? err.message : undefined);
    } finally {
      setResetting(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Settings</h1>
        <p className="text-sm text-slate-500 mt-1">
          Inspect AI parser status, database engine configuration, validation policies, and demo reset controls.
        </p>
      </div>

      {/* AI Configuration */}
      <div className="cr-card p-5 space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-lg bg-[#EEF2FF] text-[#272767] flex items-center justify-center">
              <Sparkles className="h-4.5 w-4.5" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-slate-900">AI Disruption Parser</h2>
              <p className="text-xs text-slate-500">
                Natural language extraction is strictly isolated from scheduling validation.
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-xs font-medium text-emerald-700">
            <CheckCircle2 className="h-3 w-3" />
            Active
          </span>
        </div>
        <div className="rounded-lg bg-slate-50 border border-slate-200/80 p-3.5 text-xs text-slate-700 space-y-1">
          <div>
            <strong>Active Provider:</strong> {health?.ai.label || 'Loading...'}
          </div>
          <p className="text-slate-500">
            To enable Gemini or OpenAI extraction, set <code className="bg-white px-1 py-0.5 rounded border border-slate-200">GEMINI_API_KEY</code> or{' '}
            <code className="bg-white px-1 py-0.5 rounded border border-slate-200">OPENAI_API_KEY</code> in <code className="bg-white px-1 py-0.5 rounded border border-slate-200">.env</code>.
          </p>
        </div>
      </div>

      {/* Database Configuration */}
      <div className="cr-card p-5 space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-lg bg-teal-50 text-teal-700 flex items-center justify-center">
              <Database className="h-4.5 w-4.5" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Database & Persistence</h2>
              <p className="text-xs text-slate-500">
                ACID-transactional updates guarantee partial recoveries never corrupt the timetable.
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full bg-sky-50 border border-sky-200 px-2.5 py-0.5 text-xs font-medium text-sky-700">
            {health?.database.configured ? 'Supabase Ready' : 'SQLite Local'}
          </span>
        </div>
        <div className="rounded-lg bg-slate-50 border border-slate-200/80 p-3.5 text-xs text-slate-700 space-y-1.5">
          <p>{health?.database.note}</p>
          <div className="text-slate-500">
            <strong>PostgreSQL Schema:</strong>{' '}
            <code className="bg-white px-1 py-0.5 rounded border border-slate-200">supabase/schema.sql</code>{' '}
            &{' '}
            <code className="bg-white px-1 py-0.5 rounded border border-slate-200">supabase/seed.sql</code>
          </div>
        </div>
      </div>

      {/* Validation Guard Policy */}
      <div className="cr-card p-5 space-y-3">
        <div className="flex items-center gap-2.5">
          <div className="h-9 w-9 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center">
            <ShieldCheck className="h-4.5 w-4.5" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Zero-Clash Guardrails</h2>
            <p className="text-xs text-slate-500">
              Non-negotiable deterministic rules enforced on every save transaction.
            </p>
          </div>
        </div>
        <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-700 pt-1">
          {[
            'Never allow teacher double-booking',
            'Never allow student batch clashes',
            'Never allow room double-booking',
            'Never assume unverified teacher qualifications',
            'Never assign ordinary classrooms for labs',
            'Require verified working lab equipment',
            'Ask clarification instead of guessing times',
            'Generate notices only from saved DB changes',
          ].map((rule) => (
            <li key={rule} className="flex items-center gap-2">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
              {rule}
            </li>
          ))}
        </ul>
      </div>

      {/* Reset Demo Dataset */}
      <div className="cr-card p-5 border-amber-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">Reset Demo Dataset</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Restore the exact initial 4-lecture timetable, unverified qualification state, and clear incident history.
          </p>
        </div>
        <button
          type="button"
          onClick={handleReset}
          disabled={resetting}
          className="inline-flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 px-4 py-2 text-xs font-semibold shrink-0 cursor-pointer"
        >
          {resetting ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <RotateCcw className="h-3.5 w-3.5" />
          )}
          Reset to Initial Dataset
        </button>
      </div>
    </div>
  );
}
