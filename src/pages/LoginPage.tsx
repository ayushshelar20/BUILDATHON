import { useState } from 'react';
import {
  GraduationCap,
  ShieldCheck,
  BookOpen,
  Lock,
  Mail,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
} from 'lucide-react';
import { api, setAuthToken } from '../api/client';
import type { AuthUser, UserRole } from '../types/workspace';

interface LoginPageProps {
  onLoginSuccess: (user: AuthUser) => void;
}

const DEMO_ACCOUNTS: Array<{
  role: UserRole;
  name: string;
  email: string;
  password: string;
  meta: string;
}> = [
  {
    role: 'faculty',
    name: 'Dr. A. Kulkarni',
    email: 'kulkarni@classrescue.edu',
    password: 'faculty123',
    meta: 'Coordinator · Full Schedule Control',
  },
  {
    role: 'faculty',
    name: 'Prof. Patil',
    email: 'patil@classrescue.edu',
    password: 'faculty123',
    meta: 'Faculty · Computer Engineering',
  },
  {
    role: 'student',
    name: 'Aarav Sharma',
    email: 'aarav@student.classrescue.edu',
    password: 'student123',
    meta: 'Student · SY-A (SYA-01)',
  },
  {
    role: 'student',
    name: 'Meera Iyer',
    email: 'meera@student.classrescue.edu',
    password: 'student123',
    meta: 'Student · SY-B (SYB-27)',
  },
];

