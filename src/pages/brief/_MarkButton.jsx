import { defineComponent, computed } from "vue";
/*
 * 標記一件東西的那顆鍵。留著（讀的東西）與我要去（活動）共用一顆——它們是同一個動作，
 * 差別只在那個東西是拿來讀的還是要到場的。
 *
 * 用 ■/□ 而不是星星或愛心：這個站已經有一套開關的講法（來源逐個可切、整類一起切都是
 * ■/□），標記是同一種東西——**開著或關著，沒有程度**。星星會讓人以為可以給幾顆，
 * 那是排序、是評分，正是這個站在殺的病。
 *
 * 沒有動畫、沒有「已加入！」的提示。按下去那格從 □ 變 ■，字從「留著」變「留著了」，
 * 這就是回饋。標籤本身已經以「了」結尾的（「我去了」）或以「已」起頭的（「已報名」）就不再加，免得變成「我去了了」「已報名了」。
 */
export default defineComponent({
  name: "MarkButton",
  props: {
    on: null,
    onToggle: null,
    label: null
  },
  setup(_props, {
    slots: _slots
  }) {
    const on = computed(() => _props.on);
    const onToggle = computed(() => _props.onToggle);
    const label = computed(() => _props.label);
    return () => {
      return <button type="button" onClick={onToggle.value} aria-pressed={on.value} data-mark={label.value} class={`shrink-0 text-token-xs tabular-nums transition-colors duration-fast hover:text-accent ${on.value ? 'text-ink' : 'text-ink-muted'}`}>
      <span class="mr-1">{on.value ? '■' : '□'}</span>
      {on.value && !label.value.endsWith('了') && !label.value.startsWith('已') ? `${label.value}了` : label.value}
    </button>;
    };
  }
});
