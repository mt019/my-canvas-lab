/*
 * 活動的判定邏輯：哪些場次還能報名、我的活動怎麼分段、手動新增的活動長什麼樣。
 *
 * 這份模組不 import react，也不 import 資料 JSON，所以 node 直接跑得起來
 * （scripts/test-brief-logic.mjs）。需要資料的判定（進場方式、預設視圖）由呼叫端以參數傳入。
 * Vue 遷移時原樣搬走。
 */

/* ── 時間 ─────────────────────────────────────────────────────────────── */

const pad = (n) => String(n).padStart(2, '0');

/* 台北現在的日期與 HH:MM。測試傳入固定的 now。 */
export function taipeiClock(now = Date.now()) {
  const t = new Date(now + 8 * 3600 * 1000);
  return {
    date: t.toISOString().slice(0, 10),
    time: `${pad(t.getUTCHours())}:${pad(t.getUTCMinutes())}`,
  };
}

const dayGap = (from, to) =>
  Math.round((new Date(`${to}T00:00:00Z`) - new Date(`${from}T00:00:00Z`)) / 864e5);

/*
 * 這場活動結束了沒有。跨日的看結束日；單日的看結束時間，沒有結束時間就看開始時間，
 * 都沒有就算整天，當天不算結束（未知的時間不當成已過）。
 */
export function eventEnded(e, today, nowTime) {
  const lastDate = e.endDate ?? e.date;
  if (!lastDate) return false;
  if (lastDate < today) return true;
  if (lastDate > today) return false;
  const last = e.endDate && e.endDate !== e.date ? e.endTime : (e.endTime ?? e.time);
  return Boolean(last) && last <= nowTime;
}

/* ── 這 N 天關門的 ───────────────────────────────────────────────────── */

/*
 * 截止時點是否已過。closesAt 只有日期；報名截止那一類另有 registerByTime，截止日當天
 * 過了那個時間就算關了。沒有時間的，截止日當天仍算還能動手。
 */
export function closeTimePassed(e, today, nowTime) {
  if (!e.closesAt) return false;
  if (e.closesAt < today) return true;
  if (e.closesAt > today) return false;
  const at = e.registerBy === e.closesAt ? e.registerByTime : null;
  return Boolean(at) && at <= nowTime;
}

/*
 * 「這 N 天關門的」要列哪些。三道條件都要過：
 *   一、活動本身還沒結束。額滿為止的場次沒有任何截止日可比，過去一場已辦完的講座照樣
 *       滿足「額滿為止」，所以要先用活動日擋掉（2026-11-16 站主截圖：8/31 那場列成「77 天前」）。
 *   二、有截止日的，截止時點還沒過。
 *   三、截止日落在視窗內。
 *
 * entryOf、inDefaultView 由呼叫端傳入（它們讀資料表，不屬於這份純邏輯）。
 */
export function closingRows(events, { today, nowTime, windowDays, entryOf, inDefaultView }) {
  const alive = events.filter((e) => !eventEnded(e, today, nowTime));
  const rows = alive
    .filter((e) => e.closesAt && !closeTimePassed(e, today, nowTime))
    .map((e) => ({ e, left: dayGap(today, e.closesAt) }))
    .filter(({ left }) => left >= 0 && left <= windowDays);
  const byLeft = (a, b) => a.left - b.left;
  return {
    untilFull: alive.filter(
      (e) => entryOf(e) === 'untilFull' && inDefaultView(e) && dayGap(today, e.date) <= windowDays,
    ),
    core: rows.filter(({ e }) => inDefaultView(e)).sort(byLeft),
    aside: rows.filter(({ e }) => !inDefaultView(e)).sort(byLeft),
  };
}

/* ── 我的活動：分段 ───────────────────────────────────────────────────── */

/*
 * 三份標記（going、registered、went）合成一張表，每個活動一列，再分四堆：
 *   registered  已報名、沒標去過、還沒結束
 *   going       要去、沒報名、沒標去過、還沒結束
 *   attended    標了去過
 *   unmarked    要去或已報名、沒標去過、已經結束（未標去過）
 *
 * records 是 { id, ...快照 } 陣列；liveOf(id) 回投影裡的那一筆或 null，日期以投影為準。
 * 未結束的由近到遠，已結束的由新到舊。
 */
