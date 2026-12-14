import { defineComponent } from 'vue';
// DATA — synced from the private Translation repository via Skripte/generate_canvas_manifest.py
import {
  BookOpen, FileText, Lock, ExternalLink, Library, Layers, Download,
} from 'lucide-vue-next';
import manifest from '../data/translationProjects.json';
import BackLink from '../components/BackLink';
import SiteHomeEyebrow from '../components/SiteHomeEyebrow';

const TA_VARS = { // token-exempt
  '--ta-bg': '#fbf8f9',
  '--ta-line': '#eadde2',
  '--ta-ink': '#3f3339',
  '--ta-heading': '#332b30',
  '--ta-eyebrow': '#a77b89',
  '--ta-body-text': '#74636a',
  '--ta-topic-text': '#8a7a80',
  '--ta-placeholder': '#c2b5ba',
  '--ta-work-muted': '#a89ba0',
  '--ta-row-border': '#eee2e5',
  '--ta-public-bg': '#dde8c8',
  '--ta-public-text': '#386838',
  '--ta-restricted-bg': '#e8dcdc',
  '--ta-restricted-text': '#7a5a5a',
  '--ta-pdf-bg': '#f3f8ea',
  '--ta-pdf-border': '#c9d9b4',
  '--ta-pdf-hover-bg': '#e7f0d8',
  '--ta-stat-icon-bg': '#f0e4ea',
  '--ta-stat-icon': 'var(--tone-rose-tx)',
};

