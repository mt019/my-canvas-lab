import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue';
import vueJsx from '@vitejs/plugin-vue-jsx';
import {compile} from '@mdx-js/mdx';

import remarkMath from 'remark-math'
import remarkGfm from 'remark-gfm'
import rehypeKatex from 'rehype-katex'
import rehypeSlug from 'rehype-slug'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    // MDX must run before the React plugin (enforce: 'pre'): it turns .mdx into
    // JSX, which the React plugin then compiles. Math in prose is written as
    // $…$ / $$…$$ and compiled to KaTeX HTML at build time, so no Unicode math
    // character ever enters the source (see scripts/validate-math-notation.mjs).
    // mdExtensions: [] — MDX must claim .mdx only. By default it also compiles
    // .md, which would turn `import report from './x.md?raw'` (a plain string
    // the page renders itself) into a component, and the page breaks.
    {name:'canvas-mdx-vue',enforce:'pre',async transform(source,id){if(!id.endsWith('.mdx'))return;const result=await compile(source,{jsx:true,providerImportSource:'/src/native/mdx-provider.js',remarkPlugins:[remarkMath,remarkGfm],rehypePlugins:[rehypeSlug,rehypeKatex]});return{code:String(result),map:null};}},
    vue(),vueJsx({include:/\.(jsx|tsx|mdx)$/}),
  ],
  // 大型 JSON 快照（憲法法庭 7MB）輸出成 JSON.parse("字串") 而非 JS 物件字面量：
  // V8 解析字串裡的 JSON 比解析同等大小的物件字面量快得多，預先渲染每頁都要付一次
  // 這筆解析成本。代價是 JSON 不能用 named import——全站都是 default import，安全。
  json: { stringify: true },
  define:{__VUE_PROD_HYDRATION_MISMATCH_DETAILS__:true},
  build: {
    // Preserve the Vite 5 browser baseline when upgrading the toolchain.
    target: ['es2020', 'edge88', 'firefox78', 'chrome87', 'safari14'],
    rollupOptions: {
      output: {
        // Pull the libraries every route loads (React, the router, the icon set)
        // into one stable chunk. It's hashed only when those deps change, so a
        // normal redeploy re-downloads just the small app code, not the runtime.
        // Per-page libraries (KaTeX, the graph lib) are left untouched so Vite
        // keeps them in their own lazy page chunks rather than loading them here.
        manualChunks(id) {
          if (/[\\/]node_modules[\\/](vue|@vue|vue-router|lucide-vue-next)[\\/]/.test(id)) {
            return 'vue-vendor';
          }
        },
      },
    },
  },
  server: {
    proxy: {
      '/api/opentix/search': {
        target: 'https://search.opentix.life',
        changeOrigin: true,
        rewrite: () => '/search',
      },
      '/api/opentix-csm': {
        target: 'https://csm.api.opentix.life',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/opentix-csm/, ''),
      },
    },
  },
})
