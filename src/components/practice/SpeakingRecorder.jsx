import React, { useState, useRef, useEffect } from 'react';
import { Mic, Square, RotateCcw, SkipForward, Check } from 'lucide-react';
import { recordSpeakingRating } from '../../services/practiceStorage';
import { playSfx, setMicRecordingPause } from '../../services/soundEngine';
import VoicePortalOrb3D from '../three/VoicePortalOrb3D';

const RATINGS = [
  {
    key: 'A',
    id: 'fluent',
    title: 'Fluent',
    subtitle: 'Bicara lancar dan runtut sesuai waktu',
  },
  {
    key: 'B',
    id: 'okay',
    title: 'Okay',
    subtitle: 'Sempat jeda beberapa kali, tapi tersampaikan',
  },
  {
    key: 'C',
    id: 'short',
    title: 'Short',
    subtitle: 'Baru keluar satu atau dua kalimat',
  },
];

function getSupportedAudioMimeType() {
  if (typeof MediaRecorder === 'undefined' || !MediaRecorder.isTypeSupported) {
    return '';
  }
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
    'audio/ogg;codecs=opus',
  ];
  return candidates.find((type) => MediaRecorder.isTypeSupported(type)) || '';
}

export default function SpeakingRecorder({
  level,
  speakingConfig,
  resetKey,
  title = 'Latihan Speaking (Opsional)',
  initialRating,
  onSaveRating,
  onCompleted,
}) {
  const activeConfig = speakingConfig || level?.speaking || {};
  const duration = activeConfig.durationSeconds || 40;
  const activeResetKey = resetKey ?? level?.id ?? 'default';

  const [isRecording, setIsRecording] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(duration);
  const [audioUrl, setAudioUrl] = useState(null);
  const [micError, setMicError] = useState(null);
  const [selectedRating, setSelectedRating] = useState(initialRating || null);
  const [checkedTargets, setCheckedTargets] = useState({});
  const [activeStream, setActiveStream] = useState(null);

  const mediaRecorderRef = useRef(null);
  const streamRef = useRef(null);
  const chunksRef = useRef([]);
  const timerRef = useRef(null);
  const audioUrlRef = useRef(null);
  const mountedRef = useRef(true);
  const startingRef = useRef(false);

  const stopTracks = () => {
    setActiveStream(null);
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => {
        try {
          track.stop();
        } catch {}
      });
      streamRef.current = null;
    }
  };

  const clearTimer = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  };

  useEffect(() => {
    setSelectedRating(initialRating || null);
  }, [initialRating]);

  useEffect(() => {
    mountedRef.current = true;
    clearTimer();
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.onstop = null;
      mediaRecorderRef.current.ondataavailable = null;
      mediaRecorderRef.current.onerror = null;
      try {
        mediaRecorderRef.current.stop();
      } catch {}
    }
    mediaRecorderRef.current = null;
    stopTracks();

    setIsRecording(false);
    setCheckedTargets({});
    setMicError(null);
    setSecondsLeft(duration);
    if (audioUrlRef.current) {
      URL.revokeObjectURL(audioUrlRef.current);
      audioUrlRef.current = null;
      setAudioUrl(null);
    }

    return () => {
      mountedRef.current = false;
      clearTimer();
      setMicRecordingPause(false);
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.onstop = null;
        mediaRecorderRef.current.ondataavailable = null;
        mediaRecorderRef.current.onerror = null;
        try {
          mediaRecorderRef.current.stop();
        } catch {}
      }
      mediaRecorderRef.current = null;
      stopTracks();
      if (audioUrlRef.current) {
        URL.revokeObjectURL(audioUrlRef.current);
        audioUrlRef.current = null;
      }
    };
  }, [activeResetKey, duration]);

  const stopRecording = () => {
    clearTimer();
    setIsRecording(false);
    setMicRecordingPause(false);
    playSfx('micStop');
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.stop();
      } catch {}
    } else {
      stopTracks();
    }
  };

  // Auto-stop recording safely outside React state updater (StrictMode clean)
  useEffect(() => {
    if (isRecording && secondsLeft <= 0) {
      stopRecording();
    }
  }, [isRecording, secondsLeft]);

  const startRecording = async () => {
    if (startingRef.current || isRecording) return;
    setMicError(null);

    if (typeof window !== 'undefined' && !window.isSecureContext && window.location?.hostname !== 'localhost') {
      setMicError('Perekaman mikrofon memerlukan koneksi HTTPS yang aman.');
      return;
    }

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      !navigator.mediaDevices.getUserMedia ||
      typeof MediaRecorder === 'undefined'
    ) {
      setMicError('Browser ini belum mendukung perekaman audio lokal.');
      return;
    }

    if (audioUrlRef.current) {
      URL.revokeObjectURL(audioUrlRef.current);
      audioUrlRef.current = null;
      setAudioUrl(null);
    }

    startingRef.current = true;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!mountedRef.current) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      streamRef.current = stream;
      setActiveStream(stream);
      chunksRef.current = [];

      const mimeType = getSupportedAudioMimeType();
      let recorder;
      try {
        recorder = mimeType
          ? new MediaRecorder(stream, { mimeType })
          : new MediaRecorder(stream);
      } catch {
        recorder = new MediaRecorder(stream);
      }

      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.onerror = () => {
        clearTimer();
        setMicRecordingPause(false);
        setIsRecording(false);
        stopTracks();
        if (mountedRef.current) {
          setMicError('Perekaman audio terganggu. Pastikan mic tidak dipakai aplikasi lain lalu coba lagi.');
        }
      };

      recorder.onstop = () => {
        setMicRecordingPause(false);
        const blobType = mimeType || recorder.mimeType || 'audio/webm';
        const blob = new Blob(chunksRef.current, { type: blobType });
        stopTracks();
        if (!mountedRef.current) return;
        if (blob.size > 0) {
          const url = URL.createObjectURL(blob);
          audioUrlRef.current = url;
          setAudioUrl(url);
        } else {
          setMicError('Suara belum terekam (durasi terlalu singkat atau mic sunyi). Coba rekam ulang ya.');
        }
      };

      setMicRecordingPause(true);
      recorder.start(1000);
      setIsRecording(true);
      setSecondsLeft(duration);

      timerRef.current = setInterval(() => {
        setSecondsLeft((prev) => (prev <= 1 ? 0 : prev - 1));
      }, 1000);
    } catch (err) {
      console.warn('[Ranglish Speaking] Mic permission or capture failed:', err);
      stopTracks();
      if (mountedRef.current) {
        setIsRecording(false);
        const errName = err?.name || '';
        if (errName === 'NotAllowedError' || errName === 'PermissionDeniedError') {
          setMicError('Izin mikrofon ditolak browser. Aktifkan izin mic di icon gembok address bar lalu coba lagi.');
        } else if (errName === 'NotFoundError' || errName === 'DevicesNotFoundError') {
          setMicError('Perangkat mikrofon tidak ditemukan. Sambungkan mic/headset lalu coba lagi.');
        } else if (errName === 'NotReadableError' || errName === 'TrackStartError') {
          setMicError('Mikrofon sedang dipakai oleh aplikasi lain. Tutup aplikasi tersebut dan coba lagi.');
        } else {
          setMicError('Mikrofon belum aktif. Izinkan akses mic di browser, lalu coba lagi.');
        }
      }
    } finally {
      startingRef.current = false;
    }
  };

  const handleSelectRating = (ratingId) => {
    setSelectedRating(ratingId);
    if (onSaveRating) {
      onSaveRating(ratingId);
    } else if (level?.id !== undefined) {
      recordSpeakingRating(level.id, ratingId);
    }
    if (onCompleted) onCompleted(ratingId);
  };

  const toggleTargetWord = (word) => {
    setCheckedTargets((prev) => ({ ...prev, [word]: !prev[word] }));
  };

  return (
    <div className="rounded-3xl border-2 border-dashed theme-border theme-bg-card p-5 space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Mic className="w-4 h-4 text-rose-500" />
          <h3 className="text-[15px] font-extrabold theme-text-main">{title}</h3>
        </div>
        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold theme-bg-subtle theme-text-muted border theme-border">
          {duration}S
        </span>
      </div>

      {/* Prompt & Target Hint */}
      <div className="space-y-2">
        {activeConfig.prompt && (
          <p className="text-[13.5px] theme-text-main font-medium leading-relaxed">
            {activeConfig.prompt}
          </p>
        )}
        {activeConfig.targetHint && (
          <p className="text-[12.5px] font-bold text-amber-600">{activeConfig.targetHint}</p>
        )}

        {/* Interactive Target Words Checklist */}
        {Array.isArray(activeConfig.targetWords) && activeConfig.targetWords.length > 0 && (
          <div className="flex flex-wrap gap-1.5 pt-1">
            {activeConfig.targetWords.map((word) => {
              const checked = Boolean(checkedTargets[word]);
              return (
                <button
                  key={word}
                  type="button"
                  onClick={() => toggleTargetWord(word)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold border transition ${
                    checked
                      ? 'practice-success-box'
                      : 'theme-bg-subtle theme-border theme-text-muted hover:border-[#5842f5]'
                  }`}
                >
                  {checked && <Check className="w-3 h-3 stroke-[3]" />}
                  <span>{word}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Recorder Box */}
      <div className="rounded-2xl border theme-border theme-bg-subtle/50 p-4 space-y-3">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 w-full sm:w-auto">
            <VoicePortalOrb3D
              isRecording={isRecording}
              stream={activeStream}
              secondsLeft={secondsLeft}
            />
            <div className="min-w-0">
              <p className="text-[14px] font-extrabold theme-text-main">Rekam latihanmu</p>
              <p className="text-[11.5px] theme-text-faint font-medium leading-snug">
                {isRecording
                  ? 'Portal orb berdenyut mengikuti suara aslimu'
                  : 'Audio tetap di perangkat ini (tidak diunggah)'}
              </p>
            </div>
          </div>

          {!isRecording ? (
            <button
              type="button"
              onClick={startRecording}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-full font-extrabold text-[13px] bg-rose-600 hover:bg-rose-700 text-white shadow-sm btn-tactile shrink-0"
            >
              <Mic className="w-4 h-4" />
              <span>{audioUrl ? 'Rekam Ulang' : 'Mulai Rekam'}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={stopRecording}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-full font-extrabold text-[13px] bg-[#111827] text-white shadow-sm btn-tactile shrink-0"
            >
              <span className="w-2.5 h-2.5 rounded-full bg-rose-500 animate-ping" />
              <span>Stop ({secondsLeft}s)</span>
              <Square className="w-3.5 h-3.5 fill-current" />
            </button>
          )}
        </div>

        {/* 7-Bar Live Voice Waveform Equalizer while Recording */}
        {isRecording && (
          <div className="flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-xl bg-rose-500/10 border border-rose-500/25 animate-pop-in">
            <span className="text-[11px] font-extrabold text-rose-600 mr-2">
              Merekam suara...
            </span>
            <div className="flex items-end gap-1 h-5" aria-hidden="true">
              {[0, 120, 240, 80, 200, 300, 150].map((delay, i) => (
                <span
                  key={i}
                  className="w-1 h-full rounded-full bg-rose-500 animate-eq-bar"
                  style={{ animationDelay: `${delay}ms` }}
                />
              ))}
            </div>
          </div>
        )}

        {/* Mic Error */}
        {micError && (
          <p className="text-[12.5px] font-semibold text-rose-600 leading-snug">{micError}</p>
        )}

        {/* Audio Player after recording */}
        {audioUrl && !isRecording && (
          <div className="pt-1 space-y-2">
            <audio controls src={audioUrl} className="w-full h-10" />
            <div className="flex justify-end">
              <button
                type="button"
                onClick={startRecording}
                className="inline-flex items-center gap-1 text-[11.5px] font-bold theme-text-muted hover:theme-text-main transition"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Ulangi rekaman</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Self Assessment */}
      <div className="space-y-2.5 pt-1">
        <p className="text-[11px] font-extrabold tracking-wider uppercase theme-text-faint">
          GIMANA RASANYA TADI?
        </p>

        <div className="space-y-2">
          {RATINGS.map((r) => {
            const isSelected = selectedRating === r.id;
            return (
              <button
                key={r.id}
                type="button"
                onClick={() => handleSelectRating(r.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-3 rounded-2xl border text-left btn-tactile ${
                  isSelected
                    ? 'practice-success-box animate-pop-in'
                    : 'theme-bg-card theme-border hover:border-[#5842f5]'
                }`}
              >
                <span
                  className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-extrabold shrink-0 ${
                    isSelected
                      ? 'bg-emerald-500 text-white'
                      : 'theme-bg-subtle theme-text-muted'
                  }`}
                >
                  {isSelected ? <Check className="w-3.5 h-3.5 stroke-[3]" /> : r.key}
                </span>

                <div className="min-w-0">
                  <p className="text-[13.5px] font-extrabold leading-tight">{r.title}</p>
                  <p className="text-[12px] opacity-80 font-medium">{r.subtitle}</p>
                </div>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => handleSelectRating('skipped')}
          className="w-full pt-2 flex items-center justify-center gap-1.5 text-[12.5px] font-bold theme-text-faint hover:theme-text-muted transition"
        >
          <SkipForward className="w-3.5 h-3.5" />
          <span>
            {selectedRating === 'skipped' ? 'Latihan speaking dilewati' : 'Lewati latihan ini'}
          </span>
        </button>
      </div>
    </div>
  );
}
