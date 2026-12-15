import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Mail,
  Lock,
  User,
  LogIn,
  UserPlus,
  Cloud,
  AlertCircle,
  CheckCircle2,
  Loader2,
  Eye,
  EyeOff,
  ArrowLeft,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { listLocalAccounts } from '../services/localAccounts';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function mapAuthError(err) {
  const msg = String(err?.message || '').toLowerCase();
  if (msg.includes('invalid login credentials')) {
    return {
      text: 'Email atau password salah. Periksa kembali lalu coba lagi.',
      needsConfirm: false,
    };
  }
  if (msg.includes('user already registered')) {
    return {
      text: 'Email ini sudah terdaftar. Silakan masuk melalui tab Masuk.',
      needsConfirm: false,
    };
  }
  if (msg.includes('password should be at least')) {
    return {
      text: 'Password minimal 6 karakter.',
      needsConfirm: false,
    };
  }
  if (msg.includes('new password should be different')) {
    return {
      text: 'Password baru tidak boleh sama dengan password lama.',
      needsConfirm: false,
    };
  }
  if (msg.includes('email not confirmed')) {
    return {
      text: 'Email kamu belum dikonfirmasi. Cek inbox/folder Spam, atau kirim ulang email konfirmasi.',
      needsConfirm: true,
    };
  }
  if (msg.includes('invalid email')) {
    return {
      text: 'Format email tidak valid.',
      needsConfirm: false,
    };
  }
  if (msg.includes('rate limit') || msg.includes('too many requests')) {
    return {
      text: 'Terlalu banyak percobaan. Tunggu sekitar 1 menit lalu coba lagi.',
      needsConfirm: false,
    };
  }
  if (msg.includes('provider is not enabled')) {
    return {
      text: 'Login dengan Google belum diaktifkan oleh pengelola. Gunakan Masuk dengan Email.',
      needsConfirm: false,
    };
  }
  return {
    text: err?.message || 'Terjadi kendala saat autentikasi. Silakan coba beberapa saat lagi.',
    needsConfirm: false,
  };
}

function evaluatePasswordStrength(pw) {
  if (!pw) return null;
  let score = 0;
  if (pw.length >= 6) score += 1;
  if (pw.length >= 10) score += 1;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score += 1;
  if (/\d/.test(pw) || /[^A-Za-z0-9]/.test(pw)) score += 1;

  if (pw.length < 6) {
    return { label: 'Terlalu pendek (min. 6 karakter)', color: 'text-rose-500', bar: 'w-1/4 bg-rose-500' };
  }
  if (score <= 2) {
    return { label: 'Kekuatan: Cukup', color: 'text-amber-500', bar: 'w-2/4 bg-amber-500' };
  }
  if (score === 3) {
    return { label: 'Kekuatan: Baik', color: 'text-emerald-500', bar: 'w-3/4 bg-emerald-500' };
  }
  return { label: 'Kekuatan: Kuat', color: 'text-emerald-500', bar: 'w-full bg-emerald-500' };
}

