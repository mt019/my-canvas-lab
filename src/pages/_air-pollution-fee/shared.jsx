import { defineComponent } from 'vue';
/*
 * 六個分頁共用的小零件。視覺語言跟 _tax-litigation/shared.jsx 同一套：淡底＋細框，
 * 不做填滿的卡片，長條一律近白淡底加一圈墨色細框（DESIGN.md 的圖表用色規則）。
 *
 * 顏色只從 tokens.css 的色槽來（cat-* 或語意槽），這裡不出現任何色碼。
 */

function slot(tone) {
  const prefix = tone.startsWith('cat-') ? tone : `status-${tone}`;
  return { tx: `var(--${prefix}-tx)`, bg: `var(--${prefix}-bg)` };
}

export const SectionHead = defineComponent({
name: 'SectionHead',
props: ["id"],
setup(props, { slots }) {

return () => {
const { id } = props;

return <h2 id={id} class="font-display text-token-xl leading-tight text-ink">{slots.default?.()}</h2>;
};
}
});

export const SubHead = defineComponent({
name: 'SubHead',
props: ["id"],
setup(props, { slots }) {

return () => {
const { id } = props;

return <h3 id={id} class="mb-3 mt-6 font-display text-token-base text-ink-muted">{slots.default?.()}</h3>;
};
}
});

// 一段有分量的說明，靠左邊一條線與正文區隔——不做成有底色的方塊。
export const Note = defineComponent({
name: 'Note',
setup(props, { slots }) {

return () => {


return (
    <p class="border-l-2 border-accent pl-4 text-token-sm leading-relaxed text-ink-muted">
      {slots.default?.()}
    </p>
  );
};
}
});

export const Bullets = defineComponent({
name: 'Bullets',
props: ["items"],
setup(props, { slots }) {

return () => {
const { items } = props;

return (
    <ul class="space-y-2.5">
      {items.map((line, i) => (
        <li key={i} class="flex gap-3">
          <span class="mt-[0.6em] size-1 shrink-0 rounded-full bg-ink-faint" />
          <span class="text-token-sm leading-relaxed text-ink-muted">{line}</span>
        </li>
      ))}
    </ul>
  );
};
}
});

// 一個標籤＋一條比例長條。tone 可省略：不帶分類意義的單一序列（基金支出）就用
// 預設的 accent，不要一項一個色相。
export const ShareBar = defineComponent({
name: 'ShareBar',
props: ["label","pct","tone","right","note"],
setup(props, { slots }) {

return () => {
const { label, pct, tone, right, note } = props;

const c = tone ? slot(tone) : null;
return (
    <div>
      <div class="mb-1 flex items-baseline justify-between gap-3">
        <span class="text-token-sm text-ink">{label}</span>
        <span class="shrink-0 whitespace-nowrap tabular-nums text-token-sm text-ink-muted">
          {right ?? `${pct}%`}
        </span>
      </div>
      <div class="h-2.5 rounded-full bg-surface">
        <div
          class="h-2.5 rounded-full border"
          style={{
            width: `${Math.max(2, Math.min(100, pct))}%`,
            borderColor: c ? c.tx : 'var(--c-accent)',
            background: c ? c.bg : 'var(--c-accent-soft)',
          }}
        />
      </div>
      {note ? <p class="mt-1 text-token-xs leading-relaxed text-ink-muted">{note}</p> : null}
    </div>
  );
};
}
});

// 條文／型態一則：標題加說明，靠左線區隔。逃漏那頁一次要排四五則。
export const Provision = defineComponent({
name: 'Provision',
props: ["label"],
setup(props, { slots }) {

return () => {
const { label } = props;

return (
    <div class="border-l-2 border-line pl-4">
      <p class="text-token-sm font-semibold text-ink">{label}</p>
      <p class="mt-1 text-token-sm leading-relaxed text-ink-muted">{slots.default?.()}</p>
    </div>
  );
};
}
});
