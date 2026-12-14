import { defineComponent, shallowRef, computed, watch, onMounted } from "vue";
import PageShell from '../components/PageShell';
import { bitrate, createRenderer, dimensions, exportVideo, loadSettings, openVideo } from './_vintage-rec/engine';
const button = 'rounded border border-line px-4 py-2 text-sm hover:bg-surface disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent';
const seconds = n => `${Math.floor(n / 60)}:${(n % 60).toFixed(1).padStart(4, '0')}`;
const size = n => `${(n / 1e6).toFixed(1)} MB`;
const Slider = defineComponent({
  props: ["name", "value", "onChange", "disabled"],
  setup(props) {
    return () => {
      const {
        name,
        value,
        onChange,
        disabled
      } = props;
      return <label class="grid gap-2 text-sm"><span class="flex justify-between"><span>{name}</span><span class="tabular-nums">{value}%</span></span><input aria-label={name} type="range" min="0" max="100" value={value} disabled={disabled} onInput={e => onChange(Number(e.target.value))} class="w-full accent-accent" /></label>;
    };
  }
});
export default defineComponent({
  name: "VintageRec",
  setup() {
    const settings = shallowRef(loadSettings());
    const media = shallowRef(null);
    const time = shallowRef(0);
    const range = shallowRef({
      start: 0,
      end: 0
    });
    const original = shallowRef(false);
    const busy = shallowRef(false);
    const loading = shallowRef(false);
    const error = shallowRef('');
    const progress = shallowRef(0);
    const elapsed = shallowRef(0);
    const result = shallowRef(null);
    const previewVersion = shallowRef(0);
    const canvas = shallowRef(null);
    const picker = shallowRef(null);
    const renderer = shallowRef(null);
    const sample = shallowRef(null);
    const current = shallowRef(null);
    const latestResult = shallowRef(null);
    const request = shallowRef(0);
    const cancel = shallowRef(null);
    const aborted = shallowRef(false);
    const mounted = shallowRef(true);
    const clearResult = () => {
      if (latestResult.value) {
        URL.revokeObjectURL(latestResult.value.url);
        latestResult.value.cleanup();
        latestResult.value = null;
      }
      result.value = null;
    };
    onMounted(() => {
      watch(() => [settings.value], (_next, _previous, onCleanup) => {
        const cleanup = (() => {
          try {
            localStorage.setItem('vintage-rec-settings', JSON.stringify(settings.value));
          } catch {/* Private storage is optional. */}
        })();
        if (typeof cleanup === "function") onCleanup(cleanup);
      }, {
        immediate: true,
        flush: "post"
      });
    });
    onMounted(() => {
      watch(() => [], (_next, _previous, onCleanup) => {
        const cleanup = (() => {
          mounted.value = true;
          return () => {
            mounted.value = false;
            request.value++;
            aborted.value = true;
            cancel.value?.();
            sample.value?.close();
            sample.value = null;
            current.value?.input.dispose();
            renderer.value?.dispose();
            renderer.value = null;
            if (latestResult.value) {
              URL.revokeObjectURL(latestResult.value.url);
              latestResult.value.cleanup();
            }
          };
        })();
        if (typeof cleanup === "function") onCleanup(cleanup);
      }, {
        immediate: true,
        flush: "post"
      });
    });
    onMounted(() => {
      watch(() => [busy.value], (_next, _previous, onCleanup) => {
        const cleanup = (() => {
          if (!busy.value) return;
          const start = performance.now();
          const timer = setInterval(() => elapsed.value = (performance.now() - start) / 1000, 250);
          const warn = e => {
            e.preventDefault();
            e.returnValue = '';
          };
          window.addEventListener('beforeunload', warn);
          return () => {
            clearInterval(timer);
            window.removeEventListener('beforeunload', warn);
          };
        })();
        if (typeof cleanup === "function") onCleanup(cleanup);
      }, {
        immediate: true,
        flush: "post"
      });
    });
    onMounted(() => {
      watch(() => [media.value, time.value, busy.value], (_next, _previous, onCleanup) => {
        const cleanup = (() => {
          if (!media.value || busy.value) return;
          const id = ++request.value;
          const timer = setTimeout(async () => {
            let next;
            try {
              next = await media.value.sink.getSample(Math.min(time.value, Math.max(0, media.value.duration - 0.04)));
              if (id !== request.value || !mounted.value) {
                next?.close();
                return;
              }
              if (!next) throw Error('這個時間點沒有可讀取的畫面。');
              sample.value?.close();
              sample.value = next;
              if (!renderer.value) {
                const ready = await createRenderer(canvas.value);
                if (!mounted.value) {
                  ready.dispose();
                  return;
                }
                renderer.value = ready;
              }
              if (id === request.value && mounted.value) previewVersion.value = (v => v + 1)(previewVersion.value);
            } catch (e) {
              if (id === request.value && mounted.value) error.value = e.message;
            }
          }, 80);
          return () => {
            clearTimeout(timer);
            request.value++;
          };
        })();
        if (typeof cleanup === "function") onCleanup(cleanup);
      }, {
        immediate: true,
        flush: "post"
      });
    });
    onMounted(() => {
      watch(() => [previewVersion.value, settings.value, original.value, media.value, time.value, range.value.start], (_next, _previous, onCleanup) => {
        const cleanup = (() => {
          if (!sample.value || !renderer.value || !media.value) return;
          try {
            const ratio = Math.min(1, 960 / Math.max(media.value.width, media.value.height));
            renderer.value.draw(sample.value, Math.max(0, time.value - range.value.start), original.value ? {
              ...settings.value,
              strength: 0
            } : settings.value, Math.max(2, Math.round(media.value.width * ratio)), Math.max(2, Math.round(media.value.height * ratio)));
          } catch (e) {
            error.value = e.message;
          }
        })();
        if (typeof cleanup === "function") onCleanup(cleanup);
      }, {
        immediate: true,
        flush: "post"
      });
    });
    async function select(file) {
      if (!file || busy.value || loading.value) return;
      loading.value = true;
      error.value = '';
      clearResult();
      try {
        const next = await openVideo(file);
        if (!mounted.value) {
          next.input.dispose();
          return;
        }
        request.value++;
        sample.value?.close();
        sample.value = null;
        current.value?.input.dispose();
        current.value = next;
        time.value = 0;
        range.value = {
          start: 0,
          end: next.duration
        };
        media.value = next;
      } catch (e) {
        error.value = e.message;
      } finally {
        if (mounted.value) loading.value = false;
      }
    }
    async function startExport() {
      if (!media.value || range.value.end <= range.value.start) return;
      busy.value = true;
      error.value = '';
      progress.value = 0;
      elapsed.value = 0;
      clearResult();
      aborted.value = false;
      const start = performance.now();
      try {
        const output = await exportVideo(media.value, {
          ...settings.value
        }, {
          ...range.value
        }, p => {
          if (mounted.value) progress.value = p;
        }, fn => {
          cancel.value = fn;
          if (aborted.value) fn?.();
        }, () => aborted.value);
        if (!mounted.value || aborted.value) {
          await output.cleanup();
          return;
        }
        const item = {
          ...output,
          url: URL.createObjectURL(output.blob),
          name: `${media.value.file.name.replace(/\.[^.]+$/, '')}_VintageREC.mp4`,
          seconds: (performance.now() - start) / 1000
        };
        latestResult.value = item;
        result.value = item;
      } catch (e) {
        if (mounted.value && !aborted.value) error.value = e.message || '匯出失敗，請再試一次。';
      } finally {
        if (mounted.value) busy.value = false;
        cancel.value = null;
      }
    }
    const change = (key, value) => settings.value = (s => ({
      ...s,
      [key]: value
    }))(settings.value);
    const _derived1 = computed(() => media.value ? dimensions(media.value.width, media.value.height, settings.value.quality) : [0, 0]);
    const w = computed(() => _derived1.value[0]);
    const h = computed(() => _derived1.value[1]);
    const duration = computed(() => Math.max(0, range.value.end - range.value.start));
    const remaining = computed(() => progress.value > 0.08 && elapsed.value > 4 ? elapsed.value * (1 - progress.value) / progress.value : null);
    return () => <PageShell title="Vintage REC" eyebrow="影片工具" width="wide">
    <p class="mb-6 text-ink-muted">調整復古色調與動態漏光，選好片段後存成較小的 MP4。影片在你的裝置處理，不會上傳。</p>
    <div onDragover={e => e.preventDefault()} onDrop={e => {
        e.preventDefault();
        select(e.dataTransfer.files[0]);
      }} class="border-y border-line py-5 mb-6 flex flex-wrap items-center gap-4">
      <input ref={picker} type="file" accept="video/*,.mkv" aria-label="選擇影片檔案" class="sr-only" disabled={busy.value || loading.value} onChange={e => {
          select(e.target.files[0]);
          e.target.value = '';
        }} />
      <button class={button} disabled={busy.value || loading.value} onClick={() => picker.value.click()}>{loading.value ? '讀取影片中…' : media.value ? '更換影片' : '選擇影片'}</button>
      <span class="text-sm text-ink-muted break-all">{media.value ? `${media.value.file.name} · ${size(media.value.file.size)} · ${seconds(media.value.duration)}` : '也可以把影片拖到這裡'}</span>
    </div>
    {error.value && <p role="alert" class="mb-5 border-l-2 border-accent pl-3 text-ink">{error.value}</p>}
    <div class={media.value ? 'grid gap-8 lg:grid-cols-[minmax(0,1.5fr)_minmax(16rem,1fr)]' : 'hidden'}>
      <section aria-label="效果預覽" class="min-w-0">
        <div class="bg-surface border border-line flex justify-center items-center min-h-48"><canvas ref={canvas} aria-label="所選時間的濾鏡畫面" class="block max-w-full max-h-[60vh] w-auto h-auto" /></div>
        <div class="my-3 flex justify-between items-center gap-3 text-sm"><span class="tabular-nums">{seconds(time.value)} / {seconds(media.value?.duration || 0)}</span><label class="flex gap-2 items-center"><input type="checkbox" checked={original.value} onChange={e => original.value = e.target.checked} />查看原片</label></div>
        <input aria-label="預覽時間" type="range" class="w-full accent-accent" min="0" max={media.value?.duration || 0} step="0.033333" value={time.value} disabled={busy.value} onInput={e => time.value = Number(e.target.value)} />
        <p class="mt-2 text-xs text-ink-muted">拖動時間軸查看畫面；下載的影片含動態效果。預覽未經輸出壓縮。</p>
      </section>
      <section aria-label="影片設定" class="space-y-5">
        <Slider name="整體濃度" value={settings.value.strength} onChange={v => change('strength', v)} disabled={busy.value} />
        <details class="border-t border-line pt-4"><summary class="cursor-pointer text-sm">選片段 · {range.value.start === 0 && range.value.end === media.value?.duration ? '整段影片' : `${seconds(range.value.start)}–${seconds(range.value.end)}`}</summary>
          <div class="mt-4 grid grid-cols-2 gap-3 text-sm">
            <label>開始秒數<input aria-label="開始秒數" type="number" min="0" max={range.value.end - 0.1} step="0.1" value={Number(range.value.start.toFixed(3))} disabled={busy.value} class="mt-1 w-full rounded border border-line bg-paper p-2" onInput={e => range.value = (r => ({
                  ...r,
                  start: Math.max(0, Math.min(Number(e.target.value), r.end - 0.1))
                }))(range.value)} /></label>
            <label>結束秒數<input aria-label="結束秒數" type="number" min={range.value.start + 0.1} max={media.value?.duration} step="0.1" value={Number(range.value.end.toFixed(3))} disabled={busy.value} class="mt-1 w-full rounded border border-line bg-paper p-2" onInput={e => range.value = (r => ({
                  ...r,
                  end: Math.min(media.value.duration, Math.max(Number(e.target.value), r.start + 0.1))
                }))(range.value)} /></label>
            <button class={button} disabled={busy.value || time.value >= range.value.end - 0.1} onClick={() => range.value = (r => ({
                ...r,
                start: time.value
              }))(range.value)}>此處為起點</button>
            <button class={button} disabled={busy.value || time.value <= range.value.start + 0.1} onClick={() => range.value = (r => ({
                ...r,
                end: time.value
              }))(range.value)}>此處為終點</button>
            <button class={`${button} col-span-2`} disabled={busy.value} onClick={() => range.value = {
                start: 0,
                end: media.value.duration
              }}>使用整段</button>
          </div>
        </details>
        <details class="border-t border-line pt-4"><summary class="cursor-pointer text-sm">進階設定</summary><div class="mt-4 space-y-4">
          {[['color', '色調'], ['frame', '黑框'], ['leak', '漏光'], ['grain', '顆粒']].map(([key, name]) => <Slider key={key} name={name} value={settings.value[key]} disabled={busy.value} onChange={v => change(key, v)} />)}
          <label class="grid gap-2 text-sm">輸出畫質<select aria-label="輸出畫質" value={settings.value.quality} disabled={busy.value} onChange={e => change('quality', e.target.value)} class="border border-line rounded bg-paper p-2"><option value="balanced">自動壓縮</option><option value="small">更小檔案</option><option value="high">較高畫質</option></select></label>
        </div></details>
        <div class="border-t border-line pt-4 space-y-3">
          <p class="text-sm text-ink-muted">{w.value} × {h.value} · {seconds(duration.value)} · 約 {size(duration.value * (bitrate(settings.value.quality) + 192000) / 8)}<br /><span class="text-xs">實際大小依畫面而變；原片已很小時，輸出仍可能較大。</span></p>
          {busy.value ? <div role="status" class="space-y-2"><progress aria-label="匯出進度" max="1" value={progress.value} class="w-full accent-accent" /><p class="text-sm tabular-nums">{Math.floor(progress.value * 100)}% · 已用 {seconds(elapsed.value)} · {remaining.value === null ? '剩餘時間估算中' : `約剩 ${seconds(remaining.value)}`}</p><p class="text-xs text-ink-muted">處理期間請保持此頁開啟。</p><button class={button} onClick={() => {
                aborted.value = true;
                cancel.value?.();
              }}>取消匯出</button></div> : <button class={`${button} w-full font-medium`} disabled={!media.value || loading.value || duration.value <= 0} onClick={startExport}>匯出影片</button>}
          {result.value && <div role="status" class="space-y-2"><p class="text-sm">已完成 · {size(result.value.blob.size)} · 用時 {seconds(result.value.seconds)}</p><a class={`${button} inline-block`} href={result.value.url} download={result.value.name}>下載 MP4</a></div>}
        </div>
      </section>
    </div>
    <p class="mt-8 text-xs text-ink-muted">這是根據參考影片重現的視覺效果。支援情況依瀏覽器與影片格式而異，建議使用新版 Chrome 或 Safari。</p>
  </PageShell>;
  }
});