function formatBytes(bytes) {
  if (!bytes || bytes <= 0) return '0 MB';
  const mb = bytes / 1024 / 1024;
  if (mb < 1) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${mb.toFixed(1)} MB`;
}

function formatDate(iso) {
  if (!iso) return '';
  try {
    return new Date(iso).toISOString().slice(0, 10);
  } catch {
    return '';
  }
}

const RightsBadge = defineComponent({
name: 'RightsBadge',
props: ["rights"],
setup(props, { slots }) {

return () => {
const { rights } = props;

if (rights === 'public') {
    return (
      <span class="inline-flex items-center gap-1 rounded-full bg-[var(--ta-public-bg)] px-2.5 py-0.5 text-[10px] font-bold text-[var(--ta-public-text)]">
        <Download size={11} strokeWidth={2.4} /> 公版全文可下載
      </span>
    );
  }
return (
    <span class="inline-flex items-center gap-1 rounded-full bg-[var(--ta-restricted-bg)] px-2.5 py-0.5 text-[10px] font-bold text-[var(--ta-restricted-text)]">
      <Lock size={11} strokeWidth={2.4} /> 僅列 metadata
    </span>
  );
};
}
});

const WorkRow = defineComponent({
name: 'WorkRow',
props: ["work","rights"],
setup(props, { slots }) {

return () => {
const { work, rights } = props;

const isPublic = rights === 'public' && work.pdf;
return (
    <div class="flex items-center justify-between gap-3 border-b border-[var(--ta-row-border)] py-2 last:border-b-0">
      <div class="min-w-0 flex-1">
        <div class={`truncate text-[12.5px] font-semibold ${isPublic ? 'text-[var(--ta-ink)]' : 'text-[var(--ta-work-muted)]'}`}>
          {work.title}
        </div>
        <div class="text-[10.5px] text-[var(--ta-work-muted)]">
          {formatBytes(work.sizeBytes)}
          {work.mtime ? ` · 更新於 ${formatDate(work.mtime)}` : ''}
        </div>
      </div>
      {isPublic ? (
        <a
          href={work.pdf}
          target="_blank"
          rel="noreferrer"
          class="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[var(--ta-pdf-border)] bg-[var(--ta-pdf-bg)] px-2.5 py-1 text-[10.5px] font-bold text-[var(--ta-public-text)] transition-colors hover:bg-[var(--ta-pdf-hover-bg)]"
        >
          <FileText size={12} strokeWidth={2.2} /> PDF <ExternalLink size={10} strokeWidth={2.2} />
        </a>
      ) : (
        <span class="shrink-0 text-[10.5px] font-medium text-[var(--ta-placeholder)]">僅存檔，不公開</span>
      )}
    </div>
  );
};
}
});

const ProjectCard = defineComponent({
name: 'ProjectCard',
props: ["project"],
setup(props, { slots }) {

return () => {
const { project } = props;

const hasWorks = project.works.length > 0;
return (
    <div class="rounded-xl border border-[var(--ta-line)] bg-white p-4 shadow-sm">
      <div class="mb-2 flex items-start justify-between gap-3">
        <div class="min-w-0">
          <h3 class="text-[14px] font-bold leading-snug text-[var(--ta-heading)]">{project.name}</h3>
          <p class="mt-0.5 text-[11.5px] leading-relaxed text-[var(--ta-topic-text)]">{project.topic}</p>
        </div>
        <div class="shrink-0"><RightsBadge rights={project.rights} /></div>
      </div>
      {hasWorks ? (
        <div class="mt-3">
          {project.works.map((w, i) => (
            <WorkRow key={`${project.id}-${i}`} work={w} rights={project.rights} />
          ))}
        </div>
      ) : (
        <p class="mt-3 text-[11.5px] italic text-[var(--ta-placeholder)]">尚無成品 PDF——子專案籌備中</p>
      )}
    </div>
  );
};
}
});

const StatTile = defineComponent({
name: 'StatTile',
props: ["icon","label","value"],
setup(props, { slots }) {

return () => {
const { icon: Icon, label, value } = props;

return (
    <div class="flex items-center gap-3 rounded-xl border border-[var(--ta-line)] bg-white px-4 py-3">
      <div class="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--ta-stat-icon-bg)]">
        <Icon size={17} class="text-[var(--ta-stat-icon)]" strokeWidth={2.2} />
      </div>
      <div>
        <div class="text-[18px] font-bold leading-tight text-[var(--ta-heading)]">{value}</div>
        <div class="text-[10.5px] font-semibold uppercase tracking-wide text-[var(--ta-eyebrow)]">{label}</div>
      </div>
    </div>
  );
};
}
});

const TranslationAtlas = defineComponent({
name: 'TranslationAtlas',
setup(props, { slots }) {
const { projectCount, workCount, downloadableCount } = (() => {
    const projects = manifest.projects ?? [];
    const works = projects.flatMap((p) => p.works);
    const downloadable = works.filter((w) => w.pdf).length;
    return {
      projectCount: projects.length,
      workCount: works.length,
      downloadableCount: downloadable,
    };
  })();
return () => {


const projects = manifest.projects ?? [];
return (
    <div
      class="min-h-screen paper-texture bg-[var(--ta-bg)] px-4 font-sans text-[var(--ta-ink)] sm:px-6"
      style={{ ...TA_VARS, paddingTop: '46px', paddingBottom: '64px' }}
    >
      <div class="mb-5">
        <BackLink />
      </div>
      <div class="mx-auto w-full max-w-5xl">
        <header class="mb-8 border-b border-[var(--ta-line)] pb-7">
          <SiteHomeEyebrow
            as="p"
            class="mb-4 font-accent text-[10px] font-bold uppercase tracking-[0.28em] text-[var(--ta-eyebrow)]"
            linkClassName="hover:text-[var(--ta-heading)]"
          >
            Phenom&nbsp;&nbsp;·&nbsp;&nbsp;Translation Atlas
          </SiteHomeEyebrow>
          <h1 class="font-display text-3xl font-semibold leading-tight text-[var(--ta-heading)] sm:text-4xl">
            翻譯工程總覽
          </h1>
          <p class="mt-3 max-w-2xl text-[13px] leading-relaxed text-[var(--ta-body-text)]">
            德語法律判決、文學選譯與英文書籍的中文全譯。公版或官方文書作品附全文
            PDF，仍受著作權保護的原作僅列出成品 metadata，不公開全文。
          </p>
        </header>

        <div class="mb-8 grid grid-cols-2 gap-3 sm:grid-cols-3">
          <StatTile icon={Library} label="子專案數" value={projectCount} />
          <StatTile icon={Layers} label="作品數" value={workCount} />
          <StatTile icon={BookOpen} label="可下載全文" value={downloadableCount} />
        </div>

        <div class="grid gap-4 sm:grid-cols-2">
          {projects.map((project) => (
            <ProjectCard key={project.id} project={project} />
          ))}
        </div>

        {manifest.generatedAt && (
          <p class="mt-8 text-center text-[10.5px] text-[var(--ta-placeholder)]">
            manifest 產生於 {formatDate(manifest.generatedAt)}
          </p>
        )}
      </div>
    </div>
  );
};
}
});
export default TranslationAtlas;
