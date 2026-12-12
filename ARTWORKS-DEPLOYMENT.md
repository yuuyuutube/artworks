# 藝術網站發布

完整原始碼、開發工具、原型、測試、驗收紀錄與製作素材保存在本 repo。公開成品放在 `yuuyuutube/pages` repo 的 `artworks/`，正式入口為 https://yuuyuutube.github.io/pages/artworks/ 。pages 根目錄首頁不變。

## 正式集合

| 公開相對路徑 | 內容 |
| --- | --- |
| classroom-toy/、twister-toy/ | 互動玩具 |
| evolution/ | Evolution，含 avatar-editor 與 diagnostic 的正式編譯入口 |
| orbit/ | ORBIT，各模式共用編譯成品 |
| interval/、showroom/ | 兩個展間，含原作嵌入與跨作品連結 |
| magazine/、magazine2/ | 兩輯雜誌 |
| shader-demos/、shader-demos2/ | Shader 作品與原清單頁 |
| p5-demos/、p5-demos2/ | p5.js 作品與原清單頁 |
| rhythm/vol1/、rhythm/vol2/ | 聲音與節奏選集 |
| sound/test1/、sound/test2/、sound/vol1/ | 聲音藝術與整合選集 |
| visualizer/ | 34 個 MP3 視覺預設，公開版由使用者開啟自己的音檔 |
| motion-graphics/motion-vol01/、motion-vol02/ | Motion Studies 兩輯 |
| motion-graphics-astra/motion-vol01/、motion-vol02/、motion-vol03/ | Astra 三輯 |
| pocket-physics/ | 四件互動物理作品 |

完整入口與成品檔案清單見 deployment/PAGES-MANIFEST.json。公開根目錄是獨立的藝術目錄，不更動 pages 既有首頁或實用作品。

## 可重現的發布流程

1. `orbit/` 使用 Node 24：`npm ci`、`npm test`、`npm run build`。
2. `evolution/` 依原科學數值環境使用 **Node 16.14.2**：`npm ci`、`npm run typecheck`、`npm test -- --threads=false`、`npm run build`。這是為了重現既有測試數值，並非建議其他新專案使用舊 Node。
3. `pocket-physics/` 使用 Node 24 執行 `npm test`；`motion-graphics-astra/` 執行 `npm run build` 做語法與相對引用檢查。
4. 在 repo 根目錄執行 `python3 scripts/build-pages.py`。讀取追蹤檔案與前兩項 dist，產生 `.pages-release/`。該目錄保持忽略。
5. 將 `.pages-release/` 同步至 pages/artworks/，只替換這個目錄，不清空 pages 根目錄。來源變更與公開成品分別 commit，不同作品分開提交。使用 yuuyuutube 帳號憑證推送 main。
6. 等待 pages 的實際 Actions 部署成功，再檢查正式網址；不要用原 artworks 的 Pages 作為新版本驗收依據。

大多數作品本來就是靜態 HTML／JS，發布時保留藝術效果、播放時間線、iframe 與跨展覽結構；不為了壓縮而重寫生成演算法。正式執行需要的 HTML、JS、CSS、JSON、音檔、樂譜、圖片、預覽影片、字型與授權一併發布。開發腳本、測試、QA、原型、原始研究與可重建檔案只保存在來源庫；正式頁面直接引用的創作說明與授權保留。

## 遷移相容性

- 原 artwork 路徑保留為 pages/artworks 下的相對結構；canonical、OG、Twitter 與必要絕對路徑改為新前綴。
- 原 shader／p5 清單檔名繼續存在，另提供各集合的 index.html 入口。三件 tools 作品亦使用同名目錄，不覆蓋既有作品。
- visualizer 原本預設的測試 MP3 位於未入庫的私人 `_incoming-assets`。公開版不發布、不嘗試下載這些音檔，改由使用者手動開啟自己的音檔；原本的本機測試曲目設定仍保存在來源。聲音作品既有授權音檔與著作權標示不移除。
- 設備麥克風／相機等權限必須由使用者主動操作；驗證不存取真實麥克風或上傳音訊。localStorage／IndexedDB 名稱保持既有行為；不同網址路徑若程式本身按路徑區分資料，仍依原作實作。
- artworks 舊 Pages 及 tools 的這三個舊網站，依擁有者明確指示不保留網址、不建立轉址。舊部署停用前先確認新網站正常。舊 workflow 備份為 deployment/legacy-pages-workflow.yml，非啟用中的工作流程。
- repo 的公開／私密屬性不在此次變更範圍，擁有者自行操作。沒有改動 pages 首頁。
