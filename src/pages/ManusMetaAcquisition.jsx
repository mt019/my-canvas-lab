import { defineComponent, ref } from "vue";
import { ChevronDown, Globe, Scale, Shield, Network, CheckCircle, XCircle, AlertCircle, Building2, ArrowDown, Flag, MapPin } from "lucide-vue-next";
import manusCase from '../data/intlTaxOps/manusCase.json';
import BackLink from '../components/BackLink';
import SiteHomeEyebrow from '../components/SiteHomeEyebrow';

// ─── Palette ───────────────────────────────────────────────────────────────────
const MMA_VARS = {
  // token-exempt
  '--mma-bg': '#f2f4f8',
  '--mma-border': '#dde2ef',
  '--mma-primary': '#3b4f78',
  '--mma-accent': 'var(--c-accent)',
  '--mma-muted': '#8892a8',
  '--mma-faint': '#edf0f7',
  '--mma-update-bg': '#fff3e0',
  '--mma-update-border': '#dd8f78',
  '--mma-update-dot': 'var(--tone-red-tx)',
  '--mma-amber-label': '#45302f',
  '--mma-amber-body': '#5a4b48',
  '--mma-rq-banner-bg': '#eef1fa',
  '--mma-rq-banner-border': '#c8d0e8',
  '--mma-body-text': '#3a4a5a',
  '--mma-taxnote-bg': '#fffbf0',
  '--mma-taxnote-border': '#e8d8a0',
  '--mma-taxnote-label': '#3d3226',
  '--mma-taxnote-body': '#5a4820',
  '--mma-taxnote-item-bg': '#f8f0d8',
  '--mma-meta-bg': '#d0e8d0',
  '--mma-meta-border': '#70b870',
  '--mma-meta-text': '#306030',
  '--mma-meta-subtext': '#508050',
  '--mma-cayman-bg': '#e8d0f0',
  '--mma-cayman-border': '#a870c8',
  '--mma-cayman-text': '#604070',
  '--mma-cayman-badge-bg': '#a870c833',
  '--mma-cayman-body': '#503060',
  '--mma-sg-bg': '#d0e0f8',
  '--mma-sg-border': '#6890d8',
  '--mma-sg-text': '#304878',
  '--mma-sg-badge-bg': '#6890d833',
  '--mma-sg-body': '#203858',
  '--mma-cn-bg': '#f0d8d0',
  '--mma-cn-border': '#d87860',
  '--mma-cn-text': '#803020',
  '--mma-cn-badge-bg': '#d8786033',
  '--mma-cn-body': '#602010',
  '--mma-scholar-banner-bg': '#f8f4ee',
  '--mma-scholar-banner-border': '#d8c8a8',
  '--mma-scholar-banner-label': '#6f6250',
  '--mma-scholar-banner-body': '#604020',
  '--mma-scholar-methodology': '#4a5a6a',
  '--mma-book-bg': '#fffbf2',
  '--mma-book-border': '#e3d9bd',
  '--mma-book-desc': '#5a4a20'
};
const P = {
  bg: 'var(--mma-bg)',
  card: 'rgba(255,255,255,0.82)',
  border: 'var(--mma-border)',
  primary: 'var(--mma-primary)',
  accent: 'var(--mma-accent)',
  muted: 'var(--mma-muted)',
  faint: 'var(--mma-faint)'
};

// Research data (timeline, corporate structure, legal analysis, research
// questions, scholar frameworks, fact-check claims, source list) lives in
// intl-tax-ops-lab/data/manus-meta-case.json -- the same data repo backing
// InternationalTaxOps, since this case study applies the same Danon x
// Ziegler analytical framework and shares its topicDomain taxonomy. Only
// rendering logic stays in this component.
const PHASES = manusCase.phases;
const ICONS = {
  Shield,
  Network,
  Scale,
  Globe
};
const LEGAL = manusCase.legalDimensions.map(dim => ({
  ...dim,
  Icon: ICONS[dim.iconId]
}));
const RESEARCH_QS = manusCase.researchQuestions;
const SCHOLARS = manusCase.scholars;
const FACTS = manusCase.facts;
const SOURCES = manusCase.sources;

