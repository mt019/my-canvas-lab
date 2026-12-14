import { defineComponent, shallowRef, computed, watch, onMounted } from "vue";
import { ChevronDown } from "lucide-vue-next";
import { RouterLink as Link } from "vue-router";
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
import { closingRows, isManualId, manualEventRecord, segmentMyEvents, taipeiClock, validateManualEvent } from './brief/eventLogic';
import { blindSpots, dateText, dayDiff, entryOf, entryText, eventSources, defaultEventSources, events, isFollowed, pastEvents, followed, inDays, inDefaultView, isOngoing, itemDateText, itemFacts, itemRevisedText, itemInWindow, itemSections, items, itemsOfSource, md, sectionId, sourceLabel, sources, weekdayOf, URGENT_WINDOW, WINDOWS } from './brief/data';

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
function breakdown(rows, key = x => x.source) {
  const n = new Map();
  for (const r of rows) n.set(key(r), (n.get(key(r)) ?? 0) + 1);
  return [...n.entries()].map(([id, count]) => ({
    label: sourceLabel(id),
    n: count
  }));
}

/* 一區的抬頭：類別的名字、這一區有幾件、來自哪幾個來源。三個數字同一個集合。 */
const SectionHead = defineComponent({
  name: "SectionHead",
  props: {
    sec: null,
    count: null,
    unit: null
  },
  setup(_props, {
    slots: _slots
  }) {
    const sec = computed(() => _props.sec);
    const count = computed(() => _props.count);
    const unit = computed(() => _props.unit);
    const children = computed(() => _slots.default?.());
    return () => {
      return <>
      <h2 id={sectionId(sec.value.kind)} class="font-display text-token-lg text-ink">
        {sec.value.kind}
        <span class="ml-2 text-token-sm tabular-nums text-ink-faint">
          {count.value} {unit.value}
        </span>
      </h2>
      <p class="mb-4 mt-1 text-token-sm leading-relaxed text-ink-muted">{children.value}</p>
    </>;
    };
  }
});
/*
 * 一個類別只有一個來源時，來源標題就不印。
 *
 * 「預印本 12 篇」底下再掛一個「arXiv 12 篇」，而區的說明那行也寫著「arXiv 12 篇」——同一個
 * 數字講三遍，多出來的兩層一個字的資訊都沒有。分層要分得出東西：用一個所有項目都相同的
 * 欄位去分組，等於印出一排講同一個詞的標題，比不分組更糟。
 *
 * 這是條件不是特例：資料倉哪天在「預印本」底下多接一個來源，那一層自己就會長回來。
 */
