import { defineComponent, shallowRef, computed, watch, onMounted } from "vue";
import { Mic, MicOff, X } from "lucide-vue-next";

// ─── Constants ────────────────────────────────────────────────────────────────
const VOLUME_THRESHOLD = 0.001;
const RMS_THRESHOLD = 0.0008;
const PERFECT_CENTS = 8;
const HOLD_TIME = 800;
const HISTORY_SIZE = 7;
const MIN_FREQ = 70;
const MAX_FREQ = 1100;
const ATTACK_MS = 100;
const STABLE_FRAMES = 2;
const STABLE_WINDOW = 25;

// Piano roll visual settings
const TRAIL_FRAMES = 600; // ~20s of history at ~30fps
const ROLL_SEMITONES_DEFAULT = 28;
const MIN_ROW_H = 11; // minimum px per semitone row — drives dynamic count
const MAX_ROLL_SEMITONES = 40;
const KEY_W = 38; // px: vertical piano keys column
const CURSOR_X = 0.65; // current-position fraction inside the plot area (leaves 1/3 right)

const NOTE_NAMES = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
const BLACK_KEY_INDICES = new Set([1, 3, 6, 8, 10]);

// Keyboard layout: A-K = C to C+1, W E T Y U = black keys
// Home row: white keys  |  Top row: black keys (sharps)
// Octave n:  a s d f g h j  |  w e t y u
// Octave n+1: k l ; '       |  i o p [ ] \
const KEY_TO_SEMITONE = {
  a: 0,
  w: 1,
  s: 2,
  e: 3,
  d: 4,
  f: 5,
  t: 6,
  g: 7,
  y: 8,
  h: 9,
  u: 10,
  j: 11,
  k: 12,
  i: 13,
  l: 14,
  o: 15,
  ';': 16,
  "'": 17,
  p: 18,
  '[': 19,
  ']': 20,
  '\\': 21
};

// ─── Utils ────────────────────────────────────────────────────────────────────
function freqToMidi(freq) {
  return 69 + 12 * Math.log2(freq / 440);
}
function midiToFreq(midi) {
  return 440 * Math.pow(2, (midi - 69) / 12);
}
function clamp(v, lo, hi) {
  return Math.min(hi, Math.max(lo, v));
}
function median(arr) {
  if (!arr.length) return 0;
  const s = [...arr].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)];
}
function getNoteInfo(freq) {
  const midiExact = freqToMidi(freq);
  const midiRound = Math.round(midiExact);
  const cents = (midiExact - midiRound) * 100;
  const octave = Math.floor(midiRound / 12) - 1;
  const name = NOTE_NAMES[(midiRound % 12 + 12) % 12];
  return {
    name,
    octave,
    cents,
    midiNote: midiRound,
    midiExact
  };
}
function resolveOctave(freq) {
  const candidates = [{
    f: freq,
    penalty: 0
  }, {
    f: freq / 2,
    penalty: 35
  }, {
    f: freq * 2,
    penalty: 48
  }].filter(c => c.f >= MIN_FREQ && c.f <= MAX_FREQ);
  let best = freq,
    bestScore = Infinity;
  for (const c of candidates) {
    const d = Math.abs(freqToMidi(c.f) - Math.round(freqToMidi(c.f))) * 100;
    if (d + c.penalty < bestScore) {
      bestScore = d + c.penalty;
      best = c.f;
    }
  }
  return best;
}
function autoCorrelate(buf, sr) {
  let rms = 0;
  for (let i = 0; i < buf.length; i++) rms += buf[i] * buf[i];
  rms = Math.sqrt(rms / buf.length);
  if (rms < RMS_THRESHOLD) return -1;
  let s = 0,
    e = buf.length - 1;
  const thresh = 0.2;
  for (let i = 0; i < buf.length / 2; i++) {
    if (Math.abs(buf[i]) < thresh) {
      s = i;
      break;
    }
  }
  for (let i = 1; i < buf.length / 2; i++) {
    if (Math.abs(buf[buf.length - i]) < thresh) {
      e = buf.length - i;
      break;
    }
  }
  const t = buf.slice(s, e);
  if (t.length < 2) return -1;
  const c = new Array(t.length).fill(0);
  for (let lag = 0; lag < t.length; lag++) {
    let sum = 0;
    for (let i = 0; i < t.length - lag; i++) sum += t[i] * t[i + lag];
    c[lag] = sum;
  }
  let dip = 0;
  while (dip + 1 < c.length && c[dip] > c[dip + 1]) dip++;
  let maxV = -1,
    maxI = -1;
  for (let i = dip; i < c.length; i++) {
    if (c[i] > maxV) {
      maxV = c[i];
      maxI = i;
    }
  }
  if (maxI <= 0) return -1;
  const x1 = c[maxI - 1] ?? c[maxI],
    x2 = c[maxI],
    x3 = c[maxI + 1] ?? c[maxI];
  const a = (x1 + x3 - 2 * x2) / 2,
    b = (x3 - x1) / 2;
  const period = maxI + (a ? -b / (2 * a) : 0);
  if (!Number.isFinite(period) || period <= 0) return -1;
  return sr / period;
}
async function requestMicStream(plain = false) {
  const md = navigator.mediaDevices;
  if (!md?.getUserMedia) throw new Error('unsupported');
  // plain asks for the browser's default processing. Diagnostic for iPad
  // Safari, where the raw request below yields a live track at noise floor.
  if (plain) return md.getUserMedia({
    audio: true
  });
  try {
    return await md.getUserMedia({
      audio: {
        echoCancellation: false,
        noiseSuppression: false,
        autoGainControl: false
      }
    });
  } catch (err) {
    if (['OverconstrainedError', 'ConstraintNotSatisfiedError', 'NotReadableError', 'AbortError'].includes(err?.name)) {
      return md.getUserMedia({
        audio: true
      });
    }
    throw err;
  }
}
function getMicError(err) {
  const n = err?.name;
  if (n === 'NotAllowedError' || n === 'PermissionDeniedError') return '請確認瀏覽器麥克風權限已開啟。';
  if (n === 'NotFoundError' || n === 'DevicesNotFoundError') return '找不到可用麥克風。';
  if (n === 'NotReadableError' || n === 'TrackStartError') return '麥克風被其他程式占用。';
  return '無法存取麥克風，請確認權限與裝置狀態。';
}