// ─── Component ─────────────────────────────────────────────────────────────────
const ManusMetaAcquisition = defineComponent({
  name: "ManusMetaAcquisition",
  setup() {
    const lang = ref('zh');
    const setLang = next => lang.value = typeof next === "function" ? next(lang.value) : next;
    const tab = ref(0);
    const setTab = next => tab.value = typeof next === "function" ? next(tab.value) : next;
    const openPhase = ref((() => new Set(PHASES.map((_, i) => i)))());
    const setOpenPhase = next => openPhase.value = typeof next === "function" ? next(openPhase.value) : next;
    const openLegal = ref((() => new Set(LEGAL.map(d => d.id)))());
    const setOpenLegal = next => openLegal.value = typeof next === "function" ? next(openLegal.value) : next;
    const openLegalItem = ref((() => {
      const obj = {};
      LEGAL.forEach(dim => dim.items.forEach((_, j) => {
        obj[`${dim.id}-${j}`] = true;
      }));
      return obj;
    })());
    const setOpenLegalItem = next => openLegalItem.value = typeof next === "function" ? next(openLegalItem.value) : next;
    const openRQ = ref((() => new Set([...RESEARCH_QS.map((_, i) => i), ...SCHOLARS.map(sc => `sc-${sc.id}`)]))());
    const setOpenRQ = next => openRQ.value = typeof next === "function" ? next(openRQ.value) : next;
    return () => {
      const tog = (setFn, key) => setFn(prev => {
        const s = new Set(prev);
        s.has(key) ? s.delete(key) : s.add(key);
        return s;
      });
      const iZh = lang.value === 'zh';
      const TABS = iZh ? ['事實年表', '公司結構', '法律分析', '研究框架', '事實查核'] : ['Timeline', 'Structure', 'Legal', 'Research', 'Fact-Check'];
      return <div class="min-h-screen paper-texture font-sans" style={{
        ...MMA_VARS,
        background: P.bg
      }}>
      <div class="max-w-2xl mx-auto px-4 pt-10 pb-20">
        <div class="mb-6">
          <BackLink />
        </div>

        {/* ── Header ── */}
        <header class="mb-8">
          <div class="flex items-start justify-between gap-3 mb-3">
            <div>
              <SiteHomeEyebrow as="p" class="text-[9px] font-black uppercase tracking-[0.4em] mb-2" style={{
                  color: P.muted
                }} linkClassName="hover:opacity-100">

                Research Analysis · International Economic Law
              </SiteHomeEyebrow>
              <h1 class="text-2xl font-black leading-tight" style={{
                  color: P.primary
                }}>
                {iZh ? 'Manus–Meta 跨境收購' : 'Manus–Meta Cross-Border Acquisition'}
              </h1>
              <p class="text-[11px] mt-1 leading-relaxed" style={{
                  color: P.muted
                }}>
                {iZh ? 'AI 新創跨境退出的國際經濟法研究 · 投資審查 × 技術管制 × 稅收分配' : 'IEL Research on AI Startup Cross-Border Exits · Investment Screening × Tech Controls × Tax Allocation'}
              </p>
            </div>
            <button onClick={() => setLang(iZh ? 'en' : 'zh')} class="shrink-0 flex items-center gap-1.5 rounded-xl px-3 py-2 text-[11px] font-black border transition-all" style={{
                background: P.card,
                borderColor: P.border,
                color: P.primary
              }}>

              <Globe size={12} />
              {iZh ? 'EN' : '中文'}
            </button>
          </div>

          {/* Latest update banner */}
          <div class="rounded-2xl px-4 py-3 border" style={{
              background: 'var(--mma-update-bg)',
              borderColor: 'var(--mma-update-border)'
            }}>
            <div class="flex items-center gap-2 mb-1">
              <div class="w-2 h-2 rounded-full animate-pulse" style={{
                  background: 'var(--mma-update-dot)'
                }} />
              <p class="text-[9px] font-black uppercase tracking-widest" style={{
                  color: 'var(--mma-amber-label)'
                }}>
                {iZh ? '最新進展（2026 年 6 月）' : 'Latest Development (June 2026)'}
              </p>
            </div>
            <p class="text-[11px] leading-relaxed font-medium" style={{
                color: 'var(--mma-amber-body)'
              }}>
              {iZh ? '2026 年 4 月 27 日，中國 NDRC 依 FISR 第 12 條強制解除 Meta 對 Manus 的收購——此為中國安全審查機制首次公開適用於解除已完成的跨境 AI 交易。Meta 已切斷與 Manus 的數據連結，創始人正尋求 10 億美元回購資金，計劃以 20 億美元原價買回。' : 'On April 27, 2026, China\'s NDRC mandated unwinding of Meta\'s Manus acquisition under FISR Article 12 — the first public use of China\'s security review mechanism to reverse a completed cross-border AI deal. Meta has severed data access; founders seek USD 1B to buy back at the original USD 2B valuation.'}
            </p>
          </div>

          {/* Research question banner */}
          <div class="rounded-2xl px-4 py-3 border" style={{
              background: 'var(--mma-rq-banner-bg)',
              borderColor: 'var(--mma-rq-banner-border)'
            }}>
            <p class="text-[10px] font-black uppercase tracking-widest mb-1" style={{
                color: P.muted
              }}>
              {iZh ? '核心研究問題' : 'Central Research Question'}
            </p>
            <p class="text-[12px] leading-relaxed font-medium italic" style={{
                color: P.primary
              }}>
              {iZh ? '當可移動的戰略性資產、公司結構、監管控制與稅收實現分散於不同管轄區時，國際經濟法應如何理解並規範 AI 新創的跨境退出？' : 'How should international economic law understand and govern the cross-border exit of AI startups when mobile strategic assets, corporate structuring, regulatory control, and tax realization are distributed across different jurisdictions?'}
            </p>
          </div>
        </header>

        {/* ── Tab bar ── */}
        <div class="flex gap-1.5 mb-6 overflow-x-auto pb-1">
          {TABS.map((t, i) => <button key={i} onClick={() => setTab(i)} class="shrink-0 rounded-xl px-3 py-2 text-[11px] font-black transition-all border" style={tab.value === i ? {
              background: P.primary,
              color: 'white',
              borderColor: P.primary
            } : {
              background: P.card,
              color: P.muted,
              borderColor: P.border
            }}>

              {t}
            </button>)}
        </div>

        {/* ══════════════════════════════════════════════════════════════════ */}
        {/* Tab 0: Timeline                                                   */}
        {/* ══════════════════════════════════════════════════════════════════ */}
        {tab.value === 0 && <div class="flex flex-col gap-3">
            <div class="rounded-2xl px-4 py-3 border" style={{
              background: P.card,
              borderColor: P.border
            }}>
              <p class="text-[11px] leading-relaxed" style={{
                color: P.muted
              }}>
                {iZh ? '以下七個階段的事實敘述均以英文主流媒體可確認之報導為基礎，標注來源編號。「稅法意義」欄為學術分析，非事實陳述。' : 'Factual events below are grounded in verifiable mainstream English-language media reporting, with source citations. "Tax note" sections are academic analysis, not factual claims.'}
              </p>
            </div>

            {PHASES.map((ph, i) => {
              const open = openPhase.value.has(i);
              return <div key={ph.no} class="rounded-2xl border overflow-hidden" style={{
                borderColor: ph.color,
                background: P.card
              }}>
                  <button class="w-full flex items-center gap-3 px-4 py-3 text-left" onClick={() => tog(setOpenPhase, i)}>

                    <div class="shrink-0 w-8 h-8 rounded-lg flex items-center justify-center text-[11px] font-black" style={{
                    background: ph.color,
                    color: ph.tc
                  }}>

                      {ph.no}
                    </div>
                    <div class="flex-1 min-w-0">
                      <div class="text-xs font-black" style={{
                      color: ph.tc
                    }}>
                        {iZh ? ph.zh.title : ph.en.title}
                      </div>
                      <div class="text-[10px]" style={{
                      color: P.muted
                    }}>
                        {ph.period} · {iZh ? ph.zh.sub : ph.en.sub}
                      </div>
                    </div>
                    <ChevronDown size={14} style={{
                    color: P.muted,
                    transform: open ? 'rotate(180deg)' : 'none',
                    transition: 'transform .2s',
                    flexShrink: 0
                  }} />

                  </button>

                  {open && <div class="px-4 pb-4 flex flex-col gap-3">
                      {/* Events */}
                      {ph.events.map((ev, j) => <div key={j} class="rounded-xl px-3 py-2.5" style={{
                    background: ph.color + '44'
                  }}>
                          <div class="text-[10px] font-black mb-1" style={{
                      color: ph.tc
                    }}>{ev.date} {ev.src && <span class="font-normal opacity-70">{ev.src}</span>}</div>
                          <p class="text-[11px] leading-relaxed" style={{
                      color: 'var(--mma-body-text)'
                    }}>
                            {iZh ? ev.zh : ev.en}
                          </p>
                        </div>)}

                      {/* Tax note */}
                      <div class="rounded-xl px-3 py-2.5 border" style={{
                    background: 'var(--mma-taxnote-bg)',
                    borderColor: 'var(--mma-taxnote-border)'
                  }}>
                        <div class="text-[10px] font-black mb-1" style={{
                      color: 'var(--mma-taxnote-label)'
                    }}>
                          {iZh ? '稅法意義（學術分析）' : 'Tax Law Note (Academic Analysis)'}
                        </div>
                        <p class="text-[11px] leading-relaxed" style={{
                      color: 'var(--mma-taxnote-body)'
                    }}>
                          {iZh ? ph.taxNote.zh : ph.taxNote.en}
                        </p>
                      </div>
                    </div>}
                </div>;
            })}
          </div>}

        {/* ══════════════════════════════════════════════════════════════════ */}
        {/* Tab 1: Corporate Structure                                        */}
        {/* ══════════════════════════════════════════════════════════════════ */}
        {tab.value === 1 && <div class="flex flex-col gap-4">
            <div class="rounded-2xl border px-4 py-3" style={{
              background: P.card,
              borderColor: P.border
            }}>
              <h2 class="text-sm font-black mb-1" style={{
                color: P.primary
              }}>
                {iZh ? '公司結構與收購路徑' : 'Corporate Structure & Acquisition Path'}
              </h2>
              <p class="text-[11px]" style={{
                color: P.muted
              }}>
                {iZh ? '「開曼 → 新加坡 → 中國」三層結構，退出價值在開曼層面實現，中國法人實體仍存續但不再承擔核心功能。' : '"Cayman → Singapore → China" three-tier structure. Exit value realized at Cayman level; Chinese legal entity remains but bears no core function.'}
              </p>
            </div>

            {/* Acquisition arrow */}
            <div class="flex flex-col items-center gap-0">
              {/* Meta acquirer */}
              <div class="w-full rounded-2xl border px-4 py-3" style={{
                background: 'var(--mma-meta-bg)',
                borderColor: 'var(--mma-meta-border)'
              }}>
                <div class="flex items-center gap-2">
                  <Flag size={14} style={{
                    color: 'var(--mma-meta-text)'
                  }} />
                  <div>
                    <div class="text-xs font-black" style={{
                      color: 'var(--mma-meta-text)'
                    }}>Meta Platforms Inc.</div>
                    <div class="text-[10px]" style={{
                      color: 'var(--mma-meta-subtext)'
                    }}>Delaware, USA · {iZh ? '收購方' : 'Acquirer'} · Dec 2025 · &gt;USD 2B</div>
                  </div>
                </div>
              </div>

              <div class="flex flex-col items-center py-2 gap-0.5">
                <div class="text-[9px] font-black" style={{
                  color: P.accent
                }}>
                  {iZh ? '收購（股份／資產結構未公開）' : 'Acquisition (structure undisclosed)'}
                </div>
                <ArrowDown size={18} style={{
                  color: P.accent
                }} />
              </div>

              {/* Cayman */}
              <div class="w-full rounded-2xl border px-4 py-3" style={{
                background: 'var(--mma-cayman-bg)',
                borderColor: 'var(--mma-cayman-border)'
              }}>
                <div class="flex items-center gap-2 mb-1">
                  <Building2 size={14} style={{
                    color: 'var(--mma-cayman-text)'
                  }} />
                  <div class="text-xs font-black" style={{
                    color: 'var(--mma-cayman-text)'
                  }}>Butterfly Effect</div>
                  <span class="ml-auto text-[9px] font-black px-1.5 py-0.5 rounded-md" style={{
                    background: 'var(--mma-cayman-badge-bg)',
                    color: 'var(--mma-cayman-text)'
                  }}>
                    {iZh ? '開曼群島控股' : 'Cayman · Holding'}
                  </span>
                </div>
                <p class="text-[10px] leading-relaxed" style={{
                  color: 'var(--mma-cayman-body)'
                }}>
                  {iZh ? '最終控股主體。資本利得於此層面實現。開曼無資本利得稅、無所得稅，為「稅收實現地」。早期投資人（騰訊、真格、HongShan）及 Benchmark 均持有此層股份。' : 'Ultimate holding entity. Capital gains realized at this level. Cayman: no capital gains tax, no income tax — the "realization jurisdiction." Tencent, ZhenFund, HongShan, Benchmark hold equity here.'}
                </p>
              </div>

              <div class="flex flex-col items-center py-1.5">
                <ArrowDown size={14} style={{
                  color: P.muted
                }} />
              </div>

              {/* Singapore */}
              <div class="w-full rounded-2xl border px-4 py-3" style={{
                background: 'var(--mma-sg-bg)',
                borderColor: 'var(--mma-sg-border)'
              }}>
                <div class="flex items-center gap-2 mb-1">
                  <MapPin size={14} style={{
                    color: 'var(--mma-sg-text)'
                  }} />
                  <div class="text-xs font-black" style={{
                    color: 'var(--mma-sg-text)'
                  }}>Manus AI Pte. Ltd.</div>
                  <span class="ml-auto text-[9px] font-black px-1.5 py-0.5 rounded-md" style={{
                    background: 'var(--mma-sg-badge-bg)',
                    color: 'var(--mma-sg-text)'
                  }}>
                    {iZh ? '新加坡 · 核心營運' : 'Singapore · Core Ops'}
                  </span>
                </div>
                <p class="text-[10px] leading-relaxed" style={{
                  color: 'var(--mma-sg-body)'
                }}>
                  {iZh ? '2025 年 7 月後的主要研發與管理主體。約 40 名核心技術人員集中於此。併購的實際標的（操作層面）。新加坡稅收居住地。' : 'Post-July 2025 primary R&D and management entity. ~40 key technical staff concentrated here. Actual transaction target (operational level). Singapore tax resident.'}
                </p>
              </div>

              <div class="flex flex-col items-center py-1.5">
                <ArrowDown size={14} style={{
                  color: P.muted
                }} />
              </div>

              {/* China entity */}
              <div class="w-full rounded-2xl border px-4 py-3" style={{
                background: 'var(--mma-cn-bg)',
                borderColor: 'var(--mma-cn-border)'
              }}>
                <div class="flex items-center gap-2 mb-1">
                  <Building2 size={14} style={{
                    color: 'var(--mma-cn-text)'
                  }} />
                  <div class="text-xs font-black" style={{
                    color: 'var(--mma-cn-text)'
                  }}>北京蝴蝶效應科技有限公司</div>
                  <span class="ml-auto text-[9px] font-black px-1.5 py-0.5 rounded-md" style={{
                    background: 'var(--mma-cn-badge-bg)',
                    color: 'var(--mma-cn-text)'
                  }}>
                    {iZh ? '中國 · 仍存續' : 'China · Still Extant'}
                  </span>
                </div>
                <p class="text-[10px] leading-relaxed" style={{
                  color: 'var(--mma-cn-body)'
                }}>
                  {iZh ? '法律主體仍存續（新華通訊社確認）。但已不承擔核心研發、營運或退出功能。中國境內服務已終止，社群帳號已清空。Meta 聲明確認不再有中國所有權利益。' : 'Legal entity remains extant (Xinhua confirmed). But no longer bears core R&D, operations, or exit functions. China services terminated; social accounts wiped. Meta confirmed no continuing Chinese ownership interests.'}
                </p>
              </div>
            </div>

            {/* Structural significance */}
            <div class="rounded-2xl border px-4 py-3" style={{
              background: 'var(--mma-taxnote-bg)',
              borderColor: 'var(--mma-taxnote-border)'
            }}>
              <div class="text-xs font-black mb-2" style={{
                color: 'var(--mma-taxnote-label)'
              }}>
                {iZh ? '結構的制度意義' : 'Institutional Significance of the Structure'}
              </div>
              <div class="flex flex-col gap-2">
                {[{
                  zh: '稅收脫鉤：價值創造地（中國）與資本利得實現地（開曼）之間的制度性分離，是本案國際稅法分析的核心問題。',
                  en: 'Tax decoupling: The institutional separation between value creation (China) and capital gain realization (Cayman) is the core international tax law problem.'
                }, {
                  zh: '安全穿透：中國安全審查框架以「實質聯繫」為由可穿透法律形式，追及已境外化的控股架構——這是安全審查法與公司法之間的根本張力。',
                  en: 'Security piercing: China\'s security review framework uses "substantive connection" to pierce legal form and reach offshore holding structures — a fundamental tension between security review law and corporate law.'
                }, {
                  zh: '技術鎖定：無論法律形式如何，技術資產（模型、算法、訓練數據）的實際轉移路徑受技術管制法約束，不隨公司結構自動遷移。',
                  en: 'Technology lock-in: Regardless of legal form, the actual transfer path of technology assets (models, algorithms, training data) is governed by technology control law — it does not automatically follow corporate restructuring.'
                }].map((item, i) => <div key={i} class="rounded-xl px-3 py-2" style={{
                  background: 'var(--mma-taxnote-item-bg)'
                }}>
                    <p class="text-[10px] leading-relaxed" style={{
                    color: 'var(--mma-taxnote-body)'
                  }}>
                      {iZh ? item.zh : item.en}
                    </p>
                  </div>)}
              </div>
            </div>
          </div>}

        {/* ══════════════════════════════════════════════════════════════════ */}
        {/* Tab 2: Legal Analysis                                             */}
        {/* ══════════════════════════════════════════════════════════════════ */}
        {tab.value === 2 && <div class="flex flex-col gap-3">
            <div class="rounded-2xl border px-4 py-3" style={{
              background: P.card,
              borderColor: P.border
            }}>
              <p class="text-[11px] leading-relaxed" style={{
                color: P.muted
              }}>
                {iZh ? '以下四個法律維度的分析均以 Manus 案事實為基礎，連結研究方案中的五個子研究問題。' : 'The following four legal dimensions are grounded in Manus case facts and linked to the five research sub-questions in the research proposal.'}
              </p>
            </div>

            {LEGAL.map(dim => {
              const open = openLegal.value.has(dim.id);
              return <div key={dim.id} class="rounded-2xl border overflow-hidden" style={{
                borderColor: dim.color,
                background: P.card
              }}>
                  <button class="w-full flex items-center gap-3 px-4 py-3 text-left" onClick={() => tog(setOpenLegal, dim.id)}>

                    <div class="shrink-0 w-9 h-9 rounded-xl flex items-center justify-center" style={{
                    background: dim.color
                  }}>
                      <dim.Icon size={16} style={{
                      color: dim.tc
                    }} />
                    </div>
                    <div class="flex-1 min-w-0">
                      <div class="text-xs font-black" style={{
                      color: dim.tc
                    }}>
                        {iZh ? dim.zh.title : dim.en.title}
                      </div>
                      <div class="text-[10px]" style={{
                      color: P.muted
                    }}>
                        {iZh ? dim.zh.sub : dim.en.sub}
                      </div>
                    </div>
                    <ChevronDown size={14} style={{
                    color: P.muted,
                    transform: open ? 'rotate(180deg)' : 'none',
                    transition: 'transform .2s',
                    flexShrink: 0
                  }} />

                  </button>

                  {open && <div class="px-4 pb-4 flex flex-col gap-2.5">
                      {dim.items.map((item, j) => {
                    const itemKey = `${dim.id}-${j}`;
                    const itemOpen = openLegalItem.value[itemKey];
                    return <div key={j} class="rounded-xl border overflow-hidden" style={{
                      borderColor: dim.color + '88',
                      background: dim.color + '22'
                    }}>
                            <button class="w-full flex items-center justify-between gap-2 px-3 py-2.5 text-left" onClick={() => setOpenLegalItem(prev => ({
                        ...prev,
                        [itemKey]: !itemOpen
                      }))}>

                              <span class="text-[11px] font-black" style={{
                          color: dim.tc
                        }}>
                                {iZh ? item.zh.h : item.en.h}
                              </span>
                              <ChevronDown size={12} style={{
                          color: dim.tc,
                          transform: itemOpen ? 'rotate(180deg)' : 'none',
                          transition: 'transform .2s',
                          flexShrink: 0
                        }} />

                            </button>
                            {itemOpen && <p class="px-3 pb-3 text-[11px] leading-relaxed" style={{
                        color: 'var(--mma-body-text)'
                      }}>
                                {iZh ? item.zh.b : item.en.b}
                              </p>}
                          </div>;
                  })}
                    </div>}
                </div>;
            })}
          </div>}

        {/* ══════════════════════════════════════════════════════════════════ */}
        {/* Tab 3: Research Framework                                         */}
        {/* ══════════════════════════════════════════════════════════════════ */}
        {tab.value === 3 && <div class="flex flex-col gap-4">
            {/* Overview */}
            <div class="rounded-2xl border px-4 py-3" style={{
              background: P.card,
              borderColor: P.border
            }}>
              <h2 class="text-sm font-black mb-2" style={{
                color: P.primary
              }}>
                {iZh ? '研究方案概覽' : 'Research Proposal Overview'}
              </h2>
              <div class="grid grid-cols-2 gap-2">
                {[{
                  zh: '方法論',
                  en: 'Methodology',
                  val: iZh ? '法釋義學 × 比較法' : 'Doctrinal × Comparative Law'
                }, {
                  zh: '比較對象',
                  en: 'Jurisdictions',
                  val: 'CN · US · EU · CH'
                }, {
                  zh: '核心案例',
                  en: 'Leading Case',
                  val: 'Manus–Meta (2025)'
                }, {
                  zh: '章節',
                  en: 'Chapters',
                  val: iZh ? '六章' : '6 Chapters'
                }].map((kv, i) => <div key={i} class="rounded-xl px-3 py-2.5" style={{
                  background: P.faint
                }}>
                    <div class="text-[9px] font-black uppercase tracking-wider mb-0.5" style={{
                    color: P.muted
                  }}>{iZh ? kv.zh : kv.en}</div>
                    <div class="text-xs font-black" style={{
                    color: P.primary
                  }}>{kv.val}</div>
                  </div>)}
              </div>
            </div>

            {/* Research questions */}
            <div class="flex flex-col gap-2.5">
              {RESEARCH_QS.map((rq, i) => {
                const open = openRQ.value.has(i);
                return <div key={rq.no} class="rounded-2xl border overflow-hidden" style={{
                  borderColor: rq.color,
                  background: P.card
                }}>
                    <button class="w-full flex items-center gap-3 px-4 py-3 text-left" onClick={() => tog(setOpenRQ, i)}>

                      <div class="shrink-0 w-9 h-7 rounded-lg flex items-center justify-center text-[10px] font-black" style={{
                      background: rq.color,
                      color: rq.tc
                    }}>

                        {rq.no}
                      </div>
                      <p class="flex-1 text-[11px] font-bold leading-snug" style={{
                      color: rq.tc
                    }}>
                        {iZh ? rq.zh.q : rq.en.q}
                      </p>
                      <ChevronDown size={13} style={{
                      color: P.muted,
                      transform: open ? 'rotate(180deg)' : 'none',
                      transition: 'transform .2s',
                      flexShrink: 0
                    }} />

                    </button>
                    {open && <div class="px-4 pb-4">
                        <div class="rounded-xl px-3 py-2.5" style={{
                      background: rq.color + '33'
                    }}>
                          <div class="text-[10px] font-black mb-1" style={{
                        color: rq.tc
                      }}>
                            {iZh ? '問題意識分析' : 'Analytical Note'}
                          </div>
                          <p class="text-[11px] leading-relaxed" style={{
                        color: 'var(--mma-body-text)'
                      }}>
                            {iZh ? rq.zh.analysis : rq.en.analysis}
                          </p>
                        </div>
                      </div>}
                  </div>;
              })}
            </div>

            {/* Chapter structure */}
            <div class="rounded-2xl border px-4 py-4" style={{
              background: P.card,
              borderColor: P.border
            }}>
              <h2 class="text-xs font-black mb-3" style={{
                color: P.primary
              }}>
                {iZh ? '暫定章節結構' : 'Provisional Chapter Structure'}
              </h2>
              <div class="flex flex-col gap-2">
                {[{
                  ch: 1,
                  zh: 'AI 新創退出作為國際經濟法問題',
                  en: 'AI startup exits as an IEL problem'
                }, {
                  ch: 2,
                  zh: '投資審查與國家對技術收購的重新管控',
                  en: 'Investment screening and state reassertion over technology acquisitions'
                }, {
                  ch: 3,
                  zh: '技術轉讓管制、資料治理與貿易管制邏輯',
                  en: 'Technology transfer controls, data governance, and trade-control logic'
                }, {
                  ch: 4,
                  zh: '課稅權、境外結構與退出階段實現問題',
                  en: 'Taxing rights, offshore structuring, and the exit-stage realization problem'
                }, {
                  ch: 5,
                  zh: '碎片化、協調與跨境創新市場中的經濟安全',
                  en: 'Fragmentation, coordination, and economic security in cross-border innovation markets'
                }, {
                  ch: 6,
                  zh: '規範評估與改革方案',
                  en: 'Normative assessment and reform options'
                }].map(c => <div key={c.ch} class="flex items-start gap-3 rounded-xl px-3 py-2" style={{
                  background: P.faint
                }}>
                    <div class="shrink-0 w-6 h-6 rounded-md flex items-center justify-center text-[10px] font-black" style={{
                    background: P.primary,
                    color: 'white'
                  }}>

                      {c.ch}
                    </div>
                    <p class="text-[11px] leading-snug font-medium" style={{
                    color: P.primary
                  }}>
                      {iZh ? c.zh : c.en}
                    </p>
                  </div>)}
              </div>
            </div>

            {/* ── Scholars ── */}
            <div class="rounded-2xl border px-4 py-3" style={{
              background: 'var(--mma-scholar-banner-bg)',
              borderColor: 'var(--mma-scholar-banner-border)'
            }}>
              <p class="text-[9px] font-black uppercase tracking-[0.35em] mb-1" style={{
                color: 'var(--mma-scholar-banner-label)'
              }}>
                {iZh ? '學術視角：UNIL 洛桑大學研究脈絡' : 'Scholarly Perspectives: UNIL Research Context'}
              </p>
              <p class="text-[11px] leading-relaxed" style={{
                color: 'var(--mma-scholar-banner-body)'
              }}>
                {iZh ? '以下兩位教授均任職於本研究申請機構（洛桑大學）。其研究視角與方法論直接構成本研究的學術對話對象，並提供最新的分析工具。' : 'Both professors are based at the target institution (UNIL). Their research perspectives and methodologies directly constitute the scholarly interlocutors for this research and provide the latest analytical tools.'}
              </p>
            </div>

            {SCHOLARS.map(sc => {
              const s = iZh ? sc.zh : sc.en;
              const isJoint = sc.id === 'joint';
              const openSc = openRQ.value.has(`sc-${sc.id}`);
              return <div key={sc.id} class="rounded-2xl border overflow-hidden" style={{
                borderColor: sc.color,
                background: P.card
              }}>
                  <button class="w-full flex items-center gap-3 px-4 py-3 text-left" onClick={() => tog(setOpenRQ, `sc-${sc.id}`)}>

                    <div class="shrink-0 w-10 h-10 rounded-xl flex items-center justify-center text-[11px] font-black" style={{
                    background: sc.color,
                    color: sc.tc
                  }}>

                      {sc.initials}
                    </div>
                    <div class="flex-1 min-w-0">
                      <div class="text-xs font-black" style={{
                      color: sc.tc
                    }}>{s.name}</div>
                      <div class="text-[10px] leading-snug mt-0.5" style={{
                      color: P.muted
                    }}>{s.position}</div>
                      <div class="text-[9px] mt-0.5" style={{
                      color: sc.tc + 'aa'
                    }}>{s.affil}</div>
                    </div>
                    <ChevronDown size={14} style={{
                    color: P.muted,
                    transform: openSc ? 'rotate(180deg)' : 'none',
                    transition: 'transform .2s',
                    flexShrink: 0
                  }} />

                  </button>

                  {openSc && <div class="px-4 pb-4 flex flex-col gap-3">
                      {/* Lens badge */}
                      <div class="rounded-xl px-3 py-2" style={{
                    background: sc.color + '55'
                  }}>
                        <p class="text-[10px] font-black" style={{
                      color: sc.tc
                    }}>{s.lens}</p>
                        {s.methodology && <p class="text-[10px] leading-relaxed mt-1" style={{
                      color: 'var(--mma-scholar-methodology)'
                    }}>{s.methodology}</p>}
                      </div>

                      {/* Books (joint only) */}
                      {(iZh ? sc.zh.books : sc.en.books) && (iZh ? sc.zh.books : sc.en.books).map((bk, bi) => <div key={bi} class="rounded-xl border px-3 py-2.5" style={{
                    background: 'var(--mma-book-bg)',
                    borderColor: 'var(--mma-book-border)'
                  }}>
                          <div class="text-[9px] font-black uppercase tracking-wider mb-1" style={{
                      color: 'var(--mma-taxnote-label)'
                    }}>{bk.label}</div>
                          <div class="text-[11px] font-black italic mb-0.5" style={{
                      color: 'var(--mma-scholar-banner-body)'
                    }}>{bk.title}</div>
                          {bk.sub && <div class="text-[10px] mb-0.5" style={{
                      color: 'var(--mma-taxnote-label)'
                    }}>{bk.sub}</div>}
                          <div class="text-[10px] font-bold mb-1" style={{
                      color: P.muted
                    }}>{bk.pub}</div>
                          <p class="text-[10px] leading-relaxed" style={{
                      color: 'var(--mma-book-desc)'
                    }}>{bk.desc}</p>
                        </div>)}

                      {/* Individual analysis points */}
                      {s.points && s.points.map((pt, pi) => <div key={pi} class="rounded-xl border px-3 py-2.5" style={{
                    background: sc.color + '33',
                    borderColor: sc.color + '88'
                  }}>
                          <div class="text-[11px] font-black mb-1.5" style={{
                      color: sc.tc
                    }}>{pt.h}</div>
                          <p class="text-[11px] leading-relaxed" style={{
                      color: 'var(--mma-body-text)'
                    }}>{pt.b}</p>
                        </div>)}

                      {/* Joint body */}
                      {isJoint && sc.zh.body && <div class="rounded-xl px-3 py-3" style={{
                    background: sc.color + '33'
                  }}>
                          {(iZh ? sc.zh.body.zh : sc.zh.body.en).split('\n\n').map((para, pi) => <p key={pi} class="text-[11px] leading-relaxed mb-2 last:mb-0" style={{
                      color: 'var(--mma-body-text)'
                    }}>
                              {para}
                            </p>)}
                        </div>}
                    </div>}
                </div>;
            })}
          </div>}

        {/* ══════════════════════════════════════════════════════════════════ */}
        {/* Tab 4: Fact-Check + Sources                                       */}
        {/* ══════════════════════════════════════════════════════════════════ */}
        {tab.value === 4 && <div class="flex flex-col gap-4">
            {/* Fact checks */}
            <div class="rounded-2xl border px-4 py-3" style={{
              background: P.card,
              borderColor: P.border
            }}>
              <h2 class="text-sm font-black mb-1" style={{
                color: P.primary
              }}>
                {iZh ? '主要事實主張查核' : 'Key Claim Verification'}
              </h2>
              <div class="flex gap-3 text-[10px] mt-2 mb-1">
                {[
                // token-exempt: status legend, colors looked up by key
                {
                  s: 'confirmed',
                  icon: CheckCircle,
                  color: '#307050',
                  bg: '#d0f0e0',
                  zh: '已確認',
                  en: 'Confirmed'
                }, {
                  s: 'partial',
                  icon: AlertCircle,
                  color: '#7c5a43',
                  bg: '#f0e0c0',
                  zh: '部分確認',
                  en: 'Partial'
                }, {
                  s: 'unknown',
                  icon: XCircle,
                  color: '#705030',
                  bg: '#f0e0d0',
                  zh: '待查核',
                  en: 'Unverified'
                }].map(leg => <div key={leg.s} class="flex items-center gap-1 px-2 py-1 rounded-lg" style={{
                  background: leg.bg
                }}>
                    <leg.icon size={10} style={{
                    color: leg.color
                  }} />
                    <span style={{
                    color: leg.color
                  }}>{iZh ? leg.zh : leg.en}</span>
                  </div>)}
              </div>
            </div>

            <div class="flex flex-col gap-2">
              {FACTS.map((f, i) => {
                const cfg = {
                  // token-exempt: status lookup, colors looked up by key
                  confirmed: {
                    Icon: CheckCircle,
                    color: '#307050',
                    bg: '#d0f0e0',
                    border: '#90d0b0'
                  },
                  partial: {
                    Icon: AlertCircle,
                    color: '#7c5a43',
                    bg: '#f0e0c0',
                    border: 'var(--c-accent)'
                  },
                  unknown: {
                    Icon: XCircle,
                    color: '#705030',
                    bg: '#f0e0d0',
                    border: '#d0a080'
                  }
                }[f.status];
                return <div key={i} class="rounded-2xl border px-4 py-3" style={{
                  background: P.card,
                  borderColor: cfg.border
                }}>
                    <div class="flex items-start gap-2 mb-1">
                      <cfg.Icon size={14} style={{
                      color: cfg.color,
                      flexShrink: 0,
                      marginTop: "1px"
                    }} />
                      <p class="text-[11px] font-black leading-snug" style={{
                      color: cfg.color
                    }}>
                        {iZh ? f.zh.claim : f.en.claim}
                      </p>
                    </div>
                    <p class="text-[10px] leading-relaxed pl-5" style={{
                    color: P.muted
                  }}>
                      {iZh ? f.zh.note : f.en.note}
                    </p>
                    {f.sources.length > 0 && <div class="flex flex-wrap gap-1 mt-1.5 pl-5">
                        {f.sources.map((s, j) => <span key={j} class="text-[9px] px-1.5 py-0.5 rounded-md font-bold" style={{
                      background: cfg.bg,
                      color: cfg.color
                    }}>
                            {s}
                          </span>)}
                      </div>}
                  </div>;
              })}
            </div>

            {/* Sources */}
            <div class="rounded-2xl border px-4 py-4" style={{
              background: P.card,
              borderColor: P.border
            }}>
              <h2 class="text-xs font-black mb-3" style={{
                color: P.primary
              }}>
                {iZh ? '來源總覽' : 'Source List'}
              </h2>

              <p class="text-[10px] font-black uppercase tracking-wider mb-2" style={{
                color: P.muted
              }}>
                {iZh ? '英文媒體' : 'English-Language Sources'}
              </p>
              <div class="flex flex-col gap-1.5 mb-4">
                {SOURCES.en.map(s => <div key={s.no} class="flex gap-2 items-start">
                    <span class="shrink-0 text-[9px] font-black w-8 text-right" style={{
                    color: P.muted
                  }}>{s.no}</span>
                    <div>
                      <span class="text-[10px] font-black" style={{
                      color: P.primary
                    }}>{s.pub}</span>
                      <span class="text-[10px]" style={{
                      color: P.muted
                    }}> · {s.title} · {s.date}</span>
                    </div>
                  </div>)}
              </div>

              <p class="text-[10px] font-black uppercase tracking-wider mb-2" style={{
                color: P.muted
              }}>
                {iZh ? '中文媒體' : 'Chinese-Language Sources'}
              </p>
              <div class="flex flex-col gap-1.5 mb-4">
                {SOURCES.zh.map(s => <div key={s.no} class="flex gap-2 items-start">
                    <span class="shrink-0 text-[9px] font-black w-8 text-right" style={{
                    color: P.muted
                  }}>{s.no}</span>
                    <div>
                      <span class="text-[10px] font-black" style={{
                      color: P.primary
                    }}>{s.pub}</span>
                      <span class="text-[10px]" style={{
                      color: P.muted
                    }}> · {s.title} · {s.date}</span>
                    </div>
                  </div>)}
              </div>

              <p class="text-[10px] font-black uppercase tracking-wider mb-2" style={{
                color: 'var(--mma-amber-label)'
              }}>
                {iZh ? '最新進展來源（2026 年）' : 'Latest Development Sources (2026)'}
              </p>
              <div class="flex flex-col gap-1.5">
                {SOURCES.latest.map(s => <div key={s.no} class="flex gap-2 items-start">
                    <span class="shrink-0 text-[9px] font-black w-8 text-right" style={{
                    color: 'var(--mma-amber-label)'
                  }}>{s.no}</span>
                    <div>
                      <span class="text-[10px] font-black" style={{
                      color: 'var(--mma-amber-label)'
                    }}>{s.pub}</span>
                      <span class="text-[10px]" style={{
                      color: P.muted
                    }}> · {s.title} · {s.date}</span>
                    </div>
                  </div>)}
              </div>
            </div>
          </div>}

      </div>
    </div>;
    };
  }
});
export default ManusMetaAcquisition;