const SourceHead = defineComponent({
  name: "SourceHead",
  props: {
    source: null,
    count: null,
    unit: null,
    note: null,
    alone: null
  },
  setup(_props, {
    slots: _slots
  }) {
    const source = computed(() => _props.source);
    const count = computed(() => _props.count);
    const unit = computed(() => _props.unit);
    const note = computed(() => _props.note);
    const alone = computed(() => _props.alone);
    return () => {
      if (alone.value) return note.value ? <p class="mb-2 text-token-xs leading-relaxed text-ink-faint">{note.value}</p> : null;
      return <>
      <h3 id={`src-${source.value.id}`} class="font-display text-token-base text-ink-muted">
        {source.value.label}
        <span class="ml-2 text-token-xs tabular-nums text-ink-faint">
          {count.value} {unit.value}
        </span>
      </h3>
      {note.value ? <p class="mb-2 text-token-xs leading-relaxed text-ink-faint">{note.value}</p> : null}
    </>;
    };
  }
});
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
const ClosingSoon = defineComponent({
  name: "ClosingSoon",
  props: {
    closing: null,
    today: null,
    going: null,
    went: null,
    registered: null
  },
  setup(_props, {
    slots: _slots
  }) {
    const closing = computed(() => _props.closing);
    const today = computed(() => _props.today);
    const going = computed(() => _props.going);
    const went = computed(() => _props.went);
    const registered = computed(() => _props.registered);
    const _derived1 = computed(() => closing.value);
    const untilFull = computed(() => _derived1.value.untilFull);
    const core = computed(() => _derived1.value.core);
    const aside = computed(() => _derived1.value.aside);
    const rows = computed(() => [...untilFull.value.map(e => ({
      e,
      left: null
    })), ...core.value]);
    return () => {
      return (
        // 唯一「錯過就沒了」的區，用一道警示色的左細線把它從其餘等重的髮絲線列裡拉出來——
        // 是 keyline 不是卡片：不填底、不加框、不加圓角，只給一條墨線和一點左內距。
        <section class="border-l-2 border-warn pl-4 sm:pl-5">
      <h2 id="closing" class="font-display text-token-lg text-ink">
        這 {URGENT_WINDOW} 天關門的
        <span class="ml-2 text-token-sm tabular-nums text-ink-faint">{rows.value.length} 件</span>
      </h2>
      <p class="mb-4 mt-1 text-token-sm leading-relaxed text-ink-muted">
        以下活動將在 {URGENT_WINDOW} 天內截止報名或售票。
      </p>

      {rows.value.length === 0 ? <p class="text-token-sm leading-relaxed text-ink-muted">
          已查明進場方式的場次中，未來 {URGENT_WINDOW} 天沒有截止項目。未查明的項目列在「這裡看不到什麼」。
        </p> : rows.value.map(({
            e,
            left
          }) => <EventRow key={e.id} event={e} today={today.value} showSource closesIn={left} going={going.value} went={went.value} registered={registered.value} />)}

      {aside.value.length > 0 ? <div class="mt-5">
          <p class="text-token-xs leading-relaxed text-ink-faint">
            另有 {aside.value.length} 件不在預設視圖裡的門這 {URGENT_WINDOW} 天要關（
            {breakdown(aside.value.map(({
                e
              }) => e)).map(x => `${x.label} ${x.n} 件`).join('、')}）。
            不跟上面混排：{aside.value.length} 比 {rows.value.length}，混著排會把上面那 {rows.value.length} 件沖掉。
          </p>
          {aside.value.slice(0, SHOW_ASIDE_CLOSING).map(({
              e,
              left
            }) => <div key={e.id} class="flex items-baseline justify-between gap-3 border-b border-line-soft py-1.5">
              <a href={e.detailUrl ?? undefined} target="_blank" rel="noreferrer" class="min-w-0 flex-1 truncate text-token-xs text-ink-muted transition-colors duration-fast hover:text-accent">
                {e.title}
              </a>
              <span class="shrink-0 text-token-xs tabular-nums text-ink-faint">
                {md(e.closesAt)} {e.closesAtKind} · {left === 0 ? '今天最後一天' : `剩 ${left} 天`}
              </span>
            </div>)}
          {aside.value.length > SHOW_ASIDE_CLOSING ? <p class="mt-1.5 text-token-xs text-ink-faint">
              還有 {aside.value.length - SHOW_ASIDE_CLOSING} 件，在下面各自的類別裡。
            </p> : null}
        </div> : null}
    </section>
      );
    };
  }
});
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
const ItemKindSection = defineComponent({
  name: "ItemKindSection",
  props: {
    sec: null,
    today: null,
    first: null,
    pool: null,
    full: null,
    kept: null
  },
  setup(_props, {
    slots: _slots
  }) {
    const sec = computed(() => _props.sec);
    const today = computed(() => _props.today);
    const first = computed(() => _props.first);
    const pool = computed(() => _props.pool);
    const full = computed(() => _props.full);
    const kept = computed(() => _props.kept);
    const keep = computed(() => new Set(pool.value.items.map(i => i.id)));
    const groups = computed(() => sec.value.sources.map(s => ({
      source: s,
      rows: itemsOfSource(s.id).filter(i => keep.value.has(i.id))
    })).filter(g => g.rows.length > 0));
    const total = computed(() => groups.value.reduce((n, g) => n + g.rows.length, 0));
    const overflow = computed(() => full.value ? [] : groups.value.filter(g => g.rows.length > PREVIEW_PER_SOURCE));
    const readingHref = computed(() => `/brief/reading?sources=${groups.value.map(g => g.source.id).join(',')}`);
    return () => {
      if (groups.value.length === 0) return null;
      return <section class={first.value ? 'mt-8' : 'mt-12 border-t border-line pt-6'}>
      <SectionHead sec={sec.value} count={total.value} unit="篇">
        {groups.value.map(g => `${g.source.label} ${g.rows.length} 篇`).join('、')}
        。只排新舊，不倒數——這些東西沒有「來不及」。
      </SectionHead>

      {groups.value.map(({
          source,
          rows
        }) => <div key={source.id} class="mt-5">
          <SourceHead source={source} count={rows.length} unit="篇" note={source.note} alone={groups.value.length === 1} />
          {(full.value ? rows : rows.slice(0, PREVIEW_PER_SOURCE)).map(i => <div key={i.id} class="grid grid-cols-1 gap-x-4 border-b border-line-soft py-2 sm:grid-cols-[5rem_minmax(0,1fr)]">
              <div class="text-token-xs leading-relaxed tabular-nums text-ink-faint">
                {itemDateText(i, today.value)}
                {itemRevisedText(i, today.value) ? <span class="ml-1">{itemRevisedText(i, today.value)}</span> : null}
              </div>
              <div class="min-w-0">
                <a href={i.url} target="_blank" rel="noreferrer" class="text-token-sm leading-snug text-ink transition-colors duration-fast hover:text-accent">
                  {i.title}
                </a>
                <div class="text-token-xs leading-relaxed text-ink-faint">
                  {itemFacts(i).join(' · ')}
                  {itemFacts(i).length ? <span class="mx-1.5">·</span> : null}
                  <MarkButton on={kept.value.has(i.id)} onToggle={() => kept.value.toggle(snapshotItem(i))} label="留著" />
                </div>
                {/* 摘要可以是 null，而且那是事實（36/247：ECB 與 OECD 的登錄裡沒有 abstract，
                    Reddit 轉貼連結的貼文沒有內文）。空著就空著，不拿別的欄位去湊。 */}
                {full.value && i.summary ? <p class="mt-1 text-token-xs leading-relaxed text-ink-muted"><MathText text={i.summary} /></p> : null}
              </div>
            </div>)}
        </div>)}

      {overflow.value.length > 0 ? <p class="mt-3 text-token-xs leading-relaxed text-ink-faint">
          每個來源這裡只出前 {PREVIEW_PER_SOURCE} 篇。
          <Link to={readingHref.value} class="text-accent underline underline-offset-2">
            這一區全部 {total.value} 篇連摘要
          </Link>
          在「讀的東西」裡。
        </p> : null}
    </section>;
    };
  }
});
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
const MarkRow = defineComponent({
  name: "MarkRow",
  props: {
    record: null,
    today: null,
    marks: null,
    label: null
  },
  setup(_props, {
    slots: _slots
  }) {
    const record = computed(() => _props.record);
    const today = computed(() => _props.today);
    const marks = computed(() => _props.marks);
    const label = computed(() => _props.label);
    const live = computed(() => liveOf(record.value.id));
    const entry = computed(() => live.value && record.value.kind === 'event' ? entryText(live.value, today.value) : null);
    const title = computed(() => live.value?.title ?? record.value.title);
    const url = computed(() => live.value ? live.value.detailUrl ?? live.value.eventUrl ?? live.value.url ?? null : record.value.url);
    const when = computed(() => live.value && record.value.kind === 'event' ? `${dateText(live.value)} · ${isOngoing(live.value, today.value) ? '進行中' : inDays(dayDiff(today.value, live.value.date))}` : live.value ? itemDateText(live.value, today.value) : record.value.date);
    return () => {
      return <div class="grid grid-cols-1 gap-x-4 border-b border-line-soft py-2.5 sm:grid-cols-[8.5rem_minmax(0,1fr)_6rem]">
      <div class="text-token-xs leading-relaxed tabular-nums text-ink-muted">{when.value}</div>
      <div class="min-w-0">
        <a href={url.value ?? undefined} target="_blank" rel="noreferrer" class="text-token-sm leading-snug text-ink transition-colors duration-fast hover:text-accent">
          {title.value}
        </a>
        <div class="text-token-xs leading-relaxed text-ink-faint">
          {[record.value.sourceLabel, entry.value?.text].filter(Boolean).join(' · ')}
        </div>
        {!live.value ? <div class="text-token-xs leading-relaxed text-ink-faint">
            已經不在現在這批裡了——每個來源只送最新幾篇，它被新的擠出去了。連結還在，內容也還在原網站上。
          </div> : null}
      </div>
      <div class="sm:text-right">
        <MarkButton on onToggle={() => marks.value.remove(record.value.id)} label={label.value ?? (record.value.kind === 'event' ? '我要去' : '留著')} />
      </div>
    </div>;
    };
  }
});
/*
 * 「我的活動」：這台瀏覽器記得的活動標記，加上自己手動新增的場次。
 *
 * 三份標記（要去、已報名、去了）合成一張表，一場活動一列，依狀態分三段：已報名還沒到的、
 * 要去但還沒報名的、去過的。日期已過而沒標去過的，另列在去過底下，不自動假定有到場。
 * 分段的判定在 eventLogic.js 的 segmentMyEvents，這裡只負責畫。
 */
