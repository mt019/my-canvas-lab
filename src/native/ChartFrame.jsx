import { svgValue as __svgValue } from "./svgValue.js";
import { computed, defineComponent, inject, provide } from 'vue';
import MathText from './MathText.jsx';
const frameKey = Symbol('statistics plot geometry');
export function useFrame() {
  const frame = inject(frameKey);
  if (!frame) throw new Error('chart marks must be rendered inside ChartFrame');
  return frame.value;
}
export default defineComponent({
  props: ['width', 'height', 'margin', 'minWidth', 'title', 'caption', 'figureId'],
  setup(props, {
    slots
  }) {
    const frame = computed(() => {
      const width = props.width ?? 560,
        height = props.height ?? 260,
        margin = props.margin ?? {
          top: 12,
          right: 12,
          bottom: 30,
          left: 44
        };
      return {
        width,
        height,
        margin,
        inner: {
          x0: margin.left,
          x1: width - margin.right,
          y0: height - margin.bottom,
          y1: margin.top,
          get w() {
            return this.x1 - this.x0;
          },
          get h() {
            return this.y0 - this.y1;
          }
        }
      };
    });
    provide(frameKey, frame);
    return () => {
      const {
        width,
        height
      } = frame.value;
      return <figure class="my-6"><div class="overflow-x-auto"><svg viewBox={__svgValue(`0 0 ${width} ${height}`)} width="100%" style={{
            minWidth: `${props.minWidth ?? 480}px`,
            maxWidth: `${width}px`
          }} role="img" aria-label={props.title ?? (typeof props.caption === 'string' ? props.caption : undefined)}>{slots.default?.()}</svg></div>{props.caption ? <figcaption class="mt-2 text-token-xs leading-relaxed text-ink-faint"><MathText>{props.caption}</MathText></figcaption> : null}</figure>;
    };
  }
});
