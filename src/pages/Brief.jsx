import { useCallback, useEffect, useMemo, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { Link } from 'react-router-dom';
import AppearanceMenu from '../components/AppearanceMenu';
import AccountControl from '../components/AccountControl';
import FontSizeControl, { useFontScale } from '../components/FontSizeControl';
import Tabs, { useTabParams } from '../components/lab/Tabs';
import SourceFilter, { usePersistedFlag } from '../components/lab/SourceFilter';
import DashboardLayout from '../components/lab/DashboardLayout';
import { useExpandedSet } from '../components/lab/Accordion';
import './brief/brief.css';
import MarkButton from './brief/_MarkButton';
import EventRow from './brief/_EventRow';
import MathText from './brief/_MathText';
import { liveOf, snapshotItem, useGoing, useKept, useRegistered, useSeen, useWent } from './brief/marks';
import {
  closingRows,
  isManualId,
  manualEventRecord,
  segmentMyEvents,
  taipeiClock,
  validateManualEvent,
} from './brief/eventLogic';
import {
  blindSpots,
  dateText,
  dayDiff,
  entryOf,
  entryText,
  eventSources,
  defaultEventSources,
  events,
  isFollowed,
  pastEvents,
  followed,
  inDays,
  inDefaultView,
  isOngoing,
  itemDateText,
  itemFacts,
  itemRevisedText,
  itemInWindow,
  itemSections,
  items,
  itemsOfSource,
  md,
  sectionId,
  sourceLabel,
  sources,
  weekdayOf,
  URGENT_WINDOW,
  WINDOWS,
} from './brief/data';

/*
 * 打開就看到的那一頁。它是儀表板，不是連結列表——一份「活動曆 →」的索引，讀者還是得
 * 點進去才知道有沒有事，那等於什麼都沒回答。這頁直接回答：有什麼快關門了、每一類各有
 * 什麼新的、看不到什麼。
 *
 * **區塊從資料長出來。** 上一版是手寫的六區，於是資料端從 5 個來源長到 27 個的那一天，
 * 站上還是六區，多出來的 22 個來源全部擠進「讀的東西」底下一條長清單。現在每個 kind 一區
 * （見 data.js 的 sectionsOf），資料倉加一個新類的來源＝站上多一區，這裡一個字都不用改。
 *
 * **版面的比例不跟資料的比例走。** 活動 528 場、讀的東西 247 篇，但活動只有 2 種 kind、
 * 讀的東西有 10 種——區塊數照類別算，不照筆數算。使用者原話：「活動只是整個 brief 裡面
 * 很小的一部分。」量最大的東西會把版面長成它的形狀，而那個形狀看起來完全正常。
 *
 * 區之間排一次，照「錯過的代價」：門這幾天要關的在最上面（錯過就真的沒了），活動有日期
 * 要排行程，讀的東西不會消失所以在後面，整區預設不跳出來的沉到該收藏的位置。**各區內部
 * 一律照時間，不按「重要」重排**——替他決定什麼重要，正是這個東西要殺的病。
 *
 * 每一區只出每個來源的前幾件，全部在內頁（活動曆／讀的東西）。這兩件事在這裡是同一條規則：
 * 上一版活動有一整個內頁，讀的東西一個都沒有——那也是一種版面跟著資料比例走。
 *
 * 每個數字都從它旁邊那個名字所指的同一個集合算出來。這條規矩是自己犯錯換來的：挑「預設
 * 視圖的來源」當名字、卻拿「全部場次」當數字，寫出「中研院、NCTS，共 528 場」，而那 528
 * 裡有 444 場是售票節目。名字兩個、數字三個。
 */

const PREVIEW_PER_SOURCE = 4;
const SHOW_ASIDE_CLOSING = 5;

/* 這一批東西各來自哪個來源、各幾件——名字與數字從同一個陣列數出來，不是從別處搬來的。 */
function breakdown(rows, key = (x) => x.source) {
  const n = new Map();
  for (const r of rows) n.set(key(r), (n.get(key(r)) ?? 0) + 1);
  return [...n.entries()].map(([id, count]) => ({ label: sourceLabel(id), n: count }));
}

/* 一區的抬頭：類別的名字、這一區有幾件、來自哪幾個來源。三個數字同一個集合。 */
function SectionHead({ sec, count, unit, children }) {
  return (
    <>
      <h2 id={sectionId(sec.kind)} className="font-display text-token-lg text-ink">
        {sec.kind}
        <span className="ml-2 text-token-sm tabular-nums text-ink-faint">
          {count} {unit}
        </span>
      </h2>
      <p className="mb-4 mt-1 text-token-sm leading-relaxed text-ink-muted">{children}</p>
    </>
  );
}

/*
 * 一個類別只有一個來源時，來源標題就不印。
 *
 * 「預印本 12 篇」底下再掛一個「arXiv 12 篇」，而區的說明那行也寫著「arXiv 12 篇」——同一個
 * 數字講三遍，多出來的兩層一個字的資訊都沒有。分層要分得出東西：用一個所有項目都相同的
 * 欄位去分組，等於印出一排講同一個詞的標題，比不分組更糟。
 *
 * 這是條件不是特例：資料倉哪天在「預印本」底下多接一個來源，那一層自己就會長回來。
 */
function SourceHead({ source, count, unit, note, alone }) {
  if (alone) return note ? <p className="mb-2 text-token-xs leading-relaxed text-ink-faint">{note}</p> : null;
  return (
    <>
      <h3 id={`src-${source.id}`} className="font-display text-token-base text-ink-muted">
        {source.label}
        <span className="ml-2 text-token-xs tabular-nums text-ink-faint">
          {count} {unit}
        </span>
      </h3>
      {note ? <p className="mb-2 text-token-xs leading-relaxed text-ink-faint">{note}</p> : null}
    </>
  );
}

/*
 * 最上面那一區：門這幾天就要關的。
 *
 * 它不是照 kind 長出來的，因為它問的是另一個軸：**不是「這是哪一類東西」，是「哪些東西
 * 今天不動手就沒了」。** 這是整個站上唯一「錯過就真的沒了」的東西，所以它在最上面，而且
 * 不分來源也不分類——中研院是報名截止、OPENTIX 是售票結束，對讀者的意義相同：過了就進不去。
 *
 * 只有活動有門（讀的東西沒有 closesAt，論文不會關門），所以這裡只掃 events。哪天有個來源
 * 的東西也會關門（投稿截止之類），它帶 closesAt 進來就會自己出現在這裡。
 *
 * 但預設視圖以外的另置一塊，不跟上面混在同一條清單裡。今天的實況：這 7 天要關門的 36 件
 * 裡，34 件是售票結束，2 件是報名截止——混著按急迫度排，那 2 件會沉在 34 檔戲中間，而其中
 * 一件正是渡邊浩那場（8/14 開、7/20 截止）。把量大的來源跟量小的混排，就是把使用者真正在
 * 追的東西沖掉，那正是這頁存在要消滅的失敗模式。
 */
function ClosingSoon({ closing, today, going, went, registered }) {
  const { untilFull, core, aside } = closing;

  const rows = [...untilFull.map((e) => ({ e, left: null })), ...core];

  return (
    // 唯一「錯過就沒了」的區，用一道警示色的左細線把它從其餘等重的髮絲線列裡拉出來——
    // 是 keyline 不是卡片：不填底、不加框、不加圓角，只給一條墨線和一點左內距。
    <section className="border-l-2 border-warn pl-4 sm:pl-5">
      <h2 id="closing" className="font-display text-token-lg text-ink">
        這 {URGENT_WINDOW} 天關門的
        <span className="ml-2 text-token-sm tabular-nums text-ink-faint">{rows.length} 件</span>
      </h2>
      <p className="mb-4 mt-1 text-token-sm leading-relaxed text-ink-muted">
        以下活動將在 {URGENT_WINDOW} 天內截止報名或售票。
      </p>

      {rows.length === 0 ? (
        <p className="text-token-sm leading-relaxed text-ink-muted">
          已查明進場方式的場次中，未來 {URGENT_WINDOW} 天沒有截止項目。未查明的項目列在「這裡看不到什麼」。
        </p>
      ) : (
        rows.map(({ e, left }) => (
          <EventRow key={e.id} event={e} today={today} showSource closesIn={left} going={going} went={went} registered={registered} />
        ))
      )}

      {aside.length > 0 ? (
        <div className="mt-5">
          <p className="text-token-xs leading-relaxed text-ink-faint">
            另有 {aside.length} 件不在預設視圖裡的門這 {URGENT_WINDOW} 天要關（
            {breakdown(aside.map(({ e }) => e)).map((x) => `${x.label} ${x.n} 件`).join('、')}）。
            不跟上面混排：{aside.length} 比 {rows.length}，混著排會把上面那 {rows.length} 件沖掉。
          </p>
          {aside.slice(0, SHOW_ASIDE_CLOSING).map(({ e, left }) => (
            <div key={e.id} className="flex items-baseline justify-between gap-3 border-b border-line-soft py-1.5">
              <a
                href={e.detailUrl ?? undefined}
                target="_blank"
                rel="noreferrer"
                className="min-w-0 flex-1 truncate text-token-xs text-ink-muted transition-colors duration-fast hover:text-accent"
              >
                {e.title}
              </a>
              <span className="shrink-0 text-token-xs tabular-nums text-ink-faint">
                {md(e.closesAt)} {e.closesAtKind} · {left === 0 ? '今天最後一天' : `剩 ${left} 天`}
              </span>
            </div>
          ))}
          {aside.length > SHOW_ASIDE_CLOSING ? (
            <p className="mt-1.5 text-token-xs text-ink-faint">
              還有 {aside.length - SHOW_ASIDE_CLOSING} 件，在下面各自的類別裡。
            </p>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}

/*
 * 一類讀的東西一區。10 區，因為資料倉標了 10 種 kind——不是因為我覺得該有 10 區。
 *
 * **沒有倒數。** 論文沒有「來不及」——它的日期是「什麼時候出來的」，不是「你得在那天到場」。
 * 拿倒數去算一篇三天前的預印本還剩幾天，就是把兩種東西畫成同一種。
 *
 * 同一區裡的來源不合併成一條清單：BIS 是別人挑過整理過的二手收錄，Fed 是講者自己貼的一手
 * 講辭，兩者都是「央行講辭」但「誰說的」不一樣，併成一堆就是把那件事抹掉。而且合併之後
 * 話多的來源會把話少的擠掉，畫面上完全看不出來。
 */
function ItemKindSection({ sec, today, first, pool, full, kept }) {
  const keep = useMemo(() => new Set(pool.items.map((i) => i.id)), [pool]);
  const groups = sec.sources
    .map((s) => ({ source: s, rows: itemsOfSource(s.id).filter((i) => keep.has(i.id)) }))
    .filter((g) => g.rows.length > 0);
  if (groups.length === 0) return null;

  const total = groups.reduce((n, g) => n + g.rows.length, 0);
  /* 日報是拿來讀的，不是拿來找的：這一批是「我還沒看過的」，看得完，所以全出、連摘要。
     週報月報是回顧，112 與 192 篇——那個量攤開連摘要就是另一個滑不完的東西。 */
  const overflow = full ? [] : groups.filter((g) => g.rows.length > PREVIEW_PER_SOURCE);
  const readingHref = `/brief/reading?sources=${groups.map((g) => g.source.id).join(',')}`;

  return (
    <section className={first ? 'mt-8' : 'mt-12 border-t border-line pt-6'}>
      <SectionHead sec={sec} count={total} unit="篇">
        {groups.map((g) => `${g.source.label} ${g.rows.length} 篇`).join('、')}
        。只排新舊，不倒數——這些東西沒有「來不及」。
      </SectionHead>

      {groups.map(({ source, rows }) => (
        <div key={source.id} className="mt-5">
          <SourceHead source={source} count={rows.length} unit="篇" note={source.note} alone={groups.length === 1} />
          {(full ? rows : rows.slice(0, PREVIEW_PER_SOURCE)).map((i) => (
            <div key={i.id} className="grid grid-cols-1 gap-x-4 border-b border-line-soft py-2 sm:grid-cols-[5rem_minmax(0,1fr)]">
              <div className="text-token-xs leading-relaxed tabular-nums text-ink-faint">
                {itemDateText(i, today)}
                {itemRevisedText(i, today) ? <span className="ml-1">{itemRevisedText(i, today)}</span> : null}
              </div>
              <div className="min-w-0">
                <a
                  href={i.url}
                  target="_blank"
                  rel="noreferrer"
                  className="text-token-sm leading-snug text-ink transition-colors duration-fast hover:text-accent"
                >
                  {i.title}
                </a>
                <div className="text-token-xs leading-relaxed text-ink-faint">
                  {itemFacts(i).join(' · ')}
                  {itemFacts(i).length ? <span className="mx-1.5">·</span> : null}
                  <MarkButton on={kept.has(i.id)} onToggle={() => kept.toggle(snapshotItem(i))} label="留著" />
                </div>
                {/* 摘要可以是 null，而且那是事實（36/247：ECB 與 OECD 的登錄裡沒有 abstract，
                    Reddit 轉貼連結的貼文沒有內文）。空著就空著，不拿別的欄位去湊。 */}
                {full && i.summary ? (
                  <p className="mt-1 text-token-xs leading-relaxed text-ink-muted"><MathText text={i.summary} /></p>
                ) : null}
              </div>
            </div>
          ))}
        </div>
      ))}

      {overflow.length > 0 ? (
        <p className="mt-3 text-token-xs leading-relaxed text-ink-faint">
          每個來源這裡只出前 {PREVIEW_PER_SOURCE} 篇。
          <Link to={readingHref} className="text-accent underline underline-offset-2">
            這一區全部 {total} 篇連摘要
          </Link>
          在「讀的東西」裡。
        </p>
      ) : null}
    </section>
  );
}

/*
 * 一筆標記怎麼畫。
 *
 * **庫裡還有就畫庫裡那一筆，輪替走了才退回快照。** 快照是退路不是主要來源：一場活動的
 * 售票結束日會往後延、一篇論文會改版，那些事快照不會知道——它只是按下去那一刻的樣子。
 *
 * 輪替走的那些**照樣列出來，而且明說它為什麼看起來比較少**。這是整個標記層存在的理由：
 * 每個來源只送最新 12 篇，你留的東西幾天內就會被新的擠出這批投影。安靜地讓它消失，
 * 等於這顆「留著」是假的。
 */
function MarkRow({ record, today, marks, label }) {
  const live = liveOf(record.id);
  const entry = live && record.kind === 'event' ? entryText(live, today) : null;
  const title = live?.title ?? record.title;
  const url = live ? (live.detailUrl ?? live.eventUrl ?? live.url ?? null) : record.url;
  const when =
    live && record.kind === 'event'
      ? `${dateText(live)} · ${isOngoing(live, today) ? '進行中' : inDays(dayDiff(today, live.date))}`
      : live
        ? itemDateText(live, today)
        : record.date;

  return (
    <div className="grid grid-cols-1 gap-x-4 border-b border-line-soft py-2.5 sm:grid-cols-[8.5rem_minmax(0,1fr)_6rem]">
      <div className="text-token-xs leading-relaxed tabular-nums text-ink-muted">{when}</div>
      <div className="min-w-0">
        <a
          href={url ?? undefined}
          target="_blank"
          rel="noreferrer"
          className="text-token-sm leading-snug text-ink transition-colors duration-fast hover:text-accent"
        >
          {title}
        </a>
        <div className="text-token-xs leading-relaxed text-ink-faint">
          {[record.sourceLabel, entry?.text].filter(Boolean).join(' · ')}
        </div>
        {!live ? (
          <div className="text-token-xs leading-relaxed text-ink-faint">
            已經不在現在這批裡了——每個來源只送最新幾篇，它被新的擠出去了。連結還在，內容也還在原網站上。
          </div>
        ) : null}
      </div>
      <div className="sm:text-right">
        <MarkButton on onToggle={() => marks.remove(record.id)} label={label ?? (record.kind === 'event' ? '我要去' : '留著')} />
      </div>
    </div>
  );
}

/*
 * 「我的活動」：這台瀏覽器記得的活動標記，加上自己手動新增的場次。
 *
 * 三份標記（要去、已報名、去了）合成一張表，一場活動一列，依狀態分三段：已報名還沒到的、
 * 要去但還沒報名的、去過的。日期已過而沒標去過的，另列在去過底下，不自動假定有到場。
 * 分段的判定在 eventLogic.js 的 segmentMyEvents，這裡只負責畫。
 */
const FIELD_CLASS =
  'w-full rounded-token-md border border-line bg-surface-raised px-3 py-2 text-token-sm text-ink placeholder:text-ink-faint focus:border-accent focus:outline-none';

function Field({ label, error, className = '', children }) {
  return (
    <label className={`block min-w-0 ${className}`}>
      <span className="mb-1 block text-token-xs text-ink-muted">{label}</span>
      {children}
      {error ? <span className="mt-1 block text-token-xs text-warn">{error}</span> : null}
    </label>
  );
}

const EMPTY_FORM = { title: '', date: '', time: '', venue: '', url: '' };

// 手動新增：存成一筆 going 標記，id 以 manual: 起頭。未登入存在這台瀏覽器，登入後同步。
function ManualEventForm({ going }) {
  const [form, setForm] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState({});
  const set = (key) => (event) => setForm((prev) => ({ ...prev, [key]: event.target.value }));

  const submit = (event) => {
    event.preventDefault();
    const result = validateManualEvent(form);
    setErrors(result.errors);
    if (!result.ok) return;
    going.toggle(manualEventRecord(form));
    setForm(EMPTY_FORM);
  };

  return (
    <form onSubmit={submit} className="mt-5 max-w-3xl border-l-2 border-line pl-4" noValidate>
      <h2 id="add-event" className="font-display text-token-lg text-ink">新增活動</h2>
      <p className="mb-3 mt-1 text-token-sm leading-relaxed text-ink-muted">
        不在簡報裡的活動可以自己記一筆，存成「我要去」。標題與日期必填。
      </p>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-6">
        <Field label="標題" error={errors.title} className="sm:col-span-6">
          <input type="text" value={form.title} onChange={set('title')} className={FIELD_CLASS} autoComplete="off" />
        </Field>
        <Field label="日期" error={errors.date} className="sm:col-span-2">
          <input
            type="text"
            inputMode="numeric"
            placeholder="2026-11-20"
            value={form.date}
            onChange={set('date')}
            className={`${FIELD_CLASS} tabular-nums`}
            autoComplete="off"
          />
        </Field>
        <Field label="時間" error={errors.time} className="sm:col-span-2">
          <input
            type="text"
            inputMode="numeric"
            placeholder="14:30"
            value={form.time}
            onChange={set('time')}
            className={`${FIELD_CLASS} tabular-nums`}
            autoComplete="off"
          />
        </Field>
        <Field label="地點" className="sm:col-span-2">
          <input type="text" value={form.venue} onChange={set('venue')} className={FIELD_CLASS} autoComplete="off" />
        </Field>
        <Field label="網址" error={errors.url} className="sm:col-span-6">
          <input
            type="text"
            inputMode="url"
            placeholder="https://"
            value={form.url}
            onChange={set('url')}
            className={FIELD_CLASS}
            autoComplete="off"
          />
        </Field>
      </div>
      <button
        type="submit"
        className="mt-3 rounded-token-sm border border-line px-3 py-1.5 text-token-sm text-ink transition-colors duration-fast hover:border-accent hover:text-accent"
      >
        加入我的活動
      </button>
    </form>
  );
}

// 庫裡還在就畫庫裡那一筆（摘要改過、活動圖事後補上、期限延過，快照都不會知道），
// 輪替出去了才退回本機快照。手動新增的那幾筆沒有庫裡的版本，永遠畫快照，並多一顆刪除。
function MyEventRow({ row, today, ended, going, went, registered }) {
  const { record } = row;
  const live = liveOf(record.id);
  const event = live ? { ...record, ...live } : record;
  const remove = () => {
    going.remove(record.id);
    registered.remove(record.id);
    went.remove(record.id);
  };
  return (
    <EventRow
      event={event}
      today={today}
      showSource
      going={going}
      went={went}
      registered={registered}
      ended={ended}
      extra={
        isManualId(record.id) ? (
          <button
            type="button"
            onClick={remove}
            className="shrink-0 text-token-xs text-ink-muted transition-colors duration-fast hover:text-accent"
          >
            刪除
          </button>
        ) : null
      }
    />
  );
}

function MySection({ id, title, note, rows, empty, today, ended, going, went, registered, level = 2 }) {
  const Heading = level === 2 ? 'h2' : 'h3';
  return (
    <div className={level === 2 ? 'mt-10 border-t border-line pt-6' : 'mt-8'}>
      <Heading id={id} className={`font-display ${level === 2 ? 'text-token-lg' : 'text-token-base'} text-ink`}>
        {title}
        <span className="ml-2 text-token-sm tabular-nums text-ink-muted">{rows.length} 場</span>
      </Heading>
      <p className="mb-4 mt-1 text-token-sm leading-relaxed text-ink-muted">{note}</p>
      {rows.length > 0 ? (
        rows.map((row) => (
          <MyEventRow
            key={row.id}
            row={row}
            today={today}
            ended={ended}
            going={going}
            went={went}
            registered={registered}
          />
        ))
      ) : (
        <p className="py-4 text-token-sm text-ink-muted">{empty}</p>
      )}
    </div>
  );
}

function MyEvents({ segments, today, going, went, registered }) {
  const props = { today, going, went, registered };
  return (
    <section className="mt-4">
      <p className="max-w-2xl text-token-sm leading-relaxed text-ink">
        要去、已報名與去過的活動放在這裡。未登入時存在這台瀏覽器；登入後同步到私人帳號。
      </p>
      <ManualEventForm going={going} />

      <MySection
        id="my-registered"
        title="已報名"
        note="已報名、還沒到的活動，最近的排在最前面。"
        rows={segments.registered}
        empty="沒有已報名而尚未舉行的活動。活動列上按「已報名」，就會收進這裡。"
        {...props}
      />
      <MySection
        id="my-going"
        title="要去，尚未報名"
        note="標了「我要去」、還沒標已報名的活動。"
        rows={segments.going}
        empty="沒有要去而尚未報名的活動。"
        {...props}
      />
      <MySection
        id="my-attended"
        title="去過"
        note="標了「我去了」的活動，最近的排在最前面。"
        rows={segments.attended}
        empty="還沒有去過的活動紀錄。"
        ended
        {...props}
      />
      {segments.unmarked.length > 0 ? (
        <MySection
          id="my-unmarked"
          level={3}
          title="未標去過"
          note="日期已過，原本標了要去或已報名，尚未標「我去了」。"
          rows={segments.unmarked}
          empty=""
          ended
          {...props}
        />
      ) : null}
    </section>
  );
}

function KeptMarks({ kept, today }) {
  return (
    <section className="mt-4">
      <h2 id="kept" className="font-display text-token-lg text-ink">
        要讀的
        <span className="ml-2 text-token-sm tabular-nums text-ink-faint">{kept.size} 篇</span>
      </h2>
      <p className="mb-4 mt-1 text-token-sm leading-relaxed text-ink-muted">你留下來準備讀的文章，照標記時間排列。</p>
      {kept.size > 0 ? kept.list.map((r) => (
        <MarkRow key={r.id} record={r} today={today} marks={kept} />
      )) : (
        <p className="py-6 text-token-sm text-ink-muted">還沒有要讀的文章。按文章列上的「留著」，它就不會隨資料更新消失。</p>
      )}
    </section>
  );
}

const addDays = (date, days) => {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};

const occursOn = (event, date) => event.date <= date && (event.endDate ?? event.date) >= date;

/*
 * 這一週：從今天起七天，按日期一段一段列出來。
 *
 * 先前這裡是「今天／明天／後天」三顆次標籤，一次只看得到一天。三天太短——中研院的講座
 * 多半提前一兩週公告，而報名截止常常落在活動前一週，等它進到「後天」才看見，門通常已經
 * 關了。而且把七天拆成七顆按鈕只是把同一份清單藏在七次點擊後面：這一段本來就短（一天
 * 平均三五場），整週攤開來也就一頁多，攤開比藏起來好找。
 *
* **整週都開著的東西只講一次。** 展覽、暑期課程、長期調查計畫這類跨月的活動，若每天都
 * 印一遍，七天就是同一批東西印七次——實測今天那一段 12 場裡有 9 場是它們，真正今天才發生
 * 的講座反而被擠到最下面。所以它們獨立一區放最前面（整週都在，不必挑哪天去），底下每一段
 * 只留「那天才開始」的場次。
 */
const WEEK_DAYS = 7;

/* 次分頁的 id 用位移不用日期：日期每天都不一樣，把它寫進網址，昨天複製的連結明天就指到
   別的地方去了。'ongoing' 與 'missed' 是兩端的那兩塊。 */
const dayTabId = (i) => `day${i}`;

function WeekEvents({ today, day, onDayChange, inView, going, went, registered }) {
  const { ongoing, days, total } = useMemo(() => {
    const week = Array.from({ length: WEEK_DAYS }, (_, i) => addDays(today, i));
    const inWeek = events.filter((e) => inView(e) && week.some((d) => occursOn(e, d)));
    const byTime = (a, b) =>
      (a.time ?? '99:99').localeCompare(b.time ?? '99:99') || a.title.localeCompare(b.title, 'zh-Hant');
    return {
      // 這一週之前就開始的：整週都在，不屬於某一天。
      ongoing: inWeek.filter((e) => e.date < today).sort((a, b) => (a.endDate ?? a.date).localeCompare(b.endDate ?? b.date)),
      days: week.map((date, i) => ({ date, id: dayTabId(i), rows: inWeek.filter((e) => e.date === date).sort(byTime) })),
      total: inWeek.length,
    };
  }, [today, inView]);

  const missed = useMemo(() => pastEvents.filter(inView), [inView]);

  const tabs = [
    { id: 'all', label: '本週全覽', count: total },
    { id: 'ongoing', label: '整週都在', count: ongoing.length },
    ...days.map(({ date, id, rows }, i) => ({
      id,
      label: i === 0 ? '今天' : i === 1 ? '明天' : `${md(date)}（${weekdayOf(date)}）`,
      count: rows.length,
    })),
    { id: 'missed', label: '剛結束的', count: missed.length },
  ];
  const selected = tabs.find((t) => t.id === day) ?? tabs[2];
  const selectedDay = days.find((d) => d.id === selected.id);

  return (
    <section className="mt-4">
      <p className="max-w-2xl text-token-sm leading-relaxed text-ink">
        今天起 {WEEK_DAYS} 天的實體活動，共 {total} 場。這一週之前就開始、還沒結束的收在「整週都在」，
        其餘按開始的那一天分。
      </p>
      <Tabs
        variant="underline"
        label="這一週的日期"
        value={selected.id}
        onChange={onDayChange}
        className="mt-5"
        items={tabs}
      />

      {selected.id === 'all' ? (
        <>
          <OngoingBlock rows={ongoing} today={today} going={going} went={went} registered={registered} headingId="week-events" />
          {days.map(({ date, rows }, i) => (
            <DayBlock
              key={date}
              date={date}
              rows={rows}
              today={today}
              relative={i === 0 ? '今天' : i === 1 ? '明天' : null}
              going={going}
              went={went}
              registered={registered}
            />
          ))}
        </>
      ) : selected.id === 'ongoing' ? (
        <OngoingBlock rows={ongoing} today={today} going={going} went={went} registered={registered} headingId="week-events" />
      ) : selected.id === 'missed' ? (
        <MissedEvents today={today} rows={missed} going={going} went={went} registered={registered} />
      ) : (
        <DayBlock
          date={selectedDay.date}
          rows={selectedDay.rows}
          today={today}
          relative={selected.label === '今天' || selected.label === '明天' ? selected.label : null}
          going={going}
          went={went}
          registered={registered}
          headingId="week-events"
          withNote
        />
      )}
    </section>
  );
}

/* 這一週之前就開始、還沒結束的那些。全覽與它自己那一格共用同一份寫法。 */
function OngoingBlock({ rows, today, going, went, registered, headingId }) {
  return (
    <div className="mt-8">
      <h2 id={headingId} className="font-display text-token-lg text-ink">
        整週都在
        <span className="ml-2 text-token-sm tabular-nums text-ink-faint">{rows.length} 場</span>
      </h2>
      <p className="mb-4 mt-1 text-token-sm leading-relaxed text-ink-muted">
        這一週之前就開始、還沒結束的展覽與長期計畫，照結束日排，先結束的在前面。
      </p>
      {rows.length > 0 ? (
        rows.map((event) => <EventRow key={event.id} event={event} today={today} showSource going={going} went={went} registered={registered} />)
      ) : (
        <p className="py-6 text-token-sm text-ink-muted">這一週沒有從先前延續下來的活動。</p>
      )}
    </div>
  );
}

/* 某一天開始的那些。 */
function DayBlock({ date, rows, today, relative, going, went, registered, headingId, withNote = false }) {
  return (
    <div className="mt-8">
      <h2 id={headingId ?? `day-${date}`} className="font-display text-token-lg text-ink">
        {dateText({ date, allDay: true })}
        <span className="ml-2 text-token-sm tabular-nums text-ink-faint">
          {relative ? `${relative} · ` : ''}
          {rows.length} 場
        </span>
      </h2>
      {withNote ? (
        <p className="mb-4 mt-1 text-token-sm leading-relaxed text-ink-muted">
          這一天開始的活動，依開始時間排列。整週都開著的收在「整週都在」，不在這裡重複一次。
        </p>
      ) : null}
      {rows.length > 0 ? (
        <div className={withNote ? '' : 'mt-3'}>
          {rows.map((event) => (
            <EventRow key={event.id} event={event} today={today} showSource going={going} went={went} registered={registered} />
          ))}
        </div>
      ) : (
        <p className="mt-2 text-token-sm text-ink-muted">這一天沒有新開始的活動。</p>
      )}
    </div>
  );
}

/*
 * 剛結束的。
 *
 * 一場活動一過就從站上消失，於是「那天沒去成的那場是什麼」再也查不回來——而沒去成的理由
 * 多半是時間不湊巧，不是不想去。資料倉往回送 30 天的學術活動（見 sync-to-canvas 的
 * pastEvents），這一塊把它們列出來，仍然按得了「我去了」，也還看得到活動圖與摘要。
 *
 * 它是這一週那排次分頁的最後一格：時間軸的另一端，跟「整週都在」一頭一尾。
 */
function MissedEvents({ today, rows, going, went, registered }) {
  return (
    <div className="mt-6">
      <h2 id="week-events" className="font-display text-token-lg text-ink">
        剛結束的
        <span className="ml-2 text-token-sm tabular-nums text-ink-faint">{rows.length} 場</span>
      </h2>
      <p className="mb-4 mt-1 text-token-sm leading-relaxed text-ink-muted">
        過去 30 天已經辦完的學術活動。時間沒排開而錯過的，在這裡還找得到，也還能按「我去了」。
      </p>
      {rows.length > 0 ? (
        rows.map((event) => (
          <EventRow key={event.id} event={event} today={today} showSource going={going} went={went} registered={registered} ended />
        ))
      ) : (
        <p className="py-6 text-token-sm text-ink-muted">過去 30 天沒有已結束的學術活動。</p>
      )}
    </div>
  );
}

// 頁尾的資料來源：資料從哪裡來、看不到什麼。上一輪它從 5 列長到 27 列，版面照會繼續長來排。
// 展開狀態用 useExpandedSet，初值是展開；內容留在 DOM 裡，收起來只是隱藏版面。
function Provenance() {
  const { isOpen, toggle } = useExpandedSet(['sources']);
  const open = isOpen('sources');
  return (
    <section className="mt-16 border-t border-line pt-6">
      <h2 id="sources" className="font-display text-token-lg text-ink">
        <button
          type="button"
          onClick={() => toggle('sources')}
          aria-expanded={open}
          aria-controls="sources-body"
          className="flex w-full items-center gap-2 text-left transition-colors duration-fast hover:text-accent"
        >
          <ChevronDown size={16} className={`shrink-0 text-ink-muted transition-transform duration-fast ${open ? '' : '-rotate-90'}`} />
          <span>資料來源</span>
          <span className="text-token-sm tabular-nums text-ink-muted">{sources.length} 個來源</span>
        </button>
      </h2>
      <div id="sources-body" hidden={!open}>
        <h3 className="mt-4 font-display text-token-base text-ink">資料來自哪裡</h3>
        <p className="mb-4 mt-1 text-token-sm leading-relaxed text-ink-muted">
          {breakdown(sources, (s) => s.collection).map((x) => x.n).join(' 個來源給活動、')} 個來源給讀的東西，
          分成 {[...new Set(sources.map((s) => s.kind))].length} 種類別。
        </p>
        <dl>
          {sources.map((s) => (
            <div key={s.id} className="grid grid-cols-1 gap-x-4 border-b border-line-soft py-2.5 sm:grid-cols-[9rem_minmax(0,1fr)]">
              <dt className="text-token-sm text-ink">
                {s.label}
                <span className="ml-1.5 text-token-xs text-ink-muted">{s.kind}</span>
              </dt>
              <dd className="text-token-xs leading-relaxed text-ink-muted">
                {s.note}
                <div className="tabular-nums">
                  {(s.collection === 'events'
                    ? [
                        `未來或進行中 ${s.upcoming} 場`,
                        `歷來累積 ${s.recorded.toLocaleString()} 場`,
                        s.hosts ? `${s.hosts} 個主辦單位` : null,
                        s.citiesRecorded ? `涵蓋 ${s.citiesRecorded} 個城市` : null,
                        s.defaultCity ? `這裡只列${s.defaultCity}` : null,
                        s.registrationChecked ? `查清楚進場方式的 ${s.registrationChecked} 場` : null,
                      ]
                    : [`這裡列出 ${s.sent} 篇`, `歷來累積 ${s.recorded} 篇`, `最新 ${s.newest}`]
                  )
                    .filter(Boolean)
                    .join(' · ')}
                </div>
              </dd>
            </div>
          ))}
        </dl>

        <h3 id="blind-spots" className="mt-8 font-display text-token-base text-ink">
          這裡看不到什麼
        </h3>
        <p className="mt-1 text-token-sm leading-relaxed text-ink-muted">下列來源或內容目前沒有收錄。</p>
        <dl className="mt-4">
          {blindSpots.map((s) => (
            <div key={s.id} className="border-b border-line-soft py-2.5">
              <dt className="text-token-sm text-ink">{s.title}</dt>
              <dd className="mt-0.5 text-token-xs leading-relaxed text-ink-muted">{s.detail}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}

/*
 * 分頁的切法（2026-11-16 站主裁定，取代 2026-07-28 的六頁）：
 *   活動      預設頁。最上面釘「這 N 天關門的」，底下是今天起七天的活動與剛結束的。
 *   讀的東西  只有文章，一律往回看；次分頁是未讀、這 7 天、這 30 天。未讀指還沒按過
 *             「標為已讀」的文章，作為收件匣使用。月精度的來源（NBER、IMF）日期全是該月
 *             1 號，以日期為準的日報會讓它們在 1 號出現 24 篇、其餘 30 天為零，所以記 id。
 *   我的活動  已報名、要去、去過，加上手動新增的場次。
 *   要讀的    個人標記。
 *   資料來源  在每一頁的頁尾，一個預設展開的段落。
 *
 * 舊網址：?view=unread、daily 進活動；week、month 進讀的東西（month 帶 span=d30）；
 * lectures 進我的活動；sources 進活動並捲到頁尾的資料來源。
 *
 * 「這 N 天關門的」釘在活動頁最上面，其他分頁留一行連回去。錯過就沒了的東西不能藏在
 * 別的分頁後面。
 */
const READING_VIEW = 'reading';
const WEEK_EVENTS_VIEW = 'week-events';
const MY_EVENTS_VIEW = 'my-events';
const KEPT_VIEW = 'kept';

const LEGACY_VIEW = {
  unread: WEEK_EVENTS_VIEW,
  daily: WEEK_EVENTS_VIEW,
  sources: WEEK_EVENTS_VIEW,
  week: READING_VIEW,
  month: READING_VIEW,
  lectures: MY_EVENTS_VIEW,
};
const KNOWN_VIEWS = new Set([READING_VIEW, WEEK_EVENTS_VIEW, MY_EVENTS_VIEW, KEPT_VIEW]);

const SPAN_UNREAD = 'unread';
const SPAN_WEEK = 'w7';
const SPAN_MONTH = 'd30';

export default function Brief() {
  const [scale, setScale] = useFontScale();
  const [{ view: viewParam, activityDay, span, sources: sourceParam, hosts }, setTabs] = useTabParams({
    view: WEEK_EVENTS_VIEW,
    activityDay: 'day0',
    span: SPAN_UNREAD,
    sources: defaultEventSources.map((s) => s.id).join(','),
    hosts: 'followed',
  });
  // 舊網址還在流通，翻成新的分頁。不認得的值回預設頁，不留空白。
  const view = KNOWN_VIEWS.has(viewParam) ? viewParam : (LEGACY_VIEW[viewParam] ?? WEEK_EVENTS_VIEW);
  const readingSpan =
    viewParam === 'month' && span === SPAN_UNREAD ? SPAN_MONTH : viewParam === 'week' && span === SPAN_UNREAD ? SPAN_WEEK : span;
  const readingDays = readingSpan === SPAN_MONTH ? 30 : 7;
  const unreadOnly = readingSpan !== SPAN_WEEK && readingSpan !== SPAN_MONTH;

  // 單選是介面偏好，重開頁面不該被重置；選了誰在網址裡，才貼得出去。
  const [radio, setRadio] = usePersistedFlag('canvaslab:brief:week:radio');
  const { marks: seen, add: markSeen } = useSeen();
  const kept = useKept();
  const going = useGoing();
  const went = useWent();
  const registered = useRegistered();
  const clock = taipeiClock();
  const today = clock.date;

  /*
   * 這一週要看哪些來源、哪些主辦單位。**選擇放在網址裡，所以切日期那排次分頁不會把它弄丟**
   * ——那是同一頁的兩個獨立問題（我要看誰、我要看哪一天），互相不該重設對方。
   *
   * 預設值就是原本寫死的那組（預設視圖的來源＋追蹤的主辦單位），所以沒有動過篩選的人
   * 看到的東西跟以前一樣。
   */
  const selectedSources = useMemo(() => {
    if (sourceParam === 'all') return eventSources.map((s) => s.id);
    if (sourceParam === 'none') return []; // 全不選是合法狀態，內容區有它自己的空狀態
    const ids = sourceParam.split(',').filter((id) => eventSources.some((s) => s.id === id));
    return ids.length ? ids : defaultEventSources.map((s) => s.id);
  }, [sourceParam]);

  const writeSources = (ids) => {
    const ordered = eventSources.filter((s) => ids.includes(s.id)).map((s) => s.id);
    setTabs(
      { sources: ordered.length === 0 ? 'none' : ordered.length === eventSources.length ? 'all' : ordered.join(',') },
      { scroll: 'preserve' },
    );
  };

  // 「精選的主辦單位」只對有指名主辦單位的來源起作用；沒指名的來源（NCTS 只有一家）
  // 不受它影響，也不會因此整個消失。
  const followedSources = useMemo(() => new Set(followed.map((f) => f.source)), []);
  const hostSwitchApplies = selectedSources.some((id) => followedSources.has(id));
  const inView = useCallback(
    (e) => {
      if (!selectedSources.includes(e.source)) return false;
      if (hosts === 'followed' && followedSources.has(e.source) && !isFollowed(e)) return false;
      return true;
    },
    [selectedSources, hosts, followedSources],
  );

  // 每個分頁的數字由它自己這一批數出來。分頁標籤上的數字跟底下的東西不屬於同一個集合時，
  // 讀者不會發現，只會相信那個數字。
  const unreadItems = useMemo(() => items.filter((i) => !seen.has(i.id)), [seen]);
  const readingItems = useMemo(
    () => (unreadOnly ? unreadItems : items.filter((i) => itemInWindow(i, today, readingDays))),
    [unreadOnly, unreadItems, today, readingDays],
  );
  const pool = useMemo(() => ({ items: readingItems, events: [] }), [readingItems]);
  const full = unreadOnly;

  // 活動頁的數字等於底下真的會列出來的場次數：今天起七天，跨日的每天都算它在，
  // 所以要按天數再去重，不能直接數 events。
  const weekEventCount = useMemo(() => {
    const week = Array.from({ length: WEEK_DAYS }, (_, i) => addDays(today, i));
    return events.filter((e) => inView(e) && week.some((d) => occursOn(e, d))).length;
  }, [today, inView]);

  const segments = useMemo(
    () =>
      segmentMyEvents({
        going: going.list,
        registered: registered.list,
        went: went.list,
        today,
        nowTime: clock.time,
        liveOf,
      }),
    [going.list, registered.list, went.list, today, clock.time],
  );
  const myCount = segments.registered.length + segments.going.length + segments.attended.length + segments.unmarked.length;

  // 「這 N 天關門的」與右欄那顆警示連結的數字出自同一個集合。
  const closing = useMemo(
    () => closingRows(events, { today, nowTime: clock.time, windowDays: URGENT_WINDOW, entryOf, inDefaultView }),
    [today, clock.time],
  );
  const closingCount = closing.untilFull.length + closing.core.length;

  useEffect(() => {
    document.title = '簡報';
  }, []);

  // 舊網址 ?view=sources：頁尾的資料來源是同一頁的一段，捲過去。
  useEffect(() => {
    if (viewParam === 'sources') document.getElementById('sources')?.scrollIntoView();
  }, [viewParam]);

  return (
    <div className="brief-root">
      <DashboardLayout
        scale={scale}
        headerRight={
          <>
            <FontSizeControl scale={scale} onChange={setScale} />
            <AppearanceMenu />
            <AccountControl />
          </>
        }
        eyebrow="Brief"
        title="簡報"
        summary="收集值得看的內容與台北實體活動。活動往前看，讀的東西往回看；我的活動與要讀的保存個人標記。"
        tabs={{
          label: '簡報分頁',
          value: view,
          onChange: (v) => setTabs({ view: v }, { scroll: 'top' }),
          items: [
            { id: WEEK_EVENTS_VIEW, label: '活動', count: weekEventCount },
            { id: READING_VIEW, label: '讀的東西', count: unreadItems.length },
            { id: MY_EVENTS_VIEW, label: '我的活動', count: myCount },
            { id: KEPT_VIEW, label: '要讀的', count: kept.size },
          ],
        }}
        leftRailTop={
          view === WEEK_EVENTS_VIEW ? (
            <nav className="mb-6 text-token-xs">
              {closingCount > 0 ? (
                <a
                  href="#closing"
                  className="mb-4 flex items-baseline gap-1.5 border-l-2 border-warn pl-3 leading-snug text-ink-muted transition-colors duration-fast hover:text-ink"
                >
                  <span>即將截止 · {closingCount} 件</span>
                </a>
              ) : null}
              <SourceFilter
                sources={eventSources}
                selectedIds={selectedSources}
                onChange={writeSources}
                radio={radio}
                onRadioChange={setRadio}
                countOf={(id) => events.filter((e) => e.source === id).length}
              />
              {hostSwitchApplies ? (
                <>
                  <p className="mb-2 mt-4 font-accent uppercase tracking-[0.12em] text-ink-faint">主辦單位（中研院）</p>
                  <Tabs
                    variant="quiet"
                    label="主辦單位（中研院）"
                    value={hosts}
                    onChange={(v) => setTabs({ hosts: v }, { scroll: 'preserve' })}
                    className="!flex-col !items-start gap-0.5"
                    items={[
                      { id: 'followed', label: `精選 ${followed.length} 個` },
                      { id: 'all', label: '全部' },
                    ]}
                  />
                </>
              ) : null}
              <p className="mt-4 leading-relaxed text-ink-muted">
                選了誰在網址裡，切上面的日期不會把它換掉。
              </p>
            </nav>
          ) : null
        }
        refreshKey={`${view}-${readingSpan}`}
      >
        {view === WEEK_EVENTS_VIEW ? (
          <>
            <ClosingSoon closing={closing} today={today} going={going} went={went} registered={registered} />
            <div className="mt-12 border-t border-line pt-8">
              <WeekEvents
                today={today}
                day={activityDay}
                inView={inView}
                onDayChange={(next) => setTabs({ activityDay: next }, { scroll: 'preserve' })}
                going={going}
                went={went}
                registered={registered}
              />
            </div>
          </>
        ) : (
          <>
            {/* 錯過就沒了的東西不能藏在分頁後面，所以其餘分頁留一行連回活動頁。 */}
            {closingCount > 0 ? (
              <button
                type="button"
                id="closing"
                onClick={() => setTabs({ view: WEEK_EVENTS_VIEW }, { scroll: 'top' })}
                className="mb-8 flex w-full items-baseline gap-2 border-l-2 border-warn pl-3 text-left text-token-sm leading-snug text-ink-muted transition-colors duration-fast hover:text-ink"
              >
                <span>未來 {URGENT_WINDOW} 天截止 · {closingCount} 件。到活動頁查看。</span>
              </button>
            ) : null}

            {view === READING_VIEW ? (
              <>
                <Tabs
                  variant="underline"
                  label="讀的東西的範圍"
                  value={unreadOnly ? SPAN_UNREAD : readingSpan}
                  onChange={(v) => setTabs({ view: READING_VIEW, span: v }, { scroll: 'preserve' })}
                  items={[
                    { id: SPAN_UNREAD, label: '未讀', count: unreadItems.length },
                    ...WINDOWS.map((w) => ({
                      id: w.days === 30 ? SPAN_MONTH : SPAN_WEEK,
                      label: `這 ${w.days} 天`,
                      count: items.filter((i) => itemInWindow(i, today, w.days)).length,
                    })),
                  ]}
                />
                {unreadOnly ? (
                  <DailyHead pool={pool} onMarkSeen={() => markSeen(pool.items.map((i) => i.id))} />
                ) : (
                  <p className="mt-5 text-token-sm leading-relaxed text-ink-muted">
                    最近 {readingDays} 天出的 {pool.items.length} 篇，照它出來的時間往回看。每個來源列出前{' '}
                    {PREVIEW_PER_SOURCE} 件；全部 {items.length} 篇（可依來源與有沒有摘要篩）在{' '}
                    <Link to="/brief/reading" className="text-accent underline underline-offset-2">
                      讀的東西
                    </Link>
                    那一頁。
                  </p>
                )}
                {itemSections.map((sec) => (
                  <ItemKindSection key={sec.kind} sec={sec} today={today} pool={pool} full={full} first={false} kept={kept} />
                ))}
                {pool.items.length === 0 ? (
                  <p className="mt-6 text-token-sm leading-relaxed text-ink-muted">
                    {unreadOnly
                      ? `這一批已全部標為已讀。「這 7 天」與「這 30 天」仍保留近期的文章，「讀的東西」那一頁保留全部 ${items.length} 篇。`
                      : '這段期間沒有資料。'}
                  </p>
                ) : null}
              </>
            ) : view === MY_EVENTS_VIEW ? (
              <MyEvents segments={segments} today={today} going={going} went={went} registered={registered} />
            ) : (
              <KeptMarks today={today} kept={kept} />
            )}
          </>
        )}

        <Provenance />
      </DashboardLayout>
    </div>
  );
}

/*
 * 日報的抬頭與「標為已讀」。
 *
 * **不自動標。** 打開頁面就把畫面上的東西記成看過，日報會在你看它的那一秒清空，重新整理
 * 就什麼都不剩——那不是讀完，那是弄丟。標記是一個動作，要按。
 *
 * 第一次來的人，這裡會是全部 247 篇。那是對的：你確實一篇都沒看過。
 */
function DailyHead({ pool, onMarkSeen }) {
  const n = pool.items.length;
  if (n === 0) return null;
  return (
    <div className="mt-4 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
      <p className="min-w-0 flex-1 text-token-sm leading-relaxed text-ink-muted">
        尚未標為已讀：{n} 篇。
        NBER、IMF 僅提供月份，因此不以補記的每月 1 日判定每日新增。
      </p>
      <button
        type="button"
        onClick={onMarkSeen}
        className="shrink-0 rounded-token-sm border border-line-soft px-2 py-1 text-token-xs text-ink-muted transition-colors duration-fast hover:border-line hover:text-ink"
      >
        這 {n} 篇標為已讀
      </button>
    </div>
  );
}
