import React, { useState, useEffect, useRef } from 'react';
import {
  FileText,
  Upload,
  Sparkles,
  BookOpen,
  Layers,
  Quote,
  HelpCircle,
  Trash2,
  ArrowLeft,
  ArrowRight,
  Volume2,
  Square,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Link2,
  Clock,
} from 'lucide-react';
import { SAMPLE_ARTICLES } from '../../data/sampleArticles';
import { extractArticleFromFile } from '../../services/articleFileExtractor';
import {
  getSavedArticles,
  saveArticleRecord,
  deleteArticleRecord,
  createArticleId,
  analyzeArticleWithAI,
  generateArticleQuizWithAI,
} from '../../services/articleService';
import { recordArticleQuizAttempt } from '../../services/practiceStorage';
import { speakText, stopSpeech } from '../../services/speech';
import { playSfx } from '../../services/soundEngine';
import ArticleQuizRunner from './ArticleQuizRunner';

function triggerQuickVocab(word) {
  const clean = String(word || '')
    .replace(/^[^A-Za-z]+|[^A-Za-z]+$/g, '')
    .trim();
  if (!clean || clean.length < 2) return;
  window.dispatchEvent(
    new CustomEvent('ranglish_quick_vocab_lookup', {
      detail: { word: clean },
    })
  );
}

