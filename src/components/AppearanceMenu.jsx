import { defineComponent, shallowRef, computed, watch } from "vue";
import { Palette } from "lucide-vue-next";
import { PALETTES, TEXTURES, getSitePaletteId, setSitePalette, getSiteTextureId, setSiteTexture } from '../../vendor/canvas-palette-v0.1.45/palettes.js';
import { setHoverCardsEnabled, useHoverCardsEnabled } from '../styles/hoverCards.js';

/*
 * Colour and paper, behind one button.
 *
 * These two settings already existed and were already global (they live in
 * localStorage and are applied at boot), but they could only be reached from
 * /palettelab — so in practice nobody changed them while reading. They belong
 * where the reading happens.
 *
 * They are behind a button rather than laid out along the toolbar because a
 * reading page can afford exactly one row of chrome. A palette strip and a
 * texture strip permanently visible above an essay is more interface than text.
 *
 * The palette swatches show the accent, not the paper: every paper in the set is
 * near-white by rule (a tinted reading surface is banned), so a row of paper
 * swatches would be a row of identical white squares.
 */
export default defineComponent({
  name: "AppearanceMenu",
  props: {
    lang: {
      default: "zh"
    }
  },
  setup(props) {
    const lang = computed(() => props.lang);
    const en = computed(() => lang.value === 'en');
    const open = shallowRef(false);
    const palette = shallowRef(getSitePaletteId());
    const texture = shallowRef(getSiteTextureId());
    const hoverCards = useHoverCardsEnabled();
    const ref = shallowRef(null);
    watch(() => [open.value], (_next, _previous, onCleanup) => {
      const cleanup = (() => {
        if (!open.value) return undefined;
        const onDown = e => {
          if (!ref.value?.contains(e.target)) open.value = false;
        };
        const onKey = e => {
          if (e.key === 'Escape') open.value = false;
        };
        document.addEventListener('mousedown', onDown);
        document.addEventListener('keydown', onKey);
        return () => {
          document.removeEventListener('mousedown', onDown);
          document.removeEventListener('keydown', onKey);
        };
      })();
      if (typeof cleanup === "function") onCleanup(cleanup);
    }, {
      flush: "post"
    });
    const choosePalette = id => {
      setSitePalette(id);
      palette.value = id;
    };
    const chooseTexture = id => {
      setSiteTexture(id);
      texture.value = id;
    };
    return () => <div ref={ref} class="relative">
      <button type="button" onClick={() => open.value = (v => !v)(open.value)} aria-expanded={open.value} aria-haspopup="true" class="inline-flex items-center gap-1.5 rounded-token-sm border border-line-soft px-2 py-1 text-token-xs text-ink-muted transition-colors duration-fast hover:border-line hover:text-ink">
        <Palette size={13} />
        {en.value ? 'Appearance' : '外觀'}
      </button>

      {open.value ? <div class="absolute right-0 z-50 mt-1.5 w-[17rem] rounded-token-md border border-line-soft bg-paper p-3 shadow-token-sm" role="menu">
          <p class="mb-2 font-accent text-token-xs uppercase tracking-[0.12em] text-ink-faint">
            {en.value ? 'Colour' : '色票'}
          </p>
          <div class="mb-4 flex flex-wrap gap-1.5">
            {PALETTES.map(p => <button key={p.id} type="button" onClick={() => choosePalette(p.id)} title={p.name} aria-label={p.name} aria-pressed={palette.value === p.id} class="h-6 w-6 rounded-full border transition-transform duration-fast hover:scale-110" style={{
            backgroundColor: p.vars.accent,
            borderColor: palette.value === p.id ? 'var(--c-ink)' : 'var(--c-line-soft)',
            borderWidth: palette.value === p.id ? '2px' : '1px'
          }} />)}
          </div>

          <p class="mb-2 font-accent text-token-xs uppercase tracking-[0.12em] text-ink-faint">
            {en.value ? 'Paper' : '紙紋'}
          </p>
          <div class="flex flex-wrap gap-1.5">
            {TEXTURES.map(t => <button key={t.id} type="button" onClick={() => chooseTexture(t.id)} title={t.story} aria-pressed={texture.value === t.id} class="rounded-token-sm border px-2 py-1 text-token-xs transition-colors duration-fast" style={{
            borderColor: texture.value === t.id ? 'var(--c-ink)' : 'var(--c-line-soft)',
            color: texture.value === t.id ? 'var(--c-ink)' : 'var(--c-ink-faint)'
          }}>
                {t.name}
              </button>)}
          </div>

          {/* 引用與術語的浮出註卡。關掉之後虛線底線照舊：引用點了捲到章末的
              資料來源清單，術語點了直接進它自己的頁。 */}
          <p class="mb-2 mt-4 font-accent text-token-xs uppercase tracking-[0.12em] text-ink-faint">
            {en.value ? 'Hover cards' : '浮出註卡'}
          </p>
          <div class="flex flex-wrap gap-1.5">
            {[{
            on: true,
            label: en.value ? 'On' : '開'
          }, {
            on: false,
            label: en.value ? 'Off' : '關'
          }].map(choice => <button key={String(choice.on)} type="button" onClick={() => setHoverCardsEnabled(choice.on)} aria-pressed={hoverCards.value === choice.on} class="rounded-token-sm border px-2 py-1 text-token-xs transition-colors duration-fast" style={{
            borderColor: hoverCards.value === choice.on ? 'var(--c-ink)' : 'var(--c-line-soft)',
            color: hoverCards.value === choice.on ? 'var(--c-ink)' : 'var(--c-ink-faint)'
          }}>
                {choice.label}
              </button>)}
          </div>
        </div> : null}
    </div>;
  }
});