// ─── Piano Roll + Vertical Keys Renderer ─────────────────────────────────────
// cssW / cssH are display (CSS) pixel dimensions, independent of devicePixelRatio
function drawPianoRoll(canvas, cssW, cssH, trail, viewCenter, targetNotes, detectedMidi, rollSemitones) {
  const ctx = canvas.getContext('2d');
  const plotW = cssW - KEY_W;
  const rowH = cssH / rollSemitones;
  const halfRange = rollSemitones / 2;
  const topMidi = viewCenter + halfRange;
  const bottomMidi = viewCenter - halfRange;
  function midiToY(midi) {
    return cssH - (midi - bottomMidi) / rollSemitones * cssH;
  }

  // Background
  ctx.fillStyle = '#f8f2f1';
  ctx.fillRect(0, 0, cssW, cssH);

  // ── Semitone rows (right of keys) ──
  for (let m = Math.floor(bottomMidi) - 1; m <= Math.ceil(topMidi) + 1; m++) {
    const noteIdx = (m % 12 + 12) % 12;
    const isBlack = BLACK_KEY_INDICES.has(noteIdx);
    const centerY = midiToY(m);
    const topY = centerY - rowH / 2;
    ctx.fillStyle = isBlack ? '#ede5e3' : '#faf5f4';
    ctx.fillRect(KEY_W, topY, plotW, rowH);

    // In-tune green zone
    const zoneH = PERFECT_CENTS / 100 * rowH;
    ctx.fillStyle = 'rgba(141,158,140,0.11)';
    ctx.fillRect(KEY_W, centerY - zoneH, plotW, zoneH * 2);

    // Row boundary
    ctx.strokeStyle = '#e4d4d2';
    ctx.lineWidth = 0.5;
    ctx.beginPath();
    ctx.moveTo(KEY_W, topY);
    ctx.lineTo(cssW, topY);
    ctx.stroke();

    // Center dashed line
    ctx.strokeStyle = '#ddd0ce';
    ctx.lineWidth = 0.5;
    ctx.setLineDash([3, 4]);
    ctx.beginPath();
    ctx.moveTo(KEY_W, centerY);
    ctx.lineTo(cssW, centerY);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // ── Target guide lines (one per selected note; thin and restrained so a
  //    whole melody's worth of lines stays calm). Each carries a small name. ──
  for (const t of targetNotes) {
    const ty = midiToY(t.midi);
    const bandH = PERFECT_CENTS / 100 * rowH * 2;
    ctx.fillStyle = 'rgba(141,158,140,0.12)';
    ctx.fillRect(KEY_W, ty - bandH / 2, plotW, bandH);
    ctx.strokeStyle = 'rgba(141,158,140,0.9)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(KEY_W, ty);
    ctx.lineTo(cssW, ty);
    ctx.stroke();
    ctx.fillStyle = 'rgba(93,142,124,0.95)';
    ctx.font = 'bold 8px system-ui,sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`${t.name}${t.octave}`, KEY_W + 4, ty - 3);
  }

  // ── "Now" cursor line at CURSOR_X position ──
  const nowX = KEY_W + plotW * CURSOR_X;
  ctx.strokeStyle = 'rgba(176,158,156,0.25)';
  ctx.lineWidth = 1;
  ctx.setLineDash([3, 4]);
  ctx.beginPath();
  ctx.moveTo(nowX, 0);
  ctx.lineTo(nowX, cssH);
  ctx.stroke();
  ctx.setLineDash([]);

  // ── Pitch trail (history scrolls left of nowX) ──
  // Map frame index → x: newest frame (TRAIL_FRAMES-1) lands at nowX
  function frameToX(idx) {
    return KEY_W + idx / (TRAIL_FRAMES - 1) * plotW * CURSOR_X;
  }
  if (trail.length >= 2) {
    let seg = [];
    const segments = [];
    for (let i = 0; i < trail.length; i++) {
      if (trail[i] === null) {
        if (seg.length > 0) {
          segments.push(seg);
          seg = [];
        }
      } else {
        seg.push({
          idx: i,
          midi: trail[i]
        });
      }
    }
    if (seg.length > 0) segments.push(seg);
    for (const group of segments) {
      if (group.length < 1) continue;

      // Glow
      ctx.beginPath();
      group.forEach((pt, i) => {
        const x = frameToX(pt.idx);
        const y = midiToY(pt.midi);
        if (i === 0) ctx.moveTo(x, y);else ctx.lineTo(x, y);
      });
      ctx.strokeStyle = 'rgba(176,158,156,0.22)';
      ctx.lineWidth = 9;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.stroke();

      // Main line
      ctx.beginPath();
      group.forEach((pt, i) => {
        const x = frameToX(pt.idx);
        const y = midiToY(pt.midi);
        if (i === 0) ctx.moveTo(x, y);else ctx.lineTo(x, y);
      });
      ctx.strokeStyle = '#b08060';
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }

    // Current dot at nowX
    const lastRevIdx = [...trail].reverse().findIndex(v => v !== null);
    const lastIdx = trail.length - 1 - lastRevIdx;
    const lastVal = trail[lastIdx];
    if (lastVal !== null && lastVal !== undefined) {
      const y = midiToY(lastVal);
      const centsOff = (lastVal - Math.round(lastVal)) * 100;
      const color = Math.abs(centsOff) < PERFECT_CENTS ? '#8d9e8c' : Math.abs(centsOff) < 25 ? '#b08060' : '#e08080';
      ctx.shadowColor = color;
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(nowX, y, 6, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
      ctx.shadowBlur = 0;
    }
  }

  // ── Vertical piano keys (left column) ──
  ctx.fillStyle = '#f5eeec';
  ctx.fillRect(0, 0, KEY_W, cssH);
  for (let m = Math.floor(bottomMidi) - 1; m <= Math.ceil(topMidi) + 1; m++) {
    const noteIdx = (m % 12 + 12) % 12;
    const isBlack = BLACK_KEY_INDICES.has(noteIdx);
    const isC = noteIdx === 0;
    const octave = Math.floor(m / 12) - 1;
    const centerY = midiToY(m);
    const topY = centerY - rowH / 2;
    const isTarget = targetNotes.some(t => Math.round(t.midi) === m);
    const isDetected = detectedMidi !== null && detectedMidi === m;
    if (isBlack) {
      // Black key: narrower, occupies left 60%
      const kw = KEY_W * 0.6;
      ctx.fillStyle = isTarget ? '#5d8e7c' : isDetected ? '#7a6a68' : '#2e1e1c';
      ctx.fillRect(0, topY + 0.5, kw, rowH - 0.5);
      // Thin right section matches background
      ctx.fillStyle = '#f5eeec';
      ctx.fillRect(kw, topY, KEY_W - kw, rowH);
    } else {
      // White key: full width
      ctx.fillStyle = isTarget ? '#d0ddd4' : isDetected ? '#ead8d4' : '#f8f2f1';
      ctx.fillRect(0, topY + 0.5, KEY_W, rowH - 0.5);
    }

    // Key bottom border
    ctx.strokeStyle = isBlack ? '#1a0e0c' : '#ddd0ce';
    ctx.lineWidth = 0.5;
    ctx.beginPath();
    ctx.moveTo(0, topY + rowH);
    ctx.lineTo(isBlack ? KEY_W * 0.6 : KEY_W, topY + rowH);
    ctx.stroke();

    // C note label (right-aligned inside white key)
    if (isC && centerY > -4 && centerY < cssH + 4) {
      ctx.fillStyle = isTarget ? '#5d8e7c' : '#8a7a78';
      ctx.font = 'bold 8px system-ui,sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(`C${octave}`, KEY_W - 3, centerY + 3.5);
    }
  }

  // Divider line between keys and roll
  ctx.strokeStyle = '#c8b8b6';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(KEY_W, 0);
  ctx.lineTo(KEY_W, cssH);
  ctx.stroke();
}

// Helper: get CSS dimensions from canvas element
function getCanvasCSS(canvas) {
  return {
    cssW: canvas.offsetWidth,
    cssH: canvas.offsetHeight
  };
}

// ─── Main Component ───────────────────────────────────────────────────────────
export default defineComponent({
  name: "VocalTuner",
  setup() {
    const isListening = shallowRef(false);
    const detectedNote = shallowRef(null);
    const detectedFreq = shallowRef(0);
    const isTooQuiet = shallowRef(true);
    const inputLevel = shallowRef(0);
    const targetNotes = shallowRef([]);
    const mode = shallowRef('single');
    const keyOctave = shallowRef(4);
    const error = shallowRef('');
    const canvasRef = shallowRef(null);
    const audioCtxRef = shallowRef(null);
    const analyserRef = shallowRef(null);
    const sourceRef = shallowRef(null);
    const sinkRef = shallowRef(null);
    const params = computed(() => typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : new URLSearchParams());
    const micPlain = shallowRef(params.value.get('mic') !== 'raw');
    const micPlainRef = shallowRef(micPlain.value);
    const readout = shallowRef(params.value.has('debug'));
    const readoutRef = shallowRef(readout.value);
    const debugLine = shallowRef('');
    const debugFrameRef = shallowRef(0);
    const streamRef = shallowRef(null);
    const rafRef = shallowRef(null);
    const mountedRef = shallowRef(true);
    const pitchHistoryRef = shallowRef([]);
    const lastNoteTimeRef = shallowRef(0);
    const attackStartRef = shallowRef(0);
    const stableMatchRef = shallowRef({
      midi: null,
      frames: 0,
      cents: 0
    });
    const midiTrailRef = shallowRef(new Array(TRAIL_FRAMES).fill(null));
    const viewCenterRef = shallowRef(67);
    const targetNotesRef = shallowRef([]);
    const modeRef = shallowRef('single');
    const keyOctaveRef = shallowRef(4);
    const detectedMidiRef = shallowRef(null);
    const pianoGainRef = shallowRef(null);
    const pianoOscRef = shallowRef(null);
    const masterBusRef = shallowRef(null);
    const rollSemitonesRef = shallowRef(ROLL_SEMITONES_DEFAULT);
    const dragRef = shallowRef(null); // { startY, startCenter, moved }

    onMounted(() => {
      watch(() => [targetNotes.value], (_next, _previous, onCleanup) => {
        const cleanup = (() => {
          targetNotesRef.value = targetNotes.value;
        })();
        if (typeof cleanup === "function") onCleanup(cleanup);
      }, {
        immediate: true,
        flush: "post"
      });
    });
    onMounted(() => {
      watch(() => [keyOctave.value], (_next, _previous, onCleanup) => {
        const cleanup = (() => {
          keyOctaveRef.value = keyOctave.value;
        })();
        if (typeof cleanup === "function") onCleanup(cleanup);
      }, {
        immediate: true,
        flush: "post"
      });
    });
    const redrawCanvas = () => {
      const canvas = canvasRef.value;
      if (!canvas) return;
      const {
        cssW,
        cssH
      } = getCanvasCSS(canvas);
      drawPianoRoll(canvas, cssW, cssH, midiTrailRef.value, viewCenterRef.value, targetNotesRef.value, detectedMidiRef.value, rollSemitonesRef.value);
    };
    const resetDetection = () => {
      pitchHistoryRef.value = [];
      attackStartRef.value = 0;
      stableMatchRef.value = {
        midi: null,
        frames: 0,
        cents: 0
      };
      detectedMidiRef.value = null;
      isTooQuiet.value = true;
      detectedNote.value = null;
      detectedFreq.value = 0;
    };
    const resetDisplay = () => {
      resetDetection();
      midiTrailRef.value = new Array(TRAIL_FRAMES).fill(null);
      inputLevel.value = 0;
      redrawCanvas();
    };
    const ensureCtx = async () => {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) throw new Error('此瀏覽器不支援 AudioContext。');
      if (!audioCtxRef.value) audioCtxRef.value = new AC({
        latencyHint: 'interactive'
      });
      const ctx = audioCtxRef.value;
      if (ctx.state === 'suspended') await ctx.resume();
      return ctx;
    };
    const ensureBus = ctx => {
      if (!masterBusRef.value) {
        const comp = ctx.createDynamicsCompressor();
        comp.threshold.value = -20; // start compressing 20 dB below full scale
        comp.knee.value = 26; // soft knee — gradual onset, no hard grab
        comp.ratio.value = 4; // 4:1 — firm but musical
        comp.attack.value = 0.001; // catch the hammer transient fast
        comp.release.value = 0.25;
        const makeup = ctx.createGain();
        makeup.gain.value = 1.5; // push the compressed signal back up loud
        // Final safety: a tanh soft-clipper. Anything the compressor lets slip
        // saturates smoothly here instead of hitting the hard digital ceiling —
        // warm overdrive rather than a crackle.
        const softClip = ctx.createWaveShaper();
        const N = 2048,
          curve = new Float32Array(N),
          k = 2.2;
        for (let i = 0; i < N; i++) {
          const x = i / (N - 1) * 2 - 1;
          curve[i] = Math.tanh(k * x) / Math.tanh(k);
        }
        softClip.curve = curve;
        softClip.oversample = '4x';
        comp.connect(makeup);
        makeup.connect(softClip);
        softClip.connect(ctx.destination);
        masterBusRef.value = comp;
      }
      return masterBusRef.value;
    };
    const resumeCtx = async () => {
      if (audioCtxRef.value?.state === 'suspended' || audioCtxRef.value?.state === 'interrupted') {
        await audioCtxRef.value.resume();
      }
    };
    const stopAll = () => {
      if (rafRef.value) {
        cancelAnimationFrame(rafRef.value);
        rafRef.value = null;
      }
      if (sourceRef.value) {
        try {
          sourceRef.value.disconnect();
        } catch {}
        sourceRef.value = null;
      }
      if (sinkRef.value) {
        try {
          sinkRef.value.disconnect();
        } catch {}
        sinkRef.value = null;
      }
      if (streamRef.value) {
        streamRef.value.getTracks().forEach(t => t.stop());
        streamRef.value = null;
      }
      analyserRef.value = null;
      isListening.value = false;
      resetDisplay();
    };
    const playPianoNote = async midi => {
      try {
        const ctx = await ensureCtx();
        await resumeCtx();
        // Fade + stop any note still ringing so retriggers don't pile up.
        if (pianoGainRef.value) {
          try {
            pianoGainRef.value.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.02);
          } catch {}
        }
        if (pianoOscRef.value) {
          for (const o of pianoOscRef.value) {
            try {
              o.stop(ctx.currentTime + 0.06);
            } catch {}
          }
        }
        const freq = midiToFreq(midi);
        const now = ctx.currentTime;
        const out = ensureBus(ctx);
        const gain = ctx.createGain();

        // Filter opens on the strike then closes as the note decays — the way a
        // struck string loses its high partials first. Voiced brighter up top.
        const toneFilter = ctx.createBiquadFilter();
        toneFilter.type = 'lowpass';
        toneFilter.Q.value = 0.7;
        const openHz = Math.min(9000, freq * 10);
        const closeHz = Math.min(2600, freq * 4);
        toneFilter.frequency.setValueAtTime(openHz, now);
        toneFilter.frequency.exponentialRampToValueAtTime(closeHz, now + 0.35);

        // Additive tone: fundamental + harmonic partials with a piano-like
        // rolloff. Two slightly detuned fundamentals add warmth (chorus).
        const partials = [{
          mult: 1,
          type: 'triangle',
          amp: 1.0,
          detune: -3
        }, {
          mult: 1,
          type: 'sine',
          amp: 0.9,
          detune: +3
        }, {
          mult: 2,
          type: 'sine',
          amp: 0.4,
          detune: 0
        }, {
          mult: 3,
          type: 'sine',
          amp: 0.18,
          detune: 0
        }, {
          mult: 4,
          type: 'triangle',
          amp: 0.09,
          detune: 0
        }];

        // Normalize partial gains so the summed voice peaks near 1, not ~2.6 —
        // this is what was overshooting into the ceiling before the compressor
        // could react. The bus (compressor + makeup + soft-clip) carries loudness.
        const ampSum = partials.reduce((s, p) => s + p.amp, 0);
        const oscs = [];
        for (const p of partials) {
          const o = ctx.createOscillator();
          o.type = p.type;
          o.frequency.value = freq * p.mult;
          o.detune.value = p.detune;
          const pg = ctx.createGain();
          pg.gain.value = p.amp / ampSum;
          o.connect(pg);
          pg.connect(toneFilter);
          oscs.push(o);
        }
        const boost = clamp(220 / freq, 1.0, 3.2);
        const peak = clamp(0.55 * boost, 0.55, 0.9); // voice ~normalized; bus handles loudness
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.exponentialRampToValueAtTime(peak, now + 0.006); // sharp hammer attack
        gain.gain.exponentialRampToValueAtTime(peak * 0.4, now + 0.18); // quick initial decay
        gain.gain.exponentialRampToValueAtTime(peak * 0.12, now + 0.9); // sustain tail
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 2.2); // long release

        toneFilter.connect(gain);
        gain.connect(out);
        for (const o of oscs) {
          o.start(now);
          o.stop(now + 2.3);
        }
        pianoOscRef.value = oscs;
        pianoGainRef.value = gain;
      } catch {}
    };
    const handlePianoPress = midi => {
      if (midi < 28 || midi > 100) return;
      playPianoNote(midi);
      const octave = Math.floor(midi / 12) - 1;
      const name = NOTE_NAMES[(midi % 12 + 12) % 12];
      const note = {
        midi,
        name,
        octave,
        freq: midiToFreq(midi)
      };
      // Ref is the source of truth so this callback stays stable (no re-subscribe
      // of the keyboard listener). single = replace; multi = toggle this note.
      const prev = targetNotesRef.value;
      let next;
      if (modeRef.value === 'multi') {
        // add-only (dedup); re-pressing a note just re-plays it. Removal is by
        // clicking the guide line, or the clear-all button.
        next = prev.some(t => t.midi === midi) ? prev : [...prev, note].sort((a, b) => a.midi - b.midi);
      } else {
        next = [note];
      }
      targetNotesRef.value = next;
      targetNotes.value = next;
      redrawCanvas();
    };
    const clearTargets = () => {
      targetNotesRef.value = [];
      targetNotes.value = [];
      redrawCanvas();
    };
    const removeTarget = midi => {
      const next = targetNotesRef.value.filter(t => t.midi !== midi);
      targetNotesRef.value = next;
      targetNotes.value = next;
      redrawCanvas();
    };
    const changeMode = m => {
      modeRef.value = m;
      mode.value = m;
      if (m === 'single' && targetNotesRef.value.length > 1) {
        const next = targetNotesRef.value.slice(-1);
        targetNotesRef.value = next;
        targetNotes.value = next;
      }
      redrawCanvas();
    };
    const handleCanvasPointer = (clientX, clientY) => {
      const canvas = canvasRef.value;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      const x = clientX - rect.left;
      const y = clientY - rect.top;
      const rs = rollSemitonesRef.value;
      const topMidi = viewCenterRef.value + rs / 2;
      if (x > KEY_W) {
        // Tapping a guide line in the roll removes just that line.
        const clickedMidi = topMidi - y / rect.height * rs;
        const hit = targetNotesRef.value.find(t => Math.abs(t.midi - clickedMidi) < 0.5);
        if (hit) removeTarget(hit.midi);
        return;
      }
      // Tapping the piano keys (left column) adds / selects a note.
      const midi = Math.round(topMidi - y / rect.height * rs);
      handlePianoPress(midi);
    };
    const updateLoop = () => {
      const analyser = analyserRef.value;
      const ctx = audioCtxRef.value;
      if (!analyser || !ctx || !mountedRef.value) return;
      const buf = new Float32Array(analyser.fftSize);
      analyser.getFloatTimeDomainData(buf);
      let ss = 0;
      for (let i = 0; i < buf.length; i++) ss += buf[i] * buf[i];
      const rms = Math.sqrt(ss / buf.length);
      const now = Date.now();
      if (readoutRef.value && ++debugFrameRef.value % 15 === 0) {
        const track = streamRef.value?.getAudioTracks()[0];
        const s = track?.getSettings?.() ?? {};
        debugLine.value = `ctx ${ctx.state} ${ctx.sampleRate} Hz · mic ${track?.readyState ?? '-'} ${track?.muted ? 'muted ' : ''}${s.sampleRate ?? '?'} Hz ec ${s.echoCancellation ? 1 : 0} ns ${s.noiseSuppression ? 1 : 0} agc ${s.autoGainControl ? 1 : 0} [${track?.label ?? ''}] · rms ${rms.toExponential(2)} · f0 ${autoCorrelate(buf, ctx.sampleRate).toFixed(1)}`;
      }
      inputLevel.value = (prev => prev * 0.78 + clamp(rms * 260, 0, 1) * 0.22)(inputLevel.value);
      if (rms < VOLUME_THRESHOLD) {
        if (now - lastNoteTimeRef.value > HOLD_TIME) {
          resetDetection(); // clears detection state only — trail keeps scrolling
        }
        midiTrailRef.value.shift();
        midiTrailRef.value.push(null);
        redrawCanvas();
        rafRef.value = requestAnimationFrame(updateLoop);
        return;
      }
      if (!attackStartRef.value || now - lastNoteTimeRef.value > HOLD_TIME) {
        attackStartRef.value = now;
        stableMatchRef.value = {
          midi: null,
          frames: 0,
          cents: 0
        };
        pitchHistoryRef.value = [];
      }
      isTooQuiet.value = false;
      lastNoteTimeRef.value = now;
      const raw = autoCorrelate(buf, ctx.sampleRate);
      if (raw < MIN_FREQ || raw > MAX_FREQ) {
        midiTrailRef.value.shift();
        midiTrailRef.value.push(null);
        redrawCanvas();
        rafRef.value = requestAnimationFrame(updateLoop);
        return;
      }
      const resolved = resolveOctave(raw);
      pitchHistoryRef.value.push(resolved);
      if (pitchHistoryRef.value.length > HISTORY_SIZE) pitchHistoryRef.value.shift();
      const pitch = median(pitchHistoryRef.value);
      const info = getNoteInfo(pitch);
      if (now - attackStartRef.value < ATTACK_MS) {
        rafRef.value = requestAnimationFrame(updateLoop);
        return;
      }
      const match = stableMatchRef.value;
      const same = match.midi === info.midiNote && Math.abs(match.cents - info.cents) <= STABLE_WINDOW;
      stableMatchRef.value = same ? {
        midi: info.midiNote,
        frames: match.frames + 1,
        cents: info.cents
      } : {
        midi: info.midiNote,
        frames: 1,
        cents: info.cents
      };
      if (stableMatchRef.value.frames < STABLE_FRAMES) {
        rafRef.value = requestAnimationFrame(updateLoop);
        return;
      }
      detectedNote.value = info;
      detectedFreq.value = pitch;
      detectedMidiRef.value = info.midiNote;
      midiTrailRef.value.shift();
      midiTrailRef.value.push(info.midiExact);
      redrawCanvas();
      rafRef.value = requestAnimationFrame(updateLoop);
    };
    const startMic = async () => {
      try {
        error.value = '';
        stopAll();
        // Open the mic before the AudioContext. WebKit can feed a
        // MediaStreamSource silence when the context was created at a different
        // sample rate than the mic runs at, so a context left over from the
        // piano is closed and rebuilt when the two rates differ.
        const stream = await requestMicStream(micPlainRef.value);
        const micRate = stream.getAudioTracks()[0]?.getSettings?.().sampleRate;
        const old = audioCtxRef.value;
        if (old && micRate && old.sampleRate !== micRate) {
          audioCtxRef.value = null;
          masterBusRef.value = null;
          pianoGainRef.value = null;
          old.close().catch(() => {});
        }
        const ctx = await ensureCtx();
        await resumeCtx();
        stream.getAudioTracks().forEach(t => {
          t.onended = () => {
            if (!mountedRef.value) return;
            error.value = '麥克風連線已中斷，請重新啟動。';
            stopAll();
          };
        });
        streamRef.value = stream;
        analyserRef.value = ctx.createAnalyser();
        analyserRef.value.fftSize = 4096;
        analyserRef.value.smoothingTimeConstant = 0.12;
        sourceRef.value = ctx.createMediaStreamSource(stream);
        sourceRef.value.connect(analyserRef.value);
        // A muted path to destination keeps WebKit rendering the analyser.
        sinkRef.value = ctx.createGain();
        sinkRef.value.gain.value = 0;
        analyserRef.value.connect(sinkRef.value);
        sinkRef.value.connect(ctx.destination);
        await resumeCtx();
        lastNoteTimeRef.value = Date.now();
        isListening.value = true;
        resetDisplay();
        if (rafRef.value) cancelAnimationFrame(rafRef.value);
        rafRef.value = requestAnimationFrame(updateLoop);
      } catch (err) {
        error.value = err?.message === 'unsupported' ? '此瀏覽器不支援麥克風功能。' : getMicError(err);
        stopAll();
      }
    };
    const changeMicPlain = plain => {
      micPlainRef.value = plain;
      micPlain.value = plain;
      if (streamRef.value) startMic();
    };
    const toggleReadout = () => {
      readoutRef.value = !readoutRef.value;
      readout.value = readoutRef.value;
      if (!readoutRef.value) debugLine.value = '';
    };

    // Size canvas to container with device pixel ratio
    onMounted(() => {
      watch(() => [], (_next, _previous, onCleanup) => {
        const cleanup = (() => {
          const canvas = canvasRef.value;
          if (!canvas) return;
          const ro = new ResizeObserver(() => {
            const dpr = window.devicePixelRatio || 1;
            const cssW = canvas.offsetWidth;
            const cssH = canvas.offsetHeight;
            canvas.width = cssW * dpr;
            canvas.height = cssH * dpr;
            const ctx2d = canvas.getContext('2d');
            ctx2d.scale(dpr, dpr);
            const dynamicSemitones = Math.max(9, Math.min(MAX_ROLL_SEMITONES, Math.floor(cssH / MIN_ROW_H)));
            rollSemitonesRef.value = dynamicSemitones;
            drawPianoRoll(canvas, cssW, cssH, midiTrailRef.value, viewCenterRef.value, targetNotesRef.value, detectedMidiRef.value, dynamicSemitones);
          });
          ro.observe(canvas.parentElement);
          return () => ro.disconnect();
        })();
        if (typeof cleanup === "function") onCleanup(cleanup);
      }, {
        immediate: true,
        flush: "post"
      });
    });

    // Keyboard shortcuts
    onMounted(() => {
      watch(() => [handlePianoPress], (_next, _previous, onCleanup) => {
        const cleanup = (() => {
          const pressed = new Set();
          const down = e => {
            if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
            const key = e.key.toLowerCase();
            if (pressed.has(key)) return;
            pressed.add(key);
            if (key === 'z') {
              keyOctave.value = (o => Math.max(2, o - 1))(keyOctave.value);
              return;
            }
            if (key === 'x') {
              keyOctave.value = (o => Math.min(5, o + 1))(keyOctave.value);
              return;
            }
            if (key in KEY_TO_SEMITONE) {
              handlePianoPress((keyOctaveRef.value + 1) * 12 + KEY_TO_SEMITONE[key]);
            }
          };
          const up = e => pressed.delete(e.key.toLowerCase());
          window.addEventListener('keydown', down);
          window.addEventListener('keyup', up);
          return () => {
            window.removeEventListener('keydown', down);
            window.removeEventListener('keyup', up);
          };
        })();
        if (typeof cleanup === "function") onCleanup(cleanup);
      }, {
        immediate: true,
        flush: "post"
      });
    });
    onMounted(() => {
      watch(() => [stopAll], (_next, _previous, onCleanup) => {
        const cleanup = (() => {
          mountedRef.value = true;
          return () => {
            mountedRef.value = false;
            stopAll();
            if (audioCtxRef.value?.state !== 'closed') audioCtxRef.value?.close().catch(() => {});
            masterBusRef.value = null;
          };
        })();
        if (typeof cleanup === "function") onCleanup(cleanup);
      }, {
        immediate: true,
        flush: "post"
      });
    });
    onMounted(() => {
      watch(() => [resumeCtx, stopAll], (_next, _previous, onCleanup) => {
        const cleanup = (() => {
          const onVis = () => {
            if (document.visibilityState === 'hidden') {
              stopAll();
              return;
            }
            resumeCtx().catch(() => {});
          };
          document.addEventListener('visibilitychange', onVis);
          window.addEventListener('pagehide', stopAll);
          return () => {
            document.removeEventListener('visibilitychange', onVis);
            window.removeEventListener('pagehide', stopAll);
          };
        })();
        if (typeof cleanup === "function") onCleanup(cleanup);
      }, {
        immediate: true,
        flush: "post"
      });
    });

    // Derived display values. Cents feedback is measured against the nearest guide
    // line, so it works the same in single mode and in melody mode.
    const detMidiExact = computed(() => detectedNote.value && !isTooQuiet.value && detectedFreq.value ? freqToMidi(detectedFreq.value) : null);
    const nearestTarget = computed(() => detMidiExact.value !== null && targetNotes.value.length ? targetNotes.value.reduce((best, t) => Math.abs(t.midi - detMidiExact.value) < Math.abs(best.midi - detMidiExact.value) ? t : best) : null);
    const targetCentsOff = computed(() => nearestTarget.value ? (detMidiExact.value - freqToMidi(nearestTarget.value.freq)) * 100 : null);
    const activeCents = computed(() => targetCentsOff.value ?? detectedNote.value?.cents ?? 0);
    const isPerfect = computed(() => !isTooQuiet.value && detectedNote.value && Math.abs(activeCents.value) < PERFECT_CENTS);
    return () => <div class="h-screen supports-[height:100dvh]:h-dvh bg-[#f5eceb] flex flex-col items-center font-sans overflow-hidden">
      <div class="w-full max-w-md sm:max-w-xl lg:max-w-3xl xl:max-w-4xl flex flex-col h-full sm:h-[calc(100vh-2rem)] sm:supports-[height:100dvh]:h-[calc(100dvh-2rem)] sm:my-4 sm:rounded-[2.5rem] border-0 sm:border border-[#e8d3d1] bg-white/70 shadow-2xl shadow-rose-200/50 backdrop-blur-xl overflow-hidden">

        {/* Compact header strip */}
        <div class="flex items-center justify-between gap-2 px-4 sm:px-5 pt-3 pb-2 shrink-0">
          <div class="flex min-w-0 items-center gap-2.5">
            <span class="text-[10px] font-black uppercase tracking-[0.2em] text-[#8a7a78] shrink-0">VOCAL TUNER</span>
            <span class={`h-1.5 w-1.5 rounded-full shrink-0 transition-all ${inputLevel.value > 0.08 ? 'bg-[#8d9e8c] shadow-[0_0_0_3px_rgba(141,158,140,0.22)]' : 'bg-[#d8c9c7]'}`} />
            {/* mode: 單音 (radio) / 旋律 (multi) */}
            <div class="flex shrink-0 overflow-hidden rounded-full border border-[#eadad8]">
              {[['single', '單音'], ['multi', '旋律']].map(([m, label]) => <button key={m} onClick={() => changeMode(m)} class={`px-2 py-0.5 text-[9px] font-black tracking-wide transition-colors ${mode.value === m ? 'bg-[#b09e9c] text-white' : 'text-[#b09e9c] hover:bg-[#faf4f3]'}`}>

                  {label}
                </button>)}
            </div>
          </div>
          <div class="flex items-center gap-2 sm:gap-3 shrink-0">
            {targetNotes.value.length > 0 && <span class="hidden sm:inline text-[9px] font-black text-[#8d9e8c] uppercase whitespace-nowrap">▶ {mode.value === 'single' ? `${targetNotes.value[0].name}${targetNotes.value[0].octave}` : `${targetNotes.value.length} 音`}</span>}
            {/* Octave only shifts the computer-keyboard shortcuts; no keyboard on phones. */}
            <div class="hidden sm:flex items-center gap-1">
              <button onClick={() => keyOctave.value = (o => Math.max(2, o - 1))(keyOctave.value)} class="w-5 h-5 rounded-full border border-[#eadad8] text-[#b09e9c] text-xs flex items-center justify-center hover:bg-[#faf4f3]">‹</button>
              <span class="text-[9px] font-black text-[#b09e9c] w-8 text-center">Oct {keyOctave.value}</span>
              <button onClick={() => keyOctave.value = (o => Math.min(5, o + 1))(keyOctave.value)} class="w-5 h-5 rounded-full border border-[#eadad8] text-[#b09e9c] text-xs flex items-center justify-center hover:bg-[#faf4f3]">›</button>
            </div>
            {/* START/STOP lives up here: iOS Safari's floating bottom bar covers the page's bottom edge. */}
            <button onClick={isListening.value ? stopAll : startMic} class={`flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-[10px] font-black tracking-[0.2em] transition-all ${isListening.value ? 'bg-[#b09e9c] text-white shadow-inner' : 'border border-[#e8d3d1] bg-white text-[#8a7a78] shadow-sm hover:bg-[#fcf7f6]'}`}>

              {isListening.value ? <MicOff size={12} /> : <Mic size={12} />}
              {isListening.value ? 'STOP' : 'START'}
            </button>
          </div>
        </div>

        {/* Piano Roll Canvas — fills all remaining space */}
        <div class="relative flex-1 min-h-0 cursor-grab active:cursor-grabbing" onPointerdown={e => {
          dragRef.value = {
            startY: e.clientY,
            startCenter: viewCenterRef.value,
            moved: false
          };
          e.currentTarget.setPointerCapture(e.pointerId);
        }} onPointermove={e => {
          const drag = dragRef.value;
          if (!drag) return;
          const deltaY = e.clientY - drag.startY;
          if (Math.abs(deltaY) > 6) drag.moved = true;
          if (drag.moved) {
            const rect = canvasRef.value?.getBoundingClientRect();
            if (!rect) return;
            viewCenterRef.value = drag.startCenter + deltaY / rect.height * rollSemitonesRef.value;
            redrawCanvas();
          }
        }} onPointerup={e => {
          const drag = dragRef.value;
          dragRef.value = null;
          if (drag && !drag.moved) handleCanvasPointer(e.clientX, e.clientY);
        }} onPointercancel={() => {
          dragRef.value = null;
        }}>

          <canvas ref={canvasRef} class="w-full h-full block" />

          {readout.value && debugLine.value && <div class="absolute inset-x-[46px] bottom-12 font-mono text-[10px] text-[#8a7a78] pointer-events-none">{debugLine.value}</div>}

          {error.value && <div class="absolute inset-x-[46px] top-12 text-[10px] font-bold text-rose-400 pointer-events-none">{error.value}</div>}

          {/* Note overlay — top-right corner of canvas */}
          <div class="absolute top-2 right-3 text-right pointer-events-none select-none">
            <div class={`text-5xl font-black leading-none transition-all ${isTooQuiet.value ? 'text-[#e8d3d1]/60' : isPerfect.value ? 'text-[#8d9e8c]' : 'text-[#b09e9c]'}`}>
              {isTooQuiet.value || !detectedNote.value ? '--' : `${detectedNote.value.name}${detectedNote.value.octave}`}
            </div>
            <div class="mt-0.5 text-[10px] font-bold text-[#b09e9c]/70">
              {!isTooQuiet.value && detectedFreq.value ? `${detectedFreq.value.toFixed(1)} Hz` : ''}
            </div>
            {!isTooQuiet.value && <div class={`text-xs font-black mt-0.5 ${isPerfect.value ? 'text-[#8d9e8c]' : Math.abs(activeCents.value) > 50 ? 'text-rose-400' : 'text-[#b08060]'}`}>
                {isPerfect.value ? 'PERFECT ✓' : `${activeCents.value > 0 ? '+' : ''}${activeCents.value.toFixed(1)} ¢`}
              </div>}
          </div>

          {/* Clear-all: a quiet circle, shown only while guide lines exist; top-left, clear of the bottom bar. */}
          {targetNotes.value.length > 0 && <button onClick={clearTargets} onPointerdown={e => e.stopPropagation()} title="清空引導線" aria-label="清空引導線" class="absolute top-2 left-[46px] flex h-8 w-8 items-center justify-center rounded-full border border-[#e8d3d1] bg-white/70 text-[#b09e9c] shadow-sm backdrop-blur-md transition-colors hover:bg-white hover:text-[#8a7a78]">

              <X size={14} strokeWidth={2.5} />
            </button>}

          {/* Diagnostic switches: mic request and readout. */}
          <div onPointerdown={e => e.stopPropagation()} class="absolute bottom-2 left-[46px] flex items-center gap-2">

            <div class="flex overflow-hidden rounded-full border border-[#e8d3d1] bg-white/70 backdrop-blur-md">
              {[[false, '原始收音'], [true, '預設收音']].map(([plain, label]) => <button key={label} onClick={() => changeMicPlain(plain)} class={`px-2.5 py-1 text-[10px] font-black whitespace-nowrap transition-colors ${micPlain.value === plain ? 'bg-[#b09e9c] text-white' : 'text-[#b09e9c] hover:bg-[#faf4f3]'}`}>

                  {label}
                </button>)}
            </div>
            <button onClick={toggleReadout} class={`rounded-full border border-[#e8d3d1] px-2.5 py-1 text-[10px] font-black whitespace-nowrap transition-colors ${readout.value ? 'bg-[#b09e9c] text-white' : 'bg-white/70 text-[#b09e9c] backdrop-blur-md hover:bg-[#faf4f3]'}`}>

              讀數
            </button>
          </div>
        </div>

      </div>
    </div>;
  }
});
