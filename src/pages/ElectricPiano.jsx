import { defineComponent, shallowRef, computed, watch, onMounted } from "vue";
import { ChevronLeft, ChevronRight } from "lucide-vue-next";

// ─── CONFIG ────────────────────────────────────────────────────────────────────

const CHROMATIC = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const WHITE_NOTES = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
const IS_BLACK = new Set(['C#', 'D#', 'F#', 'G#', 'A#']);
// Black key center position (in white-key-width units from start of octave)
// C center = 0.5*wkw, D center = 1.5*wkw → C# midpoint at 1.0*wkw, etc.
const BLACK_POS = {
  'C#': 1.0,
  'D#': 2.0,
  'F#': 4.0,
  'G#': 5.0,
  'A#': 6.0
};
const MIN_START_OCT = 1;
const MAX_START_OCT = 6;

// QWERTY layout (key → note name offset from startOct)
const QWERTY_LAYOUT = [['a', 'C', 0], ['w', 'C#', 0], ['s', 'D', 0], ['e', 'D#', 0], ['d', 'E', 0], ['f', 'F', 0], ['t', 'F#', 0], ['g', 'G', 0], ['y', 'G#', 0], ['h', 'A', 0], ['u', 'A#', 0], ['j', 'B', 0], ['k', 'C', 1], ['o', 'C#', 1], ['l', 'D', 1], ['p', 'D#', 1]];
const TIMBRES = {
  GRAND: {
    name: '鋼琴',
    sub: 'Grand Piano'
  },
  RHODES: {
    name: '電鋼琴',
    sub: 'Rhodes EP'
  },
  ORGAN: {
    name: '風琴',
    sub: 'Hammond'
  },
  STRINGS: {
    name: '弦樂',
    sub: 'Strings'
  },
  MARIMBA: {
    name: '木琴',
    sub: 'Marimba'
  },
  VIBRAPHONE: {
    name: '鐵琴',
    sub: 'Vibraphone'
  }
};

// ─── UTILITIES ─────────────────────────────────────────────────────────────────

function noteFreq(note, oct) {
  return 440 * Math.pow(2, ((oct + 1) * 12 + CHROMATIC.indexOf(note) - 69) / 12);
}
function parseId(id) {
  // e.g. "C#4" → ['C#', 4]   "D3" → ['D', 3]
  return [id.slice(0, -1), parseInt(id.slice(-1))];
}
function buildKeys(startOct, numOct) {
  const whites = [],
    blacks = [];
  let wi = 0;
  for (let o = startOct; o < startOct + numOct; o++) {
    const base = wi;
    for (const note of WHITE_NOTES) {
      whites.push({
        note,
        oct: o,
        id: `${note}${o}`,
        wi: wi++
      });
    }
    for (const [note, pos] of Object.entries(BLACK_POS)) {
      blacks.push({
        note,
        oct: o,
        id: `${note}${o}`,
        pos: base + pos
      });
    }
  }
  const endOct = startOct + numOct;
  whites.push({
    note: 'C',
    oct: endOct,
    id: `C${endOct}`,
    wi: wi++
  });
  return {
    whites,
    blacks,
    totalWhite: wi
  };
}

// ─── SYNTHESIS ─────────────────────────────────────────────────────────────────

