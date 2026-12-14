import { defineComponent, computed } from "vue";
import Tabs from '../../components/lab/Tabs';
import Accordion, { useExpandedSet } from '../../components/lab/Accordion';
import { method, families, lessons, exercises, byId, familyLabel, BilingualText, SourceLine, BookNote, ContextBlocks } from './shared';

/*
 * 二十二首全部攤開，照書裡的順序，不排序——這本教材的難度是往後累加的，順序本身就是內容
 * （DESIGN.md「順序本身是內容」）。分組用 Vaccai 自己的十五課，因為紙本目錄與課堂上講的都是課號。
 *
 * 技術分類的篩選是次分頁；選了之後仍照課號順序印，只是少幾列，讀者不會失去位置感。
 */
const PiecesView = defineComponent({
  name: "PiecesView",
  props: ["family", "onFamilyChange"],
  setup(props) {
    const visible = computed(() => props.family === 'all' ? exercises : exercises.filter(ex => ex.family === props.family));
    const visibleIds = computed(() => visible.value.map(ex => ex.id));
    const {
      isOpen,
      toggle,
      expandAll,
      collapseAll
    } = useExpandedSet(exercises.map(ex => ex.id));
    return () => {
      const filterItems = [{
        id: 'all',
        label: '全部',
        count: exercises.length
      }, ...families.map(f => ({
        id: f.id,
        label: f.label,
        count: exercises.filter(ex => ex.family === f.id).length
      }))];
      return <div>
      <div class="flex flex-wrap items-center justify-between gap-3">
        <Tabs items={filterItems} value={props.family} onChange={props.onFamilyChange} variant="pill" label="技術分類" />
        {/* 展開／收合那一列照 JirsForeignLaw 既有寫法，兩頁維持同一個樣子 */}
        <div class="flex items-center gap-3 text-token-xs text-ink-muted">
          <button type="button" onClick={expandAll} class="transition-colors duration-fast hover:text-accent">全部展開</button>
          <span class="text-line">·</span>
          <button type="button" onClick={collapseAll} class="transition-colors duration-fast hover:text-accent">全部收合</button>
        </div>
      </div>

      {props.family !== 'all' ? <p class="mt-3 text-token-sm text-ink-muted">
          {families.find(f => f.id === props.family)?.desc}
        </p> : null}

      {visible.value.length === 0 ? <p class="mt-8 text-token-sm text-ink-muted">這個分類底下沒有曲目。</p> : null}

      {lessons.map(lesson => {
          const items = lesson.exercises.filter(id => visibleIds.value.includes(id)).map(id => byId[id]);
          if (items.length === 0) return null;
          return <section key={lesson.no} class="mt-8">
            {/* data-toc：側欄只有 13rem 寬，放不下「倚音（上方與下方）、短倚音」這種完整課名，
                所以側欄吃資料層的短標（lesson.topic），內容欄照樣印完整的。 */}
            <h2 id={`vt-lesson-${lesson.no}`} data-toc={`第 ${lesson.no} 課　${lesson.topic}`} class="text-token-base text-ink-muted">
              第 {lesson.no} 課{'　'}
              <span class="text-token-sm text-ink-faint">
                {items.map(ex => ex.titleZh).join('、')}
              </span>
            </h2>
            <Accordion class="mt-1" isOpen={isOpen} onToggle={toggle} items={items.map(ex => ({
              id: ex.id,
              title: <span>
                    <span class="tabular-nums text-ink-faint">{String(ex.no).padStart(2, '0')}</span>
                    <span class="ml-3">{ex.incipit}</span>
                  </span>,
              meta: `${ex.titleIt}　${familyLabel[ex.family]}`,
              render: <div class="max-w-3xl">
                    <p class="text-token-sm leading-relaxed">{ex.focus}</p>
                    <BilingualText it={ex.textIt} zh={ex.textZh} class="mt-4" />
                    <ContextBlocks blocks={ex.context} class="mt-4" />
                    {ex.note ? <p class="mt-3 text-token-xs leading-relaxed text-ink-faint">{ex.note}</p> : null}
                    <SourceLine source={ex.source} class="mt-4" />
                    {ex.source.situation ? <p class="mt-2 text-token-sm leading-relaxed text-ink-muted">
                        {ex.source.situation}
                      </p> : null}
                    {ex.variant ? <p class="mt-2 text-token-sm leading-relaxed text-ink-muted">
                        {ex.variant.zh}
                      </p> : null}
                    {ex.echo ? <p class="mt-2 text-token-sm leading-relaxed text-ink-muted">{ex.echo}</p> : null}
                    <BookNote note={ex.bookNote} class="mt-4" />
                  </div>
            }))} />
          </section>;
        })}

      <p class="mt-10 border-t border-line-soft pt-5 text-token-xs leading-relaxed text-ink-muted">
        {method.numbering.problem}　這裡用的是 Vaccai 原書的課號加上二十二首制的曲號；
        {method.numbering.alsoSeen}
      </p>
    </div>;
    };
  }
});
export default PiecesView;
