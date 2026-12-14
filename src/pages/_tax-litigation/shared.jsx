import { defineComponent } from 'vue';
/*
 * Small pieces shared by the three tax-litigation views. Same visual language
 * as XiaohongshuRisk.jsx's dashboard bars (pale fill + accent keyline, no
 * filled cards) — kept here instead of duplicated per view.
 */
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

export const KeyPoint = defineComponent({
name: 'KeyPoint',
setup(props, { slots }) {

return () => {


return (
    <p class="border-l-2 border-accent pl-4 text-token-base font-medium leading-relaxed text-ink">
      {slots.default?.()}
    </p>
  );
};
}
});

function bar(pct, thin) {
  const h = thin ? 'h-2' : 'h-2.5';
  return (
    <div class={`${h} rounded-full bg-surface`}>
      <div
        class={`${h} rounded-full border border-accent bg-accent-soft`}
        style={{ width: `${Math.max(3, Math.min(100, pct))}%` }}
      />
    </div>
  );
}

// A labeled percentage bar, with an optional n/N count alongside the pct —
// the shape the P1–P0 breakdown and the by-court breakdown both need.
export const MetricBar = defineComponent({
name: 'MetricBar',
props: ["label","pct","count","note"],
setup(props, { slots }) {

return () => {
const { label, pct, count, note } = props;

return (
    <div>
      <div class="mb-1 flex items-baseline justify-between gap-3">
        <span class="text-token-sm text-ink">{label}</span>
        <span class="shrink-0 whitespace-nowrap tabular-nums text-ink-muted">
          <span class="text-token-sm font-semibold text-ink">{pct}%</span>
          {typeof count === 'number' ? <span class="ml-2 text-token-xs">{count} 件</span> : null}
        </span>
      </div>
      {bar(pct)}
      {note ? <p class="mt-1 text-token-xs leading-relaxed text-ink-muted">{note}</p> : null}
    </div>
  );
};
}
});

// A floor–ceiling range as two stacked bars — the recurring shape in the
// verdict-scope numbers, where every headline is an interval, not a point.
export const RangeBar = defineComponent({
name: 'RangeBar',
props: ["label","floorPct","ceilingPct","n"],
setup(props, { slots }) {

return () => {
const { label, floorPct, ceilingPct, n } = props;

return (
    <div>
      <div class="mb-1 flex items-baseline justify-between gap-3">
        <span class="text-token-sm text-ink">{label}</span>
        <span class="shrink-0 whitespace-nowrap tabular-nums text-token-sm text-ink-muted">
          {floorPct}%–{ceilingPct}%
          {typeof n === 'number' ? <span class="ml-2 text-token-xs text-ink-muted">{n} 件</span> : null}
        </span>
      </div>
      <div class="h-2.5 rounded-full bg-surface">
        <div
          class="h-2.5 rounded-full border border-line-strong bg-surface"
          style={{ width: `${Math.max(3, Math.min(100, ceilingPct))}%` }}
        />
        <div
          class="-mt-2.5 h-2.5 rounded-full border border-accent bg-accent-soft"
          style={{ width: `${Math.max(3, Math.min(100, floorPct))}%` }}
        />
      </div>
    </div>
  );
};
}
});

// A count (not a percentage) shown as a bar scaled to the largest value in its
// own list — for breakdowns that are a subset's internal shape, not a share of
// some exhaustive whole (a percentage there would imply a denominator that
// doesn't exist).
export const CountBar = defineComponent({
name: 'CountBar',
props: ["label","n","max"],
setup(props, { slots }) {

return () => {
const { label, n, max } = props;

const pct = max > 0 ? (n / max) * 100 : 0;
return (
    <div>
      <div class="mb-1 flex items-baseline justify-between gap-3">
        <span class="text-token-sm text-ink">{label}</span>
        <span class="shrink-0 whitespace-nowrap tabular-nums text-token-sm text-ink-muted">{n} 件</span>
      </div>
      {bar(pct, true)}
    </div>
  );
};
}
});

// One case as evidence: a plain citation a reader can look up, plus a
// paraphrased summary. Not a full-text quote — the public projection never
// carries full judgment text.
export const CaseVignette = defineComponent({
name: 'CaseVignette',
props: ["citation","summary","note"],
setup(props, { slots }) {

return () => {
const { citation, summary, note } = props;

return (
    <div class="border-l-2 border-line pl-4">
      <p class="font-accent text-token-xs text-ink-muted">{citation}</p>
      <p class="mt-1.5 text-token-sm leading-relaxed text-ink-muted">{summary}</p>
      {note ? <p class="mt-1.5 text-token-xs leading-relaxed text-ink-muted">{note}</p> : null}
    </div>
  );
};
}
});

// A short verbatim quote from a judgment, set off from paraphrase — used
// sparingly, only where the exact wording is the point (the legal-basis
// holding in VerdictScopeView).
export const Quote = defineComponent({
name: 'Quote',
props: ["citation","quote","source"],
setup(props, { slots }) {

return () => {
const { citation, quote, source } = props;

return (
    <blockquote class="border-l-2 border-line-strong pl-4">
      <p class="text-token-sm leading-relaxed text-ink">「{quote}」</p>
      <p class="mt-1.5 font-accent text-token-xs text-ink-muted">
        {citation}{source ? `・${source}` : ''}
      </p>
    </blockquote>
  );
};
}
});
