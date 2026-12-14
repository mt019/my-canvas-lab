import { defineComponent, shallowRef, computed } from "vue";
import { useFontScale } from '../../components/FontSizeControl';
import './brief.css';
import SiteHeader from '../../components/SiteHeader';
import ArticleLayout from '../../components/lab/ArticleLayout';
import SourceFilter, { usePersistedFlag } from '../../components/lab/SourceFilter';
import Tabs, { useTabParams } from '../../components/lab/Tabs';
import EventRow from './_EventRow';
import { useGoing, useRegistered, useWent } from './marks';
import { ENTRY_LABEL, URGENT_WINDOW, blindSpots, defaultEventSources, entryOf, eventSources, events, followed, isFollowed, md, monthKey, monthLabel, needsAction, sourceLabel, todayInTaipei, weekStart } from './data';

/*
 * 活動曆：把同一批場次換個軸去看的地方。門口（/brief）回答「有什麼快關門了」，這裡回答
 * 「某個主辦單位什麼時候有東西」「八月到底排得多滿」——那是兩種問題，需要兩種形狀。
 *
 * 一份資料，三種看法（條列／月曆／交叉表），不是三頁也不是三份資料。看法與篩選一律進
 * 網址，切看法不會把篩選弄丟。
 *
 * 這頁自己算的只有「剩幾天」，其餘每個字都來自資料倉。
 *
 * 沒有徽章、沒有色塊、沒有卡片。分層靠對齊、留白與墨色深淺。
 *
 * **來源是可以切的，不是寫死的。** 上一版的篩選只有「我關注的／全部來源」兩顆按鈕，而
 * 「全部來源」是把 444 檔售票節目倒進同一條清單，中研院那 70 場當場被沖掉；說明文字還寫著
 * 「切到全院就找得到」——OPENTIX 跟 NCTS 沒有「院」。來源清單從資料長出來，加一個來源是
 * 資料倉加一筆，這裡不用改。
 */

const ENTRY_ORDER = ['deadline', 'untilFull', 'open', 'ticketed', 'unknown'];
const HOST_FALLBACK = '（來源沒給主辦單位）';
const ROW_AXES = [{
  id: 'host',
  label: '主辦',
  of: e => e.host ?? HOST_FALLBACK
}, {
  id: 'source',
  label: '來源',
  of: e => sourceLabel(e.source)
}, {
  id: 'kind',
  label: '類型',
  of: e => e.kind ?? '（未註明）'
}, {
  id: 'entry',
  label: '進場方式',
  of: e => ENTRY_LABEL[entryOf(e)]
}];
const COL_AXES = [{
  id: 'week',
  label: '週',
  of: e => weekStart(e.date),
  label_: k => md(k)
}, {
  id: 'month',
  label: '月',
  of: e => monthKey(e.date),
  label_: k => `${Number(k.slice(5, 7))} 月`
}];
const DEFAULT_SOURCES = defaultEventSources.map(s => s.id).join(',');
/* 有指名主辦單位的來源才需要「我關注的／全部」這個開關——NCTS 只有一個主辦單位，
   給它一顆「我關注的」按鈕是家具不是篩選。 */
const FOLLOWED_SOURCES = new Set(followed.map(f => f.source));

/*
 * 月曆。想看的是時間怎麼排——同一週擠了三場、或整個八月只有兩場，這種事寫成清單讀不出來，
 * 畫成格子一眼就看到。
 *
 * 格子放的是**開始日**。跨日的東西只在它開始那天出現：一檔開到 2030 年的常設展要是每天
 * 都畫一格，整個月曆就只剩它。所以底下那行字要照實講，別讓人以為格子是空的就沒事。
 */