const FIELD_CLASS = 'w-full rounded-token-md border border-line bg-surface-raised px-3 py-2 text-token-sm text-ink placeholder:text-ink-faint focus:border-accent focus:outline-none';
const Field = defineComponent({
  name: "Field",
  props: {
    label: null,
    error: null,
    className: {
      default: () => ''
    }
  },
  setup(_props, {
    slots: _slots
  }) {
    const label = computed(() => _props.label);
    const error = computed(() => _props.error);
    const className = computed(() => _props.className);
    const children = computed(() => _slots.default?.());
    return () => {
      return <label class={`block min-w-0 ${className.value}`}>
      <span class="mb-1 block text-token-xs text-ink-muted">{label.value}</span>
      {children.value}
      {error.value ? <span class="mt-1 block text-token-xs text-warn">{error.value}</span> : null}
    </label>;
    };
  }
});
const EMPTY_FORM = {
  title: '',
  date: '',
  time: '',
  venue: '',
  url: ''
};

// 手動新增：存成一筆 going 標記，id 以 manual: 起頭。未登入存在這台瀏覽器，登入後同步。
const ManualEventForm = defineComponent({
  name: "ManualEventForm",
  props: {
    going: null
  },
  setup(_props, {
    slots: _slots
  }) {
    const going = computed(() => _props.going);
    const form = shallowRef(EMPTY_FORM);
    const errors = shallowRef({});
    const set = key => event => form.value = (prev => ({
      ...prev,
      [key]: event.target.value
    }))(form.value);
    const submit = event => {
      event.preventDefault();
      const result = validateManualEvent(form.value);
      errors.value = result.errors;
      if (!result.ok) return;
      going.value.toggle(manualEventRecord(form.value));
      form.value = EMPTY_FORM;
    };
    return () => {
      return <form onSubmit={submit} class="mt-5 max-w-3xl border-l-2 border-line pl-4" noValidate>
      <h2 id="add-event" class="font-display text-token-lg text-ink">新增活動</h2>
      <p class="mb-3 mt-1 text-token-sm leading-relaxed text-ink-muted">
        不在簡報裡的活動可以自己記一筆，存成「我要去」。標題與日期必填。
      </p>
      <div class="grid grid-cols-1 gap-3 sm:grid-cols-6">
        <Field label="標題" error={errors.value.title} className="sm:col-span-6">
          <input type="text" value={form.value.title} onInput={set('title')} class={FIELD_CLASS} autoComplete="off" />
        </Field>
        <Field label="日期" error={errors.value.date} className="sm:col-span-2">
          <input type="text" inputMode="numeric" placeholder="2026-11-20" value={form.value.date} onInput={set('date')} class={`${FIELD_CLASS} tabular-nums`} autoComplete="off" />
        </Field>
        <Field label="時間" error={errors.value.time} className="sm:col-span-2">
          <input type="text" inputMode="numeric" placeholder="14:30" value={form.value.time} onInput={set('time')} class={`${FIELD_CLASS} tabular-nums`} autoComplete="off" />
        </Field>
        <Field label="地點" className="sm:col-span-2">
          <input type="text" value={form.value.venue} onInput={set('venue')} class={FIELD_CLASS} autoComplete="off" />
        </Field>
        <Field label="網址" error={errors.value.url} className="sm:col-span-6">
          <input type="text" inputMode="url" placeholder="https://" value={form.value.url} onInput={set('url')} class={FIELD_CLASS} autoComplete="off" />
        </Field>
      </div>
      <button type="submit" class="mt-3 rounded-token-sm border border-line px-3 py-1.5 text-token-sm text-ink transition-colors duration-fast hover:border-accent hover:text-accent">
        加入我的活動
      </button>
    </form>;
    };
  }
}); // 庫裡還在就畫庫裡那一筆（摘要改過、活動圖事後補上、期限延過，快照都不會知道），
// 輪替出去了才退回本機快照。手動新增的那幾筆沒有庫裡的版本，永遠畫快照，並多一顆刪除。
const MyEventRow = defineComponent({
  name: "MyEventRow",
  props: {
    row: null,
    today: null,
    ended: null,
    going: null,
    went: null,
    registered: null
  },
  setup(_props, {
    slots: _slots
  }) {
    const row = computed(() => _props.row);
    const today = computed(() => _props.today);
    const ended = computed(() => _props.ended);
    const going = computed(() => _props.going);
    const went = computed(() => _props.went);
    const registered = computed(() => _props.registered);
    const _derived1 = computed(() => row.value);
    const record = computed(() => _derived1.value.record);
    const live = computed(() => liveOf(record.value.id));
    const event = computed(() => live.value ? {
      ...record.value,
      ...live.value
    } : record.value);
    const remove = () => {
      going.value.remove(record.value.id);
      registered.value.remove(record.value.id);
      went.value.remove(record.value.id);
    };
    return () => {
      return <EventRow event={event.value} today={today.value} showSource going={going.value} went={went.value} registered={registered.value} ended={ended.value} extra={isManualId(record.value.id) ? <button type="button" onClick={remove} class="shrink-0 text-token-xs text-ink-muted transition-colors duration-fast hover:text-accent">
            刪除
          </button> : null} />;
    };
  }
});
const MySection = defineComponent({
  name: "MySection",
  props: {
    id: null,
    title: null,
    note: null,
    rows: null,
    empty: null,
    today: null,
    ended: null,
    going: null,
    went: null,
    registered: null,
    level: {
      default: () => 2
    }
  },
  setup(_props, {
    slots: _slots
  }) {
    const id = computed(() => _props.id);
    const title = computed(() => _props.title);
    const note = computed(() => _props.note);
    const rows = computed(() => _props.rows);
    const empty = computed(() => _props.empty);
    const today = computed(() => _props.today);
    const ended = computed(() => _props.ended);
    const going = computed(() => _props.going);
    const went = computed(() => _props.went);
    const registered = computed(() => _props.registered);
    const level = computed(() => _props.level);
    const Heading = computed(() => level.value === 2 ? 'h2' : 'h3');
    return () => {
      return <div class={level.value === 2 ? 'mt-10 border-t border-line pt-6' : 'mt-8'}>
      <Heading.value id={id.value} class={`font-display ${level.value === 2 ? 'text-token-lg' : 'text-token-base'} text-ink`}>
        {title.value}
        <span class="ml-2 text-token-sm tabular-nums text-ink-muted">{rows.value.length} 場</span>
      </Heading.value>
      <p class="mb-4 mt-1 text-token-sm leading-relaxed text-ink-muted">{note.value}</p>
      {rows.value.length > 0 ? rows.value.map(row => <MyEventRow key={row.id} row={row} today={today.value} ended={ended.value} going={going.value} went={went.value} registered={registered.value} />) : <p class="py-4 text-token-sm text-ink-muted">{empty.value}</p>}
    </div>;
    };
  }
});
const MyEvents = defineComponent({
  name: "MyEvents",
  props: {
    segments: null,
    today: null,
    going: null,
    went: null,
    registered: null
  },
  setup(_props, {
    slots: _slots
  }) {
    const segments = computed(() => _props.segments);
    const today = computed(() => _props.today);
    const going = computed(() => _props.going);
    const went = computed(() => _props.went);
    const registered = computed(() => _props.registered);
    const props = computed(() => ({
      today: today.value,
      going: going.value,
      went: went.value,
      registered: registered.value
    }));
    return () => {
      return <section class="mt-4">
      <p class="max-w-2xl text-token-sm leading-relaxed text-ink">
        要去、已報名與去過的活動放在這裡。未登入時存在這台瀏覽器；登入後同步到私人帳號。
      </p>
      <ManualEventForm going={going.value} />

      <MySection id="my-registered" title="已報名" note="已報名、還沒到的活動，最近的排在最前面。" rows={segments.value.registered} empty="沒有已報名而尚未舉行的活動。活動列上按「已報名」，就會收進這裡。" {...props.value} />
      <MySection id="my-going" title="要去，尚未報名" note="標了「我要去」、還沒標已報名的活動。" rows={segments.value.going} empty="沒有要去而尚未報名的活動。" {...props.value} />
      <MySection id="my-attended" title="去過" note="標了「我去了」的活動，最近的排在最前面。" rows={segments.value.attended} empty="還沒有去過的活動紀錄。" ended {...props.value} />
      {segments.value.unmarked.length > 0 ? <MySection id="my-unmarked" level={3} title="未標去過" note="日期已過，原本標了要去或已報名，尚未標「我去了」。" rows={segments.value.unmarked} empty="" ended {...props.value} /> : null}
    </section>;
    };
  }
});
const KeptMarks = defineComponent({
  name: "KeptMarks",
  props: {
    kept: null,
    today: null
  },
  setup(_props, {
    slots: _slots
  }) {
    const kept = computed(() => _props.kept);
    const today = computed(() => _props.today);
    return () => {
      return <section class="mt-4">
      <h2 id="kept" class="font-display text-token-lg text-ink">
        要讀的
        <span class="ml-2 text-token-sm tabular-nums text-ink-faint">{kept.value.size} 篇</span>
      </h2>
      <p class="mb-4 mt-1 text-token-sm leading-relaxed text-ink-muted">你留下來準備讀的文章，照標記時間排列。</p>
      {kept.value.size > 0 ? kept.value.list.map(r => <MarkRow key={r.id} record={r} today={today.value} marks={kept.value} />) : <p class="py-6 text-token-sm text-ink-muted">還沒有要讀的文章。按文章列上的「留著」，它就不會隨資料更新消失。</p>}
    </section>;
    };
  }
});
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
const dayTabId = i => `day${i}`;
const WeekEvents = defineComponent({
  name: "WeekEvents",
  props: {
    today: null,
    day: null,
    onDayChange: null,
    inView: null,
    going: null,
    went: null,
    registered: null
  },
  setup(_props, {
    slots: _slots
  }) {
    const today = computed(() => _props.today);
    const day = computed(() => _props.day);
    const onDayChange = computed(() => _props.onDayChange);
    const inView = computed(() => _props.inView);
    const going = computed(() => _props.going);
    const went = computed(() => _props.went);
    const registered = computed(() => _props.registered);
    const _derived1 = computed(() => {
      const week = Array.from({
        length: WEEK_DAYS
      }, (_, i) => addDays(today.value, i));
      const inWeek = events.filter(e => inView.value(e) && week.some(d => occursOn(e, d)));
      const byTime = (a, b) => (a.time ?? '99:99').localeCompare(b.time ?? '99:99') || a.title.localeCompare(b.title, 'zh-Hant');
      return {
        // 這一週之前就開始的：整週都在，不屬於某一天。
        ongoing: inWeek.filter(e => e.date < today.value).sort((a, b) => (a.endDate ?? a.date).localeCompare(b.endDate ?? b.date)),
        days: week.map((date, i) => ({
          date,
          id: dayTabId(i),
          rows: inWeek.filter(e => e.date === date).sort(byTime)
        })),
        total: inWeek.length
      };
    });
    const ongoing = computed(() => _derived1.value.ongoing);
    const days = computed(() => _derived1.value.days);
    const total = computed(() => _derived1.value.total);
    const missed = computed(() => pastEvents.filter(inView.value));
    const tabs = computed(() => [{
      id: 'all',
      label: '本週全覽',
      count: total.value
    }, {
      id: 'ongoing',
      label: '整週都在',
      count: ongoing.value.length
    }, ...days.value.map(({
      date,
      id,
      rows
    }, i) => ({
      id,
      label: i === 0 ? '今天' : i === 1 ? '明天' : `${md(date)}（${weekdayOf(date)}）`,
      count: rows.length
    })), {
      id: 'missed',
      label: '剛結束的',
      count: missed.value.length
    }]);
    const selected = computed(() => tabs.value.find(t => t.id === day.value) ?? tabs.value[2]);
    const selectedDay = computed(() => days.value.find(d => d.id === selected.value.id));
    return () => {
      return <section class="mt-4">
      <p class="max-w-2xl text-token-sm leading-relaxed text-ink">
        今天起 {WEEK_DAYS} 天的實體活動，共 {total.value} 場。這一週之前就開始、還沒結束的收在「整週都在」，
        其餘按開始的那一天分。
      </p>
      <Tabs variant="underline" label="這一週的日期" value={selected.value.id} onChange={onDayChange.value} class="mt-5" items={tabs.value} />

      {selected.value.id === 'all' ? <>
          <OngoingBlock rows={ongoing.value} today={today.value} going={going.value} went={went.value} registered={registered.value} headingId="week-events" />
          {days.value.map(({
            date,
            rows
          }, i) => <DayBlock key={date} date={date} rows={rows} today={today.value} relative={i === 0 ? '今天' : i === 1 ? '明天' : null} going={going.value} went={went.value} registered={registered.value} />)}
        </> : selected.value.id === 'ongoing' ? <OngoingBlock rows={ongoing.value} today={today.value} going={going.value} went={went.value} registered={registered.value} headingId="week-events" /> : selected.value.id === 'missed' ? <MissedEvents today={today.value} rows={missed.value} going={going.value} went={went.value} registered={registered.value} /> : <DayBlock date={selectedDay.value.date} rows={selectedDay.value.rows} today={today.value} relative={selected.value.label === '今天' || selected.value.label === '明天' ? selected.value.label : null} going={going.value} went={went.value} registered={registered.value} headingId="week-events" withNote />}
    </section>;
    };
  }
});
/* 這一週之前就開始、還沒結束的那些。全覽與它自己那一格共用同一份寫法。 */
const OngoingBlock = defineComponent({
  name: "OngoingBlock",
  props: {
    rows: null,
    today: null,
    going: null,
    went: null,
    registered: null,
    headingId: null
  },
  setup(_props, {
    slots: _slots
  }) {
    const rows = computed(() => _props.rows);
    const today = computed(() => _props.today);
    const going = computed(() => _props.going);
    const went = computed(() => _props.went);
    const registered = computed(() => _props.registered);
    const headingId = computed(() => _props.headingId);
    return () => {
      return <div class="mt-8">
      <h2 id={headingId.value} class="font-display text-token-lg text-ink">
        整週都在
        <span class="ml-2 text-token-sm tabular-nums text-ink-faint">{rows.value.length} 場</span>
      </h2>
      <p class="mb-4 mt-1 text-token-sm leading-relaxed text-ink-muted">
        這一週之前就開始、還沒結束的展覽與長期計畫，照結束日排，先結束的在前面。
      </p>
      {rows.value.length > 0 ? rows.value.map(event => <EventRow key={event.id} event={event} today={today.value} showSource going={going.value} went={went.value} registered={registered.value} />) : <p class="py-6 text-token-sm text-ink-muted">這一週沒有從先前延續下來的活動。</p>}
    </div>;
    };
  }
});
/* 某一天開始的那些。 */
const DayBlock = defineComponent({
  name: "DayBlock",
  props: {
    date: null,
    rows: null,
    today: null,
    relative: null,
    going: null,
    went: null,
    registered: null,
    headingId: null,
    withNote: {
      default: () => false
    }
  },
  setup(_props, {
    slots: _slots
  }) {
    const date = computed(() => _props.date);
    const rows = computed(() => _props.rows);
    const today = computed(() => _props.today);
    const relative = computed(() => _props.relative);
    const going = computed(() => _props.going);
    const went = computed(() => _props.went);
    const registered = computed(() => _props.registered);
    const headingId = computed(() => _props.headingId);
    const withNote = computed(() => _props.withNote);
    return () => {
      return <div class="mt-8">
      <h2 id={headingId.value ?? `day-${date.value}`} class="font-display text-token-lg text-ink">
        {dateText({
            date: date.value,
            allDay: true
          })}
        <span class="ml-2 text-token-sm tabular-nums text-ink-faint">
          {relative.value ? `${relative.value} · ` : ''}
          {rows.value.length} 場
        </span>
      </h2>
      {withNote.value ? <p class="mb-4 mt-1 text-token-sm leading-relaxed text-ink-muted">
          這一天開始的活動，依開始時間排列。整週都開著的收在「整週都在」，不在這裡重複一次。
        </p> : null}
      {rows.value.length > 0 ? <div class={withNote.value ? '' : 'mt-3'}>
          {rows.value.map(event => <EventRow key={event.id} event={event} today={today.value} showSource going={going.value} went={went.value} registered={registered.value} />)}
        </div> : <p class="mt-2 text-token-sm text-ink-muted">這一天沒有新開始的活動。</p>}
    </div>;
    };
  }
});
/*
 * 剛結束的。
 *
 * 一場活動一過就從站上消失，於是「那天沒去成的那場是什麼」再也查不回來——而沒去成的理由
 * 多半是時間不湊巧，不是不想去。資料倉往回送 30 天的學術活動（見 sync-to-canvas 的
 * pastEvents），這一塊把它們列出來，仍然按得了「我去了」，也還看得到活動圖與摘要。
 *
 * 它是這一週那排次分頁的最後一格：時間軸的另一端，跟「整週都在」一頭一尾。
 */
