import { svgValue as __svgValue } from "./svgValue.js";
import { defineComponent, ref, Fragment } from 'vue';
import { useRoute } from 'vue-router';
import { readProps as __readProps } from './props.js';
import { useFrame } from './ChartFrame';

/*
 * Axes and gridlines. Colors are fixed to the line/ink tokens on purpose:
 * chart furniture must never compete with the data, so callers get to choose
 * ticks and labels, not the ink.
 */

export const Grid = defineComponent({
  name: "Grid",
  inheritAttrs: false,
  props: ["scale", "ticks", "orient", "children"],
  setup(__props, {
    slots: __slots
  }) {
    const {
      scale,
      ticks,
      orient = 'horizontal'
    } = __readProps(__props, {});
    return () => {
      const {
        scale,
        ticks,
        orient = 'horizontal'
      } = __readProps(__props, __slots);
      const {
        inner
      } = useFrame();
      return <g aria-hidden="true">
      {ticks.map(t => {
          const p = scale(t);
          return orient === 'horizontal' ? <line key={t} x1={__svgValue(inner.x0)} x2={__svgValue(inner.x1)} y1={__svgValue(p)} y2={__svgValue(p)} stroke="var(--c-line-soft)" stroke-width="1" /> : <line key={t} y1={__svgValue(inner.y0)} y2={__svgValue(inner.y1)} x1={__svgValue(p)} x2={__svgValue(p)} stroke="var(--c-line-soft)" stroke-width="1" />;
        })}
    </g>;
    };
  }
});

/*
 * The y-axis title sits horizontally above the axis, not rotated up its side.
 * Sideways text is a habit inherited from print, and every quiet interface —
 * Notion, GitHub, Observable — dropped it: a reader should not have to tilt their
 * head to learn what the numbers count.
 */
export const AxisY = defineComponent({
  name: "AxisY",
  inheritAttrs: false,
  props: ["scale", "ticks", "format", "label", "children"],
  setup(__props, {
    slots: __slots
  }) {
    const {
      scale,
      ticks,
      format = String,
      label
    } = __readProps(__props, {});
    return () => {
      const {
        scale,
        ticks,
        format = String,
        label
      } = __readProps(__props, __slots);
      const {
        inner
      } = useFrame();
      return <g>
      {ticks.map(t => <text key={t} x={__svgValue(inner.x0 - 8)} y={__svgValue(scale(t) + 3.5)} text-anchor="end" font-size="10" fill="var(--c-ink-faint)">
          {format(t)}
        </text>)}
      {label ? <text x={__svgValue(0)} y={__svgValue(10)} text-anchor="start" font-size="10" fill="var(--c-ink-faint)">
          {label}
        </text> : null}
    </g>;
    };
  }
});
export const AxisX = defineComponent({
  name: "AxisX",
  inheritAttrs: false,
  props: ["scale", "ticks", "format", "label", "center", "children"],
  setup(__props, {
    slots: __slots
  }) {
    const {
      scale,
      ticks,
      format = String,
      label,
      center = false
    } = __readProps(__props, {});
    return () => {
      const {
        scale,
        ticks,
        format = String,
        label,
        center = false
      } = __readProps(__props, __slots);
      const {
        inner,
        height
      } = useFrame();
      const pos = center && scale.center ? scale.center : scale;
      return <g>
      <line x1={__svgValue(inner.x0)} x2={__svgValue(inner.x1)} y1={__svgValue(inner.y0)} y2={__svgValue(inner.y0)} stroke="var(--c-line)" stroke-width="1" />
      {ticks.map(t => <text key={t} x={__svgValue(pos(t))} y={__svgValue(inner.y0 + 15)} text-anchor="middle" font-size="10" fill="var(--c-ink-faint)">
          {format(t)}
        </text>)}
      {label ? <text x={__svgValue((inner.x0 + inner.x1) / 2)} y={__svgValue(height - 2)} text-anchor="middle" font-size="10" fill="var(--c-ink-faint)">
          {label}
        </text> : null}
    </g>;
    };
  }
});
