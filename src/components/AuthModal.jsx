import React, { useState, useEffect } from 'react';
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

function mapAuthError(err) {
  const msg = String(err?.message || '').toLowerCase();
  if (msg.includes('invalid login credentials')) {
    return 'Email atau password salah. Coba periksa kembali.';
  }
  if (msg.includes('user already registered')) {
    return 'Email ini sudah terdaftar. Silakan pindah ke tab Masuk.';
  }
  if (msg.includes('password should be at least')) {
    return 'Password minimal 6 karakter.';
  }
  if (msg.includes('new password should be different')) {
    return 'Password baru tidak boleh sama dengan password lama.';
  }
  if (msg.includes('email not confirmed')) {
    return 'Email belum dikonfirmasi. Cek inbox email kamu ya.';
  }
  if (msg.includes('rate limit') || msg.includes('too many requests')) {
    return 'Terlalu banyak percobaan. Tunggu 1 menit lalu coba lagi ya.';
  }
  if (msg.includes('provider is not enabled')) {
    return 'Login Google belum diaktifkan di Dashboard Supabase.';
  }
  return err?.message || 'Terjadi kendala saat autentikasi. Coba lagi sebentar.';
}

export default function AuthModal({ isOpen, onClose }) {
  const {
    isSupabaseReady,
    isRecoveryMode,
    signInWithEmail,
    signUpWithEmail,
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
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  useEffect(() => {
    if (!isOpen) {
      setIsSubmitting(false);
      setPassword('');
      setConfirmPassword('');
      setShowPassword(false);
      return undefined;
    }
    if (isRecoveryMode) {
      setMode('recovery');
    } else if (mode === 'recovery') {
      setMode('login');
    }
    setErrorMsg('');
    setSuccessMsg('');
    setIsSubmitting(false);

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen || typeof document === 'undefined') return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting || !isSupabaseReady) return;

    setErrorMsg('');
    setSuccessMsg('');

    if (mode === 'forgot') {
      if (!email.trim()) {
        setErrorMsg('Masukkan email akunmu terlebih dahulu.');
        return;
      }
      setIsSubmitting(true);
      try {
        await resetPassword(email);
        setSuccessMsg(
          'Link reset password sudah dikirim! Cek inbox atau folder Spam emailmu.'
        );
      } catch (err) {
        setErrorMsg(mapAuthError(err));
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    if (mode === 'recovery') {
      if (!password || password.length < 6) {
        setErrorMsg('Password baru minimal 6 karakter.');
        return;
      }
      if (password !== confirmPassword) {
        setErrorMsg('Konfirmasi password tidak cocok.');
        return;
      }
      setIsSubmitting(true);
      try {
        await updatePassword(password);
        setSuccessMsg('Password berhasil diperbarui! Menutup jendela...');
        setTimeout(() => onClose?.(), 900);
      } catch (err) {
        setErrorMsg(mapAuthError(err));
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    if (!email.trim() || !password) {
      setErrorMsg('Email dan password wajib diisi.');
      return;
    }
    if (mode === 'register' && password.length < 6) {
      setErrorMsg('Password minimal 6 karakter.');
      return;
    }

    setIsSubmitting(true);
    try {
      if (mode === 'login') {
        await signInWithEmail(email, password);
        onClose?.();
      } else {
        const res = await signUpWithEmail({ email, password, displayName });
        if (res?.session) {
          onClose?.();
        } else {
          setSuccessMsg(
            'Akun berhasil dibuat! Cek inbox email kamu untuk verifikasi, lalu silakan masuk.'
          );
        }
      }
    } catch (err) {
      setErrorMsg(mapAuthError(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleGoogleLogin = async () => {
    if (isSubmitting || !isSupabaseReady) return;
    setErrorMsg('');
    setIsSubmitting(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      setErrorMsg(mapAuthError(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[9998] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-label="Masuk atau Daftar Ranglish"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-md max-h-[90vh] overflow-y-auto theme-bg-card border theme-border rounded-[24px] shadow-2xl animate-page-enter"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-5 pb-4 border-b theme-border-subtle flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-gradient-to-tr from-[#5842f5] to-[#f59e0b] text-white flex items-center justify-center shadow-sm">
              <Cloud className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-extrabold text-base sm:text-lg theme-text-main leading-tight">
                {mode === 'login'
                  ? 'Masuk ke Akun Ranglish'
                  : mode === 'register'
                  ? 'Daftar Akun Pelajar'
                  : mode === 'forgot'
                  ? 'Reset Password Akun'
                  : 'Buat Password Baru'}
              </h2>
              <p className="text-[11.5px] theme-text-muted font-medium">
                {mode === 'recovery'
                  ? 'Atur password baru untuk akun Ranglish kamu'
                  : 'Simpan riwayat vocab, favorit, latihan & chat ke cloud'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup jendela akun"
            className="p-2 rounded-xl theme-bg-subtle border theme-border theme-text-muted hover:theme-text-main transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {!isSupabaseReady && (
            <div className="p-3 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
              <p className="text-xs theme-text-main leading-relaxed">
                Supabase belum dikonfigurasi. Isi <code className="font-mono font-bold">VITE_SUPABASE_URL</code> dan{' '}
                <code className="font-mono font-bold">VITE_SUPABASE_ANON_KEY</code> di file <code className="font-mono">.env.local</code> untuk mengaktifkan login cloud.
              </p>
            </div>
          )}

          {(mode === 'login' || mode === 'register') && (
            <>
              {/* Mode Switcher */}
              <div className="grid grid-cols-2 p-1 rounded-2xl theme-bg-subtle border theme-border">
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setErrorMsg('');
                    setSuccessMsg('');
                  }}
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
                  onClick={() => {
                    setMode('register');
                    setErrorMsg('');
                    setSuccessMsg('');
                  }}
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

              {/* Google OAuth Button */}
              <button
                type="button"
                onClick={handleGoogleLogin}
                disabled={!isSupabaseReady || isSubmitting}
                className="w-full py-2.5 px-4 rounded-2xl theme-bg-subtle hover:theme-bg-card border theme-border hover:border-[#5842f5]/40 text-xs font-extrabold theme-text-main flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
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
                <span>Lanjutkan dengan Google</span>
              </button>

              <div className="relative flex items-center justify-center">
                <span className="border-t theme-border-subtle w-full" />
                <span className="px-3 text-[11px] font-bold theme-text-faint theme-bg-card shrink-0">
                  atau pakai email
                </span>
                <span className="border-t theme-border-subtle w-full" />
              </div>
            </>
          )}

          {mode === 'forgot' && (
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setErrorMsg('');
                setSuccessMsg('');
              }}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-[#5842f5] hover:underline cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Kembali ke Masuk</span>
            </button>
          )}

          {/* Email / Password Form */}
          <form onSubmit={handleSubmit} className="space-y-3">
            {mode === 'register' && (
              <div className="space-y-1">
                <label htmlFor="auth-display-name" className="block text-[11px] font-bold theme-text-muted">
                  Nama Panggilan
                </label>
                <div className="relative">
                  <User className="w-4 h-4 theme-text-faint absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="auth-display-name"
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Contoh: Ilham"
                    disabled={!isSupabaseReady || isSubmitting}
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
                    id="auth-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="nama@email.com"
                    disabled={!isSupabaseReady || isSubmitting}
                    className="w-full pl-9 pr-3 py-2.5 rounded-xl theme-bg-subtle border theme-border focus:border-[#5842f5] focus:outline-none text-xs sm:text-sm theme-text-main"
                  />
                </div>
              </div>
            )}

            {mode !== 'forgot' && (
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor="auth-password" className="block text-[11px] font-bold theme-text-muted">
                    {mode === 'recovery' ? 'Password Baru' : 'Password'}
                  </label>
                  {mode === 'login' && (
                    <button
                      type="button"
                      onClick={() => {
                        setMode('forgot');
                        setErrorMsg('');
                        setSuccessMsg('');
                      }}
                      className="text-[11px] font-bold text-[#5842f5] hover:underline cursor-pointer"
                    >
                      Lupa password?
                    </button>
                  )}
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 theme-text-faint absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="auth-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={mode === 'register' || mode === 'recovery' ? 6 : undefined}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={
                      mode === 'register' || mode === 'recovery'
                        ? 'Minimal 6 karakter'
                        : 'Masukkan password'
                    }
                    disabled={!isSupabaseReady || isSubmitting}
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
                    required
                    minLength={6}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Ketik ulang password baru"
                    disabled={!isSupabaseReady || isSubmitting}
                    className="w-full pl-9 pr-3 py-2.5 rounded-xl theme-bg-subtle border theme-border focus:border-[#5842f5] focus:outline-none text-xs sm:text-sm theme-text-main"
                  />
                </div>
              </div>
            )}

            {errorMsg && (
              <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
                <p className="text-xs font-medium text-rose-600 dark:text-rose-400">
                  {errorMsg}
                </p>
              </div>
            )}

            {successMsg && (
              <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                <p className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
                  {successMsg}
                </p>
              </div>
            )}

            <button
              type="submit"
              disabled={!isSupabaseReady || isSubmitting}
              className="w-full py-2.5 px-4 rounded-2xl bg-[#5842f5] hover:bg-[#4338ca] text-white text-xs sm:text-sm font-extrabold shadow-md shadow-indigo-500/20 flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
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
            Mode Tamu tetap bisa dipakai kapan saja. Saat masuk, riwayat kosakata, kata favorit, progres latihan & Speaking, serta obrolan Kak Maya otomatis tersimpan di akunmu.
          </p>
        </div>
      </div>
    </div>,
    document.body
  );
}
