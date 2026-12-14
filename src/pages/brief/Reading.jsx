import { defineComponent, shallowRef, computed } from "vue";
import { RouterLink as Link } from "vue-router";
import { useFontScale } from '../../components/FontSizeControl';
import './brief.css';
import SiteHeader from '../../components/SiteHeader';
import ArticleLayout from '../../components/lab/ArticleLayout';
import SourceFilter, { usePersistedFlag } from '../../components/lab/SourceFilter';
import { useTabParams } from '../../components/lab/Tabs';
import MarkButton from './_MarkButton';
import MathText from './_MathText';
import { snapshotItem, useKept } from './marks';
import { blindSpots, itemDateText, itemFacts, itemRevisedText, itemSections, itemSources, items, itemsOfSource, sectionId, todayInTaipei } from './data';

/*
 * 讀的東西：24 個來源、247 篇，連摘要。門口（/brief）回答「這一類今天有什麼新的」，只出
 * 每個來源的前幾篇；這裡回答「這一批到底有什麼、我要找的那篇在不在」。
 *
 * **這頁存在本身就是在修一個比例問題。** 上一版活動有一整個內頁（條列／月曆／交叉表），
 * 讀的東西一篇內頁都沒有——而資料端是 24 個來源給讀的東西、3 個給活動。版面照著「我手上
 * 剛好先做了哪一個」長，不是照著這個站是什麼長。
 *
 * 沒有月曆也沒有交叉表：那兩種看法是為了回答「時間怎麼排」「誰什麼時候有東西」，而論文
 * 沒有行程可排。**一份資料多種看法**的前提是那幾種看法各自回答得了一個真問題，不是每頁
 * 都湊三個分頁。這裡的第二種看法是篩選（來源與關鍵字），不是換軸。
 *
 * 這頁一個字都不自己編，也不自己算——連「剩幾天」都沒有，因為讀的東西沒有「來不及」。
 */

const DEFAULT_SOURCES = 'all';

/*
 * 摘要可以是 null，而且那是事實，不是漏抓。
 *
 * ECB 與 OECD 的登錄裡就是沒有 abstract；Reddit 上轉貼連結的貼文，內文本來就只有一句
 * 「submitted by /u/某人」，拆掉罐頭之後是空的——r/economics 那 25 則全部是連結。
 * 247 篇裡 36 篇沒有摘要。
 *
 * **不為了版面整齊去別的欄位硬湊。** 拿標題當摘要、拿第一個作者的名字填一行，會讓「這個
 * 來源沒有給我們摘要」這件事從畫面上消失，而讀者會以為他看到的就是全部。空著就空著；
 * 那一行少一句話，正好就是那則東西的實況。
 */
