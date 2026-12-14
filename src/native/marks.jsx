import { svgValue as __svgValue } from "./svgValue.js";
import { defineComponent, ref, Fragment } from 'vue';
import { useRoute } from 'vue-router';
import { readProps as __readProps } from './props.js';
import { useFrame } from './ChartFrame';

/*
 * Data marks. Large filled areas stay light — deep ink is for strokes, text and
 * small marks, never for a big block of pixels — and they carry a categorical
 * slot (1–8), never a color, so there is no fill prop to abuse.
 */

const slot = n => {
  const i = Math.min(8, Math.max(1, n));
  return {
    tx: `var(--cat-${i}-tx)`,
    bg: `var(--cat-${i}-bg)`
  };
};

/*
 * Restraint is the default: bars carry one quiet tone, and a second tone appears
 * only on the bars the reader is meant to look at. A chart where every bar has
 * its own color is a chart with nothing to say.
 *
 * A bar is a tint of its own ink, not a near-white box with a hairline around it.
 * The wireframe version — pale fill plus 1px outline — is fine at chip size and
 * reads as an empty placeholder once it is 200px tall, which is why the fill here
 * is the ink color at low opacity: the hue survives, the area still stays light.
 * Corners get a small radius, the way Notion and GitHub draw theirs; hard 90°
 * corners on a thin outline are what make a chart look like a spreadsheet.
 */
export const Bars = defineComponent({
  name: "Bars",
  inheritAttrs: false,
  props: ["data", "x", "y", "y0", "cat", "highlightCat", "highlight", "radius", "onHover", "children"],
  setup(__props, {
    slots: __slots
  }) {
    const {
      data,
      x,
      y,
      y0,
      cat = 8,
      highlightCat = 6,
      highlight = () => false,
      radius = 3,
      onHover
    } = __readProps(__props, {});
    return () => {
      const {
        data,
        x,
        y,
        y0,
        cat = 8,
        highlightCat = 6,
        highlight = () => false,
        radius = 3,
        onHover
      } = __readProps(__props, __slots);
      const {
        inner
      } = useFrame();
      const base = y0 ?? inner.y0;
      const w = x.bandwidth ? x.bandwidth() : 8;
      const tone = slot(cat);
      const hot = slot(highlightCat);
      return <g>
      {data.map((d, i) => {
          const top = y(d.value);
          const on = highlight(d, i);
          const c = on ? hot : tone;
          const h = Math.abs(base - top);
          return <rect key={d.key ?? i} x={__svgValue(x(d.key ?? i))} y={__svgValue(Math.min(top, base))} width={__svgValue(w)} height={__svgValue(h)} rx={__svgValue(Math.min(radius, w / 2, h))} fill={c.tx} fill-opacity={on ? 0.85 : 0.22} stroke={c.tx} stroke-opacity={on ? 0 : 0.35} stroke-width="1" onMouseenter={onHover ? () => onHover(d, i) : undefined} onMouseleave={onHover ? () => onHover(null, -1) : undefined} />;
        })}
    </g>;
    };
  }
});
export const Line = defineComponent({
  name: "Line",
  inheritAttrs: false,
  props: ["points", "x", "y", "cat", "width", "dashed", "children"],
  setup(__props, {
    slots: __slots
  }) {
    const {
      points,
      x,
      y,
      cat = 2,
      width = 1.8,
      dashed = false
    } = __readProps(__props, {});
    return () => {
      const {
        points,
        x,
        y,
        cat = 2,
        width = 1.8,
        dashed = false
      } = __readProps(__props, __slots);
      const d = points.map(([px, py], i) => `${i ? 'L' : 'M'}${x(px).toFixed(1)} ${y(py).toFixed(1)}`).join(' ');
      return <path d={__svgValue(d)} fill="none" stroke={slot(cat).tx} stroke-width={width} stroke-dasharray={dashed ? '4 3' : undefined} stroke-linejoin="round" stroke-linecap="round" />;
    };
  }
});
export const AreaWash = defineComponent({
  name: "AreaWash",
  inheritAttrs: false,
  props: ["points", "x", "y", "cat", "y0", "children"],
  setup(__props, {
    slots: __slots
  }) {
    const {
      points,
      x,
      y,
      cat = 2,
      y0
    } = __readProps(__props, {});
    return () => {
      const {
        points,
        x,
        y,
        cat = 2,
        y0
      } = __readProps(__props, __slots);
      const {
        inner
      } = useFrame();
      const base = y0 ?? inner.y0;
      if (points.length === 0) return null;
      const top = points.map(([px, py], i) => `${i ? 'L' : 'M'}${x(px).toFixed(1)} ${y(py).toFixed(1)}`).join(' ');
      const d = `${top} L${x(points[points.length - 1][0]).toFixed(1)} ${base} L${x(points[0][0]).toFixed(1)} ${base} Z`;
      return <path d={__svgValue(d)} fill={slot(cat).bg} stroke="none" />;
    };
  }
});
export const Dots = defineComponent({
  name: "Dots",
  inheritAttrs: false,
  props: ["points", "x", "y", "cat", "r", "children"],
  setup(__props, {
    slots: __slots
  }) {
    const {
      points,
      x,
      y,
      cat = 2,
      r = 3
    } = __readProps(__props, {});
    return () => {
      const {
        points,
        x,
        y,
        cat = 2,
        r = 3
      } = __readProps(__props, __slots);
      const tone = slot(cat);
      return <g>
      {points.map(([px, py], i) => <circle key={i} cx={__svgValue(x(px))} cy={__svgValue(y(py))} r={__svgValue(r)} fill="var(--c-paper)" stroke={tone.tx} stroke-width="1.5" />)}
    </g>;
    };
  }
});

