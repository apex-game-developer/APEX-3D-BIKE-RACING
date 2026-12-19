import React from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Cloud,
  Loader2,
  LogOut,
  ShieldCheck,
  UserCheck,
  UserRound,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type { ProgressionSaveData } from '../types/game';

export interface MergeConflictState {
  user: User;
  cloudSave: ProgressionSaveData;
  guestSave: ProgressionSaveData;
}

interface AuthScreenProps {
  visible: boolean;
  authReady: boolean;
  busy: boolean;
  errorMessage: string | null;
  currentUser: User | null;
  mergeConflict: MergeConflictState | null;
  onContinueWithGoogle: () => void;
  onContinueAsGuest: () => void;
  onEnterMenu: () => void;
  onSwitchAccount: () => void;
  onSignOut: () => void;
  onResolveMerge: (choice: 'cloud' | 'merge' | 'guest') => void;
  onClearError: () => void;
}

const GoogleMark: React.FC = () => (
  <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0" aria-hidden="true">
    <path
      fill="#4285F4"
      d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.47a5.54 5.54 0 0 1-2.4 3.63v3.01h3.88c2.27-2.09 3.54-5.17 3.54-8.88Z"
    />
    <path
      fill="#34A853"
      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.01c-1.07.72-2.44 1.15-4.05 1.15-3.12 0-5.76-2.11-6.7-4.95H1.29v3.11A12 12 0 0 0 12 24Z"
    />
    <path
      fill="#FBBC05"
      d="M5.3 14.28a7.17 7.17 0 0 1 0-4.56V6.61H1.29a12 12 0 0 0 0 10.78l4.01-3.11Z"
    />
    <path
      fill="#EA4335"
      d="M12 4.77c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.29 6.61L5.3 9.72c.94-2.84 3.58-4.95 6.7-4.95Z"
    />
  </svg>
);