const ItemRow = defineComponent({
  name: "ItemRow",
  props: {
    item: null,
    today: null,
    kept: null
  },
  setup(_props, {
    slots: _slots
  }) {
    const item = computed(() => _props.item);
    const today = computed(() => _props.today);
    const kept = computed(() => _props.kept);
    const revised = computed(() => itemRevisedText(item.value, today.value));
    const facts = computed(() => itemFacts(item.value));
    return () => {
      return <div class="grid grid-cols-1 gap-x-4 border-b border-line-soft py-2.5 sm:grid-cols-[5.5rem_minmax(0,1fr)]">
      <div class="text-token-xs leading-relaxed tabular-nums text-ink-faint">
        {/* datePrecision 決定印到哪一位。NBER 與 IMF 只講得出月份，印出「7/1」就是我們自己
            編了一個沒有人講過的日子——那個 1 號是資料倉為了排序補的。 */}
        {itemDateText(item.value, today.value)}
        {revised.value ? <div>{revised.value}</div> : null}
      </div>
      <div class="min-w-0">
        <a href={item.value.url} target="_blank" rel="noreferrer" class="text-token-sm leading-snug text-ink transition-colors duration-fast hover:text-accent">
          <MathText text={item.value.title} />
        </a>
        {item.value.pdfUrl ? <a href={item.value.pdfUrl} target="_blank" rel="noreferrer" class="ml-2 text-token-xs text-accent underline underline-offset-2">
            PDF
          </a> : null}
        <div class="text-token-xs leading-relaxed text-ink-faint">
          {facts.value.join(' · ')}
          {facts.value.length > 0 ? <span class="mx-1.5">·</span> : null}
          <MarkButton on={kept.value.has(item.value.id)} onToggle={() => kept.value.toggle(snapshotItem(item.value))} label="留著" />
        </div>
        {item.value.summary ? <p class="mt-1 text-token-xs leading-relaxed text-ink"><MathText text={item.value.summary} /></p> : null}
      </div>
    </div>;
    };
  }
});
export default defineComponent({
  name: "Reading",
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
      sources: DEFAULT_SOURCES
    });
    const sourceParam = computed(() => _tabs.value.sources);
    const query = shallowRef('');
    const [radio, setRadio] = usePersistedFlag('canvaslab:brief:reading:radio');
    const [onlySummary, setOnlySummary] = usePersistedFlag('canvaslab:brief:reading:withSummary');
    const kept = useKept();
    const today = computed(() => todayInTaipei());
    const selected = computed(() => {
      if (sourceParam.value === 'all') return itemSources.map(s => s.id);
      if (sourceParam.value === 'none') return [];
      const ids = sourceParam.value.split(',').filter(id => itemSources.some(s => s.id === id));
      return ids.length ? ids : itemSources.map(s => s.id);
    });
    const write = ids => {
      const ordered = itemSources.filter(s => ids.includes(s.id)).map(s => s.id);
      setTabs({
        sources: ordered.length === 0 ? 'none' : ordered.length === itemSources.length ? 'all' : ordered.join(',')
      }, {
        scroll: 'preserve'
      });
    };
    const shown = computed(() => {
      const q = query.value.trim();
      return items.filter(i => {
        if (!selected.value.includes(i.source)) return false;
        if (onlySummary.value && !i.summary) return false;
        if (!q) return true;
        return [i.title, i.summary, i.journalRef, ...(i.authors ?? []), ...(i.topics ?? [])].filter(Boolean).some(f => f.toLowerCase().includes(q.toLowerCase()));
      });
    });
    const blocks = computed(() => {
      const keep = new Set(shown.value.map(i => i.id));
      return itemSections.map(sec => ({
        sec,
        groups: sec.sources.filter(s => selected.value.includes(s.id)).map(s => ({
          source: s,
          rows: itemsOfSource(s.id).filter(i => keep.has(i.id))
        })).filter(g => g.rows.length > 0)
      })).filter(b => b.groups.length > 0);
    });
    const noSummary = computed(() => shown.value.filter(i => !i.summary).length);
    const rail = computed(() => <nav class="text-token-xs">
      <p class="mb-2 font-accent uppercase tracking-[0.12em] text-ink-faint">找標題、作者或摘要</p>
      <input type="search" value={query.value} onInput={e => query.value = e.target.value} placeholder="例：tariff" class="mb-5 w-full rounded border border-line-soft bg-paper px-2 py-1 text-token-xs text-ink outline-none focus:border-accent" />

      <SourceFilter sources={itemSources} sections={itemSections.map(sec => ({
        kind: sec.kind,
        sources: sec.sources
      }))} selectedIds={selected.value} onChange={write} radio={radio.value} onRadioChange={setRadio} countOf={id => itemsOfSource(id).length} extras={/* 只看有摘要：主動濾掉沒附摘要的那些（ECB／OECD／Reddit 轉貼），不是它們搜不到。 */
      <button type="button" onClick={() => setOnlySummary(!onlySummary.value)} aria-pressed={onlySummary.value} class={`text-token-xs transition-colors duration-fast hover:text-accent ${onlySummary.value ? 'text-ink' : 'text-ink-faint'}`}>
            <span class="mr-1 tabular-nums">{onlySummary.value ? '◉' : '○'}</span>
            只看有摘要
          </button>} />

      <p class="mt-3 leading-relaxed text-ink-faint">
        篩選不會刪除資料。各來源的保留篇數與涵蓋範圍見
        <Link to="/brief?view=sources" class="text-accent underline underline-offset-2">
          資料來自哪裡
        </Link>
        。
      </p>
    </nav>);
    return () => {
      return <main class="brief-root reading-grain min-h-screen bg-paper pb-10 text-ink" style={{
        '--reader-scale': scale.value
      }}>
      <SiteHeader width="article" scale={scale.value} onScaleChange={setScale} />
      <ArticleLayout title="讀的東西" eyebrow="Brief" summary="論文、講辭、機構報告、學者部落格與社群討論，連摘要。只排新舊，不倒數——這些東西沒有「來不及」。來源逐個可切，篩選在網址裡。" nav={rail.value} tocLabel="本頁目次" tocKey={`${sourceParam.value}-${query.value}-${blocks.value.length}`}>
        <section>
          <h2 id="all-items" class="font-display text-token-lg text-ink">
            這一批
            <span class="ml-2 text-token-sm tabular-nums text-ink-faint">{shown.value.length} 篇</span>
          </h2>
          <p class="mt-1 text-token-sm leading-relaxed text-ink">
            {blocks.value.length > 0 ? `${blocks.value.length} 類、${blocks.value.reduce((n, b) => n + b.groups.length, 0)} 個來源。` : ''}
            {/* 名字與數字從同一個集合算。這一行的每個數字都是 shown 自己數出來的，不是從
                coverage 搬來的——coverage 是整份資料的，跟畫面上這一批不是同一個集合。 */}
            {noSummary.value > 0 ? `其中 ${noSummary.value} 篇的來源未提供摘要（ECB、OECD，以及沒有貼文內文的 Reddit 連結）。` : ''}
          </p>
        </section>

        {shown.value.length === 0 ? <p class="py-6 text-token-sm text-ink-muted">
            {query.value ? `「${query.value}」在這個篩選底下沒有東西。` : '這個篩選底下沒有東西。'}
            可切換至全部來源重新查找。
          </p> : blocks.value.map(({
            sec,
            groups
          }) => <section key={sec.kind} class="mt-12 border-t border-line pt-6">
              <h2 id={sectionId(sec.kind)} class="font-display text-token-lg text-ink">
                {sec.kind}
                <span class="ml-2 text-token-sm tabular-nums text-ink-faint">
                  {groups.reduce((n, g) => n + g.rows.length, 0)} 篇
                </span>
              </h2>
              <p class="mb-4 mt-1 text-token-sm leading-relaxed text-ink">
                {groups.map(g => `${g.source.label} ${g.rows.length} 篇`).join('、')}
              </p>
              {groups.map(({
              source,
              rows
            }) => <div key={source.id} class="mt-6">
                  {/* 一個類別只有一個來源時，來源標題是廢話：「預印本 12 篇」底下再掛一個
                      「arXiv 12 篇」，同一個數字講兩遍。但 id 要留著——目次與門口的連結靠它。 */}
                  {groups.length === 1 ? <span id={`s-${source.id}`} /> : <h3 id={`s-${source.id}`} class="font-display text-token-base text-ink">
                      {source.label}
                      <span class="ml-2 text-token-xs tabular-nums text-ink-faint">{rows.length} 篇</span>
                    </h3>}
                  <p class="mb-2 text-token-xs leading-relaxed text-ink-faint">{source.note}</p>
                  {rows.map(i => <ItemRow key={i.id} item={i} today={today.value} kept={kept} />)}
                </div>)}
            </section>)}

        <section class="mt-12 border-t border-line pt-6">
          <h2 id="blind-spots" class="font-display text-token-lg text-ink">
            這裡看不到什麼
          </h2>
          <p class="mt-1 text-token-sm leading-relaxed text-ink">
            下列來源或內容目前沒有收錄。每個來源涵蓋到哪裡、各留幾篇，在
            <Link to="/brief?view=sources" class="text-accent underline underline-offset-2">
              門口的「資料來自哪裡」
            </Link>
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