function InteractiveEnglishText({ text }) {
  if (!text) return null;
  const tokens = String(text).split(/([A-Za-z]+(?:['’-][A-Za-z]+)*)/g);
  return (
    <>
      {tokens.map((tok, idx) => {
        if (!/^[A-Za-z]{2,}/.test(tok)) {
          return <React.Fragment key={idx}>{tok}</React.Fragment>;
        }
        return (
          <button
            key={idx}
            type="button"
            onClick={() => triggerQuickVocab(tok)}
            title={`Klik untuk arti "${tok}" di Cari Vocab`}
            className="inline text-left hover:bg-[#5842f5]/15 hover:text-[#5842f5] rounded px-0.5 transition-colors cursor-pointer"
          >
            {tok}
          </button>
        );
      })}
    </>
  );
}

export default function ArticleLab() {
  const [savedArticles, setSavedArticles] = useState(() => getSavedArticles());
  const [phase, setPhase] = useState('input'); // 'input' | 'study' | 'quiz'
  const [activeLens, setActiveLens] = useState('overview'); // 'overview' | 'sections' | 'references' | 'full'

  const [titleInput, setTitleInput] = useState('');
  const [textInput, setTextInput] = useState('');
  const [uploadStatus, setUploadStatus] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isGeneratingQuiz, setIsGeneratingQuiz] = useState(false);

  const [activeRecord, setActiveRecord] = useState(null);
  const [activeSectionId, setActiveSectionId] = useState(null);
  const [highlightedRefIdx, setHighlightedRefIdx] = useState(null);
  const [speakingKey, setSpeakingKey] = useState(null);

  const fileInputRef = useRef(null);

  useEffect(() => {
    const syncList = () => setSavedArticles(getSavedArticles());
    window.addEventListener('ranglish_articles_changed', syncList);
    return () => {
      window.removeEventListener('ranglish_articles_changed', syncList);
      stopSpeech();
    };
  }, []);

  const handleToggleSpeak = (key, speechText) => {
    if (speakingKey === key) {
      stopSpeech();
      setSpeakingKey(null);
      return;
    }
    setSpeakingKey(key);
    speakText(speechText, {
      onEnd: () => setSpeakingKey(null),
      onError: () => setSpeakingKey(null),
    });
  };

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setErrorMsg('');
    setUploadStatus(`Membaca file "${file.name}"...`);

    try {
      const extracted = await extractArticleFromFile(file, ({ page, totalPages }) => {
        setUploadStatus(`Mengekstrak teks PDF (${page}/${totalPages} halaman)...`);
      });
      setTextInput(extracted.text);
      if (!titleInput.trim() && extracted.suggestedTitle) {
        setTitleInput(extracted.suggestedTitle);
      }
      const pageNote = extracted.truncatedPages
        ? ` (${extracted.pagesProcessed} halaman pertama dari ${extracted.pageCount})`
        : extracted.pageCount > 1
        ? ` (${extracted.pageCount} halaman)`
        : '';
      setUploadStatus(`Berhasil memuat "${file.name}"${pageNote}. Klik Bedah Artikel untuk mulai!`);
    } catch (err) {
      setUploadStatus('');
      setErrorMsg(err?.message || 'Gagal membaca file artikel.');
    }
  };

  const runAnalysis = async ({ text, title = '', existingId = null }) => {
    const clean = String(text || '').trim();
    if (clean.length < 120) {
      setErrorMsg('Tempel atau unggah teks artikel minimal 120 karakter agar struktur dan kuis bisa diproses.');
      return;
    }

    setErrorMsg('');
    setIsAnalyzing(true);
    stopSpeech();
    setSpeakingKey(null);

    try {
      const res = await analyzeArticleWithAI({ text: clean, title });
      const analysis = res.analysis;
      const recordId = existingId || createArticleId(analysis.title || title);
      const record = {
        id: recordId,
        title: analysis.title || title || 'Artikel Akademik',
        rawText: res.rawText || clean,
        analysis,
        quiz: existingId ? activeRecord?.quiz || null : null,
        bestScore: existingId ? activeRecord?.bestScore || 0 : 0,
        bestTotal: existingId ? activeRecord?.bestTotal || 6 : 6,
      };
      const updatedList = saveArticleRecord(record);
      setSavedArticles(updatedList);
      setActiveRecord(record);
      setActiveSectionId(analysis.sections?.[0]?.id || null);
      setHighlightedRefIdx(null);
      setActiveLens('overview');
      setPhase('study');
      playSfx('click');
    } catch (err) {
      setErrorMsg(err?.message || 'Gagal membedah artikel. Coba lagi sebentar ya.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleLoadSample = (sample) => {
    setTitleInput(sample.title);
    setTextInput(sample.text);
    setUploadStatus(`Memuat sampel "${sample.title}"...`);
    runAnalysis({ text: sample.text, title: sample.title, existingId: sample.id });
  };

  const handleOpenSaved = (record) => {
    stopSpeech();
    setErrorMsg('');
    setActiveRecord(record);
    setActiveSectionId(record.analysis?.sections?.[0]?.id || null);
    setHighlightedRefIdx(null);
    setActiveLens('overview');
    setPhase('study');
  };

  const handleDeleteSaved = (e, id) => {
    e.stopPropagation();
    const next = deleteArticleRecord(id);
    setSavedArticles(next);
    if (activeRecord?.id === id) {
      setActiveRecord(null);
      setPhase('input');
    }
  };

  const handleStartOrCreateQuiz = async (forceRegenerate = false) => {
    if (!activeRecord) return;
    if (!forceRegenerate && activeRecord.quiz?.questions?.length >= 4) {
      setPhase('quiz');
      return;
    }

    setErrorMsg('');
    setIsGeneratingQuiz(true);
    try {
      const variationSeed = Date.now() % 1000;
      const res = await generateArticleQuizWithAI({
        text: activeRecord.rawText,
        title: activeRecord.title,
        analysis: activeRecord.analysis,
        variationSeed,
      });
      const updatedRecord = {
        ...activeRecord,
        quiz: res.quiz,
      };
      saveArticleRecord(updatedRecord);
      setActiveRecord(updatedRecord);
      setPhase('quiz');
    } catch (err) {
      setErrorMsg(err?.message || 'Gagal membuat soal kuis artikel.');
    } finally {
      setIsGeneratingQuiz(false);
    }
  };

  const handleQuizFinished = (score, total) => {
    if (!activeRecord) return;
    recordArticleQuizAttempt(activeRecord.id, {
      title: activeRecord.title,
      score,
      totalQuestions: total,
    });
    const nextRecord = {
      ...activeRecord,
      bestScore: Math.max(Number(activeRecord.bestScore || 0), score),
      bestTotal: total,
    };
    saveArticleRecord(nextRecord);
    setActiveRecord(nextRecord);
  };

  const handleJumpToReference = (refIndex) => {
    setHighlightedRefIdx(refIndex);
    setActiveLens('references');
  };

  // =========================================================================
  // PHASE 3: QUIZ RUNNER
  // =========================================================================
  if (phase === 'quiz' && activeRecord) {
    return (
      <ArticleQuizRunner
        articleTitle={activeRecord.title}
        quiz={activeRecord.quiz}
        isRegenerating={isGeneratingQuiz}
        onBackToStudy={() => setPhase('study')}
        onCompleteQuiz={handleQuizFinished}
        onRegenerateQuiz={() => handleStartOrCreateQuiz(true)}
      />
    );
  }

  // =========================================================================
  // PHASE 2: PAPER X-RAY STUDY VIEW (TOP -> BOTTOM)
  // =========================================================================
  if (phase === 'study' && activeRecord?.analysis) {
    const { analysis } = activeRecord;
    const sections = analysis.sections || [];
    const selectedSection =
      sections.find((s) => s.id === activeSectionId) || sections[0] || null;
    const refs = analysis.referencesAnalysis?.items || [];

    return (
      <div className="space-y-4 animate-fade-in">
        {/* Paper Header Bar */}
        <div className="theme-bg-card border theme-border rounded-3xl p-4 sm:p-5 theme-card-shadow space-y-3.5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-3 min-w-0 flex-1">
              <button
                type="button"
                onClick={() => {
                  stopSpeech();
                  setPhase('input');
                }}
                aria-label="Kembali pilih artikel"
                className="w-9 h-9 rounded-full theme-bg-subtle border theme-border flex items-center justify-center theme-text-main hover:border-[#5842f5] transition shrink-0 mt-0.5 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>

              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="px-2.5 py-0.5 rounded-full text-[10.5px] font-extrabold bg-[#5842f5]/10 text-[#5842f5] border border-[#5842f5]/20">
                    {analysis.overview?.topicBadge || 'Naskah Akademik'}
                  </span>
                  <span className="px-2 py-0.5 rounded-full text-[10.5px] font-bold theme-bg-subtle theme-text-muted border theme-border inline-flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    {analysis.wordCount || 0} kata · ~{analysis.readingMinutes || 1} mnt
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10.5px] font-bold border ${
                      analysis.sourceMode === 'ai'
                        ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20'
                        : 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20'
                    }`}
                  >
                    {analysis.sourceMode === 'ai' ? 'Analisis AI Penuh' : 'Peta Struktur Lokal'}
                  </span>
                </div>

                <h2 className="text-base sm:text-xl font-black theme-text-main leading-snug">
                  {analysis.title}
                </h2>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {analysis.sourceMode !== 'ai' && (
                <button
                  type="button"
                  disabled={isAnalyzing}
                  onClick={() =>
                    runAnalysis({
                      text: activeRecord.rawText,
                      title: activeRecord.title,
                      existingId: activeRecord.id,
                    })
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl theme-bg-subtle border theme-border text-xs font-extrabold theme-text-main hover:border-[#5842f5] transition cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isAnalyzing ? 'animate-spin' : ''}`} />
                  Analisis AI Ulang
                </button>
              )}

              <button
                type="button"
                disabled={isGeneratingQuiz}
                onClick={() => handleStartOrCreateQuiz(false)}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#5842f5] hover:bg-[#4934e0] text-white text-xs font-extrabold shadow-xs transition disabled:opacity-60 cursor-pointer"
              >
                <HelpCircle className="w-4 h-4" />
                {isGeneratingQuiz
                  ? 'Menyusun Kuis...'
                  : activeRecord.quiz?.questions?.length
                  ? 'Mulai Kuis Artikel'
                  : 'Buat Kuis Artikel (6 Soal)'}
              </button>
            </div>
          </div>

          {analysis.wasTrimmed && (
            <div className="rounded-2xl bg-amber-500/10 border border-amber-500/20 px-3.5 py-2 text-[11.5px] text-amber-700 dark:text-amber-300 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>
                Naskah sangat panjang; sistem memfokuskan analisis AI pada judul, Abstract, awal tiap bagian, Kesimpulan, dan daftar References agar tetap cepat & akurat.
              </span>
            </div>
          )}

          {/* 4-Lens Top-to-Bottom Navigation */}
          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            {[
              { id: 'overview', label: '1. Tentang Apa & Abstract', icon: Sparkles },
              { id: 'sections', label: `2. Peta Ide Utama (${sections.length})`, icon: Layers },
              { id: 'references', label: `3. Radar References (${refs.length})`, icon: Quote },
              { id: 'full', label: '4. Baca Utuh', icon: BookOpen },
            ].map((tab) => {
              const Icon = tab.icon;
              const active = activeLens === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveLens(tab.id)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold border transition cursor-pointer ${
                    active
                      ? 'bg-[#5842f5] text-white border-[#5842f5] shadow-xs'
                      : 'theme-bg-subtle theme-border theme-text-muted hover:theme-text-main hover:border-[#5842f5]/50'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* LENS 1: OVERVIEW ("INI TENTANG APA?") + ABSTRACT BREAKDOWN */}
        {activeLens === 'overview' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-5 space-y-4">
              <div className="theme-bg-card border theme-border rounded-3xl p-5 theme-card-shadow space-y-3">
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#5842f5]">
                  Pintu Masuk Artikel
                </p>
                <h3 className="text-base font-black theme-text-main">
                  Ini Artikel Tentang Apa?
                </h3>
                <p className="text-[13.5px] theme-text-main leading-relaxed">
                  {analysis.overview?.whatIsItAbout}
                </p>

                <div className="rounded-2xl theme-bg-subtle border theme-border p-3.5 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10.5px] font-extrabold uppercase tracking-wider theme-text-faint">
                      Inti Klaim (Main Thesis)
                    </span>
                    <button
                      type="button"
                      onClick={() => handleToggleSpeak('thesis', analysis.overview?.mainThesis)}
                      className="text-xs font-bold text-[#5842f5] inline-flex items-center gap-1 cursor-pointer"
                    >
                      {speakingKey === 'thesis' ? (
                        <Square className="w-3 h-3 fill-current" />
                      ) : (
                        <Volume2 className="w-3.5 h-3.5" />
                      )}
                      <span>Dengar</span>
                    </button>
                  </div>
                  <p className="text-[13px] font-semibold theme-text-main leading-relaxed">
                    <InteractiveEnglishText text={analysis.overview?.mainThesis} />
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setActiveLens('sections')}
                  className="w-full py-2.5 rounded-xl bg-[#5842f5]/10 hover:bg-[#5842f5]/18 text-[#5842f5] text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition cursor-pointer"
                >
                  <span>Lanjut Bedah Peta Ide Utama (Atas → Bawah)</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="lg:col-span-7 theme-bg-card border theme-border rounded-3xl p-5 theme-card-shadow space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#5842f5]">
                    Bagian Paling Atas Naskah
                  </p>
                  <h3 className="text-base font-black theme-text-main">
                    Bedah Abstract (3 Lensa Cepat)
                  </h3>
                </div>
                {analysis.abstractBreakdown?.originalAbstract && (
                  <button
                    type="button"
                    onClick={() =>
                      handleToggleSpeak('abstract', analysis.abstractBreakdown.originalAbstract)
                    }
                    className="px-3 py-1.5 rounded-xl theme-bg-subtle border theme-border text-xs font-extrabold text-[#5842f5] inline-flex items-center gap-1 cursor-pointer"
                  >
                    {speakingKey === 'abstract' ? (
                      <Square className="w-3 h-3 fill-current" />
                    ) : (
                      <Volume2 className="w-3.5 h-3.5" />
                    )}
                    <span>Putar Abstract</span>
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div className="rounded-2xl theme-bg-subtle border theme-border p-3.5 space-y-1">
                  <p className="text-[10.5px] font-extrabold uppercase tracking-wider text-rose-500">
                    1. Masalah / Gap
                  </p>
                  <p className="text-xs theme-text-main leading-relaxed">
                    {analysis.abstractBreakdown?.problemGap}
                  </p>
                </div>
                <div className="rounded-2xl theme-bg-subtle border theme-border p-3.5 space-y-1">
                  <p className="text-[10.5px] font-extrabold uppercase tracking-wider text-amber-500">
                    2. Metode / Cara
                  </p>
                  <p className="text-xs theme-text-main leading-relaxed">
                    {analysis.abstractBreakdown?.methodUsed}
                  </p>
                </div>
                <div className="rounded-2xl theme-bg-subtle border theme-border p-3.5 space-y-1">
                  <p className="text-[10.5px] font-extrabold uppercase tracking-wider text-emerald-500">
                    3. Temuan Utama
                  </p>
                  <p className="text-xs theme-text-main leading-relaxed">
                    {analysis.abstractBreakdown?.keyFinding}
                  </p>
                </div>
              </div>

              {analysis.abstractBreakdown?.originalAbstract && (
                <div className="rounded-2xl border theme-border p-4 space-y-1.5">
                  <p className="text-[11px] font-extrabold uppercase tracking-wider theme-text-faint">
                    Teks Abstract Asli (Klik kata Inggris mana saja untuk cek arti)
                  </p>
                  <p className="text-[13.5px] theme-text-main leading-relaxed">
                    <InteractiveEnglishText text={analysis.abstractBreakdown.originalAbstract} />
                  </p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* LENS 2: TOP-TO-BOTTOM SECTION MAP (MAIN IDEA VS EVIDENCE & CITATIONS) */}
        {activeLens === 'sections' && selectedSection && (
          <div className="grid grid-cols-1 lg:grid-cols-[290px_1fr] gap-4 items-start">
            {/* Sequential Section Stepper (Top -> Bottom) */}
            <div className="theme-bg-card border theme-border rounded-3xl p-3.5 theme-card-shadow space-y-1.5">
              <p className="text-[11px] font-extrabold uppercase tracking-wider theme-text-faint px-2 py-1">
                Alur Bagian (Atas → Bawah)
              </p>
              {sections.map((sec, idx) => {
                const isSelected = sec.id === selectedSection.id;
                return (
                  <button
                    key={sec.id}
                    type="button"
                    onClick={() => setActiveSectionId(sec.id)}
                    className={`w-full text-left px-3 py-2.5 rounded-2xl border transition cursor-pointer ${
                      isSelected
                        ? 'bg-[#5842f5] text-white border-[#5842f5]'
                        : 'theme-bg-subtle theme-border theme-text-main hover:border-[#5842f5]/60'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-extrabold uppercase opacity-80">
                        Bagian {idx + 1} · {sec.roleLabel}
                      </span>
                      {sec.citationsUsed?.length > 0 && (
                        <span
                          className={`text-[10px] px-1.5 py-0.5 rounded-full font-bold ${
                            isSelected ? 'bg-white/20 text-white' : 'bg-[#5842f5]/10 text-[#5842f5]'
                          }`}
                        >
                          {sec.citationsUsed.length} sitasi
                        </span>
                      )}
                    </div>
                    <p className="text-xs font-extrabold truncate mt-0.5">{sec.heading}</p>
                  </button>
                );
              })}

              {refs.length > 0 && (
                <button
                  type="button"
                  onClick={() => setActiveLens('references')}
                  className="w-full text-left px-3 py-2.5 rounded-2xl border border-dashed theme-border theme-text-muted hover:border-[#5842f5] hover:text-[#5842f5] transition text-xs font-extrabold flex items-center justify-between cursor-pointer"
                >
                  <span>Paling Bawah: References</span>
                  <span className="text-[11px]">{refs.length} sumber →</span>
                </button>
              )}
            </div>

            {/* Active Section Dissection */}
            <div className="theme-bg-card border theme-border rounded-3xl p-5 theme-card-shadow space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b theme-border-subtle pb-3">
                <div>
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#5842f5]">
                    {selectedSection.roleLabel}
                  </span>
                  <h3 className="text-lg font-black theme-text-main">
                    {selectedSection.heading}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    handleToggleSpeak(`sec-${selectedSection.id}`, selectedSection.text)
                  }
                  className="px-3 py-1.5 rounded-xl theme-bg-subtle border theme-border text-xs font-extrabold text-[#5842f5] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {speakingKey === `sec-${selectedSection.id}` ? (
                    <Square className="w-3.5 h-3.5 fill-current" />
                  ) : (
                    <Volume2 className="w-3.5 h-3.5" />
                  )}
                  <span>Dengarkan Bagian Ini</span>
                </button>
              </div>

              {/* MAIN IDEA HIGHLIGHT BOX */}
              <div className="rounded-2xl bg-[#5842f5]/8 border border-[#5842f5]/25 p-4 space-y-1.5">
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#5842f5]">
                  Ide Utama (Main Idea) Bagian Ini
                </p>
                <p className="text-sm font-bold theme-text-main leading-relaxed">
                  {selectedSection.mainIdeaId}
                </p>
                {selectedSection.mainIdeaEn && (
                  <p className="text-xs theme-text-muted italic leading-relaxed">
                    EN: <InteractiveEnglishText text={selectedSection.mainIdeaEn} />
                  </p>
                )}
              </div>

              {/* SUPPORTING EVIDENCE + CITATIONS USED HERE */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="rounded-2xl theme-bg-subtle border theme-border p-4 space-y-2">
                  <p className="text-[11px] font-extrabold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                    Kalimat Penjelas & Bukti Pendukung
                  </p>
                  <ul className="space-y-1.5 text-xs theme-text-main leading-relaxed list-disc pl-4">
                    {(selectedSection.supportingDetails || []).map((point, idx) => (
                      <li key={idx}>{point}</li>
                    ))}
                  </ul>
                </div>

                <div className="rounded-2xl theme-bg-subtle border theme-border p-4 space-y-2">
                  <p className="text-[11px] font-extrabold uppercase tracking-wider text-purple-600 dark:text-purple-400">
                    Sitasi / References yang Dikutip di Sini
                  </p>
                  {selectedSection.citationsUsed?.length > 0 ? (
                    <div className="space-y-2">
                      {selectedSection.citationsUsed.map((cit, idx) => (
                        <div
                          key={idx}
                          className="rounded-xl theme-bg-card border theme-border p-2.5 text-xs space-y-1"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-extrabold text-[#5842f5]">{cit.marker}</span>
                            {cit.targetRefIndex >= 0 && (
                              <button
                                type="button"
                                onClick={() => handleJumpToReference(cit.targetRefIndex)}
                                className="inline-flex items-center gap-1 text-[11px] font-extrabold text-[#5842f5] hover:underline cursor-pointer"
                              >
                                <Link2 className="w-3 h-3" />
                                <span>Lihat Daftar Pustaka #{cit.targetRefIndex + 1}</span>
                              </button>
                            )}
                          </div>
                          <p className="theme-text-muted leading-snug">{cit.role}</p>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs theme-text-muted">
                      Tidak ada penanda kutipan eksplisit di bagian ini.
                    </p>
                  )}
                </div>
              </div>

              {/* KEY ACADEMIC VOCABULARY */}
              {selectedSection.keyVocab?.length > 0 && (
                <div className="space-y-2">
                  <p className="text-[11px] font-extrabold uppercase tracking-wider theme-text-faint">
                    Kosakata Akademik Kunci (Klik untuk buka detail di Cari Vocab)
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {selectedSection.keyVocab.map((v, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => triggerQuickVocab(v.word)}
                        className="px-3 py-1.5 rounded-xl theme-bg-subtle border theme-border hover:border-[#5842f5] text-xs transition text-left cursor-pointer"
                      >
                        <span className="font-extrabold text-[#5842f5]">{v.word}</span>
                        <span className="theme-text-muted"> — {v.meaningId}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* ORIGINAL SECTION PROSE */}
              <div className="rounded-2xl border theme-border p-4 space-y-2">
                <p className="text-[11px] font-extrabold uppercase tracking-wider theme-text-faint">
                  Naskah Asli Bagian Ini (Klik kata Inggris mana saja untuk terjemahan instan)
                </p>
                <div className="space-y-3 text-[13.5px] theme-text-main leading-relaxed">
                  {(selectedSection.paragraphs || [selectedSection.text]).map((para, pIdx) => (
                    <p key={pIdx}>
                      <InteractiveEnglishText text={para} />
                    </p>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* LENS 3: RADAR REFERENCES (WHO CITED WHAT & WHY) */}
        {activeLens === 'references' && (
          <div className="theme-bg-card border theme-border rounded-3xl p-5 theme-card-shadow space-y-4">
            <div>
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#5842f5]">
                Bagian Paling Bawah Naskah
              </p>
              <h3 className="text-lg font-black theme-text-main">
                Radar References & Fungsi Sitasinya
              </h3>
              <p className="text-xs theme-text-muted mt-0.5">
                {analysis.referencesAnalysis?.guideNote}
              </p>
            </div>

            {refs.length === 0 ? (
              <div className="rounded-2xl theme-bg-subtle border theme-border p-5 text-center text-xs theme-text-muted">
                Naskah yang dimasukkan tidak memiliki blok <strong className="theme-text-main">References / Bibliography</strong> eksplisit di bagian bawah. Jika referensinya terpotong saat copy-paste, tempelkan bagian daftar pustakanya lalu bedah ulang.
              </div>
            ) : (
              <div className="space-y-3">
                {refs.map((refItem) => {
                  const isFocused = highlightedRefIdx === refItem.index;
                  return (
                    <div
                      key={refItem.index}
                      className={`rounded-2xl border p-4 space-y-2 transition ${
                        isFocused
                          ? 'bg-[#5842f5]/10 border-[#5842f5] ring-2 ring-[#5842f5]/25'
                          : 'theme-bg-subtle theme-border'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="px-2.5 py-0.5 rounded-lg bg-[#5842f5] text-white text-xs font-extrabold">
                            #{refItem.index + 1} · {refItem.citationTag}
                          </span>
                          <span className="text-xs font-extrabold theme-text-main">
                            {refItem.authorsYear}
                          </span>
                        </div>

                        {refItem.usedInHeadings?.length > 0 && (
                          <div className="flex flex-wrap items-center gap-1.5">
                            {refItem.usedInSectionIds.map((secId, sIdx) => (
                              <button
                                key={secId}
                                type="button"
                                onClick={() => {
                                  setActiveSectionId(secId);
                                  setActiveLens('sections');
                                }}
                                className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#5842f5]/12 text-[#5842f5] hover:bg-[#5842f5]/20 transition cursor-pointer"
                              >
                                Dikutip di: {refItem.usedInHeadings[sIdx]} →
                              </button>
                            ))}
                          </div>
                        )}
                      </div>

                      <p className="text-xs font-semibold text-[#5842f5] dark:text-[#a59bff]">
                        Peran di artikel: {refItem.purposeSummary}
                      </p>

                      <p className="text-xs theme-text-muted leading-relaxed break-words">
                        <InteractiveEnglishText text={refItem.raw} />
                      </p>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* LENS 4: FULL ARTICLE READER (TOP -> BOTTOM SPLIT SUMMARY) */}
        {activeLens === 'full' && (
          <div className="theme-bg-card border theme-border rounded-3xl p-5 sm:p-6 theme-card-shadow space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b theme-border-subtle pb-3">
              <div>
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#5842f5]">
                  Baca Utuh Atas ke Bawah
                </p>
                <p className="text-xs theme-text-muted">
                  Setiap bagian disertai penanda ide utama; klik kata Inggris mana saja untuk arti instan lewat Cari Vocab.
                </p>
              </div>
              <button
                type="button"
                disabled={isGeneratingQuiz}
                onClick={() => handleStartOrCreateQuiz(false)}
                className="px-4 py-2 rounded-xl bg-[#5842f5] text-white text-xs font-extrabold hover:bg-[#4934e0] transition cursor-pointer"
              >
                {isGeneratingQuiz ? 'Menyusun Kuis...' : 'Uji Pemahaman Lewat Kuis →'}
              </button>
            </div>

            {analysis.abstractBreakdown?.originalAbstract && (
              <div className="space-y-1.5">
                <h4 className="text-xs font-extrabold uppercase tracking-wider text-[#5842f5]">
                  Abstract
                </h4>
                <p className="text-[14px] theme-text-main leading-relaxed">
                  <InteractiveEnglishText text={analysis.abstractBreakdown.originalAbstract} />
                </p>
              </div>
            )}

            {sections.map((sec) => (
              <div key={sec.id} className="space-y-2 border-t theme-border-subtle pt-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-sm font-black theme-text-main">{sec.heading}</h4>
                  <span className="px-2.5 py-0.5 rounded-full text-[10.5px] font-bold bg-[#5842f5]/10 text-[#5842f5]">
                    Ide Utama: {sec.mainIdeaId}
                  </span>
                </div>
                <div className="space-y-2.5 text-[14px] theme-text-main leading-relaxed">
                  {(sec.paragraphs || [sec.text]).map((para, i) => (
                    <p key={i}>
                      <InteractiveEnglishText text={para} />
                    </p>
                  ))}
                </div>
              </div>
            ))}

            {refs.length > 0 && (
              <div className="space-y-2 border-t theme-border-subtle pt-4">
                <h4 className="text-sm font-black theme-text-main">References</h4>
                <ol className="space-y-1.5 text-xs theme-text-muted list-decimal pl-5">
                  {refs.map((r) => (
                    <li key={r.index}>{r.raw}</li>
                  ))}
                </ol>
              </div>
            )}
          </div>
        )}
      </div>
    );
  }

  // =========================================================================
  // PHASE 1: ARTICLE UPLOAD / PASTE / SAMPLES & SAVED LIBRARY
  // =========================================================================
  return (
    <div className="grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-5 items-start animate-fade-in">
      {/* Main Upload & Paste Card */}
      <div className="theme-bg-card border theme-border rounded-3xl p-5 sm:p-6 theme-card-shadow space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#5842f5]">
              Academic Paper Companion
            </p>
            <h2 className="text-lg sm:text-xl font-black theme-text-main mt-0.5">
              Bedah Artikel & Kuis Kontekstual
            </h2>
            <p className="text-xs theme-text-muted mt-1 leading-relaxed">
              Unggah file PDF / teks atau tempel artikel Bahasa Inggris yang ingin dipelajari. Sistem memetakan dari bagian paling atas (<strong>Abstract</strong>), <strong>Ide Utama per Bagian</strong>, hingga <strong>References</strong> di paling bawah, lalu membuat kuis khusus dari artikel itu.
            </p>
          </div>
        </div>

        {/* Upload Drop/Button + Format Info */}
        <div className="rounded-2xl theme-bg-subtle border border-dashed theme-border p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-[#5842f5]/12 text-[#5842f5] flex items-center justify-center shrink-0">
              <FileText className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-extrabold theme-text-main">
                Unggah File Naskah Akademik
              </p>
              <p className="text-[11px] theme-text-muted">
                Mendukung <strong>.pdf</strong> (berbasis teks), <strong>.txt</strong>, dan <strong>.md</strong> langsung di browser.
              </p>
            </div>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,.txt,.md,.markdown,.text,application/pdf,text/plain"
            onChange={handleFileChange}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#5842f5] hover:bg-[#4934e0] text-white text-xs font-extrabold transition shrink-0 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Pilih File (.pdf / .txt)</span>
          </button>
        </div>

        {uploadStatus && (
          <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/20 px-3.5 py-2 text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{uploadStatus}</span>
          </div>
        )}

        {errorMsg && (
          <div className="rounded-xl bg-rose-500/10 border border-rose-500/25 px-3.5 py-2.5 text-xs text-rose-700 dark:text-rose-300 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Title + Paste Textarea */}
        <div className="space-y-3">
          <div>
            <label className="block text-[11px] font-extrabold uppercase tracking-wider theme-text-faint mb-1">
              Judul Artikel (Opsional — Terdeteksi Otomatis Jika Kosong)
            </label>
            <input
              type="text"
              value={titleInput}
              onChange={(e) => setTitleInput(e.target.value)}
              placeholder="Contoh: Active Retrieval Practice in Academic Reading..."
              className="w-full px-3.5 py-2.5 rounded-xl theme-bg-subtle border theme-border text-xs sm:text-sm theme-text-main focus:outline-none focus:border-[#5842f5]"
            />
          </div>

          <div>
            <label className="block text-[11px] font-extrabold uppercase tracking-wider theme-text-faint mb-1">
              Teks Artikel Lengkap (Title → Abstract → Isi → References)
            </label>
            <textarea
              rows={9}
              value={textInput}
              onChange={(e) => setTextInput(e.target.value)}
              placeholder="Tempelkan keseluruhan artikel Bahasa Inggris di sini (dari judul atas, Abstract, isi bagian demi bagian, sampai daftar References di paling bawah)..."
              className="w-full px-3.5 py-3 rounded-2xl theme-bg-subtle border theme-border text-xs sm:text-sm theme-text-main leading-relaxed focus:outline-none focus:border-[#5842f5] resize-y"
            />
            <div className="flex items-center justify-between text-[11px] theme-text-faint mt-1">
              <span>{textInput.trim().length} karakter</span>
              {textInput.trim().length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setTitleInput('');
                    setTextInput('');
                    setUploadStatus('');
                    setErrorMsg('');
                  }}
                  className="hover:text-rose-500 font-bold cursor-pointer"
                >
                  Bersihkan Input
                </button>
              )}
            </div>
          </div>

          <button
            type="button"
            disabled={isAnalyzing || textInput.trim().length < 120}
            onClick={() => runAnalysis({ text: textInput, title: titleInput })}
            className="w-full py-3.5 rounded-2xl bg-[#5842f5] hover:bg-[#4934e0] text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-xs transition disabled:opacity-50 cursor-pointer"
          >
            <Sparkles className={`w-4 h-4 ${isAnalyzing ? 'animate-spin' : ''}`} />
            <span>{isAnalyzing ? 'Sedang Membedah Struktur Naskah...' : 'Bedah Artikel Sekarang (Atas → Bawah)'}</span>
          </button>
        </div>
      </div>

      {/* Right Column: Sample Articles + Saved Article Library */}
      <div className="space-y-4">
        {/* Sample Academic Papers */}
        <div className="theme-bg-card border theme-border rounded-3xl p-4 theme-card-shadow space-y-2.5">
          <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#5842f5]">
            Coba Cepat dengan Sampel Jurnal
          </p>
          <p className="text-xs theme-text-muted leading-relaxed">
            Belum menyiapkan file? Uji alur bedah dari Title, Abstract, sitasi, hingga References pakai sampel ini:
          </p>
          <div className="space-y-2">
            {SAMPLE_ARTICLES.map((sample) => (
              <button
                key={sample.id}
                type="button"
                disabled={isAnalyzing}
                onClick={() => handleLoadSample(sample)}
                className="w-full text-left p-3 rounded-2xl theme-bg-subtle border theme-border hover:border-[#5842f5] transition space-y-1 disabled:opacity-60 cursor-pointer"
              >
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#5842f5]">
                  {sample.levelTag}
                </span>
                <p className="text-xs font-extrabold theme-text-main leading-snug">
                  {sample.title}
                </p>
                <p className="text-[11px] theme-text-muted leading-snug">
                  {sample.summaryId}
                </p>
              </button>
            ))}
          </div>
        </div>

        {/* Saved Articles History */}
        <div className="theme-bg-card border theme-border rounded-3xl p-4 theme-card-shadow space-y-2.5">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-extrabold uppercase tracking-wider theme-text-faint">
              Perpustakaan Artikel Saya ({savedArticles.length})
            </p>
          </div>

          {savedArticles.length === 0 ? (
            <p className="text-xs theme-text-muted py-2">
              Artikel yang sudah kamu bedah tersimpan di sini per akun supaya bisa dipelajari & diuji ulang kapan saja tanpa tunggu ulang.
            </p>
          ) : (
            <div className="space-y-2 max-h-[340px] overflow-y-auto pr-0.5">
              {savedArticles.map((art) => (
                <div
                  key={art.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => handleOpenSaved(art)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') handleOpenSaved(art);
                  }}
                  className="p-3 rounded-2xl theme-bg-subtle border theme-border hover:border-[#5842f5] transition flex items-start justify-between gap-2 cursor-pointer"
                >
                  <div className="min-w-0 space-y-1">
                    <p className="text-xs font-extrabold theme-text-main line-clamp-2 leading-snug">
                      {art.title}
                    </p>
                    <div className="flex flex-wrap items-center gap-1.5 text-[10.5px] theme-text-muted">
                      <span>{art.analysis?.sections?.length || 0} bagian</span>
                      <span>·</span>
                      <span>{art.analysis?.referencesAnalysis?.items?.length || 0} referensi</span>
                      {art.bestScore > 0 && (
                        <span className="px-1.5 py-0.5 rounded-md bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 font-bold">
                          Skor {art.bestScore}/{art.bestTotal || 6}
                        </span>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => handleDeleteSaved(e, art.id)}
                    aria-label={`Hapus ${art.title}`}
                    className="p-1.5 rounded-lg theme-text-faint hover:text-rose-500 hover:bg-rose-500/10 transition shrink-0 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