export function LoginPage({ onLoginSuccess }: LoginPageProps) {
  const [role, setRole] = useState<UserRole>('faculty');
  const [email, setEmail] = useState('kulkarni@classrescue.edu');
  const [password, setPassword] = useState('faculty123');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleRoleSwitch = (nextRole: UserRole) => {
    setRole(nextRole);
    setError(null);
    const defaultAcc = DEMO_ACCOUNTS.find((a) => a.role === nextRole)!;
    setEmail(defaultAcc.email);
    setPassword(defaultAcc.password);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) {
      setError('Please enter both your email and password.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const res = await api.login(email.trim(), password, role);
      setAuthToken(res.token);
      onLoginSuccess(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const visibleDemos = DEMO_ACCOUNTS.filter((a) => a.role === role);

  return (
    <div className="min-h-screen bg-[#F7F8FA] flex flex-col justify-center items-center px-4 py-10">
      <div className="w-full max-w-[920px] grid grid-cols-1 lg:grid-cols-12 jira-card overflow-hidden shadow-md">
        {/* Left Brand & Permissions Panel */}
        <div className="lg:col-span-5 bg-[#172B4D] text-white p-7 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2.5">
              <div className="h-9 w-9 rounded-[7px] bg-[#1868DB] flex items-center justify-center">
                <GraduationCap className="h-5 w-5 text-white" strokeWidth={2.2} />
              </div>
              <div>
                <div className="text-[17px] font-bold tracking-tight leading-none">
                  ClassRescue <span className="text-[#66A3FF]">AI</span>
                </div>
                <div className="text-[11px] text-[#B3BAC5] mt-0.5">
                  Academic Operations Workspace
                </div>
              </div>
            </div>

            <h1 className="text-[22px] font-bold tracking-tight mt-7 leading-snug">
              Role-Based Timetable & Communication Portal
            </h1>
            <p className="text-[13px] text-[#C1C7D0] mt-2.5 leading-relaxed">
              Sign in with your institutional account to access your personalized Faculty or Student workspace.
            </p>

            <div className="mt-6 space-y-4">
              <div className="rounded-[6px] bg-white/8 border border-white/12 p-3.5">
                <div className="flex items-center gap-2 text-[12.5px] font-semibold text-white">
                  <ShieldCheck className="h-4 w-4 text-[#66A3FF]" />
                  Faculty Access
                </div>
                <ul className="mt-2 space-y-1 text-[11.5px] text-[#C1C7D0]">
                  <li className="flex items-center gap-1.5">
                    <CheckCircle2 className="h-3 w-3 text-[#4BCE97] shrink-0" />
                    Modify timetable, timings & rooms
                  </li>
                  <li className="flex items-center gap-1.5">
                    <CheckCircle2 className="h-3 w-3 text-[#4BCE97] shrink-0" />
                    Approve disruption recoveries & clashes
                  </li>
                  <li className="flex items-center gap-1.5">
                    <CheckCircle2 className="h-3 w-3 text-[#4BCE97] shrink-0" />
                    Send announcements & review requests
                  </li>
                </ul>
              </div>

              <div className="rounded-[6px] bg-white/8 border border-white/12 p-3.5">
                <div className="flex items-center gap-2 text-[12.5px] font-semibold text-white">
                  <BookOpen className="h-4 w-4 text-[#4BCE97]" />
                  Student Access (Read-Only)
                </div>
                <ul className="mt-2 space-y-1 text-[11.5px] text-[#C1C7D0]">
                  <li className="flex items-center gap-1.5">
                    <CheckCircle2 className="h-3 w-3 text-[#4BCE97] shrink-0" />
                    View live timetable & faculty notices
                  </li>
                  <li className="flex items-center gap-1.5">
                    <CheckCircle2 className="h-3 w-3 text-[#4BCE97] shrink-0" />
                    Submit timetable change requests
                  </li>
                  <li className="flex items-center gap-1.5">
                    <Lock className="h-3 w-3 text-[#F5CD47] shrink-0" />
                    Strictly blocked from editing schedules
                  </li>
                </ul>
              </div>
            </div>
          </div>

          <div className="pt-6 mt-6 border-t border-white/12 text-[11px] text-[#97A0AF]">
            Protected by server-enforced Bearer sessions & RBAC guards.
          </div>
        </div>

        {/* Right Sign-In Form */}
        <div className="lg:col-span-7 bg-white p-7 sm:p-9 flex flex-col justify-center">
          <div className="max-w-md w-full mx-auto space-y-5">
            <div>
              <h2 className="text-[20px] font-bold text-[#172B4D]">Sign in to ClassRescue AI</h2>
              <p className="text-[13px] text-[#626F86] mt-0.5">
                Select your role and enter your credentials to continue.
              </p>
            </div>

            {/* Role Selector */}
            <div>
              <span className="block text-[11.5px] font-semibold uppercase tracking-wide text-[#626F86] mb-1.5">
                Sign in as
              </span>
              <div className="grid grid-cols-2 rounded-[6px] border border-[#DFE1E6] bg-[#F7F8FA] p-1 gap-1">
                <button
                  type="button"
                  onClick={() => handleRoleSwitch('faculty')}
                  className={`flex items-center justify-center gap-2 rounded-[5px] py-2 text-[13px] font-semibold transition-all cursor-pointer ${
                    role === 'faculty'
                      ? 'bg-[#1868DB] text-white shadow-xs'
                      : 'text-[#44546F] hover:text-[#172B4D]'
                  }`}
                >
                  <ShieldCheck className="h-4 w-4" />
                  Faculty
                </button>
                <button
                  type="button"
                  onClick={() => handleRoleSwitch('student')}
                  className={`flex items-center justify-center gap-2 rounded-[5px] py-2 text-[13px] font-semibold transition-all cursor-pointer ${
                    role === 'student'
                      ? 'bg-[#1868DB] text-white shadow-xs'
                      : 'text-[#44546F] hover:text-[#172B4D]'
                  }`}
                >
                  <BookOpen className="h-4 w-4" />
                  Student
                </button>
              </div>
            </div>

            {error && (
              <div className="rounded-[6px] bg-[#FFEBE6] border border-[#FFBDAD] px-3.5 py-2.5 text-[12.5px] text-[#CA3521] flex items-start gap-2">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label htmlFor="login-email" className="block text-[12.5px] font-semibold text-[#172B4D] mb-1">
                  Institutional Email
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#626F86]" />
                  <input
                    id="login-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@classrescue.edu"
                    className="w-full h-10 rounded-[6px] border border-[#DFE1E6] bg-white pl-9 pr-3 text-[13.5px] text-[#172B4D] focus:border-[#1868DB] focus:outline-none focus:ring-2 focus:ring-[#1868DB]/15"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="login-password" className="block text-[12.5px] font-semibold text-[#172B4D] mb-1">
                  Password
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#626F86]" />
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter password"
                    className="w-full h-10 rounded-[6px] border border-[#DFE1E6] bg-white pl-9 pr-10 text-[13.5px] text-[#172B4D] focus:border-[#1868DB] focus:outline-none focus:ring-2 focus:ring-[#1868DB]/15"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#626F86] hover:text-[#172B4D] cursor-pointer"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full h-10 rounded-[6px] bg-[#1868DB] hover:bg-[#0052CC] disabled:opacity-60 text-white text-[13.5px] font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Signing in...
                  </>
                ) : (
                  `Sign in as ${role === 'faculty' ? 'Faculty' : 'Student'}`
                )}
              </button>
            </form>

            {/* Demo Quick-Fill Accounts */}
            <div className="pt-4 border-t border-[#DFE1E6]">
              <div className="text-[11px] font-semibold uppercase tracking-wide text-[#626F86] mb-2">
                Demo {role === 'faculty' ? 'Faculty' : 'Student'} Accounts (Click to Fill)
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {visibleDemos.map((acc) => (
                  <button
                    key={acc.email}
                    type="button"
                    onClick={() => {
                      setEmail(acc.email);
                      setPassword(acc.password);
                      setError(null);
                    }}
                    className="text-left rounded-[6px] border border-[#DFE1E6] bg-[#F7F8FA] hover:bg-[#E9F2FF] hover:border-[#CCE0FF] px-3 py-2 transition-colors cursor-pointer"
                  >
                    <div className="text-[12px] font-semibold text-[#172B4D]">{acc.name}</div>
                    <div className="text-[11px] text-[#626F86] truncate">{acc.meta}</div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