const CalendarView = defineComponent({
  name: "CalendarView",
  props: {
    events: null,
    today: null
  },
  setup(_props, {
    slots: _slots
  }) {
    const shown = computed(() => _props.events);
    const today = computed(() => _props.today);
    const months = computed(() => {
      const keys = [...new Set(shown.value.map(e => monthKey(e.date)))].sort();
      return keys.map(k => ({
        key: k,
        events: shown.value.filter(e => monthKey(e.date) === k)
      }));
    });
    const closingDays = computed(() => {
      const m = new Map();
      for (const e of shown.value) {
        if (!e.closesAt || !needsAction(e, today.value)) continue;
        if (!m.has(e.closesAt)) m.set(e.closesAt, []);
        m.get(e.closesAt).push(e);
      }
      return m;
    });
    return () => {
      if (shown.value.length === 0) return null;
      return <div>
      {months.value.map(({
          key,
          events: inMonth
        }) => {
          const first = new Date(`${key}-01T00:00:00Z`);
          const lead = (first.getUTCDay() + 6) % 7;
          const total = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
          const cells = [...Array(lead).fill(null), ...Array.from({
            length: total
          }, (_, i) => i + 1)];
          return <div key={key} class="mb-8">
            <h3 id={`m-${key}`} class="mb-2 font-display text-token-base text-ink">
              {monthLabel(key)}
              <span class="ml-2 text-token-xs text-ink-faint">{inMonth.length} 場</span>
            </h3>
            <div class="grid grid-cols-7 border-l border-t border-line-soft">
              {['一', '二', '三', '四', '五', '六', '日'].map(w => <div key={w} class="border-b border-r border-line-soft px-1 py-1 text-token-xs text-ink-faint">
                  {w}
                </div>)}
              {cells.map((n, i) => {
                if (n == null) return <div key={`x${i}`} class="min-h-[4.5rem] border-b border-r border-line-soft" />;
                const date = `${key}-${String(n).padStart(2, '0')}`;
                const onDay = inMonth.filter(e => e.date === date);
                const closing = closingDays.value.get(date) ?? [];
                const isToday = date === today.value;
                return <div key={date} class="min-h-[4.5rem] border-b border-r border-line-soft px-1 py-1 align-top">
                    <div class="mb-0.5 text-token-xs tabular-nums leading-none">
                      <span class={[isToday ? 'rounded border border-line-strong px-1 py-0.5 font-medium text-ink' : '', onDay.length || closing.length ? 'text-ink' : 'text-ink-faint/50', closing.length ? 'border-b-2 border-accent' : ''].join(' ')}>
                        {n}
                      </span>
                    </div>
                    {closing.map(e => <div key={`c-${e.id}`} class="mb-0.5 text-[10px] leading-tight text-ink">
                        {e.closesAtKind}：{e.title.slice(0, 8)}
                        {e.title.length > 8 ? '…' : ''}
                      </div>)}
                    {onDay.slice(0, 2).map(e => <a key={e.id} href={e.detailUrl ?? undefined} target="_blank" rel="noreferrer" title={`${e.time ?? ''} ${e.title}${e.speaker ? ` — ${e.speaker}` : ''}`} class="mb-0.5 block text-[10px] leading-tight text-ink-muted transition-colors duration-fast hover:text-accent">
                        {e.allDay ? '' : `${e.time} `}
                        {e.title.slice(0, 12)}
                        {e.title.length > 12 ? '…' : ''}
                        {e.endDate && e.endDate !== e.date ? ` 至${md(e.endDate)}` : ''}
                      </a>)}
                    {onDay.length > 2 ? <div class="text-[10px] leading-tight text-ink-faint">＋{onDay.length - 2} 場</div> : null}
                  </div>;
              })}
            </div>
          </div>;
        })}
      <p class="text-token-xs leading-relaxed text-ink-faint">
        畫線的日子有門要關（報名截止或售票結束），框起來的是今天。格子放的是開始日——跨日的東西
        只在開始那天出現，標「至 X/X」；已經開始的那些不會在今天的格子裡。格子跟著左邊的篩選走。
      </p>
    </div>;
    };
  }
});
/*
 * 交叉表。同一批場次換一個軸去看：哪個主辦單位什麼時候有東西、哪一類的活動集中在哪幾週。
 *
 * 這不是把等差數列丟進桶子裡（那種圖分佈一定是平的，畫了等於沒畫）；列軸是真的類別、
 * 格子是真的場次數，疏密本身就是內容——近史所八月初擠了一整批，統計所整個秋天只有兩場，
 * 這在清單上讀不出來。
 *
 * 類型（kind）這個軸不跨來源合併：「演講或講座」與「音樂」本來就不是同一套分類，硬併成
 * 一套就是編的。它們在表上各佔一列，這樣才看得出哪一套是誰的。
 */
