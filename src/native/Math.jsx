import { defineComponent, ref, Fragment } from 'vue';
import { useRoute } from 'vue-router';
import { readProps as __readProps } from './props.js';
import katex from 'katex';
import 'katex/dist/katex.min.css';


/*
 * Formula rendering, for JSX. Prose in .mdx uses $…$ / $$…$$ instead, which
 * remark-math + rehype-katex compile at build time; this component is the same
 * pipeline for figures and UI labels written in JSX.
 *
 * Math-bearing pages never type Unicode math (alpha, H-nought, sigma) into
 * source: LaTeX is the only way a mathematical symbol may enter, so one symbol
 * always renders in one face. scripts/validate-math-notation.mjs fails the
 * build on a stray Unicode math character. See docs/DESIGN.md, KaTeX exception.
 */
export default defineComponent({
  name: "Math",
  inheritAttrs: false,
  props: ["tex", "display", "className", "children"],
  setup(__props, {
    slots: __slots
  }) {
    const {
      tex,
      display = false,
      className = ''
    } = __readProps(__props, {});
    return () => {
      const {
        tex,
        display = false,
        className = ''
      } = __readProps(__props, __slots);
      const html = (() => katex.renderToString(tex, {
        displayMode: display,
        throwOnError: false,
        output: 'htmlAndMathml',
        trust: false,
        strict: 'ignore'
      }))();
      const Tag = display ? 'div' : 'span';
      return <Tag class={className} innerHTML={html} />;
    };
  }
});
