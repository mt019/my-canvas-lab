import { defineComponent, shallowRef, computed, watch, onMounted } from "vue";
import { Mic, MicOff } from "lucide-vue-next";
const UKULELE_NOTES = [{
  id: 'G44',
  note: 'G4',
  short: 'G',
  freq: 392.0,
  label: '4'
}, {
  id: 'C43',
  note: 'C4',
  short: 'C',
  freq: 261.63,
  label: '3'
}, {
  id: 'E42',
  note: 'E4',
  short: 'E',
  freq: 329.63,
  label: '2'
}, {
  id: 'A41',
  note: 'A4',
  short: 'A',
  freq: 440.0,
  label: '1'
}];
const VOLUME_THRESHOLD = 0.001;
const AUTO_CORRELATE_RMS_THRESHOLD = 0.0008;
const SMOOTHING_FACTOR = 0.12;
const PERFECT_RANGE_CENTS = 6;
const NOTE_HOLD_TIME = 900;
const MAX_DETECTION_CENTS = 300;
const HISTORY_SIZE = 9;
const DISPLAY_CENT_CLAMP = 50;
const MIN_PITCH = 40;
const MAX_PITCH = 1100;
const HARMONIC_MATCH_TOLERANCE = 18;
const ATTACK_IGNORE_MS = 140;
const STABLE_FRAME_COUNT = 3;
const STABLE_CENTS_WINDOW = 18;
const LOCK_RELEASE_CENTS = 34;
const NOTE_SWITCH_FRAME_COUNT = 6;
const DISPLAY_FREEZE_CENTS = 1.8;
const DISPLAY_SLEW_LIMIT_CENTS = 3.2;
function getMediaDevices() {
  return navigator.mediaDevices;
}
function getMediaErrorMessage(error) {
  const name = error?.name;
  if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
    return '無法存取麥克風，請確認瀏覽器麥克風權限已開啟。';
  }
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
    return '找不到可用麥克風，請確認裝置已連接。';
  }
  if (name === 'NotReadableError' || name === 'TrackStartError') {
    return '麥克風目前被其他程式占用，請先關閉後再試一次。';
  }
  if (name === 'AbortError') {
    return '麥克風初始化失敗，請重新嘗試。';
  }
  return '無法存取麥克風，請確認權限與裝置狀態。';
}
async function requestMicStream(mediaDevices) {
  const preferredConstraints = {
    audio: {
      echoCancellation: false,
      noiseSuppression: false,
      autoGainControl: false
    }
  };
  try {
    return await mediaDevices.getUserMedia(preferredConstraints);
  } catch (error) {
    const recoverableNames = new Set(['OverconstrainedError', 'ConstraintNotSatisfiedError', 'NotReadableError', 'AbortError']);
    if (!recoverableNames.has(error?.name)) {
      throw error;
    }
  }
  return mediaDevices.getUserMedia({
    audio: true
  });
}
function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}
function median(values) {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
}
function frequencyToCents(freq, targetFreq) {
  return 1200 * Math.log2(freq / targetFreq);
}
function getClosestNote(notes, detectedFreq) {
  return notes.reduce((prev, curr) => {
    const prevDiff = Math.abs(frequencyToCents(detectedFreq, prev.targetFreq));
    const currDiff = Math.abs(frequencyToCents(detectedFreq, curr.targetFreq));
    return currDiff < prevDiff ? curr : prev;
  });
}
function autoCorrelate(buffer, sampleRate) {
  let rms = 0;
  for (let i = 0; i < buffer.length; i += 1) rms += buffer[i] * buffer[i];
  rms = Math.sqrt(rms / buffer.length);
  if (rms < AUTO_CORRELATE_RMS_THRESHOLD) return -1;
  let start = 0;
  let end = buffer.length - 1;
  const threshold = 0.2;
  for (let i = 0; i < buffer.length / 2; i += 1) {
    if (Math.abs(buffer[i]) < threshold) {
      start = i;
      break;
    }
  }
  for (let i = 1; i < buffer.length / 2; i += 1) {
    if (Math.abs(buffer[buffer.length - i]) < threshold) {
      end = buffer.length - i;
      break;
    }
  }
  const trimmed = buffer.slice(start, end);
  if (trimmed.length < 2) return -1;
  const correlations = new Array(trimmed.length).fill(0);
  for (let lag = 0; lag < trimmed.length; lag += 1) {
    let sum = 0;
    for (let i = 0; i < trimmed.length - lag; i += 1) {
      sum += trimmed[i] * trimmed[i + lag];
    }
    correlations[lag] = sum;
  }
  let dip = 0;
  while (dip + 1 < correlations.length && correlations[dip] > correlations[dip + 1]) dip += 1;
  let maxValue = -1;
  let maxIndex = -1;
  for (let i = dip; i < correlations.length; i += 1) {
    if (correlations[i] > maxValue) {
      maxValue = correlations[i];
      maxIndex = i;
    }
  }
  if (maxIndex <= 0) return -1;
  const x1 = correlations[maxIndex - 1] ?? correlations[maxIndex];
  const x2 = correlations[maxIndex];
  const x3 = correlations[maxIndex + 1] ?? correlations[maxIndex];
  const a = (x1 + x3 - 2 * x2) / 2;
  const b = (x3 - x1) / 2;
  const shift = a ? -b / (2 * a) : 0;
  const period = maxIndex + shift;
  if (!Number.isFinite(period) || period <= 0) return -1;
  return sampleRate / period;
}
function resolveHarmonic(detectedPitch, notes) {
  const candidates = [{
    pitch: detectedPitch,
    penalty: 0
  }, {
    pitch: detectedPitch / 2,
    penalty: 45
  }, {
    pitch: detectedPitch * 2,
    penalty: 30
  }].filter(candidate => candidate.pitch >= MIN_PITCH && candidate.pitch <= MAX_PITCH);
  let bestPitch = detectedPitch;
  let bestScore = Infinity;
  for (const candidate of candidates) {
    for (const note of notes) {
      const centsDelta = Math.abs(frequencyToCents(candidate.pitch, note.targetFreq));
      const score = centsDelta + candidate.penalty;
      if (score < bestScore) {
        bestScore = score;
        bestPitch = candidate.pitch;
      }
    }
  }
  return bestScore <= HARMONIC_MATCH_TOLERANCE ? bestPitch : detectedPitch;
}
export default defineComponent({
  name: "UkuleleTuner",
  setup() {
    const isListening = shallowRef(false);
    const noteInfo = shallowRef({
      note: '--',
      label: '--'
    });
    const detectedNoteKey = shallowRef(null);
    const displayDiffCents = shallowRef(0);
    const isTooQuiet = shallowRef(true);
    const activeRefNote = shallowRef(null);
    const errorMessage = shallowRef('');
    const inputLevel = shallowRef(0);
    const audioCtxRef = shallowRef(null);
    const analyserRef = shallowRef(null);
    const sourceRef = shallowRef(null);
    const streamRef = shallowRef(null);
    const rafRef = shallowRef(null);
    const oscillatorRef = shallowRef(null);
    const overtoneOscRef = shallowRef(null);
    const gainRef = shallowRef(null);
    const toneFilterRef = shallowRef(null);
    const lastDiffRef = shallowRef(0);
    const pitchHistoryRef = shallowRef([]);
    const lastNoteTimeRef = shallowRef(0);
    const mountedRef = shallowRef(true);
    const currentNotesRef = shallowRef([]);
    const noteAttackStartRef = shallowRef(0);
    const stableCandidateRef = shallowRef({
      noteId: null,
      frames: 0,
      cents: 0
    });
    const lockedNoteRef = shallowRef({
      noteId: null,
      frames: 0
    });
    const currentNotes = computed(() => UKULELE_NOTES.map(note => ({
      ...note,
      displayNote: note.note,
      displayShort: note.short,
      targetFreq: note.freq
    })));
    onMounted(() => {
      watch(() => [currentNotes.value], (_next, _previous, onCleanup) => {
        const cleanup = (() => {
          currentNotesRef.value = currentNotes.value;
        })();
        if (typeof cleanup === "function") onCleanup(cleanup);
      }, {
        immediate: true,
        flush: "post"
      });
    });
    const resetDisplay = () => {
      pitchHistoryRef.value = [];
      lastDiffRef.value = 0;
      noteAttackStartRef.value = 0;
      stableCandidateRef.value = {
        noteId: null,
        frames: 0,
        cents: 0
      };
      lockedNoteRef.value = {
        noteId: null,
        frames: 0
      };
      isTooQuiet.value = true;
      inputLevel.value = 0;
      detectedNoteKey.value = null;
      displayDiffCents.value = 0;
      noteInfo.value = {
        note: '--',
        label: '--'
      };
    };
    const stopReference = () => {
      const now = audioCtxRef.value?.currentTime ?? 0;
      if (gainRef.value) {
        try {
          gainRef.value.gain.cancelScheduledValues(now);
          gainRef.value.gain.setTargetAtTime(0.0001, now, 0.03);
        } catch (_error) {

          // noop
        }
      }
      if (oscillatorRef.value) {
        try {
          oscillatorRef.value.stop(now + 0.08);
        } catch (_error) {

          // noop
        }
        try {
          oscillatorRef.value.disconnect();
        } catch (_error) {

          // noop
        }
      }
      if (overtoneOscRef.value) {
        try {
          overtoneOscRef.value.stop(now + 0.08);
        } catch (_error) {

          // noop
        }
        try {
          overtoneOscRef.value.disconnect();
        } catch (_error) {

          // noop
        }
      }
      if (toneFilterRef.value) {
        try {
          toneFilterRef.value.disconnect();
        } catch (_error) {

          // noop
        }
      }
      oscillatorRef.value = null;
      overtoneOscRef.value = null;
      gainRef.value = null;
      toneFilterRef.value = null;
      activeRefNote.value = null;
    };
    const ensureAudioContext = async () => {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) throw new Error('此瀏覽器不支援 AudioContext。');
      if (!audioCtxRef.value) {
        audioCtxRef.value = new AudioContextClass({
          latencyHint: 'interactive'
        });
      }
      if (audioCtxRef.value.state === 'suspended') {
        await audioCtxRef.value.resume();
      }
      return audioCtxRef.value;
    };
    const resumeAudioContext = async () => {
      if (!audioCtxRef.value) return;
      if (audioCtxRef.value.state === 'suspended' || audioCtxRef.value.state === 'interrupted') {
        await audioCtxRef.value.resume();
      }
    };
    const stopAll = () => {
      if (rafRef.value) {
        cancelAnimationFrame(rafRef.value);
        rafRef.value = null;
      }
      stopReference();
      if (sourceRef.value) {
        try {
          sourceRef.value.disconnect();
        } catch (_error) {

          // noop
        }
        sourceRef.value = null;
      }
      if (streamRef.value) {
        streamRef.value.getTracks().forEach(track => track.stop());
        streamRef.value = null;
      }
      analyserRef.value = null;
      isListening.value = false;
      resetDisplay();
    };
    const updateLoop = () => {
      const analyser = analyserRef.value;
      const audioCtx = audioCtxRef.value;
      const notes = currentNotesRef.value;
      if (!analyser || !audioCtx || !mountedRef.value || !notes.length) return;
      const buffer = new Float32Array(analyser.fftSize);
      analyser.getFloatTimeDomainData(buffer);
      let sumSquares = 0;
      for (let i = 0; i < buffer.length; i += 1) sumSquares += buffer[i] * buffer[i];
      const rms = Math.sqrt(sumSquares / buffer.length);
      const now = Date.now();
      inputLevel.value = (prev => prev * 0.78 + clamp(rms * 260, 0, 1) * 0.22)(inputLevel.value);
      if (rms < VOLUME_THRESHOLD) {
        if (now - lastNoteTimeRef.value > NOTE_HOLD_TIME) {
          resetDisplay();
        }
        rafRef.value = requestAnimationFrame(updateLoop);
        return;
      }
      if (!noteAttackStartRef.value || now - lastNoteTimeRef.value > NOTE_HOLD_TIME) {
        noteAttackStartRef.value = now;
        stableCandidateRef.value = {
          noteId: null,
          frames: 0,
          cents: 0
        };
        pitchHistoryRef.value = [];
      }
      isTooQuiet.value = false;
      lastNoteTimeRef.value = now;
      const rawPitch = autoCorrelate(buffer, audioCtx.sampleRate);
      if (rawPitch < MIN_PITCH || rawPitch > MAX_PITCH) {
        rafRef.value = requestAnimationFrame(updateLoop);
        return;
      }
      const stabilizedPitch = resolveHarmonic(rawPitch, notes);
      pitchHistoryRef.value.push(stabilizedPitch);
      if (pitchHistoryRef.value.length > HISTORY_SIZE) pitchHistoryRef.value.shift();
      const detectedPitch = median(pitchHistoryRef.value);
      const closestNote = getClosestNote(notes, detectedPitch);
      const lockedCandidate = lockedNoteRef.value.noteId ? notes.find(note => note.id === lockedNoteRef.value.noteId) ?? null : null;
      const lockedCentsOff = lockedCandidate ? frequencyToCents(detectedPitch, lockedCandidate.targetFreq) : null;
      const useLockedNote = lockedCandidate && Math.abs(lockedCentsOff) <= LOCK_RELEASE_CENTS && closestNote.id !== lockedCandidate.id;
      const targetNote = useLockedNote ? lockedCandidate : closestNote;
      const centsOff = useLockedNote ? lockedCentsOff : frequencyToCents(detectedPitch, closestNote.targetFreq);
      if (Math.abs(centsOff) > MAX_DETECTION_CENTS) {
        rafRef.value = requestAnimationFrame(updateLoop);
        return;
      }
      if (now - noteAttackStartRef.value < ATTACK_IGNORE_MS) {
        rafRef.value = requestAnimationFrame(updateLoop);
        return;
      }
      const stableCandidate = stableCandidateRef.value;
      const isSameStableTarget = stableCandidate.noteId === targetNote.id && Math.abs(stableCandidate.cents - centsOff) <= STABLE_CENTS_WINDOW;
      if (isSameStableTarget) {
        stableCandidateRef.value = {
          noteId: targetNote.id,
          frames: stableCandidate.frames + 1,
          cents: centsOff
        };
      } else {
        stableCandidateRef.value = {
          noteId: targetNote.id,
          frames: 1,
          cents: centsOff
        };
      }
      const framesNeeded = lockedNoteRef.value.noteId && lockedNoteRef.value.noteId !== targetNote.id ? NOTE_SWITCH_FRAME_COUNT : STABLE_FRAME_COUNT;
      if (stableCandidateRef.value.frames < framesNeeded) {
        rafRef.value = requestAnimationFrame(updateLoop);
        return;
      }
      lockedNoteRef.value = {
        noteId: targetNote.id,
        frames: stableCandidateRef.value.frames
      };
      noteInfo.value = {
        note: targetNote.displayNote,
        label: targetNote.label
      };
      detectedNoteKey.value = targetNote.id;
      const smoothed = lastDiffRef.value * (1 - SMOOTHING_FACTOR) + centsOff * SMOOTHING_FACTOR;
      const deltaFromLast = smoothed - lastDiffRef.value;
      const limitedDiff = Math.abs(deltaFromLast) > DISPLAY_SLEW_LIMIT_CENTS ? lastDiffRef.value + Math.sign(deltaFromLast) * DISPLAY_SLEW_LIMIT_CENTS : smoothed;
      const stabilizedDisplay = Math.abs(limitedDiff - lastDiffRef.value) < DISPLAY_FREEZE_CENTS ? lastDiffRef.value : limitedDiff;
      lastDiffRef.value = stabilizedDisplay;
      displayDiffCents.value = stabilizedDisplay;
      rafRef.value = requestAnimationFrame(updateLoop);
    };
    const startMic = async () => {
      try {
        errorMessage.value = '';
        const mediaDevices = getMediaDevices();
        if (!mediaDevices?.getUserMedia) {
          throw new Error('unsupported-media-devices');
        }
        stopAll();
        const audioCtx = await ensureAudioContext();
        await resumeAudioContext();
        const stream = await requestMicStream(mediaDevices);
        stream.getAudioTracks().forEach(track => {
          track.onended = () => {
            if (!mountedRef.value) return;
            errorMessage.value = '麥克風連線已中斷，請重新啟動。';
            stopAll();
          };
        });
        streamRef.value = stream;
        analyserRef.value = audioCtx.createAnalyser();
        analyserRef.value.fftSize = 4096;
        analyserRef.value.smoothingTimeConstant = 0.12;
        sourceRef.value = audioCtx.createMediaStreamSource(stream);
        sourceRef.value.connect(analyserRef.value);
        await resumeAudioContext();
        lastNoteTimeRef.value = Date.now();
        isListening.value = true;
        resetDisplay();
        if (rafRef.value) cancelAnimationFrame(rafRef.value);
        rafRef.value = requestAnimationFrame(updateLoop);
      } catch (error) {
        console.error(error);
        errorMessage.value = error?.message === 'unsupported-media-devices' ? '此瀏覽器或目前環境不支援麥克風功能。' : getMediaErrorMessage(error);
        stopAll();
      }
    };
    const playReference = async note => {
      try {
        errorMessage.value = '';
        const audioCtx = await ensureAudioContext();
        await resumeAudioContext();
        stopReference();
        const oscillator = audioCtx.createOscillator();
        const overtoneOsc = audioCtx.createOscillator();
        const gainNode = audioCtx.createGain();
        const toneFilter = audioCtx.createBiquadFilter();
        const lowShelf = audioCtx.createBiquadFilter();
        const noteFreq = note.targetFreq;
        const loudnessBoost = clamp(240 / noteFreq, 1.2, 3.2);
        const attackGain = clamp(0.09 * loudnessBoost, 0.09, 0.24);
        oscillator.type = 'sine';
        oscillator.frequency.setValueAtTime(noteFreq, audioCtx.currentTime);
        overtoneOsc.type = 'triangle';
        overtoneOsc.frequency.setValueAtTime(noteFreq * 2, audioCtx.currentTime);
        toneFilter.type = 'lowpass';
        toneFilter.frequency.setValueAtTime(Math.min(2200, noteFreq * 6), audioCtx.currentTime);
        toneFilter.Q.setValueAtTime(0.7, audioCtx.currentTime);
        lowShelf.type = 'lowshelf';
        lowShelf.frequency.setValueAtTime(180, audioCtx.currentTime);
        lowShelf.gain.setValueAtTime(noteFreq < 180 ? 9 : 4, audioCtx.currentTime);
        gainNode.gain.setValueAtTime(0.0001, audioCtx.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(attackGain, audioCtx.currentTime + 0.06);
        gainNode.gain.exponentialRampToValueAtTime(Math.max(attackGain * 0.28, 0.006), audioCtx.currentTime + 1.45);
        oscillator.connect(gainNode);
        overtoneOsc.connect(gainNode);
        gainNode.connect(lowShelf);
        lowShelf.connect(toneFilter);
        toneFilter.connect(audioCtx.destination);
        oscillator.start();
        overtoneOsc.start();
        oscillator.stop(audioCtx.currentTime + 1.5);
        overtoneOsc.stop(audioCtx.currentTime + 1.38);
        oscillator.onended = () => {
          if (oscillatorRef.value === oscillator) {
            oscillatorRef.value = null;
            overtoneOscRef.value = null;
            gainRef.value = null;
            toneFilterRef.value = null;
            activeRefNote.value = null;
          }
        };
        oscillatorRef.value = oscillator;
        overtoneOscRef.value = overtoneOsc;
        gainRef.value = gainNode;
        toneFilterRef.value = toneFilter;
        activeRefNote.value = note.id;
      } catch (error) {
        console.error(error);
        errorMessage.value = '參考音播放失敗，請確認喇叭輸出與瀏覽器音訊權限。';
      }
    };
    onMounted(() => {
      watch(() => [stopAll], (_next, _previous, onCleanup) => {
        const cleanup = (() => {
          mountedRef.value = true;
          return () => {
            mountedRef.value = false;
            stopAll();
            if (audioCtxRef.value && audioCtxRef.value.state !== 'closed') {
              audioCtxRef.value.close().catch(() => {});
            }
          };
        })();
        if (typeof cleanup === "function") onCleanup(cleanup);
      }, {
        immediate: true,
        flush: "post"
      });
    });
    onMounted(() => {
      watch(() => [resumeAudioContext, stopAll], (_next, _previous, onCleanup) => {
        const cleanup = (() => {
          const handleVisibilityChange = () => {
            if (document.visibilityState === 'hidden') {
              stopAll();
              return;
            }
            resumeAudioContext().catch(() => {});
          };
          const handlePageHide = () => {
            stopAll();
          };
          document.addEventListener('visibilitychange', handleVisibilityChange);
          window.addEventListener('pagehide', handlePageHide);
          return () => {
            document.removeEventListener('visibilitychange', handleVisibilityChange);
            window.removeEventListener('pagehide', handlePageHide);
          };
        })();
        if (typeof cleanup === "function") onCleanup(cleanup);
      }, {
        immediate: true,
        flush: "post"
      });
    });
    const isPerfect = computed(() => !isTooQuiet.value && Math.abs(displayDiffCents.value) < PERFECT_RANGE_CENTS);
    const clampedMeterOffset = computed(() => clamp(displayDiffCents.value, -DISPLAY_CENT_CLAMP, DISPLAY_CENT_CLAMP));
    return () => <div class="min-h-screen bg-[#f5eceb] px-4 py-8 text-slate-800 flex flex-col items-center justify-center font-sans">
      <div class="w-full max-w-md rounded-[3rem] border border-[#e8d3d1] bg-white/70 p-8 shadow-2xl shadow-rose-200/50 backdrop-blur-xl relative">
        <div class="mb-10 flex items-center justify-between">
          <div>
            <div class="text-[11px] font-black uppercase tracking-[0.24em] text-[#8a7a78]">
              UKULELE TUNER
            </div>
            <div class="mt-2 text-sm font-bold text-[#b09e9c]">Standard G4 · C4 · E4 · A4</div>
          </div>
          <div class="rounded-2xl bg-[#e8d3d1] px-4 py-2 text-[11px] font-black text-[#8a7a78]">
            UKULELE ONLY
          </div>
        </div>

        <div class="mb-10 text-center">
          <div class="h-6 text-[10px] font-black uppercase tracking-widest text-[#b09e9c]">
            {isTooQuiet.value ? 'Acoustic Tuning' : isPerfect.value ? <span class="animate-pulse font-bold text-[#8d9e8c]">PERFECT</span> : `${noteInfo.value.label} String`}
          </div>

          <div class={`text-8xl sm:text-9xl font-black transition-all ${isTooQuiet.value ? 'text-[#e8d3d1]' : isPerfect.value ? 'text-[#8d9e8c]' : 'text-[#b09e9c]'}`}>

            {isTooQuiet.value ? '--' : noteInfo.value.note}
          </div>

          <div class={`mt-3 min-h-[1.25rem] text-xs font-bold tracking-[0.2em] transition-opacity text-[#b09e9c] ${isTooQuiet.value ? 'opacity-0' : 'opacity-100'}`} aria-live="polite">

            {!isTooQuiet.value ? `${displayDiffCents.value > 0 ? '偏高' : '偏低'} ${Math.abs(displayDiffCents.value).toFixed(1)} cents` : '偏低 0.0 cents'}
          </div>
        </div>

        <div class="relative mb-14 flex h-1.5 items-center px-2">
          <div class="relative h-full w-full rounded-full bg-[#f5eceb]">
            <div class="absolute left-1/2 top-1/2 h-6 w-0.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#e8d3d1]" style={{
              zIndex: 10
            }} />

            <div class={`absolute top-1/2 z-30 h-10 w-2.5 -translate-y-1/2 rounded-full shadow-sm transition-all duration-150 ${isPerfect.value ? 'bg-[#8d9e8c] shadow-[#8d9e8c]/50' : 'bg-[#b08060]'}`} style={{
              left: `calc(50% + ${clampedMeterOffset.value / DISPLAY_CENT_CLAMP * 48}% )`,
              transform: 'translate(-50%, -50%)',
              opacity: isTooQuiet.value ? 0.2 : 1
            }} />

          </div>
        </div>

        <div class="mb-8">
          <div class="rounded-[1.25rem] border border-[#eadad8] bg-white/70 px-4 py-3">
            <div class="flex min-h-[20px] items-center justify-between gap-3">
              <span class="shrink-0 text-[10px] font-black uppercase tracking-[0.25em] text-[#b09e9c]">
                MIC
              </span>
              <span class="flex min-w-0 items-center gap-2">
                <span class={`h-2.5 w-2.5 shrink-0 rounded-full transition-all duration-150 ${inputLevel.value > 0.08 ? 'bg-[#8d9e8c] shadow-[0_0_0_6px_rgba(141,158,140,0.16)]' : 'bg-[#d8c9c7]'}`} />

                <span class={`truncate text-[10px] font-black uppercase tracking-[0.16em] ${inputLevel.value > 0.08 ? 'text-[#8d9e8c]' : 'text-[#c5b4b2]'}`}>

                  {inputLevel.value > 0.08 ? 'Signal On' : 'Standby'}
                </span>
              </span>
            </div>
          </div>
        </div>

        <div class="mb-10 flex items-center justify-between gap-2 rounded-[2rem] bg-[#f5eceb]/50 p-3">
          {currentNotes.value.map(note => {
            const isDetected = detectedNoteKey.value === note.id && isListening.value && !isTooQuiet.value;
            const isActive = activeRefNote.value === note.id;
            return <button key={note.id} onClick={() => playReference(note)} class={`relative flex flex-1 aspect-[4/5] flex-col items-center justify-center gap-1 rounded-[1rem] border-2 transition-all duration-300 ${isActive ? 'bg-[#e8d3d1] border-white text-white shadow-lg -translate-y-1' : isDetected ? 'bg-white border-[#e8d3d1] text-[#8a7a78] shadow-md scale-105' : 'bg-white border-transparent text-[#b09e9c] opacity-80 hover:opacity-100'}`} aria-label={`播放 ${note.displayNote} 參考音`}>

                {isDetected && <span class="absolute inset-0 rounded-[1rem] border border-[#e8d3d1] animate-ping opacity-20" />}
                <span class="text-[9px] font-black opacity-60">{note.label}</span>
                <span class="text-sm font-black">{note.displayShort}</span>
                <span class="text-[9px] font-bold opacity-60">{note.displayNote}</span>
              </button>;
          })}
        </div>

        <button onClick={isListening.value ? stopAll : startMic} class={`flex w-full items-center justify-center gap-3 rounded-[2rem] py-5 text-xs font-black tracking-[0.3em] transition-all ${isListening.value ? 'bg-[#b09e9c] text-white shadow-inner' : 'border border-[#e8d3d1] bg-white text-[#8a7a78] shadow-xl hover:bg-[#fcf7f6]'}`}>

          {isListening.value ? <MicOff size={18} /> : <Mic size={18} />}
          {isListening.value ? 'STOP SCAN' : 'START TUNING'}
        </button>

        {errorMessage.value && <div class="mt-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-500">
            {errorMessage.value}
          </div>}
      </div>

      <p class="mt-8 px-4 text-center text-[10px] font-black uppercase tracking-[0.5em] text-[#b09e9c]">
        Phenom • Professional Acoustic Solution
      </p>
    </div>;
  }
});
