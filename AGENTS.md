# my-canvas-lab

## Native Vue production (2026-12-14)

Canvas 正式站 https://canvas.phenomcanvas.com/ 已使用原生 Vue；React 已退役。
正式產物來源：`8fbd89ceda0f92debb2d79f9152891beab5f313b`。

- 新功能與修錯使用 Vue；不得重新引入 React、React 共用殼或 React 相容執行層。
- 資料處理、網址參數、搜尋與篩選邏輯保持框架無關；共用元件使用 `@phenomcanvas/ui-vue`。
- 保留既有研究資料、正文、公開網址與互動；學術內容修改須另有來源查核。
- 建置在既有遠端 CI 執行。本機重型工作前依全局規則實測空間與記憶體。
- prerender 的本機來源只能用於建置；公開 HTML 的資產網址不可含 localhost 或 127.0.0.1。
- noindex 工具頁仍須直接開啟成功；不能因為排除 sitemap 而漏發佈頁面。
- 公開預覽通過後使用同一份雜湊產物上正式；不能僅憑建置通過宣稱交付。

部署、回滾與完整驗證紀錄：phenom-ops `docs/research/2026-12-14-canvas/`。
舊 React 工作樹的未交付修改已保存於遠端 `archive/react-worktree-20261214`。
全站遷移清冊：phenom-ops `infra/vue-migration.json`；全站 SOP 狀態另見其工程檢查點。
