import React, { useEffect, useState } from 'react';
import {
  ShieldCheck,
  Users,
  BookOpen,
  Trophy,
  Search,
  Edit3,
  Trash2,
  RefreshCw,
  Check,
  X,
  AlertCircle,
  Loader2,
  Code2,
  Cpu,
  Play,
  CheckCircle2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { AUTO_MODEL_ID, DEFAULT_MODELS } from '../services/storage';
import { sendChatMessage } from '../services/chatService';
import {
  fetchAdminOverview,
  fetchAdminVocabBank,
  updateAdminVocabItem,
  deleteAdminVocabItem,
  fetchAdminUsers,
  updateAdminUserRole,
} from '../services/userSync';

export default function AdminDashboard() {
  const { isDeveloper, isAdmin, user, devModelOverride, setDevModelOverride } = useAuth();
  const [subTab, setSubTab] = useState(() => (isDeveloper ? 'dev' : 'vocab')); // 'dev' | 'vocab' | 'users'
  const [overview, setOverview] = useState({
    totalUsers: 0,
    totalVocabBank: 0,
    totalActiveLearners: 0,
  });

  const [vocabList, setVocabList] = useState([]);
  const [vocabSearch, setVocabSearch] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [editForm, setEditForm] = useState({ arti: '', cara_baca: '', catatan: '' });

  const [usersList, setUsersList] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [actionMsg, setActionMsg] = useState(null);

  // Developer console live state
  const [providerHealth, setProviderHealth] = useState(null);
  const [isCheckingHealth, setIsCheckingHealth] = useState(false);
  const [sandboxPrompt, setSandboxPrompt] = useState('berikan kode untuk tkinter python');
  const [sandboxResult, setSandboxResult] = useState(null);
  const [isRunningSandbox, setIsRunningSandbox] = useState(false);

  const checkProviderHealth = async () => {
    setIsCheckingHealth(true);
    try {
      const [chatInfo, cfgInfo] = await Promise.all([
        fetch('/api/chat').then((r) => r.json()).catch(() => null),
        fetch('/api/config').then((r) => r.json()).catch(() => null),
      ]);
      setProviderHealth({
        gemini: Boolean(chatInfo?.providers?.gemini),
        groq: Boolean(chatInfo?.providers?.groq),
        openrouter: Boolean(chatInfo?.providers?.openrouter),
        supabaseCloud: Boolean(cfgInfo?.configured),
        checkedAt: new Date().toLocaleTimeString('id-ID'),
      });
    } finally {
      setIsCheckingHealth(false);
    }
  };

  const runSandboxTest = async (customText = sandboxPrompt) => {
    const clean = String(customText || '').trim();
    if (!clean || isRunningSandbox) return;
    setSandboxPrompt(clean);
    setIsRunningSandbox(true);
    try {
      const res = await sendChatMessage('maya', clean, [], {
        mode: 'casual',
        model: devModelOverride,
      });
      setSandboxResult(res);
    } finally {
      setIsRunningSandbox(false);
    }
  };

  const loadAllAdminData = async (searchQuery = vocabSearch) => {
    setIsLoading(true);
    setActionMsg(null);
    setEditingId(null);
    try {
      const [stats, vocabs, users] = await Promise.all([
        fetchAdminOverview(),
        fetchAdminVocabBank({ search: searchQuery, limit: 60 }),
        fetchAdminUsers(),
      ]);
      setOverview(stats);
      setVocabList(vocabs);
      setUsersList(users);
    } catch (err) {
      setActionMsg({
        type: 'error',
        text: err?.message || 'Gagal memuat data admin dari Supabase.',
      });
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (isAdmin) {
      loadAllAdminData('');
      checkProviderHealth();
    }
  }, [isAdmin]);

  if (!isAdmin) {
    return (
      <div className="theme-bg-card border theme-border rounded-3xl p-8 text-center max-w-md mx-auto my-8 space-y-2">
        <ShieldCheck className="w-8 h-8 text-rose-500 mx-auto" />
        <h2 className="font-extrabold text-lg theme-text-main">Akses Terbatas</h2>
        <p className="text-xs theme-text-muted">
          Halaman ini hanya tersedia untuk akun Developer atau Admin.
        </p>
      </div>
    );
  }

  const handleSearchSubmit = async (e) => {
    e.preventDefault();
    setIsLoading(true);
    setEditingId(null);
    try {
      const vocabs = await fetchAdminVocabBank({ search: vocabSearch, limit: 60 });
      setVocabList(vocabs);
    } catch (err) {
      setActionMsg({ type: 'error', text: err?.message || 'Gagal mencari kosakata.' });
    } finally {
      setIsLoading(false);
    }
  };

  const startEditVocab = (item) => {
    setEditingId(item.id);
    setEditForm({
      arti: item.arti || '',
      cara_baca: item.cara_baca || '',
      catatan: item.catatan || '',
    });
  };

  const handleSaveEditVocab = async (id) => {
    if (!editForm.arti.trim()) {
      setActionMsg({ type: 'error', text: 'Arti Bahasa Indonesia wajib diisi dan tidak boleh kosong.' });
      return;
    }
    if (isLoading) return;
    setIsLoading(true);
    try {
      const updated = await updateAdminVocabItem(id, {
        ...editForm,
        arti: editForm.arti.trim(),
        cara_baca: editForm.cara_baca.trim(),
        catatan: editForm.catatan.trim(),
      });
      setVocabList((prev) => prev.map((v) => (v.id === id ? updated : v)));
      setEditingId(null);
      setActionMsg({ type: 'success', text: 'Entri kamus berhasil diperbarui.' });
    } catch (err) {
      setActionMsg({ type: 'error', text: err?.message || 'Gagal memperbarui kamus.' });
    } finally {
      setIsLoading(false);
    }
  };

  const handleDeleteVocab = async (item) => {
    if (!window.confirm(`Hapus kata "${item.word}" dari kamus global vocab_bank?`)) {
      return;
    }
    try {
      await deleteAdminVocabItem(item.id);
      setVocabList((prev) => prev.filter((v) => v.id !== item.id));
      setOverview((prev) => ({
        ...prev,
        totalVocabBank: Math.max(0, prev.totalVocabBank - 1),
      }));
      setActionMsg({ type: 'success', text: `"${item.word}" dihapus dari kamus global.` });
    } catch (err) {
      setActionMsg({ type: 'error', text: err?.message || 'Gagal menghapus entri.' });
    }
  };

  const handleChangeUserRole = async (targetUser, nextRole) => {
    if (!nextRole || targetUser.role === nextRole) return;
    const roleLabel =
      nextRole === 'developer' ? 'Developer' : nextRole === 'admin' ? 'Admin' : 'Pelajar';
    if (
      !window.confirm(
        `Ubah role ${targetUser.display_name || targetUser.email} menjadi ${roleLabel}?`
      )
    ) {
      return;
    }
    try {
      const updated = await updateAdminUserRole(targetUser.id, nextRole);
      setUsersList((prev) => prev.map((u) => (u.id === targetUser.id ? updated : u)));
      setActionMsg({
        type: 'success',
        text: `Role ${targetUser.email} diubah menjadi ${roleLabel}.`,
      });
    } catch (err) {
      setActionMsg({ type: 'error', text: err?.message || 'Gagal mengubah role user.' });
    }
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <div
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-extrabold uppercase tracking-wider mb-1.5 ${
              isDeveloper
                ? 'bg-cyan-500/12 text-cyan-600 dark:text-cyan-400'
                : 'bg-[#5842f5]/12 text-[#5842f5]'
            }`}
          >
            {isDeveloper ? <Code2 className="w-3.5 h-3.5" /> : <ShieldCheck className="w-3.5 h-3.5" />}
            <span>{isDeveloper ? 'Panel Khusus · Developer' : 'Panel Pengelola · Admin'}</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold theme-text-main tracking-tight">
            {isDeveloper ? 'Developer & AI Console' : 'Dashboard Admin'}
          </h1>
          <p className="text-xs sm:text-sm theme-text-muted font-medium mt-0.5">
            {isDeveloper
              ? 'Pantau kesehatan AI provider, uji guardrail, atur pin model testing, serta kurasi kamus & role.'
              : 'Kurasi kamus global, pantau aktivitas belajar, dan atur role pengguna.'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => loadAllAdminData(vocabSearch)}
          disabled={isLoading}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-2xl theme-bg-card border theme-border hover:border-[#5842f5]/50 text-xs font-extrabold theme-text-main transition cursor-pointer self-start sm:self-auto disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 text-[#5842f5] ${isLoading ? 'animate-spin' : ''}`} />
          <span>Muat Ulang Data</span>
        </button>
      </div>

      {/* Overview Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div className="p-4 rounded-3xl theme-bg-card border theme-border theme-card-shadow flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-[#5842f5]/12 text-[#5842f5] flex items-center justify-center shrink-0">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[11px] font-extrabold theme-text-muted uppercase tracking-wider">
              Total Akun
            </p>
            <p className="text-2xl font-black theme-text-main">{overview.totalUsers}</p>
          </div>
        </div>

        <div className="p-4 rounded-3xl theme-bg-card border theme-border theme-card-shadow flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-amber-500/12 text-amber-600 flex items-center justify-center shrink-0">
            <BookOpen className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[11px] font-extrabold theme-text-muted uppercase tracking-wider">
              Kamus Global
            </p>
            <p className="text-2xl font-black theme-text-main">{overview.totalVocabBank}</p>
          </div>
        </div>

        <div className="p-4 rounded-3xl theme-bg-card border theme-border theme-card-shadow flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-emerald-500/12 text-emerald-600 flex items-center justify-center shrink-0">
            <Trophy className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[11px] font-extrabold theme-text-muted uppercase tracking-wider">
              Pelajar Tersinkron
            </p>
            <p className="text-2xl font-black theme-text-main">{overview.totalActiveLearners}</p>
          </div>
        </div>
      </div>

      {actionMsg && (
        <div
          className={`p-3 rounded-2xl border flex items-center justify-between gap-2 text-xs font-bold ${
            actionMsg.type === 'error'
              ? 'bg-rose-500/10 border-rose-500/30 text-rose-600'
              : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-600'
          }`}
        >
          <span className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            {actionMsg.text}
          </span>
          <button
            type="button"
            onClick={() => setActionMsg(null)}
            className="p-1 rounded-lg hover:bg-black/5 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Sub-Tabs */}
      <div className="inline-flex flex-wrap p-1 rounded-2xl theme-bg-card border theme-border shadow-2xs gap-1">
        <button
          type="button"
          onClick={() => setSubTab('dev')}
          className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-extrabold transition cursor-pointer ${
            subTab === 'dev'
              ? 'bg-gradient-to-r from-cyan-500 to-[#5842f5] text-white shadow-sm'
              : 'theme-text-muted hover:theme-text-main'
          }`}
        >
          <Code2 className="w-3.5 h-3.5" />
          <span>Dev &amp; AI Console</span>
        </button>

        <button
          type="button"
          onClick={() => setSubTab('vocab')}
          className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-extrabold transition cursor-pointer ${
            subTab === 'vocab'
              ? 'bg-[#5842f5] text-white shadow-sm'
              : 'theme-text-muted hover:theme-text-main'
          }`}
        >
          <BookOpen className="w-3.5 h-3.5" />
          <span>Kurasi Kamus Global</span>
        </button>

        <button
          type="button"
          onClick={() => setSubTab('users')}
          className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-extrabold transition cursor-pointer ${
            subTab === 'users'
              ? 'bg-[#5842f5] text-white shadow-sm'
              : 'theme-text-muted hover:theme-text-main'
          }`}
        >
          <Users className="w-3.5 h-3.5" />
          <span>Pengguna &amp; Role</span>
        </button>
      </div>

      {/* Tab Content: Dev & AI Console (Khusus Developer/Admin) */}
      {subTab === 'dev' && (
        <div className="space-y-4">
          {/* Live Provider Ping */}
          <div className="theme-bg-card border theme-border rounded-3xl p-4 sm:p-5 theme-card-shadow space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Cpu className="w-4 h-4 text-cyan-500" />
                <h2 className="text-sm font-extrabold theme-text-main">
                  Status Live Provider Backend &amp; Cloud
                </h2>
              </div>
              <button
                type="button"
                onClick={checkProviderHealth}
                disabled={isCheckingHealth}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl theme-bg-subtle border theme-border text-[11px] font-bold theme-text-main hover:border-[#5842f5]/40 cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-3 h-3 ${isCheckingHealth ? 'animate-spin' : ''}`} />
                <span>Cek Ulang</span>
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {[
                { key: 'gemini', label: 'Gemini API (Tier 1)' },
                { key: 'groq', label: 'Groq API (Tier 2)' },
                { key: 'openrouter', label: 'OpenRouter (Tier 3)' },
                { key: 'supabaseCloud', label: 'Supabase Cloud' },
              ].map((item) => {
                const active = Boolean(providerHealth?.[item.key]);
                return (
                  <div
                    key={item.key}
                    className="p-3 rounded-2xl theme-bg-subtle border theme-border space-y-1"
                  >
                    <p className="text-[11px] font-bold theme-text-muted">{item.label}</p>
                    <p
                      className={`text-xs font-extrabold flex items-center gap-1 ${
                        active ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-500'
                      }`}
                    >
                      {active ? (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Aktif</span>
                        </>
                      ) : (
                        <>
                          <AlertCircle className="w-3.5 h-3.5" />
                          <span>Belum diset</span>
                        </>
                      )}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Dev Model Pin (TIDAK pernah tampil di user biasa) */}
          <div className="theme-bg-card border theme-border rounded-3xl p-4 sm:p-5 theme-card-shadow space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-extrabold theme-text-main">
                  Override Model Testing (Sesi Developer Ini Saja)
                </h2>
                <p className="text-[11.5px] theme-text-muted">
                  Pelajar biasa tetap 100% memakai Auto-Failover. Pin model hanya berlaku di akun Developer/Admin ini untuk uji kecepatan/kualitas.
                </p>
              </div>
              <span className="px-2.5 py-1 rounded-full text-[10.5px] font-mono font-extrabold bg-cyan-500/12 text-cyan-600 dark:text-cyan-400 border border-cyan-500/30">
                Aktif: {devModelOverride}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {[
                { id: AUTO_MODEL_ID, name: 'AUTO · Smart Health Cascade (Default Produksi)' },
                ...DEFAULT_MODELS,
              ].map((m) => {
                const selected = devModelOverride === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setDevModelOverride(m.id)}
                    className={`p-2.5 rounded-2xl border text-left text-xs font-bold transition cursor-pointer flex items-center justify-between gap-2 ${
                      selected
                        ? 'bg-[#5842f5]/12 border-[#5842f5] text-[#5842f5] dark:text-[#a5b4fc]'
                        : 'theme-bg-subtle theme-border theme-text-muted hover:theme-text-main'
                    }`}
                  >
                    <span className="truncate">{m.name}</span>
                    {selected && <Check className="w-4 h-4 shrink-0" />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Sandbox Uji Scope Guardrail & Kak Maya */}
          <div className="theme-bg-card border theme-border rounded-3xl p-4 sm:p-5 theme-card-shadow space-y-3">
            <h2 className="text-sm font-extrabold theme-text-main">
              Sandbox Uji Scope Guardrail &amp; Respon AI
            </h2>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => runSandboxTest('berikan kode untuk tkinter python')}
                className="px-3 py-1.5 rounded-xl bg-amber-500/12 border border-amber-500/30 text-amber-700 dark:text-amber-300 text-[11px] font-extrabold cursor-pointer"
              >
                Tes Blokir Coding (0-Token)
              </button>
              <button
                type="button"
                onClick={() => runSandboxTest('kak maya bedanya affect sama effect apa dan cara bacanya gimana?')}
                className="px-3 py-1.5 rounded-xl bg-emerald-500/12 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-[11px] font-extrabold cursor-pointer"
              >
                Tes Tanya Vocab Live
              </button>
            </div>

            <div className="flex items-center gap-2">
              <input
                type="text"
                value={sandboxPrompt}
                onChange={(e) => setSandboxPrompt(e.target.value)}
                placeholder="Ketik prompt uji ke /api/chat..."
                className="flex-1 px-3.5 py-2 rounded-2xl theme-bg-subtle border theme-border text-xs theme-text-main focus:border-[#5842f5] focus:outline-none"
              />
              <button
                type="button"
                disabled={isRunningSandbox}
                onClick={() => runSandboxTest(sandboxPrompt)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-2xl bg-[#5842f5] text-white text-xs font-extrabold cursor-pointer disabled:opacity-50"
              >
                {isRunningSandbox ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />}
                <span>Uji</span>
              </button>
            </div>

            {sandboxResult && (
              <div className="p-3 rounded-2xl theme-bg-subtle border theme-border space-y-1.5 text-xs">
                <div className="flex flex-wrap items-center gap-2 font-mono text-[10.5px]">
                  <span className="px-2 py-0.5 rounded bg-cyan-500/15 text-cyan-600 dark:text-cyan-400 font-bold">
                    provider: {sandboxResult._meta?.provider || '-'}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-indigo-500/15 text-[#5842f5] font-bold">
                    model: {sandboxResult._meta?.model || '-'}
                  </span>
                  <span className="px-2 py-0.5 rounded theme-bg-card border theme-border theme-text-muted">
                    {sandboxResult._meta?.latencyMs ?? '-'} ms
                  </span>
                  {sandboxResult.isOutOfScope && (
                    <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-600 font-bold">
                      DITOLAK 0-TOKEN
                    </span>
                  )}
                </div>
                <p className="theme-text-main leading-relaxed">{sandboxResult.reply}</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tab Content: Kurasi Kamus */}
      {subTab === 'vocab' && (
        <div className="theme-bg-card border theme-border rounded-3xl p-4 sm:p-5 theme-card-shadow space-y-4">
          <form onSubmit={handleSearchSubmit} className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 theme-text-faint absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={vocabSearch}
                onChange={(e) => setVocabSearch(e.target.value)}
                placeholder="Cari kata di vocab_bank..."
                className="w-full pl-9 pr-3 py-2.5 rounded-2xl theme-bg-subtle border theme-border focus:border-[#5842f5] focus:outline-none text-xs sm:text-sm theme-text-main"
              />
            </div>
            <button
              type="submit"
              className="px-4 py-2.5 rounded-2xl bg-[#5842f5] text-white text-xs font-extrabold cursor-pointer hover:opacity-95"
            >
              Cari
            </button>
          </form>

          {isLoading ? (
            <div className="py-10 flex items-center justify-center gap-2 text-xs font-bold theme-text-muted">
              <Loader2 className="w-4 h-4 animate-spin text-[#5842f5]" />
              <span>Memuat kamus global...</span>
            </div>
          ) : vocabList.length === 0 ? (
            <p className="py-8 text-center text-xs theme-text-muted">
              Tidak ada entri kamus ditemukan.
            </p>
          ) : (
            <div className="space-y-2.5">
              {vocabList.map((item) => {
                const isEditing = editingId === item.id;
                return (
                  <div
                    key={item.id}
                    className="p-3.5 rounded-2xl theme-bg-subtle border theme-border space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="text-sm font-black theme-text-main">{item.word}</h3>
                          {item.cara_baca && (
                            <span className="text-[11px] font-mono text-[#5842f5] font-bold">
                              {item.cara_baca}
                            </span>
                          )}
                          {typeof item.search_count === 'number' && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold theme-bg-card border theme-border theme-text-muted">
                              {item.search_count}x dicari
                            </span>
                          )}
                        </div>
                        {!isEditing && (
                          <>
                            <p className="text-xs theme-text-main font-medium mt-1">
                              {item.arti}
                            </p>
                            {item.catatan && (
                              <p className="text-[11px] theme-text-muted mt-1">{item.catatan}</p>
                            )}
                          </>
                        )}
                      </div>

                      {!isEditing && (
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => startEditVocab(item)}
                            title="Edit entri"
                            className="p-1.5 rounded-xl theme-bg-card border theme-border theme-text-muted hover:text-[#5842f5] cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteVocab(item)}
                            title="Hapus entri"
                            className="p-1.5 rounded-xl theme-bg-card border theme-border theme-text-muted hover:text-rose-500 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>

                    {isEditing && (
                      <div className="space-y-2 pt-2 border-t theme-border-subtle">
                        <input
                          type="text"
                          value={editForm.cara_baca}
                          onChange={(e) =>
                            setEditForm((f) => ({ ...f, cara_baca: e.target.value }))
                          }
                          placeholder="Cara baca / fonetik"
                          className="w-full px-3 py-2 rounded-xl theme-bg-card border theme-border text-xs theme-text-main"
                        />
                        <textarea
                          rows={2}
                          value={editForm.arti}
                          onChange={(e) => setEditForm((f) => ({ ...f, arti: e.target.value }))}
                          placeholder="Arti Bahasa Indonesia"
                          className="w-full px-3 py-2 rounded-xl theme-bg-card border theme-border text-xs theme-text-main"
                        />
                        <textarea
                          rows={2}
                          value={editForm.catatan}
                          onChange={(e) =>
                            setEditForm((f) => ({ ...f, catatan: e.target.value }))
                          }
                          placeholder="Catatan penggunaan"
                          className="w-full px-3 py-2 rounded-xl theme-bg-card border theme-border text-xs theme-text-main"
                        />
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            className="px-3 py-1.5 rounded-xl text-xs font-bold theme-text-muted hover:theme-text-main cursor-pointer"
                          >
                            Batal
                          </button>
                          <button
                            type="button"
                            onClick={() => handleSaveEditVocab(item.id)}
                            className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-extrabold cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>Simpan</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Tab Content: Pengguna & Role */}
      {subTab === 'users' && (
        <div className="theme-bg-card border theme-border rounded-3xl p-4 sm:p-5 theme-card-shadow space-y-3">
          {isLoading ? (
            <div className="py-10 flex items-center justify-center gap-2 text-xs font-bold theme-text-muted">
              <Loader2 className="w-4 h-4 animate-spin text-[#5842f5]" />
              <span>Memuat daftar pengguna...</span>
            </div>
          ) : usersList.length === 0 ? (
            <p className="py-8 text-center text-xs theme-text-muted">
              Belum ada akun terdaftar di tabel profiles.
            </p>
          ) : (
            usersList.map((u) => {
              const isSelf = u.id === user?.id;
              const userRole =
                u.role === 'developer'
                  ? 'developer'
                  : u.role === 'admin'
                  ? 'admin'
                  : 'user';
              const initial = (u.display_name || u.email || 'U').charAt(0).toUpperCase();

              return (
                <div
                  key={u.id}
                  className="p-3.5 rounded-2xl theme-bg-subtle border theme-border flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-2xl bg-[#5842f5]/15 text-[#5842f5] font-black text-sm flex items-center justify-center shrink-0">
                      {initial}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="text-xs sm:text-sm font-extrabold theme-text-main truncate">
                          {u.display_name || 'Pelajar'}
                        </p>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                            userRole === 'developer'
                              ? 'bg-gradient-to-r from-cyan-500 to-[#5842f5] text-white'
                              : userRole === 'admin'
                              ? 'bg-[#5842f5] text-white'
                              : 'bg-emerald-500/15 text-emerald-600 border border-emerald-500/25'
                          }`}
                        >
                          {userRole === 'developer'
                            ? 'Developer'
                            : userRole === 'admin'
                            ? 'Admin'
                            : 'Pelajar'}
                        </span>
                        {isSelf && (
                          <span className="text-[10px] font-bold theme-text-faint">(Kamu)</span>
                        )}
                      </div>
                      <p className="text-[11px] theme-text-muted truncate">{u.email || u.id}</p>
                    </div>
                  </div>

                  <select
                    aria-label={`Ubah role untuk ${u.email || u.display_name}`}
                    disabled={isSelf}
                    value={userRole}
                    onChange={(e) => handleChangeUserRole(u, e.target.value)}
                    className="px-3 py-1.5 rounded-xl text-[11px] font-extrabold theme-bg-card border theme-border hover:border-[#5842f5]/40 theme-text-main transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <option value="user">Pelajar</option>
                    <option value="admin">Admin</option>
                    <option value="developer">Developer</option>
                  </select>
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