const MissedEvents = defineComponent({
  name: "MissedEvents",
  props: {
    today: null,
    rows: null,
    going: null,
    went: null,
    registered: null
  },
  setup(_props, {
    slots: _slots
  }) {
    const today = computed(() => _props.today);
    const rows = computed(() => _props.rows);
    const going = computed(() => _props.going);
    const went = computed(() => _props.went);
    const registered = computed(() => _props.registered);
    return () => {
      return <div class="mt-6">
      <h2 id="week-events" class="font-display text-token-lg text-ink">
        剛結束的
        <span class="ml-2 text-token-sm tabular-nums text-ink-faint">{rows.value.length} 場</span>
      </h2>
      <p class="mb-4 mt-1 text-token-sm leading-relaxed text-ink-muted">
        過去 30 天已經辦完的學術活動。時間沒排開而錯過的，在這裡還找得到，也還能按「我去了」。
      </p>
      {rows.value.length > 0 ? rows.value.map(event => <EventRow key={event.id} event={event} today={today.value} showSource going={going.value} went={went.value} registered={registered.value} ended />) : <p class="py-6 text-token-sm text-ink-muted">過去 30 天沒有已結束的學術活動。</p>}
    </div>;
    };
  }
}); // 頁尾的資料來源：資料從哪裡來、看不到什麼。上一輪它從 5 列長到 27 列，版面照會繼續長來排。
// 展開狀態用 useExpandedSet，初值是展開；內容留在 DOM 裡，收起來只是隱藏版面。
const Provenance = defineComponent({
  name: "Provenance",
  props: {},
  setup(_props, {
    slots: _slots
  }) {
    const {
      isOpen,
      toggle
    } = useExpandedSet(['sources']);
    const open = computed(() => isOpen('sources'));
    return () => {
      return <section class="mt-16 border-t border-line pt-6">
      <h2 id="sources" class="font-display text-token-lg text-ink">
        <button type="button" onClick={() => toggle('sources')} aria-expanded={open.value} aria-controls="sources-body" class="flex w-full items-center gap-2 text-left transition-colors duration-fast hover:text-accent">
          <ChevronDown size={16} class={`shrink-0 text-ink-muted transition-transform duration-fast ${open.value ? '' : '-rotate-90'}`} />
          <span>資料來源</span>
          <span class="text-token-sm tabular-nums text-ink-muted">{sources.length} 個來源</span>
        </button>
      </h2>
      <div id="sources-body" hidden={!open.value}>
        <h3 class="mt-4 font-display text-token-base text-ink">資料來自哪裡</h3>
        <p class="mb-4 mt-1 text-token-sm leading-relaxed text-ink-muted">
          {breakdown(sources, s => s.collection).map(x => x.n).join(' 個來源給活動、')} 個來源給讀的東西，
          分成 {[...new Set(sources.map(s => s.kind))].length} 種類別。
        </p>
        <dl>
          {sources.map(s => <div key={s.id} class="grid grid-cols-1 gap-x-4 border-b border-line-soft py-2.5 sm:grid-cols-[9rem_minmax(0,1fr)]">
              <dt class="text-token-sm text-ink">
                {s.label}
                <span class="ml-1.5 text-token-xs text-ink-muted">{s.kind}</span>
              </dt>
              <dd class="text-token-xs leading-relaxed text-ink-muted">
                {s.note}
                <div class="tabular-nums">
                  {(s.collection === 'events' ? [`未來或進行中 ${s.upcoming} 場`, `歷來累積 ${s.recorded.toLocaleString()} 場`, s.hosts ? `${s.hosts} 個主辦單位` : null, s.citiesRecorded ? `涵蓋 ${s.citiesRecorded} 個城市` : null, s.defaultCity ? `這裡只列${s.defaultCity}` : null, s.registrationChecked ? `查清楚進場方式的 ${s.registrationChecked} 場` : null] : [`這裡列出 ${s.sent} 篇`, `歷來累積 ${s.recorded} 篇`, `最新 ${s.newest}`]).filter(Boolean).join(' · ')}
                </div>
              </dd>
            </div>)}
        </dl>

        <h3 id="blind-spots" class="mt-8 font-display text-token-base text-ink">
          這裡看不到什麼
        </h3>
        <p class="mt-1 text-token-sm leading-relaxed text-ink-muted">下列來源或內容目前沒有收錄。</p>
        <dl class="mt-4">
          {blindSpots.map(s => <div key={s.id} class="border-b border-line-soft py-2.5">
              <dt class="text-token-sm text-ink">{s.title}</dt>
              <dd class="mt-0.5 text-token-xs leading-relaxed text-ink-muted">{s.detail}</dd>
            </div>)}
        </dl>
      </div>
    </section>;
    };
  }
});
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
  lectures: MY_EVENTS_VIEW
};
const KNOWN_VIEWS = new Set([READING_VIEW, WEEK_EVENTS_VIEW, MY_EVENTS_VIEW, KEPT_VIEW]);
const SPAN_UNREAD = 'unread';
const SPAN_WEEK = 'w7';
const SPAN_MONTH = 'd30';
export default defineComponent({
  name: "Brief",
  props: {},
  setup(_props, {
    slots: _slots
  }) {
    const {
      scale: scale,
      setScale: setScale
    } = useFontScale();
    const {
      values: _tabs,
      setValues: setTabs
    } = useTabParams({
      view: WEEK_EVENTS_VIEW,
      activityDay: 'day0',
      span: SPAN_UNREAD,
      sources: defaultEventSources.map(s => s.id).join(','),
      hosts: 'followed'
    });
    const viewParam = computed(() => _tabs.value.view);
    const activityDay = computed(() => _tabs.value.activityDay);
    const span = computed(() => _tabs.value.span);
    const sourceParam = computed(() => _tabs.value.sources);
    const hosts = computed(() => _tabs.value.hosts);
    const view = computed(() => KNOWN_VIEWS.has(viewParam.value) ? viewParam.value : LEGACY_VIEW[viewParam.value] ?? WEEK_EVENTS_VIEW);
    const readingSpan = computed(() => viewParam.value === 'month' && span.value === SPAN_UNREAD ? SPAN_MONTH : viewParam.value === 'week' && span.value === SPAN_UNREAD ? SPAN_WEEK : span.value);
    const readingDays = computed(() => readingSpan.value === SPAN_MONTH ? 30 : 7);
    const unreadOnly = computed(() => readingSpan.value !== SPAN_WEEK && readingSpan.value !== SPAN_MONTH);
    const [radio, setRadio] = usePersistedFlag('canvaslab:brief:week:radio');
    const {
      marks: seen,
      add: markSeen
    } = useSeen();
    const kept = useKept();
    const going = useGoing();
    const went = useWent();
    const registered = useRegistered();
    const clock = computed(() => taipeiClock());
    const today = computed(() => clock.value.date);
    const selectedSources = computed(() => {
      if (sourceParam.value === 'all') return eventSources.map(s => s.id);
      if (sourceParam.value === 'none') return []; // 全不選是合法狀態，內容區有它自己的空狀態
      const ids = sourceParam.value.split(',').filter(id => eventSources.some(s => s.id === id));
      return ids.length ? ids : defaultEventSources.map(s => s.id);
    });
    const writeSources = ids => {
      const ordered = eventSources.filter(s => ids.includes(s.id)).map(s => s.id);
      setTabs({
        sources: ordered.length === 0 ? 'none' : ordered.length === eventSources.length ? 'all' : ordered.join(',')
      }, {
        scroll: 'preserve'
      });
    };
    const followedSources = computed(() => new Set(followed.map(f => f.source)));
    const hostSwitchApplies = computed(() => selectedSources.value.some(id => followedSources.value.has(id)));
    const inView = e => {
      if (!selectedSources.value.includes(e.source)) return false;
      if (hosts.value === 'followed' && followedSources.value.has(e.source) && !isFollowed(e)) return false;
      return true;
    };
    const unreadItems = computed(() => items.filter(i => !seen.value.has(i.id)));
    const readingItems = computed(() => unreadOnly.value ? unreadItems.value : items.filter(i => itemInWindow(i, today.value, readingDays.value)));
    const pool = computed(() => ({
      items: readingItems.value,
      events: []
    }));
    const full = computed(() => unreadOnly.value);
    const weekEventCount = computed(() => {
      const week = Array.from({
        length: WEEK_DAYS
      }, (_, i) => addDays(today.value, i));
      return events.filter(e => inView(e) && week.some(d => occursOn(e, d))).length;
    });
    const segments = computed(() => segmentMyEvents({
      going: going.list,
      registered: registered.list,
      went: went.list,
      today: today.value,
      nowTime: clock.value.time,
      liveOf
    }));
    const myCount = computed(() => segments.value.registered.length + segments.value.going.length + segments.value.attended.length + segments.value.unmarked.length);
    const closing = computed(() => closingRows(events, {
      today: today.value,
      nowTime: clock.value.time,
      windowDays: URGENT_WINDOW,
      entryOf,
      inDefaultView
    }));
    const closingCount = computed(() => closing.value.untilFull.length + closing.value.core.length);
    onMounted(() => {
      watch(() => [], (_next, _previous, onCleanup) => {
        const cleanup = (() => {
          document.title = '簡報';
        })();
        if (typeof cleanup === "function") onCleanup(cleanup);
      }, {
        immediate: true,
        flush: "post"
      });
    });

    // 舊網址 ?view=sources：頁尾的資料來源是同一頁的一段，捲過去。
    onMounted(() => {
      watch(() => [viewParam.value], (_next, _previous, onCleanup) => {
        const cleanup = (() => {
          if (viewParam.value === 'sources') document.getElementById('sources')?.scrollIntoView();
        })();
        if (typeof cleanup === "function") onCleanup(cleanup);
      }, {
        immediate: true,
        flush: "post"
      });
    });
    return () => {
      return <div class="brief-root">
      <DashboardLayout scale={scale.value} headerRight={<>
            <FontSizeControl scale={scale.value} onChange={setScale} />
            <AppearanceMenu />
            <AccountControl />
          </>} eyebrow="Brief" title="簡報" summary="收集值得看的內容與台北實體活動。活動往前看，讀的東西往回看；我的活動與要讀的保存個人標記。" tabs={{
          label: '簡報分頁',
          value: view.value,
          onChange: v => setTabs({
            view: v
          }, {
            scroll: 'top'
          }),
          items: [{
            id: WEEK_EVENTS_VIEW,
            label: '活動',
            count: weekEventCount.value
          }, {
            id: READING_VIEW,
            label: '讀的東西',
            count: unreadItems.value.length
          }, {
            id: MY_EVENTS_VIEW,
            label: '我的活動',
            count: myCount.value
          }, {
            id: KEPT_VIEW,
            label: '要讀的',
            count: kept.size
          }]
        }} leftRailTop={view.value === WEEK_EVENTS_VIEW ? <nav class="mb-6 text-token-xs">
              {closingCount.value > 0 ? <a href="#closing" class="mb-4 flex items-baseline gap-1.5 border-l-2 border-warn pl-3 leading-snug text-ink-muted transition-colors duration-fast hover:text-ink">
                  <span>即將截止 · {closingCount.value} 件</span>
                </a> : null}
              <SourceFilter sources={eventSources} selectedIds={selectedSources.value} onChange={writeSources} radio={radio.value} onRadioChange={setRadio} countOf={id => events.filter(e => e.source === id).length} />
              {hostSwitchApplies.value ? <>
                  <p class="mb-2 mt-4 font-accent uppercase tracking-[0.12em] text-ink-faint">主辦單位（中研院）</p>
                  <Tabs variant="quiet" label="主辦單位（中研院）" value={hosts.value} onChange={v => setTabs({
              hosts: v
            }, {
              scroll: 'preserve'
            })} class="!flex-col !items-start gap-0.5" items={[{
              id: 'followed',
              label: `精選 ${followed.length} 個`
            }, {
              id: 'all',
              label: '全部'
            }]} />
                </> : null}
              <p class="mt-4 leading-relaxed text-ink-muted">
                選了誰在網址裡，切上面的日期不會把它換掉。
              </p>
            </nav> : null} refreshKey={`${view.value}-${readingSpan.value}`}>
        {view.value === WEEK_EVENTS_VIEW ? <>
            <ClosingSoon closing={closing.value} today={today.value} going={going} went={went} registered={registered} />
            <div class="mt-12 border-t border-line pt-8">
              <WeekEvents today={today.value} day={activityDay.value} inView={inView} onDayChange={next => setTabs({
                activityDay: next
              }, {
                scroll: 'preserve'
              })} going={going} went={went} registered={registered} />
            </div>
          </> : <>
            {/* 錯過就沒了的東西不能藏在分頁後面，所以其餘分頁留一行連回活動頁。 */}
            {closingCount.value > 0 ? <button type="button" id="closing" onClick={() => setTabs({
              view: WEEK_EVENTS_VIEW
            }, {
              scroll: 'top'
            })} class="mb-8 flex w-full items-baseline gap-2 border-l-2 border-warn pl-3 text-left text-token-sm leading-snug text-ink-muted transition-colors duration-fast hover:text-ink">
                <span>未來 {URGENT_WINDOW} 天截止 · {closingCount.value} 件。到活動頁查看。</span>
              </button> : null}

            {view.value === READING_VIEW ? <>
                <Tabs variant="underline" label="讀的東西的範圍" value={unreadOnly.value ? SPAN_UNREAD : readingSpan.value} onChange={v => setTabs({
                view: READING_VIEW,
                span: v
              }, {
                scroll: 'preserve'
              })} items={[{
                id: SPAN_UNREAD,
                label: '未讀',
                count: unreadItems.value.length
              }, ...WINDOWS.map(w => ({
                id: w.days === 30 ? SPAN_MONTH : SPAN_WEEK,
                label: `這 ${w.days} 天`,
                count: items.filter(i => itemInWindow(i, today.value, w.days)).length
              }))]} />
                {unreadOnly.value ? <DailyHead pool={pool.value} onMarkSeen={() => markSeen(pool.value.items.map(i => i.id))} /> : <p class="mt-5 text-token-sm leading-relaxed text-ink-muted">
                    最近 {readingDays.value} 天出的 {pool.value.items.length} 篇，照它出來的時間往回看。每個來源列出前{' '}
                    {PREVIEW_PER_SOURCE} 件；全部 {items.length} 篇（可依來源與有沒有摘要篩）在{' '}
                    <Link to="/brief/reading" class="text-accent underline underline-offset-2">
                      讀的東西
                    </Link>
                    那一頁。
                  </p>}
                {itemSections.map(sec => <ItemKindSection key={sec.kind} sec={sec} today={today.value} pool={pool.value} full={full.value} first={false} kept={kept} />)}
                {pool.value.items.length === 0 ? <p class="mt-6 text-token-sm leading-relaxed text-ink-muted">
                    {unreadOnly.value ? `這一批已全部標為已讀。「這 7 天」與「這 30 天」仍保留近期的文章，「讀的東西」那一頁保留全部 ${items.length} 篇。` : '這段期間沒有資料。'}
                  </p> : null}
              </> : view.value === MY_EVENTS_VIEW ? <MyEvents segments={segments.value} today={today.value} going={going} went={went} registered={registered} /> : <KeptMarks today={today.value} kept={kept} />}
          </>}

        <Provenance />
      </DashboardLayout>
    </div>;
    };
  }
});
/*
 * 日報的抬頭與「標為已讀」。
 *
 * **不自動標。** 打開頁面就把畫面上的東西記成看過，日報會在你看它的那一秒清空，重新整理
 * 就什麼都不剩——那不是讀完，那是弄丟。標記是一個動作，要按。
 *
 * 第一次來的人，這裡會是全部 247 篇。那是對的：你確實一篇都沒看過。
 */
const DailyHead = defineComponent({
  name: "DailyHead",
  props: {
    pool: null,
    onMarkSeen: null
  },
  setup(_props, {
    slots: _slots
  }) {
    const pool = computed(() => _props.pool);
    const onMarkSeen = computed(() => _props.onMarkSeen);
    const n = computed(() => pool.value.items.length);
    return () => {
      if (n.value === 0) return null;
      return <div class="mt-4 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
      <p class="min-w-0 flex-1 text-token-sm leading-relaxed text-ink-muted">
        尚未標為已讀：{n.value} 篇。
        NBER、IMF 僅提供月份，因此不以補記的每月 1 日判定每日新增。
      </p>
      <button type="button" onClick={onMarkSeen.value} class="shrink-0 rounded-token-sm border border-line-soft px-2 py-1 text-token-xs text-ink-muted transition-colors duration-fast hover:border-line hover:text-ink">
        這 {n.value} 篇標為已讀
      </button>
    </div>;
    };
  }
});