/* A reference line the reader is meant to compare against — an alpha
   threshold, a null value, an expected level. Dashed and labelled, so it
   never reads as data. */
export const RuleLine = defineComponent({
  name: "RuleLine",
  inheritAttrs: false,
  props: ["at", "scale", "orient", "label", "tone", "children"],
  setup(__props, {
    slots: __slots
  }) {
    const {
      at,
      scale,
      orient = 'vertical',
      label,
      tone = 'var(--c-ink-muted)'
    } = __readProps(__props, {});
    return () => {
      const {
        at,
        scale,
        orient = 'vertical',
        label,
        tone = 'var(--c-ink-muted)'
      } = __readProps(__props, __slots);
      const {
        inner
      } = useFrame();
      const p = scale(at);
      const vertical = orient === 'vertical';
      const labelWidth = typeof label === 'string' ? [...label].reduce((w, ch) => w + (ch.charCodeAt(0) > 0x2e80 ? 10 : 6.2), 0) : 0;
      const fitsRight = p + 4 + labelWidth <= inner.x1;
      return <g>
      <line x1={__svgValue(vertical ? p : inner.x0)} x2={__svgValue(vertical ? p : inner.x1)} y1={__svgValue(vertical ? inner.y1 : p)} y2={__svgValue(vertical ? inner.y0 : p)} stroke={tone} stroke-width="1" stroke-dasharray="4 3" />
      {label ? (
        /* 直立標線的說明預設貼在線的右邊，線靠近右緣時會被畫框切掉（統計站 2026-08-19 的
           雜訊分布圖就是這樣少了半句）。字寬按每字 6.2px、漢字 10px 估，放不下就翻到左邊。 */
        <text x={__svgValue(vertical ? fitsRight ? p + 4 : p - 4 : inner.x1)} y={__svgValue(vertical ? inner.y1 + 10 : p - 4)} text-anchor={vertical ? fitsRight ? 'start' : 'end' : 'end'} font-size="10" fill={tone}>
          {label}
        </text>) : null}
    </g>;
    };
  }
});