function createGrand(ctx, freq, dest) {
  const now = ctx.currentTime;
  const decay = Math.max(0.5, Math.min(3.5, 100 / freq)); // lower = longer
  const master = ctx.createGain();
  master.gain.setValueAtTime(0.22, now);
  master.connect(dest);

  // Harmonic partials [ratio, amplitude, decayTime]
  for (const [r, amp, dur] of [[1, 1.00, 3.0 * decay], [2, 0.55, 2.0 * decay], [3, 0.22, 1.2 * decay], [4, 0.10, 0.7 * decay], [5.1, 0.04, 0.4 * decay]]) {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq * r, now);
    g.gain.setValueAtTime(amp, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(g);
    g.connect(master);
    osc.start(now);
    osc.stop(now + dur + 0.05);
  }
  return {
    stop() {
      const t = ctx.currentTime;
      master.gain.cancelScheduledValues(t);
      master.gain.setTargetAtTime(0.0001, t, 0.18);
    }
  };
}
function createRhodes(ctx, freq, dest) {
  const now = ctx.currentTime;
  const carrier = ctx.createOscillator();
  const modulator = ctx.createOscillator();
  const modGain = ctx.createGain();
  const envGain = ctx.createGain();
  const tremoloGain = ctx.createGain();
  const lfo = ctx.createOscillator();
  const lfoDepth = ctx.createGain();
  carrier.type = 'sine';
  carrier.frequency.setValueAtTime(freq, now);
  modulator.type = 'sine';
  modulator.frequency.setValueAtTime(freq, now); // 1:1 FM ratio

  // FM index: bright attack → warm sustain
  modGain.gain.setValueAtTime(freq * 5, now);
  modGain.gain.exponentialRampToValueAtTime(freq * 0.6, now + 0.4);
  modGain.gain.exponentialRampToValueAtTime(freq * 0.08, now + 4.0);

  // Amplitude envelope
  envGain.gain.setValueAtTime(0.0001, now);
  envGain.gain.exponentialRampToValueAtTime(0.30, now + 0.01);
  envGain.gain.exponentialRampToValueAtTime(0.18, now + 0.4);
  envGain.gain.exponentialRampToValueAtTime(0.0001, now + 5.0);

  // Tremolo: LFO adds to tremoloGain.gain (base 1.0)
  tremoloGain.gain.setValueAtTime(1.0, now);
  lfo.type = 'sine';
  lfo.frequency.setValueAtTime(5.2, now);
  lfoDepth.gain.setValueAtTime(0.06, now);
  lfo.connect(lfoDepth);
  lfoDepth.connect(tremoloGain.gain);
  modulator.connect(modGain);
  modGain.connect(carrier.frequency);
  carrier.connect(envGain);
  envGain.connect(tremoloGain);
  tremoloGain.connect(dest);
  const life = now + 5.5;
  carrier.start(now);
  carrier.stop(life);
  modulator.start(now);
  modulator.stop(life);
  lfo.start(now);
  lfo.stop(life);
  return {
    stop() {
      const t = ctx.currentTime;
      envGain.gain.cancelScheduledValues(t);
      envGain.gain.setTargetAtTime(0.0001, t, 0.28);
    }
  };
}
function createOrgan(ctx, freq, dest) {
  const now = ctx.currentTime;
  const master = ctx.createGain();
  master.gain.setValueAtTime(0.0001, now);
  master.gain.exponentialRampToValueAtTime(0.10, now + 0.007); // lower overall level
  master.connect(dest);

  // Removed suboctave (0.5x) — it adds low-frequency mud with chords
  // Reduced amplitudes to keep chords cleaner
  const drawbars = [[1, 0.7], [2, 0.6], [3, 0.25], [4, 0.20], [5, 0.05]];
  const oscs = [];
  for (const [r, amp] of drawbars) {
    const f = freq * r;
    if (f > 20000) continue;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(f, now);
    g.gain.setValueAtTime(amp, now);
    osc.connect(g);
    g.connect(master);
    osc.start(now);
    oscs.push(osc);
  }
  return {
    stop() {
      const t = ctx.currentTime;
      master.gain.cancelScheduledValues(t);
      master.gain.setTargetAtTime(0.0001, t, 0.018);
      setTimeout(() => {
        for (const o of oscs) try {
          o.stop();
        } catch {}
      }, 200);
    }
  };
}
function createStrings(ctx, freq, dest) {
  const now = ctx.currentTime;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(200, now);
  filter.frequency.exponentialRampToValueAtTime(Math.min(freq * 7, 7000), now + 0.35);
  filter.frequency.setTargetAtTime(freq * 2.5, now + 0.5, 1.0);
  filter.Q.setValueAtTime(0.7, now);
  filter.connect(dest);
  const envGain = ctx.createGain();
  envGain.gain.setValueAtTime(0.0001, now);
  envGain.gain.exponentialRampToValueAtTime(0.22, now + 0.35);
  envGain.connect(filter);
  const oscs = [];
  for (const det of [-7, 0, 7]) {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, now);
    osc.detune.setValueAtTime(det, now);
    g.gain.setValueAtTime(0.35, now);
    osc.connect(g);
    g.connect(envGain);
    osc.start(now);
    oscs.push(osc);
  }
  return {
    stop() {
      const t = ctx.currentTime;
      envGain.gain.cancelScheduledValues(t);
      envGain.gain.setTargetAtTime(0.0001, t, 0.35);
      setTimeout(() => {
        for (const o of oscs) try {
          o.stop();
        } catch {}
      }, 1500);
    }
  };
}
function createMarimba(ctx, freq, dest) {
  const now = ctx.currentTime;
  const decayScale = Math.max(0.4, Math.min(1.0, 80 / freq));
  const master = ctx.createGain();
  master.gain.setValueAtTime(0.30, now);
  master.connect(dest);
  for (const [r, amp, dur] of [[1, 1.00, 0.9 * decayScale], [4, 0.35, 0.45 * decayScale], [10, 0.15, 0.22 * decayScale]]) {
    if (freq * r > 18000) continue;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq * r, now);
    g.gain.setValueAtTime(amp, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(g);
    g.connect(master);
    osc.start(now);
    osc.stop(now + dur + 0.04);
  }
  return {
    stop() {}
  }; // natural decay
}
function createVibraphone(ctx, freq, dest) {
  const now = ctx.currentTime;
  const envGain = ctx.createGain();
  const tremoloGain = ctx.createGain();
  const lfo = ctx.createOscillator();
  const lfoDepth = ctx.createGain();

  // Decay envelope on output
  envGain.gain.setValueAtTime(0.0001, now);
  envGain.gain.exponentialRampToValueAtTime(0.26, now + 0.012);
  envGain.gain.exponentialRampToValueAtTime(0.0001, now + 3.0);

  // Tremolo: LFO → lfoDepth → tremoloGain.gain (base 1.0)
  tremoloGain.gain.setValueAtTime(1.0, now);
  lfo.type = 'sine';
  lfo.frequency.setValueAtTime(5.5, now);
  lfoDepth.gain.setValueAtTime(0.07, now);
  lfo.connect(lfoDepth);
  lfoDepth.connect(tremoloGain.gain);

  // Signal chain: partials → envGain → tremoloGain → dest
  envGain.connect(tremoloGain);
  tremoloGain.connect(dest);
  const life = now + 3.5;
  lfo.start(now);
  lfo.stop(life);
  for (const [r, amp] of [[1, 1.0], [3.98, 0.4]]) {
    if (freq * r > 18000) continue;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq * r, now);
    g.gain.setValueAtTime(amp, now);
    osc.connect(g);
    g.connect(envGain);
    osc.start(now);
    osc.stop(life);
  }
  return {
    stop() {
      const t = ctx.currentTime;
      envGain.gain.cancelScheduledValues(t);
      envGain.gain.setTargetAtTime(0.0001, t, 0.28);
    }
  };
}
const SYNTHS = {
  GRAND: createGrand,
  RHODES: createRhodes,
  ORGAN: createOrgan,
  STRINGS: createStrings,
  MARIMBA: createMarimba,
  VIBRAPHONE: createVibraphone
};