const PivotView = defineComponent({
  name: "PivotView",
  props: {
    events: null,
    today: null,
    rows: null,
    cols: null,
    onPick: null,
    picked: null,
    going: null,
    went: null,
    registered: null
  },
  setup(_props, {
    slots: _slots
  }) {
    const shown = computed(() => _props.events);
    const today = computed(() => _props.today);
    const rows = computed(() => _props.rows);
    const cols = computed(() => _props.cols);
    const onPick = computed(() => _props.onPick);
    const picked = computed(() => _props.picked);
    const going = computed(() => _props.going);
    const went = computed(() => _props.went);
    const registered = computed(() => _props.registered);
    const rowAxis = computed(() => ROW_AXES.find(a => a.id === rows.value) ?? ROW_AXES[0]);
    const colAxis = computed(() => COL_AXES.find(a => a.id === cols.value) ?? COL_AXES[0]);
    const _derived1 = computed(() => {
      const cells = new Map();
      const rowTotals = new Map();
      const colSet = new Set();
      for (const e of shown.value) {
        const r = rowAxis.value.of(e);
        const c = colAxis.value.of(e);
        const k = `${r} ${c}`;
        if (!cells.has(k)) cells.set(k, []);
        cells.get(k).push(e);
        rowTotals.set(r, (rowTotals.get(r) ?? 0) + 1);
        colSet.add(c);
      }
      return {
        rowKeys: [...rowTotals.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([r]) => r),
        colKeys: [...colSet].sort(),
        cells
      };
    });
    const rowKeys = computed(() => _derived1.value.rowKeys);
    const colKeys = computed(() => _derived1.value.colKeys);
    const cells = computed(() => _derived1.value.cells);
    const pickedEvents = computed(() => picked.value ? cells.value.get(picked.value) ?? [] : []);
    return () => {
      if (shown.value.length === 0) return null;
      return <div>
      <div class="overflow-x-auto">
        <table class="w-full border-collapse text-token-xs tabular-nums">
          <thead>
            <tr>
              <th class="border-b border-line px-2 py-1 text-left font-normal text-ink-faint">
                {rowAxis.value.label} ＼ {colAxis.value.label}
              </th>
              {colKeys.value.map(c => <th key={c} class="border-b border-line px-2 py-1 text-right font-normal text-ink-muted">
                  {colAxis.value.label_(c)}
                </th>)}
              <th class="border-b border-line px-2 py-1 text-right font-normal text-ink-faint">計</th>
            </tr>
          </thead>
          <tbody>
            {rowKeys.value.map(r => {
                const total = colKeys.value.reduce((s, c) => s + (cells.value.get(`${r} ${c}`)?.length ?? 0), 0);
                return <tr key={r}>
                  <th class="whitespace-nowrap border-b border-line-soft px-2 py-1 text-left font-normal text-ink-muted">
                    {r}
                  </th>
                  {colKeys.value.map(c => {
                    const key = `${r} ${c}`;
                    const list = cells.value.get(key) ?? [];
                    const act = list.some(e => needsAction(e, today.value));
                    return <td key={c} class="border-b border-line-soft px-2 py-1 text-right">
                        {list.length === 0 ? <span class="text-ink-faint/40">·</span> : <button type="button" onClick={() => onPick.value(picked.value === key ? null : key)} class={`transition-colors duration-fast hover:text-accent ${picked.value === key ? 'font-medium text-accent underline underline-offset-2' : 'text-ink'}`}>
                            {list.length}
                            {act ? <span class="text-accent">*</span> : null}
                          </button>}
                      </td>;
                  })}
                  <td class="border-b border-line-soft px-2 py-1 text-right text-ink-faint">{total}</td>
                </tr>;
              })}
          </tbody>
        </table>
      </div>
      <p class="mt-2 text-token-xs leading-relaxed text-ink-faint">
        標 * 的格子裡有這 {URGENT_WINDOW} 天要關的門，或是額滿為止的報名。點數字看那一格是哪幾場。
        欄軸放的是開始日。
      </p>

      {picked.value ? <div class="mt-6">
          <h3 class="mb-1 font-display text-token-base text-ink">
            {picked.value.split(' ')[0]} · {colAxis.value.label_(picked.value.split(' ')[1])}
            <span class="ml-2 text-token-xs text-ink-faint">{pickedEvents.value.length} 場</span>
          </h3>
          {pickedEvents.value.map(e => <EventRow key={e.id} event={e} today={today.value} showSource going={going.value} went={went.value} registered={registered.value} />)}
        </div> : null}
    </div>;
    };
  }
});
export default defineComponent({
  name: "Events",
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
      mode: 'list',
      sources: DEFAULT_SOURCES,
      hosts: 'followed',
      rows: 'host',
      cols: 'week'
    });
    const mode = computed(() => _tabs.value.mode);
    const sourceParam = computed(() => _tabs.value.sources);
    const hosts = computed(() => _tabs.value.hosts);
    const rows = computed(() => _tabs.value.rows);
    const cols = computed(() => _tabs.value.cols);
    const query = shallowRef('');
    const picked = shallowRef(null);
    const [radio, setRadio] = usePersistedFlag('canvaslab:brief:events:radio');
    const going = useGoing();
    const went = useWent();
    const registered = useRegistered();
    const today = computed(() => todayInTaipei());
    const selected = computed(() => {
      if (sourceParam.value === 'all') return eventSources.map(s => s.id);
      if (sourceParam.value === 'none') return []; // 全不選是合法狀態，內容區有空狀態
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
      picked.value = null;
    };
    const hostSwitchApplies = computed(() => selected.value.some(id => FOLLOWED_SOURCES.has(id)));
    const shown = computed(() => {
      const q = query.value.trim();
      return events.filter(e => {
        if (!selected.value.includes(e.source)) return false;
        if (hosts.value === 'followed' && FOLLOWED_SOURCES.has(e.source) && !isFollowed(e)) return false;
        if (!q) return true;
        return [e.speaker, e.organizers, e.title, e.host, e.venue, e.series].filter(Boolean).some(f => f.includes(q));
      });
    });
    const byMonth = computed(() => {
      const sorted = [...shown.value].sort((a, b) => a.date.localeCompare(b.date));
      const out = [];
      for (const e of sorted) {
        const k = monthKey(e.date);
        if (out.length === 0 || out[out.length - 1].key !== k) out.push({
          key: k,
          events: [e]
        });else out[out.length - 1].events.push(e);
      }
      return out;
    });
    const perSource = computed(() => eventSources.filter(s => selected.value.includes(s.id)).map(s => ({
      label: s.label,
      n: shown.value.filter(e => e.source === s.id).length
    })).filter(x => x.n > 0));
    const closingCount = computed(() => shown.value.filter(e => needsAction(e, today.value)).length);
    const rail = computed(() => <nav class="text-token-xs">
      <SourceFilter sources={eventSources} selectedIds={selected.value} onChange={writeSources} radio={radio.value} onRadioChange={setRadio} countOf={id => events.filter(e => e.source === id).length} />
      <p class="mb-5 mt-3 leading-relaxed text-ink-faint">
        預設不含{eventSources.filter(s => !s.inDefaultView).map(s => s.label).join('、')}；可在來源篩選中開啟。
      </p>

      {hostSwitchApplies.value ? <>
          <p class="mb-2 font-accent uppercase tracking-[0.12em] text-ink-faint">主辦單位（中研院）</p>
          <Tabs variant="quiet" label="主辦單位（中研院）" value={hosts.value} onChange={v => {
          setTabs({
            hosts: v
          }, {
            scroll: 'preserve'
          });
          picked.value = null;
        }} class="mb-5 !flex-col !items-start gap-0.5" items={[{
          id: 'followed',
          label: `精選 ${followed.length} 個`
        }, {
          id: 'all',
          label: '全部'
        }]} />
        </> : null}

      <p class="mb-2 font-accent uppercase tracking-[0.12em] text-ink-faint">找講者或講題</p>
      <input type="search" value={query.value} onInput={e => query.value = e.target.value} placeholder="例：渡邊浩" class="mb-5 w-full rounded border border-line-soft bg-paper px-2 py-1 text-token-xs text-ink outline-none focus:border-accent" />

      {mode.value === 'pivot' ? <>
          <p class="mb-2 font-accent uppercase tracking-[0.12em] text-ink-faint">列軸</p>
          <Tabs variant="quiet" label="列軸" value={rows.value} onChange={v => {
          setTabs({
            rows: v
          }, {
            scroll: 'preserve'
          });
          picked.value = null;
        }} class="mb-4 !flex-col !items-start gap-0.5" items={ROW_AXES.map(a => ({
          id: a.id,
          label: a.label
        }))} />
          <p class="mb-2 font-accent uppercase tracking-[0.12em] text-ink-faint">欄軸</p>
          <Tabs variant="quiet" label="欄軸" value={cols.value} onChange={v => {
          setTabs({
            cols: v
          }, {
            scroll: 'preserve'
          });
          picked.value = null;
        }} class="mb-5 !flex-col !items-start gap-0.5" items={COL_AXES.map(a => ({
          id: a.id,
          label: a.label
        }))} />
        </> : null}

      <p class="leading-relaxed text-ink-faint">
        篩選不會刪除資料。切換至全部來源或主辦單位即可查看未顯示的場次。
      </p>
    </nav>);
    return () => {
      return <main class="brief-root reading-grain min-h-screen bg-paper pb-10 text-ink" style={{
        '--reader-scale': scale.value
      }}>
      <SiteHeader width="article" scale={scale.value} onScaleChange={setScale} />
      <ArticleLayout title="活動曆" eyebrow="Brief" summary="同一批場次，三種看法：想找特定一場用條列，想看時間怎麼排用月曆，想看誰什麼時候有東西用交叉表。看法與篩選都在網址裡。" nav={rail.value} tocLabel="本頁目次" tocKey={`${mode.value}-${sourceParam.value}-${hosts.value}-${byMonth.value.length}`}>
        <section>
          <h2 id="all-events" class="font-display text-token-lg text-ink">
            場次
            <span class="ml-2 text-token-sm text-ink-faint">{shown.value.length} 場</span>
          </h2>
          <p class="mt-1 text-token-sm leading-relaxed text-ink">
            {perSource.value.map(x => `${x.label} ${x.n} 場`).join('、') || '這個篩選底下沒有場次'}
            {closingCount.value > 0 ? `。其中 ${closingCount.value} 場的門這 ${URGENT_WINDOW} 天要關，或是額滿為止——` : '。'}
            {closingCount.value > 0 ? <a href="/brief#closing" class="text-accent underline underline-offset-2">
                那幾場在門口列著
              </a> : null}
            {closingCount.value > 0 ? '。' : ''}
          </p>

          <div class="mb-5 mt-3">
            <Tabs variant="underline" label="看法" value={mode.value} onChange={v => {
                setTabs({
                  mode: v
                }, {
                  scroll: 'preserve'
                });
                picked.value = null;
              }} items={[{
                id: 'list',
                label: '條列'
              }, {
                id: 'calendar',
                label: '月曆'
              }, {
                id: 'pivot',
                label: '交叉表'
              }]} />
          </div>

          {shown.value.length === 0 ? <p class="py-6 text-token-sm text-ink-muted">
              {query.value ? `「${query.value}」在這個篩選底下沒有場次。` : '這個篩選底下沒有場次。'}
              可切換至全部來源或主辦單位重新查找。
            </p> : mode.value === 'calendar' ? <CalendarView events={shown.value} today={today.value} /> : mode.value === 'pivot' ? <PivotView events={shown.value} today={today.value} rows={rows.value} cols={cols.value} picked={picked.value} onPick={value => {
              picked.value = value;
            }} going={going} went={went} registered={registered} /> : byMonth.value.map(({
              key,
              events: inMonth
            }) => <div key={key} class="mt-6">
                <h3 id={`m-${key}`} class="mb-1 font-display text-token-base text-ink">
                  {monthLabel(key)}
                  <span class="ml-2 text-token-xs text-ink-faint">{inMonth.length} 場</span>
                </h3>
                {inMonth.map(e => <EventRow key={e.id} event={e} today={today.value} showSource={selected.value.length > 1} going={going} went={went} registered={registered} />)}
              </div>)}
        </section>

        <section class="mt-12 border-t border-line pt-6">
          <h2 id="entry" class="font-display text-token-lg text-ink">
            右邊那一欄在講什麼
          </h2>
          <p class="mt-1 text-token-sm leading-relaxed text-ink">
            進場的方式不只報名一種，而「還沒查到」跟「不用」是兩件不同的事。這幾種狀態底下各有幾場，
            是這個篩選自己數的。
          </p>
          <dl class="mt-4">
            {ENTRY_ORDER.map(state => {
                const n = shown.value.filter(e => entryOf(e) === state).length;
                if (n === 0) return null;
                return <div key={state} class="grid grid-cols-1 gap-x-4 border-b border-line-soft py-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,3fr)]">
                  <dt class="text-token-sm text-ink">
                    {ENTRY_LABEL[state]}
                    <span class="ml-1.5 text-token-xs tabular-nums text-ink-faint">{n} 場</span>
                  </dt>
                  <dd class="text-token-xs leading-relaxed text-ink-faint">{ENTRY_NOTE[state]}</dd>
                </div>;
              })}
          </dl>
        </section>

        <section class="mt-12 border-t border-line pt-6">
          <h2 id="blind-spots" class="font-display text-token-lg text-ink">
            這裡看不到什麼
          </h2>
          <p class="mt-1 text-token-sm leading-relaxed text-ink">
            下列來源或內容目前沒有收錄。每個來源的涵蓋範圍在
            <a href="/brief#sources" class="text-accent underline underline-offset-2">
              門口的「資料來自哪裡」
            </a>
            。
          </p>
          <dl class="mt-4">
            {blindSpots.map(s => <div key={s.id} class="border-b border-line-soft py-2.5">
                <dt class="text-token-sm text-ink">{s.title}</dt>
                <dd class="mt-0.5 text-token-xs leading-relaxed text-ink-faint">{s.detail}</dd>
              </div>)}
          </dl>
        </section>
      </ArticleLayout>
    </main>;
    };
  }
});
/* 每一種狀態底下那句灰字。差別由字承擔，不由顏色承擔——「查過＝自由入座」與「還沒查＝
   不知道」畫成一樣就是說謊，但那個區別不該靠五種顏色去喊。 */
const ENTRY_NOTE = {
  deadline: '主辦單位已公告截止日；「可能更早」表示額滿後會提前停止報名。',
  untilFull: '需要報名，但主辦單位未公告截止日，額滿後停止受理。',
  open: '已確認不需報名或購票。',
  ticketed: '需要購票；本站記錄票價與售票期間，不顯示即時餘票。',
  unknown: '尚未確認是否需要報名或購票，請洽主辦單位。'
};
