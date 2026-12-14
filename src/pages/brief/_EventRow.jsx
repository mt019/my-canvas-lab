import { defineComponent, shallowRef, computed, watch, onMounted } from "vue";
import { dateSegments, dayDiff, entryText, eventFacts, inDays, isOngoing, md, posterOf, sourceLabel } from './data';
import MarkButton from './_MarkButton';
import { eventRecord } from './marks';

/*
 * 一場活動一列，全站只有這一份寫法。
 *
 * 來歷（2026-07-28）：同一批活動先前被五個地方各自手刻一次——日報的分區、「這 N 天關門的」、
 * 今日活動、活動曆的條列、我的講座。五份寫法就是五套行為，而它們只會愈差愈遠：海報只有
 * 我的講座畫得出來，「我要去」在關門那一區整個沒有（那正是最該按的一區，因為它列的就是
 * 快要來不及的東西）。改一個地方永遠會漏掉另外四個，所以合成一份。
 *
 * 版面是時間線不是三欄表：左邊窄欄放日期，右邊一整塊放其餘的一切。三欄表格的問題是中欄
 * 動輒五到十行、兩側只有兩三行，每列被撐得跟標題一樣高，旁邊留一大片空白。窄螢幕本來就
 * 是這樣疊的，桌機照抄那個順序，只把日期拉到左邊。
 *
 * 有海報就貼在右邊那塊的左側，跟文字並排（不是自己佔一欄）。寬度用比例不用固定像素——
 * 固定 96px 的縮圖在手機上是一枚小郵票、在寬螢幕上又小得看不出畫的是什麼。比例值配一個
 * 上下限，兩邊都不會失控。圖一律保持原始比例，不裁切也不套統一長寬比：這些是各所自己
 * 做的公告，直式橫式都有，硬裁會把講者的臉或日期切掉。
 */

/*
 * 載不到就整塊不畫，不留一個裂圖。
 *
 * 圖址有兩種來路會死掉：外站的活動圖（社群平台的 CDN 網址本來就會過期），以及站內路徑改名
 * 而某個地方還留著舊的那一份（2026-08-26 就是這樣裂的，見 data.js 的 posterOf）。兩種都
 * 修得掉，但修好之前讀者看到的不該是一個帶著 alt 文字的破圖框，那一列其餘的字都是好的。
 */
const Poster = defineComponent({
  name: "Poster",
  props: {
    event: null
  },
  setup(_props, {
    slots: _slots
  }) {
    const event = computed(() => _props.event);
    const src = computed(() => posterOf(event.value));
    const broken = shallowRef(false);
    onMounted(() => {
      watch(() => [src.value], (_next, _previous, onCleanup) => {
        const cleanup = (() => broken.value = false)();
        if (typeof cleanup === "function") onCleanup(cleanup);
      }, {
        immediate: true,
        flush: "post"
      });
    });
    return () => {
      if (!src.value || broken.value) return null;
      return <a href={src.value} target="_blank" rel="noreferrer" title="在新分頁開啟活動圖" class="group block w-[30%] min-w-[4.5rem] max-w-[9rem] shrink-0 cursor-zoom-in self-start overflow-hidden rounded-token-sm border border-line-soft">
      <img src={src.value} alt={`${event.value.title}活動圖`} loading="lazy" onError={() => broken.value = true} class="block h-auto w-full transition-opacity duration-fast group-hover:opacity-80" />
    </a>;
    };
  }
});
/*
 * 日期欄。跨日的印起訖，跟「幾天後／進行中」一起放。closing 那一區另外印門什麼時候關——
 * 那一區排序的依據是關門日不是活動日，不把它印出來，讀者看到的順序會像亂的。
 */
const When = defineComponent({
  name: "When",
  props: {
    event: null,
    today: null,
    closesIn: null
  },
  setup(_props, {
    slots: _slots
  }) {
    const event = computed(() => _props.event);
    const today = computed(() => _props.today);
    const closesIn = computed(() => _props.closesIn);
    const d = computed(() => dateSegments(event.value));
    return () => {
      return <div class="text-token-xs leading-relaxed tabular-nums text-ink">
      <span class="whitespace-nowrap">{d.value.start}</span>
      {d.value.end ? <>–<span class="whitespace-nowrap">{d.value.end}</span></> : null}
      {d.value.time ? <span class="whitespace-nowrap"> {d.value.time}</span> : null}{' '}
      <span class="whitespace-nowrap text-ink-faint">
        {isOngoing(event.value, today.value) ? '進行中' : inDays(dayDiff(today.value, event.value.date))}
      </span>
      {closesIn.value != null ? <div class="text-ink-muted">
          {`${md(event.value.closesAt)} ${event.value.closesAtKind}${event.value.mayCloseWhenFull ? '，可能更早' : ''}` + ` · ${closesIn.value === 0 ? '今天最後一天' : `剩 ${closesIn.value} 天`}`}
        </div> : null}
    </div>;
    };
  }
});
/*
 * event：來自公開投影或本機快照的一筆活動。
 * showSource：第二行要不要印來源（同一區已經寫明來源時就不必再印一次）。
 * closesIn：有值就是「這一區在講門什麼時候關」。null（額滿為止）不印——入場狀態那一行
 *   已經寫著額滿為止，這裡再印一次就是同一列兩行同一句。
 * going／went／registered：三份標記；傳進來才畫得出按鈕。已報名與要去、去了互不牽動。
 * ended：這場已經結束了。已結束又沒標過的不畫「我要去」——那顆按鈕對一場開完的活動沒有
 *   意義；已經標了要去卻沒去成的照畫，只是那個狀態叫待確認（不自動假定有到場）。
 */