export default function AuthModal({ isOpen, onClose }) {
  const {
    authMode,
    isGoogleEnabled,
    isRecoveryMode,
    signInWithEmail,
    signUpWithEmail,
    resendVerificationEmail,
    signInWithGoogle,
    resetPassword,
    updatePassword,
  } = useAuth();

  const [mode, setMode] = useState('login'); // 'login' | 'register' | 'forgot' | 'recovery'
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isGooglePending, setIsGooglePending] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [needsEmailConfirm, setNeedsEmailConfirm] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');
  const [savedLocalAccounts, setSavedLocalAccounts] = useState([]);

  const nameInputRef = useRef(null);
  const emailInputRef = useRef(null);
  const passwordInputRef = useRef(null);

  useEffect(() => {
    if (!isOpen) {
      setIsSubmitting(false);
      setIsGooglePending(false);
      setIsResending(false);
      setPassword('');
      setConfirmPassword('');
      setShowPassword(false);
      setNeedsEmailConfirm(false);
      return undefined;
    }

    const nextMode = isRecoveryMode ? 'recovery' : mode === 'recovery' ? 'login' : mode;
    if (nextMode !== mode) setMode(nextMode);
    setErrorMsg('');
    setSuccessMsg('');
    setNeedsEmailConfirm(false);
    setIsSubmitting(false);
    setIsGooglePending(false);
    setSavedLocalAccounts(authMode === 'local' ? listLocalAccounts() : []);

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const focusTimer = setTimeout(() => {
      if (nextMode === 'register') nameInputRef.current?.focus();
      else if (nextMode === 'recovery') passwordInputRef.current?.focus();
      else emailInputRef.current?.focus();
    }, 60);

    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      clearTimeout(focusTimer);
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, isRecoveryMode, onClose]);

  const switchMode = (next) => {
    setMode(next);
    setErrorMsg('');
    setSuccessMsg('');
    setNeedsEmailConfirm(false);
    setShowPassword(false);
    setTimeout(() => {
      if (next === 'register') nameInputRef.current?.focus();
      else if (next === 'recovery') passwordInputRef.current?.focus();
      else emailInputRef.current?.focus();
    }, 40);
  };

  if (!isOpen || typeof document === 'undefined') return null;

  const strength =
    mode === 'register' || mode === 'recovery' ? evaluatePasswordStrength(password) : null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting || isGooglePending) return;

    setErrorMsg('');
    setSuccessMsg('');
    setNeedsEmailConfirm(false);

    const cleanEmail = email.trim().toLowerCase();

    if (mode === 'forgot') {
      if (!cleanEmail || !EMAIL_REGEX.test(cleanEmail)) {
        setErrorMsg('Masukkan alamat email yang valid terlebih dahulu.');
        emailInputRef.current?.focus();
        return;
      }
      setIsSubmitting(true);
      try {
        await resetPassword(cleanEmail);
        setSuccessMsg(
          'Link atur ulang password telah dikirim. Cek inbox atau folder Spam emailmu ya.'
        );
      } catch (err) {
        const mapped = mapAuthError(err);
        setErrorMsg(mapped.text);
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    if (mode === 'recovery') {
      if (!password || password.length < 6) {
        setErrorMsg('Password baru minimal 6 karakter.');
        passwordInputRef.current?.focus();
        return;
      }
      if (password !== confirmPassword) {
        setErrorMsg('Konfirmasi password baru belum cocok.');
        return;
      }
      setIsSubmitting(true);
      try {
        await updatePassword(password);
        setSuccessMsg('Password berhasil diperbarui! Kamu sudah masuk dengan password baru.');
        setTimeout(() => onClose?.(), 950);
      } catch (err) {
        const mapped = mapAuthError(err);
        setErrorMsg(mapped.text);
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    if (!cleanEmail || !EMAIL_REGEX.test(cleanEmail)) {
      setErrorMsg('Masukkan alamat email yang valid (contoh: nama@email.com).');
      emailInputRef.current?.focus();
      return;
    }

    if (!password) {
      setErrorMsg('Password wajib diisi.');
      passwordInputRef.current?.focus();
      return;
    }

    if (mode === 'register' && password.length < 6) {
      setErrorMsg('Password untuk akun baru minimal 6 karakter.');
      passwordInputRef.current?.focus();
      return;
    }

    setIsSubmitting(true);
    try {
      if (mode === 'login') {
        await signInWithEmail(cleanEmail, password);
        onClose?.();
      } else {
        const res = await signUpWithEmail({
          email: cleanEmail,
          password,
          displayName: displayName.trim(),
        });
        if (res?.session) {
          onClose?.();
        } else {
          setSuccessMsg(
            'Akun berhasil dibuat! Cek inbox emailmu untuk verifikasi sebelum masuk.'
          );
        }
      }
    } catch (err) {
      const mapped = mapAuthError(err);
      setErrorMsg(mapped.text);
      setNeedsEmailConfirm(mapped.needsConfirm);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleGoogleLogin = async () => {
    if (isSubmitting || isGooglePending || authMode !== 'cloud' || !isGoogleEnabled) return;
    setErrorMsg('');
    setSuccessMsg('');
    setNeedsEmailConfirm(false);
    setIsGooglePending(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      const mapped = mapAuthError(err);
      setErrorMsg(mapped.text);
      setIsGooglePending(false);
    }
  };

  const handleResendConfirmation = async () => {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !EMAIL_REGEX.test(cleanEmail) || isResending) return;
    setIsResending(true);
    setErrorMsg('');
    try {
      await resendVerificationEmail(cleanEmail);
      setNeedsEmailConfirm(false);
      setSuccessMsg(`Email verifikasi baru sudah dikirim ke ${cleanEmail}.`);
    } catch (err) {
      const mapped = mapAuthError(err);
      setErrorMsg(mapped.text);
    } finally {
      setIsResending(false);
    }
  };

  const modalTitle =
    mode === 'login'
      ? 'Masuk ke Akun Ranglish'
      : mode === 'register'
      ? 'Daftar Akun Pelajar'
      : mode === 'forgot'
      ? 'Reset Password Akun'
      : 'Buat Password Baru';

  const modalSubtitle =
    mode === 'recovery'
      ? 'Atur password baru yang aman untuk akun Ranglish kamu'
      : authMode === 'cloud'
      ? 'Simpan riwayat kosakata, favorit, latihan, dan chat Kak Maya ke cloud'
      : 'Simpan riwayat kosakata, favorit, latihan, dan chat Kak Maya per akun';

  const anyBusy = isSubmitting || isGooglePending;

  return createPortal(
    <div
      className="fixed inset-0 z-[9998] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-md max-h-[90vh] overflow-y-auto theme-bg-card border theme-border rounded-[24px] shadow-2xl animate-page-enter"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-5 pb-4 border-b theme-border-subtle flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-2xl bg-gradient-to-tr from-[#5842f5] to-[#f59e0b] text-white flex items-center justify-center shadow-sm shrink-0">
              <Cloud className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2
                id="auth-modal-title"
                className="font-extrabold text-base sm:text-lg theme-text-main leading-tight"
              >
                {modalTitle}
              </h2>
              <p className="text-[11.5px] theme-text-muted font-medium">
                {modalSubtitle}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup jendela akun"
            className="p-2 rounded-xl theme-bg-subtle border theme-border theme-text-muted hover:theme-text-main transition cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5842f5]/40"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
              {(mode === 'login' || mode === 'register') && (
                <>
                  {/* Mode Switcher */}
                  <div
                    role="tablist"
                    aria-label="Pilih mode autentikasi"
                    className="grid grid-cols-2 p-1 rounded-2xl theme-bg-subtle border theme-border"
                  >
                    <button
                      type="button"
                      role="tab"
                      aria-selected={mode === 'login'}
                      onClick={() => switchMode('login')}
                      className={`py-2 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                        mode === 'login'
                          ? 'theme-bg-card text-[#5842f5] shadow-xs border theme-border'
                          : 'theme-text-muted hover:theme-text-main'
                      }`}
                    >
                      <LogIn className="w-3.5 h-3.5" />
                      <span>Masuk</span>
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={mode === 'register'}
                      onClick={() => switchMode('register')}
                      className={`py-2 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                        mode === 'register'
                          ? 'theme-bg-card text-[#5842f5] shadow-xs border theme-border'
                          : 'theme-text-muted hover:theme-text-main'
                      }`}
                    >
                      <UserPlus className="w-3.5 h-3.5" />
                      <span>Daftar Baru</span>
                    </button>
                  </div>

                  {/* Google OAuth Button — shown only when enabled on Supabase */}
                  {authMode === 'cloud' && isGoogleEnabled && (
                    <>
                      <button
                        type="button"
                        onClick={handleGoogleLogin}
                        disabled={anyBusy}
                        className="w-full py-2.5 px-4 rounded-2xl theme-bg-subtle hover:theme-bg-card border theme-border hover:border-[#5842f5]/40 text-xs font-extrabold theme-text-main flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5842f5]/40"
                      >
                        {isGooglePending ? (
                          <Loader2 className="w-4 h-4 animate-spin text-[#5842f5]" />
                        ) : (
                          <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                            <path
                              fill="#4285F4"
                              d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                            />
                            <path
                              fill="#34A853"
                              d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                            />
                            <path
                              fill="#FBBC05"
                              d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                            />
                            <path
                              fill="#EA4335"
                              d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                            />
                          </svg>
                        )}
                        <span>
                          {isGooglePending ? 'Menghubungkan ke Google...' : 'Lanjutkan dengan Google'}
                        </span>
                      </button>

                      <div className="flex items-center gap-3">
                        <span className="h-px flex-1 border-t theme-border-subtle" />
                        <span className="text-[11px] font-bold theme-text-faint shrink-0">
                          atau pakai email
                        </span>
                        <span className="h-px flex-1 border-t theme-border-subtle" />
                      </div>
                    </>
                  )}

                  {/* Quick email fill chips for saved local accounts */}
                  {authMode === 'local' && mode === 'login' && savedLocalAccounts.length > 0 && (
                    <div className="space-y-1.5">
                      <p className="text-[11px] font-bold theme-text-faint">
                        Akun tersimpan di perangkat ini:
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {savedLocalAccounts.map((acc) => (
                          <button
                            key={acc.id}
                            type="button"
                            onClick={() => {
                              setEmail(acc.email);
                              setErrorMsg('');
                              passwordInputRef.current?.focus();
                            }}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl theme-bg-subtle border theme-border hover:border-[#5842f5]/50 text-[11px] font-bold theme-text-main transition cursor-pointer"
                          >
                            <span className="w-4 h-4 rounded-full bg-[#5842f5] text-white text-[9px] font-black flex items-center justify-center">
                              {(acc.displayName || acc.email).charAt(0).toUpperCase()}
                            </span>
                            <span className="truncate max-w-[140px]">{acc.displayName}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              )}

              {mode === 'forgot' && (
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-[#5842f5] hover:underline cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Kembali ke Masuk</span>
                </button>
              )}

              {/* Email / Password Form */}
              <form onSubmit={handleSubmit} noValidate className="space-y-3">
                {mode === 'register' && (
                  <div className="space-y-1">
                    <label htmlFor="auth-display-name" className="block text-[11px] font-bold theme-text-muted">
                      Nama Panggilan <span className="theme-text-faint font-normal">(opsional)</span>
                    </label>
                    <div className="relative">
                      <User className="w-4 h-4 theme-text-faint absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        ref={nameInputRef}
                        id="auth-display-name"
                        type="text"
                        autoComplete="name"
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        placeholder="Contoh: Ilham"
                        disabled={anyBusy}
                        className="w-full pl-9 pr-3 py-2.5 rounded-xl theme-bg-subtle border theme-border focus:border-[#5842f5] focus:outline-none text-xs sm:text-sm theme-text-main"
                      />
                    </div>
                  </div>
                )}

                {mode !== 'recovery' && (
                  <div className="space-y-1">
                    <label htmlFor="auth-email" className="block text-[11px] font-bold theme-text-muted">
                      Email
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 theme-text-faint absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        ref={emailInputRef}
                        id="auth-email"
                        type="email"
                        inputMode="email"
                        autoComplete="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="nama@email.com"
                        disabled={anyBusy}
                        className="w-full pl-9 pr-3 py-2.5 rounded-xl theme-bg-subtle border theme-border focus:border-[#5842f5] focus:outline-none text-xs sm:text-sm theme-text-main"
                      />
                    </div>
                  </div>
                )}

                {mode !== 'forgot' && (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <label htmlFor="auth-password" className="block text-[11px] font-bold theme-text-muted">
                        {mode === 'recovery' ? 'Password Baru' : 'Password'}
                      </label>
                      {mode === 'login' && authMode === 'cloud' && (
                        <button
                          type="button"
                          onClick={() => switchMode('forgot')}
                          className="text-[11px] font-bold text-[#5842f5] hover:underline cursor-pointer"
                        >
                          Lupa password?
                        </button>
                      )}
                    </div>
                    <div className="relative">
                      <Lock className="w-4 h-4 theme-text-faint absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        ref={passwordInputRef}
                        id="auth-password"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder={
                          mode === 'register' || mode === 'recovery'
                            ? 'Minimal 6 karakter'
                            : 'Masukkan password'
                        }
                        disabled={anyBusy}
                        className="w-full pl-9 pr-10 py-2.5 rounded-xl theme-bg-subtle border theme-border focus:border-[#5842f5] focus:outline-none text-xs sm:text-sm theme-text-main"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        aria-label={showPassword ? 'Sembunyikan password' : 'Lihat password'}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-lg theme-text-faint hover:theme-text-main cursor-pointer"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                    {strength && (
                      <div className="space-y-1 pt-0.5">
                        <div className="h-1 w-full rounded-full theme-bg-subtle overflow-hidden">
                          <div className={`h-full rounded-full transition-all ${strength.bar}`} />
                        </div>
                        <p className={`text-[10.5px] font-bold ${strength.color}`}>
                          {strength.label}
                        </p>
                      </div>
                    )}
                  </div>
                )}

                {mode === 'recovery' && (
                  <div className="space-y-1">
                    <label htmlFor="auth-confirm-password" className="block text-[11px] font-bold theme-text-muted">
                      Ulangi Password Baru
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 theme-text-faint absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="auth-confirm-password"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="new-password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Ketik ulang password baru"
                        disabled={anyBusy}
                        className="w-full pl-9 pr-3 py-2.5 rounded-xl theme-bg-subtle border theme-border focus:border-[#5842f5] focus:outline-none text-xs sm:text-sm theme-text-main"
                      />
                    </div>
                  </div>
                )}

                {errorMsg && (
                  <div
                    role="alert"
                    className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 space-y-1.5"
                  >
                    <div className="flex items-start gap-2">
                      <AlertCircle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
                      <p className="text-xs font-medium text-rose-600 dark:text-rose-400">
                        {errorMsg}
                      </p>
                    </div>
                    {needsEmailConfirm && (
                      <button
                        type="button"
                        onClick={handleResendConfirmation}
                        disabled={isResending}
                        className="ml-6 inline-flex items-center gap-1.5 text-[11px] font-extrabold text-[#5842f5] hover:underline cursor-pointer disabled:opacity-50"
                      >
                        {isResending && <Loader2 className="w-3 h-3 animate-spin" />}
                        <span>Kirim ulang email konfirmasi</span>
                      </button>
                    )}
                  </div>
                )}

                {successMsg && (
                  <div
                    role="status"
                    aria-live="polite"
                    className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-start gap-2"
                  >
                    <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                    <p className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
                      {successMsg}
                    </p>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={anyBusy}
                  className="w-full py-2.5 px-4 rounded-2xl bg-[#5842f5] hover:bg-[#4338ca] text-white text-xs sm:text-sm font-extrabold shadow-md shadow-indigo-500/20 flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5842f5]/50"
                >
                  {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>
                    {mode === 'login'
                      ? 'Masuk Sekarang'
                      : mode === 'register'
                      ? 'Buat Akun Baru'
                      : mode === 'forgot'
                      ? 'Kirim Link Reset Password'
                      : 'Simpan Password Baru'}
                  </span>
                </button>
              </form>

              <p className="text-[11px] theme-text-faint text-center leading-relaxed pt-1">
                {authMode === 'cloud'
                  ? 'Mode Tamu tetap bisa dipakai kapan saja. Saat masuk, riwayat kosakata, kata favorit, progres latihan & Speaking, serta obrolan Kak Maya otomatis tersimpan di akunmu.'
                  : 'Mode Tamu tetap bisa dipakai kapan saja. Akun menyimpan riwayat kosakata, favorit, progres latihan & Speaking, serta chat Kak Maya secara terpisah di perangkat ini dan siap di-backup kapan saja.'}
              </p>
        </div>
      </div>
    </div>,
    document.body
  );
}