export const AuthScreen: React.FC<AuthScreenProps> = React.memo(({
  visible,
  authReady,
  busy,
  errorMessage,
  currentUser,
  mergeConflict,
  onContinueWithGoogle,
  onContinueAsGuest,
  onEnterMenu,
  onSwitchAccount,
  onSignOut,
  onResolveMerge,
  onClearError,
}) => {
  if (!visible) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Apex Velocity 3D Sign In"
      className="fixed inset-0 z-40 flex items-center justify-center overflow-y-auto p-3 sm:p-6 hud-safe-inset"
      style={{
        background:
          'radial-gradient(ellipse 68% 58% at 50% 42%, rgba(14, 165, 233, 0.14), rgba(4, 7, 13, 0.86) 66%), rgba(4, 7, 13, 0.78)',
      }}
    >
      {/* Subtle diagonal racing telemetry accent lines */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 overflow-hidden"
      >
        <div
          className="absolute -left-24 top-[18%] h-[1px] w-[55vw]"
          style={{
            background:
              'linear-gradient(90deg, rgba(56,189,248,0) 0%, rgba(56,189,248,0.45) 55%, rgba(56,189,248,0) 100%)',
          }}
        />
        <div
          className="absolute -right-24 bottom-[20%] h-[1px] w-[55vw]"
          style={{
            background:
              'linear-gradient(90deg, rgba(225,29,72,0) 0%, rgba(225,29,72,0.4) 50%, rgba(56,189,248,0) 100%)',
          }}
        />
      </div>

      {/* Main Futuristic Glass-Style Panel (Zero backdrop-filter over WebGL) */}
      <div className="relative z-10 w-full max-w-lg max-h-[92dvh] overflow-y-auto rounded-2xl border border-[#38BDF8]/30 bg-[#080D18]/96 shadow-[0_24px_80px_rgba(0,0,0,0.85)]">
        {/* Electric Blue Top Accent Rail */}
        <div
          className="h-[3px] w-full"
          style={{
            background:
              'linear-gradient(90deg, rgba(56,189,248,0.2) 0%, #38BDF8 42%, #F8FAFC 62%, #E11D48 100%)',
          }}
        />

        <div className="px-5 py-4 sm:px-8 sm:py-6">
          {/* APEX VELOCITY 3D Brand Header */}
          <div className="flex flex-col items-center text-center">
            <div className="mb-2 w-16 sm:w-20">
              <svg viewBox="0 0 200 84" className="h-auto w-full" fill="none" aria-hidden="true">
                <defs>
                  <linearGradient id="authChromeWing" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#FFFFFF" />
                    <stop offset="45%" stopColor="#CBD5E1" />
                    <stop offset="100%" stopColor="#64748B" />
                  </linearGradient>
                  <linearGradient id="authCyanEdge" x1="0%" y1="50%" x2="100%" y2="50%">
                    <stop offset="0%" stopColor="#38BDF8" />
                    <stop offset="100%" stopColor="#0284C7" />
                  </linearGradient>
                </defs>
                <path d="M12 52 L66 18 L84 26 L44 52 L72 56 L58 66 L12 52 Z" fill="url(#authChromeWing)" />
                <path d="M12 52 L66 18 L70 21 L22 51 Z" fill="url(#authCyanEdge)" />
                <path d="M188 52 L134 18 L116 26 L156 52 L128 56 L142 66 L188 52 Z" fill="url(#authChromeWing)" />
                <path d="M188 52 L134 18 L130 21 L178 51 Z" fill="#E11D48" />
                <path d="M100 6 L126 62 L109 62 L100 39 L91 62 L74 62 L100 6 Z" fill="url(#authChromeWing)" />
                <path d="M100 18 L113 54 L100 76 L87 54 L100 18 Z" fill="#E11D48" />
              </svg>
            </div>

            <h1 className="font-display text-xl sm:text-2xl font-black uppercase tracking-[0.08em] text-white">
              APEX VELOCITY <span className="text-[#F43F5E]">3D</span>
            </h1>
            <p className="mt-0.5 text-[10px] sm:text-[11px] font-semibold uppercase tracking-[0.26em] text-[#38BDF8]">
              Superbike Legends · Rider Access
            </p>
          </div>

          {/* Conflict / Merge Confirmation View (Guest -> Existing Google Save) */}
          {mergeConflict ? (
            <div className="mt-4 sm:mt-5 space-y-3">
              <div className="rounded-xl border border-amber-400/35 bg-amber-500/10 px-4 py-3 text-left">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-300">
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  <span>Cloud Save Detected</span>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-slate-200">
                  <span className="font-semibold text-white">
                    {mergeConflict.user.displayName || mergeConflict.user.email}
                  </span>{' '}
                  already has saved progress in the cloud. Choose how to proceed with your local Guest save:
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2.5 text-left">
                <div className="rounded-lg border border-[#38BDF8]/30 bg-[#0D1628] p-2.5">
                  <div className="text-[9px] font-bold uppercase tracking-wider text-[#38BDF8]">
                    Cloud Progress
                  </div>
                  <div className="mt-1 font-mono text-xs font-bold text-white">
                    LVL {mergeConflict.cloudSave.level} · {mergeConflict.cloudSave.credits.toLocaleString()} CR
                  </div>
                  <div className="text-[11px] text-slate-400">
                    {mergeConflict.cloudSave.unlockedBikeIds.length} bikes owned
                  </div>
                </div>
                <div className="rounded-lg border border-white/15 bg-[#101624] p-2.5">
                  <div className="text-[9px] font-bold uppercase tracking-wider text-slate-300">
                    Local Guest
                  </div>
                  <div className="mt-1 font-mono text-xs font-bold text-white">
                    LVL {mergeConflict.guestSave.level} · {mergeConflict.guestSave.credits.toLocaleString()} CR
                  </div>
                  <div className="text-[11px] text-slate-400">
                    {mergeConflict.guestSave.unlockedBikeIds.length} bikes owned
                  </div>
                </div>
              </div>

              <div className="space-y-2 pt-1">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => onResolveMerge('merge')}
                  className="flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#0EA5E9] px-4 text-xs font-extrabold uppercase tracking-wider text-slate-950 transition hover:bg-[#38BDF8] disabled:opacity-60 cursor-pointer"
                >
                  {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Cloud className="h-4 w-4" />}
                  <span>Merge Both Saves (Keep Best Progress)</span>
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => onResolveMerge('cloud')}
                  className="flex h-9 w-full items-center justify-center gap-2 rounded-lg border border-white/18 bg-[#121A2B] px-4 text-xs font-bold uppercase tracking-wider text-white transition hover:border-[#38BDF8]/60 disabled:opacity-60 cursor-pointer"
                >
                  Restore Cloud Save Only
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => onResolveMerge('guest')}
                  className="flex h-9 w-full items-center justify-center gap-2 rounded-lg border border-rose-500/35 bg-rose-500/10 px-4 text-xs font-semibold uppercase tracking-wider text-rose-200 transition hover:bg-rose-500/20 disabled:opacity-60 cursor-pointer"
                >
                  Replace Cloud With Local Guest Save
                </button>
              </div>
            </div>
          ) : currentUser ? (
            /* Authenticated Account Card */
            <div className="mt-4 sm:mt-5 space-y-3.5">
              <div className="flex items-center gap-3 rounded-xl border border-[#38BDF8]/30 bg-[#0D1628] px-4 py-3">
                {currentUser.photoURL ? (
                  <img
                    src={currentUser.photoURL}
                    alt={currentUser.displayName ?? 'Player avatar'}
                    referrerPolicy="no-referrer"
                    className="h-11 w-11 rounded-full border border-[#38BDF8]/50 object-cover shrink-0"
                  />
                ) : (
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[#38BDF8]/40 bg-[#0EA5E9]/15 text-[#38BDF8]">
                    <UserCheck className="h-5 w-5" />
                  </div>
                )}
                <div className="min-w-0 flex-1 text-left">
                  <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-emerald-400">
                    <ShieldCheck className="h-3.5 w-3.5" />
                    <span>Google Connected · Cloud Synced</span>
                  </div>
                  <p className="truncate text-sm font-bold text-white">
                    {currentUser.displayName || 'Apex Rider'}
                  </p>
                  <p className="truncate text-xs text-slate-400">{currentUser.email}</p>
                </div>
              </div>

              <button
                type="button"
                disabled={busy}
                onClick={onEnterMenu}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#0284C7] via-[#0EA5E9] to-[#38BDF8] px-4 text-xs sm:text-sm font-extrabold uppercase tracking-[0.14em] text-slate-950 shadow-lg transition hover:brightness-110 disabled:opacity-60 cursor-pointer"
              >
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <span>Enter Main Menu</span>}
                {!busy && <ArrowRight className="h-4 w-4" />}
              </button>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={onSwitchAccount}
                  className="flex h-9 items-center justify-center gap-1.5 rounded-lg border border-white/14 bg-[#101726] px-3 text-[11px] font-semibold text-slate-200 transition hover:border-[#38BDF8]/50 hover:text-white cursor-pointer"
                >
                  <span>Switch Account</span>
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={onSignOut}
                  className="flex h-9 items-center justify-center gap-1.5 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 text-[11px] font-semibold text-rose-200 transition hover:bg-rose-500/20 cursor-pointer"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Sign Out</span>
                </button>
              </div>
            </div>
          ) : (
            /* Sign-In Options */
            <div className="mt-4 sm:mt-5 space-y-3">
              <p className="text-center text-xs leading-relaxed text-slate-300">
                Sign in with Google to sync your garage, premium superbikes, credits, missions, and career records across devices.
              </p>

              {errorMessage && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-lg border border-rose-500/40 bg-rose-500/12 px-3 py-2 text-left text-xs text-rose-200"
                >
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-400" />
                  <div className="flex-1">{errorMessage}</div>
                  <button
                    type="button"
                    onClick={onClearError}
                    className="text-[10px] font-bold uppercase text-rose-300 hover:text-white cursor-pointer"
                  >
                    Dismiss
                  </button>
                </div>
              )}

              <button
                type="button"
                disabled={!authReady || busy}
                onClick={onContinueWithGoogle}
                className="flex h-11 sm:h-12 w-full items-center justify-center gap-3 rounded-xl border border-white/25 bg-white px-5 text-xs sm:text-sm font-extrabold uppercase tracking-[0.08em] text-slate-900 shadow-[0_8px_28px_rgba(56,189,248,0.22)] transition hover:bg-slate-100 hover:shadow-[0_10px_34px_rgba(56,189,248,0.34)] disabled:opacity-65 cursor-pointer"
              >
                {busy || !authReady ? (
                  <Loader2 className="h-5 w-5 animate-spin text-slate-700" />
                ) : (
                  <GoogleMark />
                )}
                <span>
                  {!authReady
                    ? 'Initializing Auth...'
                    : busy
                      ? 'Connecting to Google...'
                      : 'Continue with Google'}
                </span>
              </button>

              <div className="flex items-center gap-3 py-0.5">
                <div className="h-[1px] flex-1 bg-white/10" />
                <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-500">
                  or
                </span>
                <div className="h-[1px] flex-1 bg-white/10" />
              </div>

              <button
                type="button"
                disabled={busy}
                onClick={onContinueAsGuest}
                className="flex h-10 sm:h-11 w-full items-center justify-center gap-2.5 rounded-xl border border-[#38BDF8]/30 bg-[#10192A] px-5 text-xs sm:text-sm font-bold uppercase tracking-[0.1em] text-slate-100 transition hover:border-[#38BDF8]/65 hover:bg-[#142036] hover:text-white disabled:opacity-60 cursor-pointer"
              >
                <UserRound className="h-4 w-4 text-[#38BDF8]" />
                <span>Continue as Guest</span>
              </button>

              <div className="flex items-center justify-center gap-1.5 pt-1 text-[10px] text-slate-400">
                <ShieldCheck className="h-3.5 w-3.5 text-[#38BDF8]" />
                <span>Secured by Firebase Authentication · Guest progress saves locally & can link later</span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
});
