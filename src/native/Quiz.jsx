import { defineComponent, ref, Fragment } from 'vue';
import { useRoute } from 'vue-router';
import { readProps as __readProps } from './props.js';
import { Check, X } from "lucide-vue-next";
import MathText from './MathText';

/*
 * An inline self-test. Each item is a statement the reader judges true or false;
 * choosing an option locks that item and reveals whether it was right, plus the
 * explanation. This is the one place a card's content stays hidden until the
 * reader acts — the whole point of a quiz is to answer before seeing the key, so
 * it is a deliberate exception to "everything starts open", the same spirit as
 * Derivation.jsx.
 *
 * Injected into the MDXProvider by the article shell, which passes the quiz data
 * from the data repo, so an .mdx file writes <Quiz /> with no props. Each item
 * carries an `en` block; the correct index is shared across languages.
 */
const COPY = {
  zh: {
    reveal: (n, total) => `已作答 ${n} / ${total}`,
    score: (right, total) => `答對 ${right} / ${total}`,
    correct: '答對了',
    wrong: '答錯了',
    yourPick: '你選了'
  },
  en: {
    reveal: (n, total) => `answered ${n} / ${total}`,
    score: (right, total) => `${right} / ${total} correct`,
    correct: 'Correct',
    wrong: 'Not quite',
    yourPick: 'you picked'
  }
};
const QuizItem = defineComponent({
  name: "QuizItem",
  inheritAttrs: false,
  props: ["item", "index", "lang", "answer", "onAnswer", "children"],
  setup(__props, {
    slots: __slots
  }) {
    const {
      item,
      index,
      lang,
      answer,
      onAnswer
    } = __readProps(__props, {});
    return () => {
      const {
        item,
        index,
        lang,
        answer,
        onAnswer
      } = __readProps(__props, __slots);
      const loc = lang === 'en' ? item.en ?? item : item;
      const options = loc.options ?? item.options;
      const answered = answer != null;
      const isCorrect = answered && answer === item.correctIndex;
      const stacked = options.some(opt => typeof opt === 'string' && opt.length > 14);
      return <li class="border-b border-line-soft py-5 last:border-b-0">
      <div class="flex gap-3">
        <span class="shrink-0 font-accent text-token-sm tabular-nums text-ink-faint">{index + 1}</span>
        <div class="min-w-0 flex-1">
          <p class="text-scaled-base leading-[1.8] text-ink"><MathText>{loc.prompt}</MathText></p>

          <div class={stacked ? 'mt-3 flex flex-col gap-2' : 'mt-3 flex flex-wrap gap-2'}>
            {options.map((opt, i) => {
                const picked = answer === i;
                const showKey = answered && i === item.correctIndex;
                return <button key={i} type="button" onClick={() => !answered && onAnswer(i)} disabled={answered} aria-pressed={picked} class={['rounded-token-sm border px-4 py-2 text-left text-token-sm leading-[1.7] transition-colors duration-fast', stacked ? 'w-full' : 'min-w-[72px] text-center', answered ? showKey ? 'border-accent text-accent' : picked ? 'border-line text-ink-faint line-through' : 'border-line-soft text-ink-faint' : 'border-line text-ink hover:border-accent hover:text-accent'].join(' ')}>
                  <MathText>{opt}</MathText>
                </button>;
              })}
          </div>

          {answered ? <div class="mt-3">
              <p class="flex items-center gap-1.5 text-token-sm font-accent">
                {isCorrect ? <><Check size={14} class="text-accent" /><span class="text-accent">{COPY[lang].correct}</span></> : <><X size={14} class="text-ink-muted" /><span class="text-ink-muted">{COPY[lang].wrong}</span></>}
              </p>
              <p class="mt-1.5 text-token-sm leading-[1.8] text-ink-muted"><MathText>{loc.explain}</MathText></p>
            </div> : null}
        </div>
      </div>
    </li>;
    };
  }
});
export default defineComponent({
  name: "Quiz",
  inheritAttrs: false,
  props: ["items", "lang", "children"],
  setup(__props, {
    slots: __slots
  }) {
    const {
      items = [],
      lang = 'zh'
    } = __readProps(__props, {});
    const __state_answers = ref({});
    const setAnswers = next => {
      __state_answers.value = typeof next === 'function' ? next(__state_answers.value) : next;
    };
    return () => {
      const {
        items = [],
        lang = 'zh'
      } = __readProps(__props, __slots);
      const c = COPY[lang] ?? COPY.zh;
      const answers = __state_answers.value;
      const answeredCount = Object.keys(answers).length;
      const allDone = answeredCount === items.length && items.length > 0;
      const rightCount = items.filter(it => answers[it.id] === it.correctIndex).length;
      return <div class="my-8 rounded-token-md border border-line-soft p-5">
      <div class="flex items-baseline justify-between gap-3 border-b border-line-soft pb-3">
        <span class="font-accent text-token-xs uppercase tracking-wide text-ink-faint">
          {c.reveal(answeredCount, items.length)}
        </span>
        {allDone ? <span class="font-accent text-token-sm tabular-nums text-ink">{c.score(rightCount, items.length)}</span> : null}
      </div>
      <ol>
        {items.map((item, i) => <QuizItem key={item.id} item={item} index={i} lang={lang} answer={answers[item.id]} onAnswer={choice => setAnswers(prev => ({
            ...prev,
            [item.id]: choice
          }))} />)}
      </ol>
    </div>;
    };
  }
});