export function segmentMyEvents({ going = [], registered = [], went = [], today, nowTime, liveOf = () => null }) {
  const rows = new Map();
  const add = (list, flag) => {
    for (const record of list) {
      const row = rows.get(record.id) ?? { id: record.id, record, going: false, registered: false, went: false };
      row[flag] = true;
      rows.set(record.id, row);
    }
  };
  add(going, 'going');
  add(registered, 'registered');
  add(went, 'went');

  const withTimes = [...rows.values()].map((row) => {
    const live = liveOf(row.id);
    const src = { ...row.record, ...(live ?? {}) };
    const date = src.date ?? '';
    const endDate = src.endDate ?? date;
    return {
      ...row,
      date,
      time: src.time ?? '99:99',
      ended: eventEnded(src, today, nowTime),
      endDate,
      endTime: src.endTime ?? src.time ?? '99:99',
    };
  });

  const soonFirst = (a, b) => `${a.date}T${a.time}`.localeCompare(`${b.date}T${b.time}`);
  const newestFirst = (a, b) => `${b.endDate}T${b.endTime}`.localeCompare(`${a.endDate}T${a.endTime}`);

  return {
    registered: withTimes.filter((r) => r.registered && !r.went && !r.ended).sort(soonFirst),
    going: withTimes.filter((r) => r.going && !r.registered && !r.went && !r.ended).sort(soonFirst),
    attended: withTimes.filter((r) => r.went).sort(newestFirst),
    unmarked: withTimes.filter((r) => !r.went && (r.going || r.registered) && r.ended).sort(newestFirst),
  };
}

/* ── 手動新增 ─────────────────────────────────────────────────────────── */

export const MANUAL_PREFIX = 'manual:';
export const isManualId = (id) => typeof id === 'string' && id.startsWith(MANUAL_PREFIX);

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

const realDate = (s) => {
  if (!DATE_RE.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
};

const cleanUrl = (u) => {
  const t = (u ?? '').trim();
  if (!t) return null;
  const withScheme = /^https?:\/\//i.test(t) ? t : `https://${t}`;
  try {
    const parsed = new URL(withScheme);
    return /^https?:$/.test(parsed.protocol) && parsed.hostname.includes('.') ? parsed.href : false;
  } catch {
    return false;
  }
};

/*
 * 表單內容檢查。回 { ok, errors }，errors 是欄位名到訊息。標題與日期必填；時間用
 * HH:MM；網址沒寫協定就補 https。
 */
export function validateManualEvent(form) {
  const errors = {};
  if (!(form.title ?? '').trim()) errors.title = '請填標題';
  if (!(form.date ?? '').trim()) errors.date = '請填日期';
  else if (!realDate(form.date.trim())) errors.date = '日期格式為 2026-11-20';
  const time = (form.time ?? '').trim();
  if (time && !TIME_RE.test(time)) errors.time = '時間格式為 14:30';
  if (cleanUrl(form.url) === false) errors.url = '網址無法辨識';
  return { ok: Object.keys(errors).length === 0, errors };
}

/*
 * 手動新增的活動，存成與 marks.js 的 snapshot() 同一組欄位的一筆 going 紀錄。
 * id 用 `manual:` 加時間戳，不會與投影裡的活動編號相撞。來源標籤寫「自行新增」。
 * 呼叫前先過 validateManualEvent。
 */
export function manualEventRecord(form, now = Date.now()) {
  return {
    id: `${MANUAL_PREFIX}${now}`,
    kind: 'event',
    title: form.title.trim(),
    url: cleanUrl(form.url) || null,
    date: form.date.trim(),
    endDate: null,
    time: (form.time ?? '').trim() || null,
    endTime: null,
    venue: (form.venue ?? '').trim() || null,
    speaker: null,
    host: null,
    poster: null,
    posterSourceUrl: null,
    description: null,
    source: 'manual',
    sourceLabel: '自行新增',
    markedAt: new Date(now).toISOString(),
  };
}