// ─── MAIN COMPONENT ────────────────────────────────────────────────────────────

// Solfège numbers for white notes (sharps omitted — shown on black keys indirectly)
const SOLFEGE = {
  C: '1',
  D: '2',
  E: '3',
  F: '4',
  G: '5',
  A: '6',
  B: '7'
};
const SOLFEGE_BLACK = {
  'C#': '1♯',
  'D#': '2♯',
  'F#': '4♯',
  'G#': '5♯',
  'A#': '6♯'
};
export default defineComponent({
  name: "ElectricPiano",
  setup() {
    const timbre = shallowRef('GRAND');
    const kbOct = shallowRef(4);
    const labelMode = shallowRef('name');
    const activeIds = shallowRef(new Set());
    const containerSize = shallowRef({
      w: 0,
      h: 0
    });
    const isPortrait = shallowRef((() => typeof window !== 'undefined' && window.innerHeight > window.innerWidth)());
    const _derived1 = computed(() => containerSize.value);
    const cw = computed(() => _derived1.value.w);
    const ch = computed(() => _derived1.value.h);
    const numOct = computed(() => isPortrait.value ? 2 : Math.max(2, Math.min(5, Math.floor((cw.value || 800) / 280))));
    const displayStartOct = computed(() => Math.max(MIN_START_OCT, Math.min(MAX_START_OCT - numOct.value + 1, kbOct.value - Math.floor(numOct.value / 2))));
    const keyMap = computed(() => {
      const map = {};
      for (const [key, note, octOffset] of QWERTY_LAYOUT) {
        map[key] = `${note}${kbOct.value + octOffset}`;
      }
      return map;
    });
    const kbZone = computed(() => new Set(Object.values(keyMap.value)));
    const audioCtxRef = shallowRef(null);
    const masterGainRef = shallowRef(null);
    const voicesRef = shallowRef(new Map());
    const timbreRef = shallowRef('GRAND');
    const mouseDownRef = shallowRef(false);
    const containerRef = shallowRef(null);
    onMounted(() => {
      watch(() => [timbre.value], (_next, _previous, onCleanup) => {
        const cleanup = (() => {
          timbreRef.value = timbre.value;
        })();
        if (typeof cleanup === "function") onCleanup(cleanup);
      }, {
        immediate: true,
        flush: "post"
      });
    });
    onMounted(() => {
      watch(() => [], (_next, _previous, onCleanup) => {
        const cleanup = (() => {
          document.title = 'Klavier';
          return () => {
            document.title = 'Phenom Canvas Lab';
          };
        })();
        if (typeof cleanup === "function") onCleanup(cleanup);
      }, {
        immediate: true,
        flush: "post"
      });
    });

    // Orientation detection
    onMounted(() => {
      watch(() => [], (_next, _previous, onCleanup) => {
        const cleanup = (() => {
          const update = () => isPortrait.value = window.innerHeight > window.innerWidth;
          window.addEventListener('resize', update);
          return () => window.removeEventListener('resize', update);
        })();
        if (typeof cleanup === "function") onCleanup(cleanup);
      }, {
        immediate: true,
        flush: "post"
      });
    });

    // Measure keyboard container (both dimensions)
    onMounted(() => {
      watch(() => [], (_next, _previous, onCleanup) => {
        const cleanup = (() => {
          const update = () => {
            if (containerRef.value) {
              containerSize.value = {
                w: containerRef.value.clientWidth,
                h: containerRef.value.clientHeight
              };
            }
          };
          update();
          const obs = new ResizeObserver(update);
          if (containerRef.value) obs.observe(containerRef.value);
          return () => obs.disconnect();
        })();
        if (typeof cleanup === "function") onCleanup(cleanup);
      }, {
        immediate: true,
        flush: "post"
      });
    });
    const _derived2 = computed(() => buildKeys(displayStartOct.value, numOct.value));
    const whites = computed(() => _derived2.value.whites);
    const blacks = computed(() => _derived2.value.blacks);
    const totalWhite = computed(() => _derived2.value.totalWhite);
    const wkw = computed(() => cw.value > 0 ? Math.floor(cw.value / totalWhite.value) : 44);
    const bkw = computed(() => Math.max(14, Math.round(wkw.value * 0.58)));
    const wkh_v = computed(() => Math.max(28, ch.value > 0 ? Math.floor(ch.value / totalWhite.value) : 36));
    const bkh_v = computed(() => Math.round(wkh_v.value * 0.60));
    const bkw_v = computed(() => Math.round(cw.value * 0.48));
    const getCtx = async () => {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return null;
      if (!audioCtxRef.value) {
        const ac = new Ctx({
          latencyHint: 'interactive'
        });
        audioCtxRef.value = ac;
        // Compressor prevents clipping and muddiness when many notes play together
        const comp = ac.createDynamicsCompressor();
        comp.threshold.value = -12;
        comp.knee.value = 8;
        comp.ratio.value = 5;
        comp.attack.value = 0.004;
        comp.release.value = 0.22;
        comp.connect(ac.destination);
        masterGainRef.value = ac.createGain();
        masterGainRef.value.gain.value = 1.6;
        masterGainRef.value.connect(comp);
      }
      if (audioCtxRef.value.state === 'suspended') await audioCtxRef.value.resume();
      return audioCtxRef.value;
    };
    const sustain = shallowRef(false);
    const sustainRef = shallowRef(false);
    const sustainedRef = shallowRef(new Map());
    const updateActiveIds = () => {
      activeIds.value = new Set([...[...voicesRef.value.values()].map(v => v.noteId), ...sustainedRef.value.keys()]);
    };
    const activateSustain = () => {
      sustainRef.value = true;
      sustain.value = true;
    };
    const releaseSustain = () => {
      sustainRef.value = false;
      sustain.value = false;
      for (const stop of sustainedRef.value.values()) stop();
      sustainedRef.value.clear();
      updateActiveIds();
    };
    const toggleSustain = () => {
      if (sustainRef.value) releaseSustain();else activateSustain();
    };
    const pressKey = async (noteId, pointerId) => {
      const existing = voicesRef.value.get(pointerId);
      if (existing?.noteId === noteId) return; // already playing this note on this pointer
      if (existing) {
        existing.stop();
        voicesRef.value.delete(pointerId);
      }
      const ctx = await getCtx();
      if (!ctx) return;
      const [note, oct] = parseId(noteId);
      const freq = noteFreq(note, oct);
      const sound = SYNTHS[timbreRef.value](ctx, freq, masterGainRef.value);
      voicesRef.value.set(pointerId, {
        noteId,
        stop: sound.stop
      });
      activeIds.value = new Set([...voicesRef.value.values()].map(v => v.noteId));
    };
    const releaseKey = pointerId => {
      const voice = voicesRef.value.get(pointerId);
      if (!voice) return;
      voicesRef.value.delete(pointerId);
      if (sustainRef.value) {
        // Hand off to sustain buffer; stop any previous sustained instance of same note
        const prev = sustainedRef.value.get(voice.noteId);
        if (prev) prev();
        sustainedRef.value.set(voice.noteId, voice.stop);
      } else {
        voice.stop();
      }
      updateActiveIds();
    };
    const releaseAll = () => {
      for (const v of voicesRef.value.values()) v.stop();
      voicesRef.value.clear();
      for (const stop of sustainedRef.value.values()) stop();
      sustainedRef.value.clear();
      sustainRef.value = false;
      sustain.value = false;
      activeIds.value = new Set();
    };
    const onMouseDown = (noteId, e) => {
      e.preventDefault();
      mouseDownRef.value = true;
      pressKey(noteId, 'mouse');
    };
    const onMouseEnter = noteId => {
      if (mouseDownRef.value) pressKey(noteId, 'mouse');
    };
    const onMouseUp = () => {
      mouseDownRef.value = false;
      releaseKey('mouse');
    };
    const idAtPoint = (x, y) => {
      let el = document.elementFromPoint(x, y);
      while (el) {
        if (el.dataset?.noteid) return el.dataset.noteid;
        el = el.parentElement;
      }
      return null;
    };
    const onTouchStart = e => {
      e.preventDefault();
      for (const t of e.changedTouches) {
        const id = idAtPoint(t.clientX, t.clientY);
        if (id) pressKey(id, t.identifier);
      }
    };
    const onTouchMove = e => {
      e.preventDefault();
      for (const t of e.changedTouches) {
        const id = idAtPoint(t.clientX, t.clientY);
        if (id) pressKey(id, t.identifier);else releaseKey(t.identifier);
      }
    };
    const onTouchEnd = e => {
      for (const t of e.changedTouches) releaseKey(t.identifier);
    };

    // ── Keyboard shortcuts ─────────────────────────────────────────────────────

    onMounted(() => {
      watch(() => [keyMap.value, pressKey, releaseKey, onMouseUp, releaseAll, activateSustain, releaseSustain], (_next, _previous, onCleanup) => {
        const cleanup = (() => {
          const held = new Set();
          const down = e => {
            if (e.key === ' ') {
              e.preventDefault();
              activateSustain();
              return;
            }
            if (e.key === 'z' || e.key === 'Z') {
              releaseAll();
              kbOct.value = (o => Math.max(MIN_START_OCT, o - 1))(kbOct.value);
              held.clear();
              return;
            }
            if (e.key === 'x' || e.key === 'X') {
              releaseAll();
              kbOct.value = (o => Math.min(MAX_START_OCT, o + 1))(kbOct.value);
              held.clear();
              return;
            }
            if (e.repeat || held.has(e.key)) return;
            const id = keyMap.value[e.key.toLowerCase()];
            if (!id) return;
            held.add(e.key);
            pressKey(id, `kb:${e.key}`);
          };
          const up = e => {
            if (e.key === ' ') {
              releaseSustain();
              return;
            }
            held.delete(e.key);
            const id = keyMap.value[e.key.toLowerCase()];
            if (id) releaseKey(`kb:${e.key}`);
          };
          window.addEventListener('keydown', down);
          window.addEventListener('keyup', up);
          window.addEventListener('mouseup', onMouseUp);
          window.addEventListener('blur', releaseAll);
          return () => {
            window.removeEventListener('keydown', down);
            window.removeEventListener('keyup', up);
            window.removeEventListener('mouseup', onMouseUp);
            window.removeEventListener('blur', releaseAll);
          };
        })();
        if (typeof cleanup === "function") onCleanup(cleanup);
      }, {
        immediate: true,
        flush: "post"
      });
    });

    // Cleanup on unmount
    onMounted(() => {
      watch(() => [releaseAll], (_next, _previous, onCleanup) => {
        const cleanup = (() => {
          return () => {
            releaseAll();
            audioCtxRef.value?.close().catch(() => {});
          };
        })();
        if (typeof cleanup === "function") onCleanup(cleanup);
      }, {
        immediate: true,
        flush: "post"
      });
    });

    // ── Derived display ────────────────────────────────────────────────────────
    const activeList = computed(() => [...activeIds.value].sort());
    const octLabel = computed(() => `C${kbOct.value} – B${kbOct.value + 1}`);
    const keyH = computed(() => Math.max(140, ch.value - 12));
    const LABEL_MODES = computed(() => ['name', 'solfege', 'none']);
    const LABEL_MODE_NAMES = computed(() => ({
      name: '音名',
      solfege: '簡譜',
      none: '隱藏'
    }));
    const cycleLabel = () => {
      labelMode.value = (m => LABEL_MODES.value[(LABEL_MODES.value.indexOf(m) + 1) % LABEL_MODES.value.length])(labelMode.value);
    };
    const getNoteLabel = note => {
      if (labelMode.value === 'none') return null;
      const isBlack = IS_BLACK.has(note);
      if (labelMode.value === 'name') return isBlack ? note : note;
      if (labelMode.value === 'solfege') return isBlack ? SOLFEGE_BLACK[note] : SOLFEGE[note];
      return null;
    };

    // ── Render ────────────────────────────────────────────────────────────────

    return () => <div class="h-screen bg-[#f5eceb] flex flex-col font-sans overflow-hidden" style={{
      userSelect: 'none',
      WebkitUserSelect: 'none'
    }}>

      {/* ── Header ── */}
      <div class="flex-none px-4 pt-5 pb-2">
        <div class="flex items-center justify-between max-w-2xl mx-auto">
          <div>
            <p class="text-[9px] font-black uppercase tracking-[0.35em] text-[#b09e9c]">
              Phenom&nbsp;·&nbsp;Keys
            </p>
            <h1 class="text-2xl sm:text-3xl font-black text-[#6b5b58] tracking-tight leading-tight">
              Klavier
            </h1>
          </div>

          {/* Sustain + active notes */}
          <div class="flex items-center gap-2">
            {activeList.value.length > 0 && <div class="flex gap-1.5 flex-wrap justify-end max-w-[160px]">
                {activeList.value.slice(0, 5).map(id => <span key={id} class="px-2 py-0.5 rounded-full bg-white/80 border border-[#e8d3d1] text-[10px] font-black text-[#8a7a78]">
                    {id}
                  </span>)}
              </div>}
            <button onClick={toggleSustain} class={`rounded-xl border px-3 py-2 text-[10px] font-black tracking-wider transition-all active:scale-95 ${sustain.value ? 'bg-[#d8e2dc] border-[#b8ccb4] text-[#6d8b74]' : 'bg-white/70 border-[#e8d3d1] text-[#b09e9c] hover:bg-white'}`} aria-label="延音踏板">

              {sustain.value ? '延音 ●' : '延音'}
            </button>
          </div>
        </div>
      </div>

      {/* ── Timbre selector ── */}
      <div class="flex-none px-4 pb-2">
        <div class="flex gap-1.5 flex-wrap justify-center">
          {Object.entries(TIMBRES).map(([key, {
            name,
            sub
          }]) => <button key={key} onClick={() => {
            releaseAll();
            timbre.value = key;
          }} class={`flex flex-col items-center px-3 py-1.5 rounded-2xl border transition-all active:scale-95 ${timbre.value === key ? 'bg-[#e8d3d1] border-[#d4bcb9] text-[#8a7a78]' : 'bg-white/70 border-[#e8d3d1] text-[#b09e9c] hover:bg-white'}`}>

              <span class="text-[10px] sm:text-[11px] font-black leading-tight">{name}</span>
              <span class="text-[8px] font-medium opacity-60 leading-tight">{sub}</span>
            </button>)}
        </div>
      </div>

      {/* ── Octave nav + label toggle ── */}
      <div class="flex-none flex items-center justify-between px-4 pb-2 gap-2">
        <button onClick={() => {
          releaseAll();
          kbOct.value = (o => Math.max(MIN_START_OCT, o - 1))(kbOct.value);
        }} disabled={kbOct.value <= MIN_START_OCT} class="flex items-center gap-1 rounded-xl border border-[#e8d3d1] bg-white/70 px-3 py-1.5 text-[#8a7a78] transition-all active:scale-95 disabled:opacity-30 hover:bg-white">

          <ChevronLeft size={13} />
          <span class="text-[9px] font-black uppercase tracking-wider">低</span>
        </button>

        <div class="flex items-center gap-2">
          <span class="text-[9px] font-black tracking-[0.2em] text-[#b09e9c]">{octLabel.value}</span>
          <button onClick={cycleLabel} class="rounded-lg border border-[#e8d3d1] bg-white/70 px-2.5 py-1 text-[9px] font-black text-[#b09e9c] hover:bg-white transition-all active:scale-95">

            {LABEL_MODE_NAMES.value[labelMode.value]}
          </button>
        </div>

        <button onClick={() => {
          releaseAll();
          kbOct.value = (o => Math.min(MAX_START_OCT, o + 1))(kbOct.value);
        }} disabled={kbOct.value >= MAX_START_OCT} class="flex items-center gap-1 rounded-xl border border-[#e8d3d1] bg-white/70 px-3 py-1.5 text-[#8a7a78] transition-all active:scale-95 disabled:opacity-30 hover:bg-white">

          <span class="text-[9px] font-black uppercase tracking-wider">高</span>
          <ChevronRight size={13} />
        </button>
      </div>

      {/* ── Keyboard ── */}
      <div ref={containerRef} class="flex-1 min-h-0 relative mx-3 mb-3 rounded-2xl overflow-hidden border border-[#e8d3d1] bg-[#f0e8e6]" style={{
        touchAction: 'none',
        boxShadow: 'inset 0 2px 12px rgba(180,140,130,0.15)'
      }} onTouchstart={onTouchStart} onTouchmove={onTouchMove} onTouchend={onTouchEnd} onTouchcancel={onTouchEnd}>

        <div class="absolute inset-0">
          {isPortrait.value ? <>
              {/* Vertical layout: white keys are full-width horizontal bars */}
              {whites.value.map(({
              note,
              oct,
              id,
              wi
            }) => {
              const isActive = activeIds.value.has(id);
              const top = (totalWhite.value - 1 - wi) * wkh_v.value + 1;
              const kbKey = Object.entries(keyMap.value).find(([, v]) => v === id)?.[0];
              return <div key={id} data-noteid={id} onMousedown={e => onMouseDown(id, e)} onMouseenter={() => onMouseEnter(id)} class={`absolute left-0 cursor-pointer border-b transition-colors duration-75 ${isActive ? 'bg-[#f5e8e5] border-[#d4bcb9]' : 'bg-white border-[#e8d3d1] hover:bg-[#fdfafa]'}`} style={{
                top: (dimension => typeof dimension === "number" ? dimension + "px" : dimension)(top),
                width: (dimension => typeof dimension === "number" ? dimension + "px" : dimension)(cw.value),
                height: (dimension => typeof dimension === "number" ? dimension + "px" : dimension)(wkh_v.value - 1),
                zIndex: 1
              }}>

                    {note === 'C' && <span class="absolute left-3 top-1/2 -translate-y-1/2 text-[9px] font-black text-[#c5b4b2] pointer-events-none" data-noteid={id}>
                        C{oct}
                      </span>}
                    {kbKey && <span class="absolute left-10 top-1/2 -translate-y-1/2 text-[8px] font-bold text-[#ddd0ce] pointer-events-none" data-noteid={id}>
                        {kbKey.toUpperCase()}
                      </span>}
                  </div>;
            })}
              {/* Black keys: right-aligned shorter bars */}
              {blacks.value.map(({
              id,
              pos
            }) => {
              const isActive = activeIds.value.has(id);
              const top = (totalWhite.value - 1 - pos) * wkh_v.value - bkh_v.value / 2 + 1;
              return <div key={id} data-noteid={id} onMousedown={e => onMouseDown(id, e)} onMouseenter={() => onMouseEnter(id)} class="absolute right-0 cursor-pointer rounded-l-md transition-colors duration-75" style={{
                top: (dimension => typeof dimension === "number" ? dimension + "px" : dimension)(top),
                width: (dimension => typeof dimension === "number" ? dimension + "px" : dimension)(bkw_v.value),
                height: (dimension => typeof dimension === "number" ? dimension + "px" : dimension)(bkh_v.value),
                zIndex: 2,
                background: isActive ? 'linear-gradient(to left, #7a6560, #5c4a47)' : 'linear-gradient(to left, #4a3835, #2e201e)',
                boxShadow: isActive ? 'inset -2px 0 6px rgba(0,0,0,0.5)' : '-4px 0 10px rgba(0,0,0,0.4), inset 0 1px 0 rgba(255,255,255,0.08)'
              }} />;
            })}
            </> : <>
              {/* Horizontal layout: standard piano keyboard */}
              {whites.value.map(({
              note,
              oct,
              id,
              wi
            }) => {
              const isActive = activeIds.value.has(id);
              const inZone = kbZone.value.has(id);
              const kbKey = inZone ? Object.entries(keyMap.value).find(([, v]) => v === id)?.[0] : null;
              const noteLabel = getNoteLabel(note, id);
              // Zone highlight: subtle warm tint on QWERTY-reachable keys
              const bg = isActive ? '#f5e8e5' : inZone ? '#fffaf9' : 'white';
              return <div key={id} data-noteid={id} onMousedown={e => onMouseDown(id, e)} onMouseenter={() => onMouseEnter(id)} class="absolute bottom-1 rounded-b-xl border cursor-pointer transition-colors duration-75" style={{
                left: (dimension => typeof dimension === "number" ? dimension + "px" : dimension)(wi * wkw.value + 1),
                width: (dimension => typeof dimension === "number" ? dimension + "px" : dimension)(wkw.value - 2),
                height: (dimension => typeof dimension === "number" ? dimension + "px" : dimension)(keyH.value),
                zIndex: 1,
                borderColor: isActive ? '#d4bcb9' : inZone ? '#e0ceca' : '#ddd0ce',
                background: bg,
                boxShadow: isActive ? 'inset 0 3px 8px rgba(180,140,130,0.25)' : '0 4px 10px rgba(0,0,0,0.10), inset 0 -2px 0 rgba(0,0,0,0.05)'
              }}>

                    {/* Note label (name or solfège) */}
                    {noteLabel && <span class="absolute bottom-6 left-0 right-0 text-center text-[8px] font-black pointer-events-none" style={{
                  color: isActive ? '#a08a88' : inZone ? '#c0a8a5' : '#d0b8b5'
                }} data-noteid={id}>

                        {noteLabel}
                      </span>}
                    {/* QWERTY shortcut hint */}
                    {kbKey && <span class="absolute bottom-1.5 left-0 right-0 text-center text-[7px] font-bold text-[#d4c0be] pointer-events-none" data-noteid={id}>
                        {kbKey.toUpperCase()}
                      </span>}
                    {/* Octave marker */}
                    {note === 'C' && <span class="absolute top-2 left-0 right-0 text-center text-[7px] font-black text-[#ddd0ce] pointer-events-none" data-noteid={id}>
                        {oct}
                      </span>}
                  </div>;
            })}
              {blacks.value.map(({
              note,
              id,
              pos
            }) => {
              const isActive = activeIds.value.has(id);
              const inZone = kbZone.value.has(id);
              const kbKey = inZone ? Object.entries(keyMap.value).find(([, v]) => v === id)?.[0] : null;
              const noteLabel = getNoteLabel(note, id);
              return <div key={id} data-noteid={id} onMousedown={e => onMouseDown(id, e)} onMouseenter={() => onMouseEnter(id)} class="absolute top-2 cursor-pointer rounded-b-lg transition-colors duration-75" style={{
                left: (dimension => typeof dimension === "number" ? dimension + "px" : dimension)(pos * wkw.value - bkw.value / 2 + 1),
                width: (dimension => typeof dimension === "number" ? dimension + "px" : dimension)(bkw.value),
                height: (dimension => typeof dimension === "number" ? dimension + "px" : dimension)(Math.round(keyH.value * 0.62)),
                zIndex: 2,
                background: isActive ? 'linear-gradient(to bottom, #7a6560, #5c4a47)' : inZone ? 'linear-gradient(to bottom, #5a4542, #372420)' : 'linear-gradient(to bottom, #4a3835, #2e201e)',
                boxShadow: isActive ? 'inset 0 3px 6px rgba(0,0,0,0.5)' : '0 5px 12px rgba(0,0,0,0.45), inset 0 1px 0 rgba(255,255,255,0.08)'
              }}>

                    {noteLabel && <span class="absolute bottom-5 left-0 right-0 text-center text-[6px] font-black pointer-events-none" style={{
                  color: 'rgba(220,190,180,0.75)'
                }} data-noteid={id}>
                        {noteLabel}
                      </span>}
                    {kbKey && <span class="absolute bottom-1.5 left-0 right-0 text-center text-[6px] font-bold pointer-events-none" style={{
                  color: 'rgba(200,170,160,0.7)'
                }} data-noteid={id}>
                        {kbKey.toUpperCase()}
                      </span>}
                  </div>;
            })}
            </>}
        </div>
      </div>

      {/* ── Footer hint ── */}
      <p class="flex-none text-center text-[8px] font-medium text-[#c5b4b2] pb-3 tracking-wider">
        {isPortrait.value ? '多指同按可演奏和弦 · 延音鍵按住後放手仍持音' : 'A–J 彈奏 · W E T Y U 升號 · Z↓X↑ 換八度 · Space 延音'}
      </p>
    </div>;
  }
});