export default defineComponent({
  name: "EventRow",
  props: {
    event: null,
    today: null,
    showSource: {
      default: () => false
    },
    closesIn: null,
    going: null,
    went: null,
    registered: null,
    extra: {
      default: () => null
    },
    ended: {
      default: () => false
    }
  },
  setup(_props, {
    slots: _slots
  }) {
    const event = computed(() => _props.event);
    const today = computed(() => _props.today);
    const showSource = computed(() => _props.showSource);
    const closesIn = computed(() => _props.closesIn);
    const going = computed(() => _props.going);
    const went = computed(() => _props.went);
    const registered = computed(() => _props.registered);
    const extra = computed(() => _props.extra);
    const ended = computed(() => _props.ended);
    const entry = computed(() => entryText(event.value, today.value));
    const facts = computed(() => eventFacts(event.value));
    const showEntry = computed(() => Boolean(entry.value.text));
    const goingOn = computed(() => Boolean(going.value?.has(event.value.id)));
    const wentOn = computed(() => Boolean(went.value?.has(event.value.id)));
    const registeredOn = computed(() => Boolean(registered.value?.has(event.value.id)));
    return () => {
      return <div class="grid grid-cols-1 gap-x-4 gap-y-1 border-b border-line-soft py-2.5 sm:grid-cols-[minmax(0,1fr)_minmax(0,4fr)]">
      <When event={event.value} today={today.value} closesIn={closesIn.value} />
      <div class="flex min-w-0 gap-3 sm:gap-4">
        <Poster event={event.value} />
        <div class="min-w-0 flex-1">
          <a href={event.value.detailUrl ?? event.value.eventUrl ?? event.value.url ?? undefined} target="_blank" rel="noreferrer" class="text-token-sm leading-snug text-ink transition-colors duration-fast hover:text-accent">
            {event.value.title}
          </a>
          {event.value.status === '暫訂' ? <span class="ml-1.5 text-token-xs text-ink-faint">（暫訂）</span> : null}
          <div class="text-token-xs leading-relaxed text-ink-faint">
            {showSource.value ? <span class="text-ink-muted">{event.value.sourceLabel ?? sourceLabel(event.value.source)}</span> : null}
            {showSource.value && facts.value.length ? ' · ' : ''}
            {facts.value.join(' · ')}
          </div>
          {event.value.scheduleNote ? <div class="text-token-xs leading-relaxed text-ink-faint">{event.value.scheduleNote}</div> : null}
          {event.value.description ? <p class="mt-1 line-clamp-2 text-token-xs leading-relaxed text-ink-muted">{event.value.description}</p> : null}
          {showEntry.value || event.value.registerUrl || event.value.registerSourceUrl || going.value || went.value || registered.value || extra.value ? <div class="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-token-xs tabular-nums">
              {showEntry.value ? <span class={entry.value.loud ? 'text-ink' : 'text-ink-faint'}>{entry.value.text}</span> : null}
              {event.value.registerUrl ? <a href={event.value.registerUrl} target="_blank" rel="noreferrer" class="text-accent underline underline-offset-2">
                  報名
                </a> : null}
              {closesIn.value !== undefined && event.value.registerSourceUrl ? <a href={event.value.registerSourceUrl} target="_blank" rel="noreferrer" class="underline underline-offset-2">
                  期限出處
                </a> : null}
              {going.value && (!ended.value || goingOn.value) ? <MarkButton on={goingOn.value} onToggle={() => {
                if (!goingOn.value) went.value?.remove(event.value.id);
                going.value.toggle(eventRecord(event.value));
              }} label={ended.value && goingOn.value ? '待確認' : '我要去'} /> : null}
              {registered.value && (!ended.value || registeredOn.value) ? <MarkButton on={registeredOn.value} onToggle={() => registered.value.toggle(eventRecord(event.value))} label="已報名" /> : null}
              {went.value ? <MarkButton on={wentOn.value} onToggle={() => {
                if (!wentOn.value) going.value?.remove(event.value.id);
                went.value.toggle(eventRecord(event.value));
              }} label="我去了" /> : null}
              {extra.value}
            </div> : null}
        </div>
      </div>
    </div>;
    };
  }
});
