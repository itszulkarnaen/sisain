'use client';

import React, { useState, useEffect } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { supabase, isSupabaseConfigured } from '@/lib/supabase/client';
import {
  Lock,
  Mail,
  User,
  ArrowRight,
  Eye,
  EyeOff,
  KeyRound,
  X,
  AlertCircle,
  CheckCircle,
} from 'lucide-react';
import { isMaintenanceActive } from '@/config/maintenance';

export default function LoginPage() {
  const router = useRouter();
  const [isRegister, setIsRegister] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  // Forgot Password State
  const [isForgotPasswordOpen, setIsForgotPasswordOpen] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [resetLoading, setResetLoading] = useState(false);
  const [resetSuccess, setResetSuccess] = useState('');
  const [resetError, setResetError] = useState('');

  // Toast / notification for Apple OAuth
  const [appleToast, setAppleToast] = useState(false);

  // Transition state for switching between Login and Register smoothly
  const [isTransitioning, setIsTransitioning] = useState(false);

  const handleToggleMode = (targetRegister: boolean) => {
    if (isTransitioning || isRegister === targetRegister) return;
    setIsTransitioning(true);
    setErrorMessage('');
    setSuccessMessage('');

    // Smoothly slide down first, then swap state, then slide back up
    setTimeout(() => {
      setIsRegister(targetRegister);
      setTimeout(() => {
        setIsTransitioning(false);
      }, 50);
    }, 200);
  };

  // Check if already logged in or guest, and load remembered email
  useEffect(() => {
    if (isMaintenanceActive()) return;

    if (typeof window !== 'undefined') {
      const savedEmail = localStorage.getItem('sisain_remember_email');
      if (savedEmail) {
        setEmail(savedEmail);
      }

      const isGuest =
        localStorage.getItem('sisain_guest') || localStorage.getItem('ninetopay_guest');
      if (isGuest === 'true') {
        router.replace('/');
        return;
      }
    }

    if (supabase) {
      supabase.auth.getSession().then(({ data: { session } }) => {
        if (session) {
          router.replace('/');
        }
      });
    }
  }, [router]);

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    setSuccessMessage('');
    setLoading(true);

    if (rememberMe && typeof window !== 'undefined') {
      localStorage.setItem('sisain_remember_email', email);
    } else if (typeof window !== 'undefined') {
      localStorage.removeItem('sisain_remember_email');
    }

    if (!isSupabaseConfigured || !supabase) {
      setErrorMessage('Supabase belum terkonfigurasi. Silakan periksa kredensial environment.');
      setLoading(false);
      return;
    }

    try {
      if (isRegister) {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: {
              full_name: fullName || 'Pengguna',
            },
          },
        });

        if (error) throw error;

        if (data.session) {
          localStorage.removeItem('sisain_guest');
          localStorage.removeItem('ninetopay_guest');
          router.replace('/');
        } else {
          setSuccessMessage(
            'Pendaftaran berhasil! Silakan periksa email kamu untuk tautan verifikasi aktivasi.'
          );
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email,
          password,
        });

        if (error) throw error;

        localStorage.removeItem('sisain_guest');
        localStorage.removeItem('ninetopay_guest');
        router.replace('/');
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      setErrorMessage(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleAuth = async () => {
    if (!isSupabaseConfigured || !supabase) {
      setErrorMessage('Supabase belum terkonfigurasi.');
      return;
    }

    setLoading(true);
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: `${window.location.origin}/auth/callback`,
        },
      });
      if (error) throw error;
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      setErrorMessage(msg);
      setLoading(false);
    }
  };

  const handleAppleAuthClick = () => {
    setAppleToast(true);
    setTimeout(() => {
      setAppleToast(false);
    }, 3500);
  };

  const handleSendResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setResetError('');
    setResetSuccess('');

    if (!resetEmail) {
      setResetError('Silakan masukkan email kamu.');
      return;
    }

    if (!isSupabaseConfigured || !supabase) {
      setResetError('Layanan autentikasi belum terkonfigurasi.');
      return;
    }

    setResetLoading(true);
    try {
      const redirectUrl = `${window.location.origin}/reset-password`;
      const { error } = await supabase.auth.resetPasswordForEmail(resetEmail, {
        redirectTo: redirectUrl,
      });

      if (error) throw error;

      setResetSuccess(
        'Tautan reset password berhasil dikirim! Silakan periksa kotak masuk atau spam email kamu.'
      );
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      setResetError(msg);
    } finally {
      setResetLoading(false);
    }
  };

  return (
    <main className="min-h-screen bg-slate-900/5 sm:bg-slate-200/60 flex items-center justify-center p-0 sm:p-4 selection:bg-purple-200">
      {/* Mobile Card Container */}
      <div
        className="w-full max-w-[400px] min-h-screen sm:min-h-[852px] sm:max-h-[920px] sm:rounded-[40px] shadow-2xl relative overflow-hidden flex flex-col justify-between"
        style={{
          background:
            'linear-gradient(160deg, rgb(67, 56, 202) 0%, rgb(91, 33, 182) 55%, rgb(99, 102, 241) 100%)',
        }}
      >
        {/* Top Decorative Header Area */}
        <section className="relative px-6 pt-8 sm:pt-10 pb-1 flex flex-col items-center justify-start overflow-hidden text-white shrink-0">
          {/* Soft Radial Glow Backdrop */}
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-72 h-72 rounded-full bg-indigo-400/25 blur-3xl pointer-events-none z-0" />
          <div className="absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 w-48 h-48 rounded-full bg-purple-300/20 blur-2xl pointer-events-none z-0" />

          {/* Floating Decorative Wavy Lines */}
          <div className="absolute inset-0 pointer-events-none z-0 overflow-hidden">
            <svg
              className="absolute -left-6 top-4 w-80 h-44 opacity-20 text-white"
              fill="none"
              viewBox="0 0 320 180"
            >
              <path
                d="M-20,120 C60,40 160,160 260,70 S340,110 360,90"
                stroke="currentColor"
                strokeDasharray="6 6"
                strokeWidth="3"
              />
            </svg>
            <svg
              className="absolute right-[-40px] bottom-6 w-72 h-36 opacity-15 text-indigo-200"
              fill="none"
              viewBox="0 0 280 140"
            >
              <path
                d="M0,70 Q70,10 140,80 T280,40"
                stroke="currentColor"
                strokeWidth="2.5"
              />
            </svg>

            {/* Sparkle Stars */}
            <div className="absolute top-3 left-6 text-white/50 animate-pulse">
              <svg className="w-5 h-5 fill-current" viewBox="0 0 24 24">
                <path d="M12 0 Q12 12 0 12 Q12 12 12 24 Q12 12 24 12 Q12 12 12 0 Z" />
              </svg>
            </div>
            <div
              className="absolute top-8 right-8 text-amber-300/80 animate-pulse"
              style={{ animationDuration: '2.5s' }}
            >
              <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24">
                <path d="M12 0 Q12 12 0 12 Q12 12 12 24 Q12 12 24 12 Q12 12 12 0 Z" />
              </svg>
            </div>
            <div
              className="absolute top-24 left-4 text-white/40 animate-pulse"
              style={{ animationDuration: '3s' }}
            >
              <svg className="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24">
                <path d="M12 0 Q12 12 0 12 Q12 12 12 24 Q12 12 24 12 Q12 12 12 0 Z" />
              </svg>
            </div>
            <div className="absolute bottom-10 right-4 text-amber-200/60">
              <svg className="w-3 h-3 fill-current" viewBox="0 0 24 24">
                <path d="M12 0 Q12 12 0 12 Q12 12 12 24 Q12 12 24 12 Q12 12 12 0 Z" />
              </svg>
            </div>

            {/* Floating Outline Coins */}
            <div className="absolute top-10 left-3 w-8 h-8 rounded-full border-2 border-white/20 flex items-center justify-center transform -rotate-12">
              <span className="text-[9px] font-bold text-white/40">Rp</span>
            </div>
            <div className="absolute top-20 right-3 w-9 h-9 rounded-full border border-amber-300/30 bg-amber-400/10 flex items-center justify-center transform rotate-12 shadow-sm">
              <span className="text-[10px] font-black text-amber-200/60">Rp</span>
            </div>
          </div>

          {/* Main Financial Vector Illustration with Balanced Breathing Room */}
          <div className="relative w-full flex items-center justify-center z-10 pointer-events-none pb-0 -mb-4 sm:-mb-6">
            <Image
              src="/sisa.in_financial_illustration_transparent.png"
              alt="sisa.in Financial Illustration"
              width={340}
              height={300}
              priority
              className="w-full max-w-[260px] sm:max-w-[295px] mx-auto object-contain drop-shadow-xl relative z-10"
            />
          </div>
        </section>

        {/* Bottom Card Container (Bottom Sheet) with Full Card Transition */}
        <div
          className={`w-full bg-white rounded-t-[36px] sm:rounded-b-[40px] px-6 pt-6 pb-6 shadow-2xl z-20 flex flex-col justify-between -mt-3 sm:-mt-5 flex-1 sm:flex-initial transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] transform ${
            isTransitioning
              ? 'translate-y-16 opacity-85'
              : 'translate-y-0 opacity-100'
          }`}
        >
          {/* Animated Transition Container for Form Content */}
          <div
            className={`transition-opacity duration-200 ${
              isTransitioning ? 'opacity-30' : 'opacity-100'
            }`}
          >
            {/* Title & Toggle Header */}
            <div className="text-center mb-4">
              <h2 className="text-2xl font-black text-slate-900 tracking-tight">
                {isRegister ? 'Daftar Baru' : 'Masuk'}
              </h2>
              <p className="text-xs text-slate-500 mt-1 font-medium">
                {isRegister ? (
                  <>
                    Sudah punya akun?{' '}
                    <button
                      type="button"
                      onClick={() => handleToggleMode(false)}
                      className="text-[#5b21b6] font-bold hover:underline cursor-pointer"
                    >
                      Masuk
                    </button>
                  </>
                ) : (
                  <>
                    Belum punya akun?{' '}
                    <button
                      type="button"
                      onClick={() => handleToggleMode(true)}
                      className="text-[#5b21b6] font-bold hover:underline cursor-pointer"
                    >
                      Daftar Baru
                    </button>
                  </>
                )}
              </p>
            </div>

            {/* Alerts */}
            {errorMessage && (
              <div className="mb-3 p-3 rounded-2xl bg-rose-50 border border-rose-200/80 flex items-start gap-2 text-xs text-rose-700 animate-in fade-in">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-500" />
                <span className="leading-tight">{errorMessage}</span>
              </div>
            )}

            {successMessage && (
              <div className="mb-3 p-3 rounded-2xl bg-emerald-50 border border-emerald-200/80 flex items-start gap-2 text-xs text-emerald-700 animate-in fade-in">
                <CheckCircle className="w-4 h-4 shrink-0 mt-0.5 text-emerald-500" />
                <span className="leading-tight">{successMessage}</span>
              </div>
            )}

            {appleToast && (
              <div className="mb-3 p-3 rounded-2xl bg-slate-900 text-white flex items-center justify-between text-xs animate-in fade-in">
                <span>Masuk dengan Apple segera hadir! Silakan gunakan Google atau Email.</span>
                <button
                  type="button"
                  onClick={() => setAppleToast(false)}
                  className="text-slate-400 hover:text-white ml-2 p-1 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {/* Authentication Form */}
            <form onSubmit={handleEmailAuth} className="space-y-3">
              {/* Field 0: Full Name (Only when Register) */}
              {isRegister && (
                <div className="space-y-1">
                  <div className="relative flex items-center bg-[#F8F9FB] border border-gray-200/80 rounded-2xl px-4 py-3 focus-within:border-[#5b21b6] focus-within:bg-white transition-all">
                    <User className="w-4 h-4 text-gray-400 mr-3 shrink-0" />
                    <input
                      type="text"
                      placeholder="Nama Panggilan"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className="w-full bg-transparent p-0 text-xs sm:text-sm font-semibold text-gray-800 placeholder-gray-400 focus:outline-hidden border-none"
                      required
                    />
                  </div>
                </div>
              )}

              {/* Field 1: Email */}
              <div className="space-y-1">
                <div className="relative flex items-center bg-[#F8F9FB] border border-gray-200/80 rounded-2xl px-4 py-3 focus-within:border-[#5b21b6] focus-within:bg-white transition-all">
                  <Mail className="w-4 h-4 text-gray-400 mr-3 shrink-0" />
                  <input
                    type="email"
                    placeholder="usep@kantor.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full bg-transparent p-0 text-xs sm:text-sm font-semibold text-gray-800 placeholder-gray-400 focus:outline-hidden border-none"
                    required
                  />
                </div>
              </div>

              {/* Field 2: Password with Toggle */}
              <div className="space-y-1">
                <div className="relative flex items-center bg-[#F8F9FB] border border-gray-200/80 rounded-2xl px-4 py-3 focus-within:border-[#5b21b6] focus-within:bg-white transition-all">
                  <Lock className="w-4 h-4 text-gray-400 mr-3 shrink-0" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    placeholder="Minimal 6 karakter"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full bg-transparent p-0 text-xs sm:text-sm font-semibold text-gray-800 placeholder-gray-400 focus:outline-hidden border-none tracking-wide"
                    required
                    minLength={6}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="text-gray-400 hover:text-gray-600 focus:outline-hidden ml-2 shrink-0 p-1 cursor-pointer"
                    tabIndex={-1}
                    aria-label={showPassword ? 'Sembunyikan sandi' : 'Tampilkan sandi'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* Form Options: Remember Me & Forgot Password */}
              <div className="flex items-center justify-between text-xs pt-0.5">
                <label className="flex items-center cursor-pointer select-none text-slate-500 font-medium text-xs">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="w-4 h-4 rounded text-[#5b21b6] border-gray-300 focus:ring-[#5b21b6] focus:ring-offset-0 transition duration-150 ease-in-out cursor-pointer"
                  />
                  <span className="ml-2">Ingat saya</span>
                </label>

                {!isRegister && (
                  <button
                    type="button"
                    onClick={() => {
                      setResetEmail(email || '');
                      setResetError('');
                      setResetSuccess('');
                      setIsForgotPasswordOpen(true);
                    }}
                    className="text-[#5b21b6] hover:text-[#4c1d95] font-bold transition-colors cursor-pointer"
                  >
                    Lupa Password?
                  </button>
                )}
              </div>

              {/* Submit Button */}
              <div className="pt-1.5">
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full bg-[#5b21b6] hover:bg-[#4c1d95] active:scale-[0.99] text-white font-bold py-3.5 px-4 rounded-2xl shadow-lg shadow-indigo-600/25 transition duration-200 flex items-center justify-center gap-2 text-sm tracking-wide cursor-pointer disabled:opacity-60"
                >
                  <span>
                    {loading
                      ? 'Memproses...'
                      : isRegister
                      ? 'Buat Akun Gratis'
                      : 'Masuk ke sisa.in'}
                  </span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </form>
          </div>

          {/* Divider */}
          <div className="relative my-4 text-center">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-gray-200" />
            </div>
            <div className="relative flex justify-center">
              <span className="bg-white px-3 text-[10px] font-bold uppercase tracking-wider text-gray-400">
                Atau lanjutkan dengan
              </span>
            </div>
          </div>

          {/* Social Sign-In Buttons */}
          <div className="grid grid-cols-2 gap-3">
            {/* Apple Login Button */}
            <button
              type="button"
              onClick={handleAppleAuthClick}
              className="flex items-center justify-center py-2.5 px-4 rounded-2xl bg-[#0F172A] hover:bg-black text-white text-xs font-semibold shadow-xs transition active:scale-95 gap-2 cursor-pointer"
            >
              <svg className="w-3.5 h-3.5 fill-current mb-0.5" viewBox="0 0 170 170">
                <path d="M150.37 130.25c-2.45 5.66-5.35 10.87-8.71 15.66-4.58 6.53-8.33 11.05-11.22 13.56-4.48 4.12-9.28 6.23-14.42 6.35-3.69 0-8.14-1.05-13.32-3.18-5.19-2.12-9.97-3.17-14.34-3.17-4.58 0-9.49 1.05-14.75 3.17-5.26 2.13-9.5 3.24-12.74 3.35-4.35.13-9.16-1.9-14.42-6.08-3.69-3.04-7.67-7.81-11.96-14.34-6.3-9.67-11.05-20.73-14.24-33.17-3.2-12.44-4.8-23.77-4.8-34 0-14.74 3.73-26.69 11.19-35.85 7.45-9.16 16.71-13.82 27.78-14 4.8.12 10.05 1.37 15.76 3.76 5.71 2.39 9.38 3.65 11.02 3.76 1.41 0 5.41-1.37 12-4.11 6.59-2.74 12.35-3.87 17.29-3.41 12.82.72 23.01 5.34 30.58 13.88-11.05 6.72-16.48 16.03-16.29 27.91.2 9.53 3.9 17.5 11.1 23.9 7.21 6.4 15.65 10.15 25.32 11.27-2.11 6.32-4.63 12.56-7.55 18.72zM119.22 31.85c0-6.85 2.5-13.3 7.5-19.34 5-6.04 11.19-9.87 18.57-11.51.53 1.29.8 2.65.8 4.07 0 6.74-2.6 13.25-7.79 19.53-5.2 6.27-11.45 10.03-18.75 11.27-.13-1.34-.33-2.68-.33-4.02z" />
              </svg>
              <span>Apple</span>
            </button>

            {/* Google Login Button */}
            <button
              type="button"
              onClick={handleGoogleAuth}
              disabled={loading}
              className="flex items-center justify-center py-2.5 px-4 rounded-2xl bg-[#F8F9FB] hover:bg-gray-100 border border-gray-200/80 text-gray-700 text-xs font-semibold shadow-xs transition active:scale-95 gap-2 cursor-pointer disabled:opacity-60"
            >
              <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
                <path
                  d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.8-2.4 3.66v3.05h3.88c2.27-2.09 3.66-5.17 3.66-9.15z"
                  fill="#4285F4"
                />
                <path
                  d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.1-6.72-4.93H1.25v3.15C3.26 21.36 7.34 24 12 24z"
                  fill="#34A853"
                />
                <path
                  d="M5.28 14.27c-.25-.72-.38-1.49-.38-2.27s.13-1.55.38-2.27V6.58H1.25C.45 8.17 0 9.99 0 12s.45 3.83 1.25 5.42l4.03-3.15z"
                  fill="#FBBC05"
                />
                <path
                  d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.34 0 3.26 2.64 1.25 6.58l4.03 3.15c.95-2.83 3.6-4.98 6.72-4.98z"
                  fill="#EA4335"
                />
              </svg>
              <span>Google</span>
            </button>
          </div>

          {/* iOS Bottom Indicator */}
          <div className="pt-4 flex justify-center pb-0">
            <div className="w-28 h-1 bg-gray-200 rounded-full" />
          </div>
        </div>
      </div>

      {/* Forgot Password Modal */}
      {isForgotPasswordOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="w-full max-w-sm bg-white rounded-3xl p-6 shadow-2xl border border-slate-100 relative">
            <button
              type="button"
              onClick={() => setIsForgotPasswordOpen(false)}
              className="absolute top-4 right-4 p-1.5 rounded-full text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="w-12 h-12 rounded-2xl bg-indigo-50 text-[#5b21b6] flex items-center justify-center mb-4">
              <KeyRound className="w-6 h-6" />
            </div>

            <h3 className="text-lg font-black text-slate-900 tracking-tight">
              Lupa Password?
            </h3>
            <p className="text-xs text-slate-500 mt-1 leading-relaxed mb-4 font-medium">
              Masukkan email yang terdaftar pada akun sisa.in kamu. Kami akan mengirimkan tautan untuk mengatur ulang password.
            </p>

            {resetError && (
              <div className="mb-3.5 p-3 rounded-2xl bg-rose-50 border border-rose-200 flex items-start gap-2 text-xs text-rose-700">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-500" />
                <span>{resetError}</span>
              </div>
            )}

            {resetSuccess && (
              <div className="mb-3.5 p-3 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-start gap-2 text-xs text-emerald-700">
                <CheckCircle className="w-4 h-4 shrink-0 mt-0.5 text-emerald-500" />
                <span>{resetSuccess}</span>
              </div>
            )}

            {!resetSuccess ? (
              <form onSubmit={handleSendResetPassword} className="space-y-3">
                <div>
                  <label className="text-[11px] font-bold text-slate-600 block mb-1">
                    Email Akun
                  </label>
                  <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-2xl border border-slate-200 focus-within:border-[#5b21b6] bg-[#F8F9FB] focus-within:bg-white transition-all">
                    <Mail className="w-4 h-4 text-slate-400 shrink-0" />
                    <input
                      type="email"
                      placeholder="usep@kantor.com"
                      value={resetEmail}
                      onChange={(e) => setResetEmail(e.target.value)}
                      className="w-full bg-transparent outline-hidden text-xs font-semibold text-slate-900"
                      required
                    />
                  </div>
                </div>

                <div className="flex gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setIsForgotPasswordOpen(false)}
                    className="flex-1 py-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-bold text-slate-600 transition cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={resetLoading}
                    className="flex-1 py-2.5 rounded-xl bg-[#5b21b6] hover:bg-[#4c1d95] text-white text-xs font-bold shadow-md shadow-indigo-600/25 transition cursor-pointer disabled:opacity-60"
                  >
                    {resetLoading ? 'Mengirim...' : 'Kirim Tautan'}
                  </button>
                </div>
              </form>
            ) : (
              <button
                type="button"
                onClick={() => setIsForgotPasswordOpen(false)}
                className="w-full py-2.5 rounded-xl bg-[#5b21b6] hover:bg-[#4c1d95] text-white text-xs font-bold shadow-md shadow-indigo-600/25 transition cursor-pointer"
              >
                Tutup
              </button>
            )}
          </div>
        </div>
      )}
    </main>
  );
}
