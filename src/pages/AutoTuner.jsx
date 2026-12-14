import { defineComponent, shallowRef, computed, watch, onMounted } from "vue";
import { ChevronDown, Heart, Info, Mic, MicOff, Zap } from "lucide-vue-next";
const INSTRUMENTS = {
  UKULELE: {
    name: '烏克麗麗',
    desc: '甜蜜模式會在標準 G4 C4 E4 A4 的基礎上，對各弦加入極小的 cents 級補償，不是追求每條弦都嚴格落在平均律正中央，而是讓開放和弦與常用按法的整體聽感更和諧。這類補償屬於一種調音取向，是否更好聽仍與琴的設定、弦況與演奏習慣有關。',
    notes: [{
      note: 'G4',
      short: 'G',
      freq: 392.0,
      label: '4',
      sweeten: -1.0,
      halfDown: 'G♭4'
    }, {
      note: 'C4',
      short: 'C',
      freq: 261.63,
      label: '3',
      sweeten: -2.0,
      halfDown: 'B3'
    }, {
      note: 'E4',
      short: 'E',
      freq: 329.63,
      label: '2',
      sweeten: -1.0,
      halfDown: 'E♭4'
    }, {
      note: 'A4',
      short: 'A',
      freq: 440.0,
      label: '1',
      sweeten: -0.5,
      halfDown: 'A♭4'
    }]
  },
  GUITARLELE: {
    name: '吉他麗麗',
    desc: '甜蜜模式會依吉他麗麗的 A2 D3 G3 C4 E4 A4 定弦，為各弦加入細微補償，目標是讓這組定弦下常見和弦與音程在實際彈奏時更順耳。它本質上不是另一套音名系統，而是對平均律做很小的偏移，用來折衷品絲、弦張力與和弦聽感之間的落差。',
    notes: [{
      note: 'A2',
      short: 'A',
      freq: 110.0,
      label: '6',
      sweeten: -1.5,
      halfDown: 'A♭2'
    }, {
      note: 'D3',
      short: 'D',
      freq: 146.83,
      label: '5',
      sweeten: -1.0,
      halfDown: 'D♭3'
    }, {
      note: 'G3',
      short: 'G',
      freq: 196.0,
      label: '4',
      sweeten: -1.0,
      halfDown: 'G♭3'
    }, {
      note: 'C4',
      short: 'C',
      freq: 261.63,
      label: '3',
      sweeten: -2.0,
      halfDown: 'B3'
    }, {
      note: 'E4',
      short: 'E',
      freq: 329.63,
      label: '2',
      sweeten: -1.0,
      halfDown: 'E♭4'
    }, {
      note: 'A4',
      short: 'A',
      freq: 440.0,
      label: '1',
      sweeten: -0.5,
      halfDown: 'A♭4'
    }]
  },
  GUITAR: {
    name: '吉他',
    desc: '甜蜜模式會針對 E2 A2 D3 G3 B3 E4 標準定弦加入細小 offsets，讓空弦、開放和弦與部分常用把位的整體聽感更平順。它不是把吉他調成「更準的唯一答案」，而是接受吉他在平均律、品絲補償與實際按弦之間本來就存在折衷，改以更悅耳的結果為目標。',
    notes: [{
      note: 'E2',
      short: 'E',
      freq: 82.41,
      label: '6',
      sweeten: -2.0,
      halfDown: 'E♭2'
    }, {
      note: 'A2',
      short: 'A',
      freq: 110.0,
      label: '5',
      sweeten: -1.5,
      halfDown: 'A♭2'
    }, {
      note: 'D3',
      short: 'D',
      freq: 146.83,
      label: '4',
      sweeten: -1.0,
      halfDown: 'D♭3'
    }, {
      note: 'G3',
      short: 'G',
      freq: 196.0,
      label: '3',
      sweeten: -1.5,
      halfDown: 'G♭3'
    }, {
      note: 'B3',
      short: 'B',
      freq: 246.94,
      label: '2',
      sweeten: -1.2,
      halfDown: 'B♭3'
    }, {
      note: 'E4',
      short: 'E',
      freq: 329.63,
      label: '1',
      sweeten: -0.5,
      halfDown: 'E♭4'
    }]
  },
  GUITAR_OPEN_G: {
    name: 'Open G',
    desc: '甜蜜模式會針對 Open G（D G D G B D）定弦各弦加入細小補償，讓開放 G 大調和弦與滑音常用位置的整體聽感更平順。',
    story: 'Open G（D G D G B D）是搖滾史上最具傳奇色彩的定弦之一。Keith Richards 在 1969 年錄製《Honky Tonk Women》時開始使用，從此成為他的招牌。Rolling Stones 的《Brown Sugar》、《Start Me Up》、《Tumbling Dice》都以這個定弦寫成。Richards 甚至習慣拆掉第六弦、只用五弦演奏，他說低音弦的聲音「太滿了」。空弦按下即是 G 大調三和弦，也是 Delta Blues 滑音吉他的經典定弦；Robert Johnson、Blind Willie McTell 早在 1930 年代就已廣泛使用。',
    notes: [{
      note: 'D2',
      short: 'D',
      freq: 73.42,
      label: '6',
      sweeten: -2.0,
      halfDown: 'D♭2'
    }, {
      note: 'G2',
      short: 'G',
      freq: 98.00,
      label: '5',
      sweeten: -1.5,
      halfDown: 'G♭2'
    }, {
      note: 'D3',
      short: 'D',
      freq: 146.83,
      label: '4',
      sweeten: -1.0,
      halfDown: 'D♭3'
    }, {
      note: 'G3',
      short: 'G',
      freq: 196.0,
      label: '3',
      sweeten: -1.5,
      halfDown: 'G♭3'
    }, {
      note: 'B3',
      short: 'B',
      freq: 246.94,
      label: '2',
      sweeten: -1.2,
      halfDown: 'B♭3'
    }, {
      note: 'D4',
      short: 'D',
      freq: 293.66,
      label: '1',
      sweeten: -0.5,
      halfDown: 'D♭4'
    }]
  },
  GUITAR_OPEN_D: {
    name: 'Open D',
    desc: '甜蜜模式會針對 Open D（D A D F# A D）定弦各弦加入細小補償，讓開放 D 大調和弦與滑音常用位置的整體聽感更平順。',
    story: 'Open D（D A D F# A D）空弦奏出 D 大調和弦，是瓶頸滑音（slide guitar）最重要的定弦之一。Robert Johnson、Muddy Waters 等 Delta Blues 先驅用它建立了藍調的根基。Joni Mitchell 在整個 1960–70 年代偏好 Open D，代表作包括《Big Yellow Taxi》與《A Case of You》。Bob Dylan 也多次使用，《Oxford Town》是其中一例。空弦高音三弦疊出純五度與大三度，讓和弦按法極度簡化，一根手指橫按即可換調。',
    notes: [{
      note: 'D2',
      short: 'D',
      freq: 73.42,
      label: '6',
      sweeten: -2.0,
      halfDown: 'D♭2'
    }, {
      note: 'A2',
      short: 'A',
      freq: 110.0,
      label: '5',
      sweeten: -1.5,
      halfDown: 'A♭2'
    }, {
      note: 'D3',
      short: 'D',
      freq: 146.83,
      label: '4',
      sweeten: -1.0,
      halfDown: 'D♭3'
    }, {
      note: 'F#3',
      short: 'F#',
      freq: 185.00,
      label: '3',
      sweeten: -1.5,
      halfDown: 'F3'
    }, {
      note: 'A3',
      short: 'A',
      freq: 220.0,
      label: '2',
      sweeten: -1.2,
      halfDown: 'A♭3'
    }, {
      note: 'D4',
      short: 'D',
      freq: 293.66,
      label: '1',
      sweeten: -0.5,
      halfDown: 'D♭4'
    }]
  },
  GUITAR_DADGAD: {
    name: 'DADGAD',
    desc: '甜蜜模式會針對 DADGAD（D A D G A D）定弦各弦加入細小補償，讓這組懸置和弦的空弦聽感更加飽滿一致。',
    story: 'DADGAD（D A D G A D）由英國吉他手 Davy Graham 在 1964 年前往摩洛哥旅行途中發明。他在當地聆聽 Oud 演奏，嘗試讓吉他發出相近的中東音色，回國後把這套定弦帶入英國民謠圈，Bert Jansch、John Renbourn 先後使用並推廣。空弦奏出 Dsus4——一個介於大小調之間、帶有懸置感的和弦——成為愛爾蘭、蘇格蘭傳統音樂的理想媒介。Jimmy Page 在 Led Zeppelin 的《Kashmir》使用 DADGAD，賦予這首曲子獨特的東方神秘感。',
    notes: [{
      note: 'D2',
      short: 'D',
      freq: 73.42,
      label: '6',
      sweeten: -2.0,
      halfDown: 'D♭2'
    }, {
      note: 'A2',
      short: 'A',
      freq: 110.0,
      label: '5',
      sweeten: -1.5,
      halfDown: 'A♭2'
    }, {
      note: 'D3',
      short: 'D',
      freq: 146.83,
      label: '4',
      sweeten: -1.0,
      halfDown: 'D♭3'
    }, {
      note: 'G3',
      short: 'G',
      freq: 196.0,
      label: '3',
      sweeten: -1.5,
      halfDown: 'G♭3'
    }, {
      note: 'A3',
      short: 'A',
      freq: 220.0,
      label: '2',
      sweeten: -1.2,
      halfDown: 'A♭3'
    }, {
      note: 'D4',
      short: 'D',
      freq: 293.66,
      label: '1',
      sweeten: -0.5,
      halfDown: 'D♭4'
    }]
  },
  GUITAR_DROP_D: {
    name: 'Drop D',
    desc: '甜蜜模式會針對 Drop D（D A D G B E）定弦各弦加入細小補償，讓低音 D 根音與開放和弦的整體聽感更平順一致。',
    story: 'Drop D（D A D G B E）是最易入門的替代定弦：只需把第六弦降低一個全音。這個小小的改動，讓吉他手能用一根手指橫按整個低音 D 大調或小調和弦，同時解放其他手指做更複雜的音型。1990 年代的另類搖滾與重金屬大量採用 Drop D，Nirvana 的《Heart-Shaped Box》、Soundgarden 的《Black Hole Sun》、Tool 的多首作品都出自這個定弦。Neil Young 的民謠錄音也常見 Drop D 蹤跡。',
    notes: [{
      note: 'D2',
      short: 'D',
      freq: 73.42,
      label: '6',
      sweeten: -2.0,
      halfDown: 'D♭2'
    }, {
      note: 'A2',
      short: 'A',
      freq: 110.0,
      label: '5',
      sweeten: -1.5,
      halfDown: 'A♭2'
    }, {
      note: 'D3',
      short: 'D',
      freq: 146.83,
      label: '4',
      sweeten: -1.0,
      halfDown: 'D♭3'
    }, {
      note: 'G3',
      short: 'G',
      freq: 196.0,
      label: '3',
      sweeten: -1.5,
      halfDown: 'G♭3'
    }, {
      note: 'B3',
      short: 'B',
      freq: 246.94,
      label: '2',
      sweeten: -1.2,
      halfDown: 'B♭3'
    }, {
      note: 'E4',
      short: 'E',
      freq: 329.63,
      label: '1',
      sweeten: -0.5,
      halfDown: 'E♭4'
    }]
  }
};
const INSTRUMENT_GROUPS = [{
  label: null,
  keys: ['UKULELE', 'GUITARLELE', 'GUITAR']
}, {
  label: '吉他・特殊定弦',
  keys: ['GUITAR_OPEN_G', 'GUITAR_OPEN_D', 'GUITAR_DADGAD', 'GUITAR_DROP_D']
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
function centsToFrequency(baseFreq, cents) {
  return baseFreq * Math.pow(2, cents / 1200);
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
const InfoOverlay = defineComponent({
  props: ["type", "instrument", "onClose"],
  setup(props) {
    return () => {
      const {
        type,
        instrument,
        onClose
      } = props;
      const isStory = type === 'STORY';
      const title = isStory ? INSTRUMENTS[instrument].name : type === 'SWEETENED' ? 'Sweetened Mode' : 'Half-Step Down';
      const desc = isStory ? INSTRUMENTS[instrument].story : type === 'SWEETENED' ? INSTRUMENTS[instrument].desc : '將全弦音調降低半音，適合需要降半音配置的曲目與伴奏。';
      const alignLeft = type === 'SWEETENED' || isStory;
      return <div class="fixed inset-0 z-[200] bg-white/40 backdrop-blur-md flex items-center justify-center p-4 sm:p-6 animate-in fade-in duration-300" onClick={onClose} role="dialog" aria-modal="true">

      <div class={`w-full max-w-xs sm:max-w-sm ${alignLeft ? 'text-left' : 'text-center'}`} onClick={e => e.stopPropagation()}>

        <h3 class={`text-base sm:text-lg font-black text-slate-700 mb-3 sm:mb-4 uppercase tracking-[0.18em] ${alignLeft ? 'text-left' : 'text-center'}`}>{title}</h3>
        <p class={`text-xs sm:text-sm leading-6 sm:leading-relaxed text-slate-500 font-medium ${alignLeft ? 'text-left' : 'text-center'}`}>{desc}</p>
        <button onClick={onClose} class={`mt-8 sm:mt-10 rounded-2xl border border-[#e8d3d1] bg-white px-5 py-2 text-[11px] font-black tracking-[0.2em] text-[#8a7a78] ${alignLeft ? 'block mr-auto' : 'mx-auto block'}`}>

          CLOSE
        </button>
      </div>
    </div>;
    };
  }
});
export default defineComponent({
  name: "AutoTuner",
  setup() {
    const instrument = shallowRef('UKULELE');
    const isSweetened = shallowRef(false);
    const isHalfDown = shallowRef(false);
    const infoOverlay = shallowRef(null);
    const isListening = shallowRef(false);
    const viewportHeight = shallowRef((() => typeof window !== 'undefined' ? window.innerHeight : 0)());
    const noteInfo = shallowRef({
      note: '--',
      label: '--'
    });
    const detectedNoteKey = shallowRef(null);
    const displayDiffCents = shallowRef(0);
    const isTooQuiet = shallowRef(true);
    const showMenu = shallowRef(false);
    const activeRefNote = shallowRef(null);
    const errorMessage = shallowRef('');
    const inputLevel = shallowRef(0);
    const menuRef = shallowRef(null);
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
    const currentNotes = computed(() => {
      const halfDownFactor = isHalfDown.value ? Math.pow(2, -1 / 12) : 1;
      return INSTRUMENTS[instrument.value].notes.map(note => {
        const sweetenedCents = isSweetened.value ? note.sweeten ?? 0 : 0;
        const targetFreq = centsToFrequency(note.freq * halfDownFactor, sweetenedCents);
        const displayNote = isHalfDown.value ? note.halfDown : note.note;
        const displayShort = isHalfDown.value ? note.halfDown.replace(/\d+/g, '') : note.short;
        return {
          ...note,
          displayNote,
          displayShort,
          targetFreq,
          id: `${note.note}${note.label}`
        };
      });
    });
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
        } catch {}
      }
      if (oscillatorRef.value) {
        try {
          oscillatorRef.value.stop(now + 0.08);
        } catch {}
        try {
          oscillatorRef.value.disconnect();
        } catch {}
      }
      if (overtoneOscRef.value) {
        try {
          overtoneOscRef.value.stop(now + 0.08);
        } catch {}
        try {
          overtoneOscRef.value.disconnect();
        } catch {}
      }
      if (toneFilterRef.value) {
        try {
          toneFilterRef.value.disconnect();
        } catch {}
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
        } catch {}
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
    const toggleSweetened = () => {
      stopReference();
      isSweetened.value = (prev => {
        const next = !prev;
        infoOverlay.value = next ? 'SWEETENED' : null;
        return next;
      })(isSweetened.value);
      resetDisplay();
    };
    const toggleHalfDown = () => {
      stopReference();
      isHalfDown.value = (prev => {
        const next = !prev;
        infoOverlay.value = next ? 'HALF_DOWN' : null;
        return next;
      })(isHalfDown.value);
      resetDisplay();
    };
    const handleInstrumentChange = key => {
      stopReference();
      resetDisplay();
      instrument.value = key;
      showMenu.value = false;
      infoOverlay.value = null;
      errorMessage.value = '';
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
      watch(() => [instrument.value], (_next, _previous, onCleanup) => {
        const cleanup = (() => {
          if (typeof window === 'undefined') return undefined;
          const updateViewportHeight = () => {
            viewportHeight.value = window.innerHeight;
          };
          const previousTitle = document.title;
          document.title = `${INSTRUMENTS[instrument.value].name} Auto Tuner`;
          updateViewportHeight();
          window.addEventListener('resize', updateViewportHeight);
          window.addEventListener('orientationchange', updateViewportHeight);
          return () => {
            document.title = previousTitle;
            window.removeEventListener('resize', updateViewportHeight);
            window.removeEventListener('orientationchange', updateViewportHeight);
          };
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
          const handleClickOutside = event => {
            if (menuRef.value && !menuRef.value.contains(event.target)) {
              showMenu.value = false;
            }
          };
          document.addEventListener('mousedown', handleClickOutside);
          return () => document.removeEventListener('mousedown', handleClickOutside);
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
    const detectedNote = computed(() => currentNotes.value.find(note => note.id === detectedNoteKey.value) ?? null);
    const sweetenedMarkerOffset = computed(() => isSweetened.value && detectedNote.value ? clamp(detectedNote.value.sweeten ?? 0, -DISPLAY_CENT_CLAMP, DISPLAY_CENT_CLAMP) : null);
    const compactViewport = computed(() => viewportHeight.value > 0 && viewportHeight.value < 780);
    const ultraCompactViewport = computed(() => viewportHeight.value > 0 && viewportHeight.value < 680);
    return () => <div class="bg-[#f5eceb] px-3 sm:px-4 text-slate-800 flex flex-col items-center justify-center font-sans overflow-hidden" style={{
      minHeight: '100dvh',
      height: (dimension => typeof dimension === "number" ? dimension + "px" : dimension)(viewportHeight.value || undefined),
      paddingTop: (dimension => typeof dimension === "number" ? dimension + "px" : dimension)(compactViewport.value ? 12 : 20),
      paddingBottom: (dimension => typeof dimension === "number" ? dimension + "px" : dimension)(compactViewport.value ? 12 : 20)
    }}>

      {infoOverlay.value && <InfoOverlay type={infoOverlay.value} instrument={instrument.value} onClose={() => infoOverlay.value = null} />}

      <div class="w-full max-w-md rounded-[2.25rem] sm:rounded-[3rem] border border-[#e8d3d1] bg-white/70 shadow-2xl shadow-rose-200/50 backdrop-blur-xl relative overflow-hidden" style={{
        padding: (dimension => typeof dimension === "number" ? dimension + "px" : dimension)(ultraCompactViewport.value ? 18 : compactViewport.value ? 22 : 32)
      }}>

        <div class={`${compactViewport.value ? 'mb-5' : 'mb-10'} flex items-center justify-between relative z-[100]`} ref={menuRef}>
          <div class="flex items-center gap-1.5">
            <div class="relative">
              <button onClick={() => showMenu.value = (prev => !prev)(showMenu.value)} class="flex items-center gap-2 rounded-2xl bg-[#e8d3d1] px-3 sm:px-4 py-2 text-[10px] sm:text-[11px] font-black text-[#8a7a78] transition-all active:scale-95" aria-expanded={showMenu.value} aria-haspopup="menu">

                {INSTRUMENTS[instrument.value].name}
                <ChevronDown size={14} class={`transition-transform ${showMenu.value ? 'rotate-180' : ''}`} />
              </button>

              {showMenu.value && <div class="absolute left-0 top-12 z-[110] w-48 rounded-2xl border border-[#e8d3d1] bg-white py-2 shadow-xl animate-in fade-in zoom-in duration-200">
                  {INSTRUMENT_GROUPS.map((group, gi) => <div key={gi}>
                      {group.label && <div class="px-5 pt-2 pb-1 text-[9px] font-black uppercase tracking-[0.2em] text-[#c5b4b2]">
                          {group.label}
                        </div>}
                      {gi > 0 && !group.label && <div class="mx-4 my-1 border-t border-[#f0e4e3]" />}
                      {gi > 0 && group.label && <div class="mx-4 mb-1 border-t border-[#f0e4e3]" />}
                      {group.keys.map(key => <button key={key} class={`w-full px-5 py-2.5 text-left text-xs font-bold transition-colors ${instrument.value === key ? 'bg-[#e8d3d1] text-[#8a7a78]' : 'text-slate-400 hover:bg-[#faf4f3]'}`} onClick={() => handleInstrumentChange(key)}>

                          {INSTRUMENTS[key].name}
                        </button>)}
                    </div>)}
                </div>}
            </div>

            {INSTRUMENTS[instrument.value].story && <button onClick={() => infoOverlay.value = 'STORY'} class="rounded-xl border border-[#e8d3d1] bg-white p-1.5 text-[#b09e9c] transition-all hover:bg-[#faf4f3] active:scale-95" aria-label="查看定弦故事">

                <Info size={14} />
              </button>}
          </div>

          <div class="flex gap-1.5 sm:gap-2">
            <button onClick={toggleSweetened} class={`rounded-xl border p-2 sm:p-2.5 transition-all ${isSweetened.value ? 'bg-[#d8e2dc] text-[#8d9e8c]' : 'bg-white text-[#b09e9c] hover:bg-[#fafafa]'}`} aria-label="切換甜蜜模式">

              <Heart size={18} fill={isSweetened.value ? 'currentColor' : 'none'} />
            </button>
            <button onClick={toggleHalfDown} class={`rounded-xl border p-2 sm:p-2.5 transition-all ${isHalfDown.value ? 'bg-[#f0e4d7] text-[#b08060]' : 'bg-white text-[#b09e9c] hover:bg-[#fafafa]'}`} aria-label="切換降半音模式">

              <Zap size={18} fill={isHalfDown.value ? 'currentColor' : 'none'} />
            </button>
          </div>
        </div>

        <div class={`${compactViewport.value ? 'mb-5' : 'mb-10'} text-center`}>
          <div class={`${compactViewport.value ? 'h-5' : 'h-6'} text-[9px] sm:text-[10px] font-black uppercase tracking-widest text-[#b09e9c]`}>
            {isTooQuiet.value ? 'Acoustic Tuning' : isPerfect.value ? <span class="animate-pulse font-bold text-[#8d9e8c]">PERFECT</span> : `${noteInfo.value.label} String`}
          </div>

          <div class={`${ultraCompactViewport.value ? 'text-6xl sm:text-7xl' : compactViewport.value ? 'text-7xl sm:text-8xl' : 'text-8xl sm:text-9xl'} font-black transition-all ${isTooQuiet.value ? 'text-[#e8d3d1]' : isPerfect.value ? 'text-[#8d9e8c]' : 'text-[#b09e9c]'}`}>

            {isTooQuiet.value ? '--' : noteInfo.value.note}
          </div>

        </div>

        <div class={`relative ${compactViewport.value ? 'mb-6' : 'mb-14'} flex h-1.5 items-center px-1 sm:px-2`}>
          <div class="relative h-full w-full rounded-full bg-[#f5eceb]">
            <div class={`absolute left-1/2 top-1/2 h-6 w-0.5 -translate-x-1/2 -translate-y-1/2 rounded-full ${isSweetened.value ? 'border-l border-dashed border-[#d8c1bf] bg-transparent' : 'bg-[#e8d3d1]'}`} style={{
              zIndex: 10
            }} />

            {sweetenedMarkerOffset.value !== null && <div class="absolute top-1/2 h-7 w-0.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#8d9e8c]" style={{
              left: `calc(50% + ${sweetenedMarkerOffset.value / DISPLAY_CENT_CLAMP * 48}% )`,
              zIndex: 15
            }} />}
            <div class={`absolute top-1/2 z-30 ${compactViewport.value ? 'h-8 w-2' : 'h-10 w-2.5'} -translate-y-1/2 rounded-full shadow-sm transition-all duration-150 ${isPerfect.value ? 'bg-[#8d9e8c] shadow-[#8d9e8c]/50' : 'bg-[#b08060]'}`} style={{
              left: `calc(50% + ${clampedMeterOffset.value / DISPLAY_CENT_CLAMP * 48}% )`,
              transform: 'translate(-50%, -50%)',
              opacity: isTooQuiet.value ? 0.2 : 1
            }} />

          </div>
        </div>

        <div class={`${compactViewport.value ? 'mb-5' : 'mb-8'}`}>
          <div class="rounded-[1.25rem] border border-[#eadad8] bg-white/70 px-3 sm:px-4 py-2.5 sm:py-3">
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

        <div class={`${compactViewport.value ? 'mb-5' : 'mb-10'} grid gap-1.5 sm:gap-2 rounded-[1.5rem] sm:rounded-[2rem] bg-[#f5eceb]/50 p-2 sm:p-3`} style={{
          gridTemplateColumns: `repeat(${currentNotes.value.length}, minmax(0, 1fr))`
        }}>

          {currentNotes.value.map(note => {
            const isDetected = detectedNoteKey.value === note.id && isListening.value && !isTooQuiet.value;
            const isActive = activeRefNote.value === note.id;
            return <button key={note.id} onClick={() => playReference(note)} class={`relative flex w-full min-w-0 aspect-[4/5] min-h-[76px] sm:min-h-[92px] flex-col items-center justify-center gap-0.5 sm:gap-1 rounded-[0.9rem] sm:rounded-[1rem] border-2 transition-all duration-300 ${isActive ? 'bg-[#e8d3d1] border-white text-white shadow-lg -translate-y-1' : isDetected ? 'bg-white border-[#e8d3d1] text-[#8a7a78] shadow-md scale-105' : 'bg-white border-transparent text-[#b09e9c] opacity-80 hover:opacity-100'}`} aria-label={`播放 ${note.displayNote} 參考音`}>

                {isDetected && <span class="absolute inset-0 rounded-[1rem] border border-[#e8d3d1] animate-ping opacity-20" />}
                <span class="text-[8px] sm:text-[9px] font-black opacity-60">{note.label}</span>
                <span class="truncate px-1 text-xs sm:text-sm font-black">{note.displayShort}</span>
                <span class="truncate px-1 text-[8px] sm:text-[9px] font-bold opacity-60">{note.displayNote}</span>
              </button>;
          })}
        </div>

        <button onClick={isListening.value ? stopAll : startMic} class={`flex w-full items-center justify-center gap-2.5 sm:gap-3 rounded-[1.5rem] sm:rounded-[2rem] py-4 sm:py-5 text-[11px] sm:text-xs font-black tracking-[0.24em] sm:tracking-[0.3em] transition-all ${isListening.value ? 'bg-[#b09e9c] text-white shadow-inner' : 'border border-[#e8d3d1] bg-white text-[#8a7a78] shadow-xl hover:bg-[#fcf7f6]'}`}>

          {isListening.value ? <MicOff size={18} /> : <Mic size={18} />}
          {isListening.value ? 'STOP SCAN' : 'START TUNING'}
        </button>

        {errorMessage.value && <div class="mt-3 sm:mt-4 rounded-2xl border border-rose-200 bg-rose-50 px-3 sm:px-4 py-2.5 sm:py-3 text-xs sm:text-sm font-medium text-rose-500">
            {errorMessage.value}
          </div>}
      </div>

      <p class={`${compactViewport.value ? 'mt-4' : 'mt-8'} px-4 text-center text-[9px] sm:text-[10px] font-black uppercase tracking-[0.24em] sm:tracking-[0.5em] text-[#b09e9c] leading-relaxed`}>
        <span class="whitespace-nowrap">Phenom</span>
        <span class="hidden sm:inline"> • Professional Acoustic Solution</span>
        <span class="sm:hidden">
          <br />
          Professional <span class="whitespace-nowrap">Acoustic Solution</span>
        </span>
      </p>
    </div>;
  }
});
