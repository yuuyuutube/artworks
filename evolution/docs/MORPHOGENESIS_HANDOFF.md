# Morphogenesis 交接

日期：2026-11-15。Mission 02 的結束狀態。沒有 commit；所有變更在工作目錄。

## 現況一句話

模型 4（功能性形態）已完整接入模擬核心、測試、統計、繪圖與個體卡，可用 `?model=4` 開啟；新世界預設仍是模型 3。實際達到「模組化形態演化」，未達到可變拓樸；形態—控制器共同演化為部分成立。

## 檔案地圖

| 檔案 | 內容 |
|---|---|
| `src/sim/morphology.ts` | **新增**。佈局常數、`develop`、`bodyFunction`、`actuate`、`morphotypeKey`、係數預設、參考身體 |
| `src/sim/genome.ts` | `genomeLength(model)`；`expressPhenotype` 的模型 4 分支；`randomGenome`／`mutate` 支援形態基因與槽位複製 |
| `src/sim/config.ts` | `model: 4`、`morphology`、`morphConfig()`、`MORPH_MODEL` |
| `src/sim/sim.ts` | 模型 4 的感測原點與張角、移動（`actuate`）、致動成本（`o.mv`）、創始者與釋放、快照驗證、`geneFunction()` |
| `src/sim/metrics.ts` | `Sample.morph`；控制器變異量只算第 7–74 位 |
| `src/sim/validation.ts` | 模型 4 設定驗證 |
| `src/app/creatures.ts` | `bladesOf`、模型 4 的 `shapeOf` 與附肢繪製；模型 ≤ 3 的繪圖不變 |
| `src/app/main.ts` | `?model=4`、個體卡與形態統計文字、釋放個體使用正確基因組長度 |
| `src/app/observer-state.ts`、`laboratory.ts` | 模型 4 不播報 maxSpeed 基因；「無突變」比較同時關閉槽位複製 |
| `tests/morphology.test.ts` | **新增** 19 個測試 |
| `experiments/morphology.ts`、`morphology-compete.sh`、`morphology-analyze.py` | **新增**。實驗、競爭試驗、彙整 |
| `experiments/results/morphology/` | 188 個結果檔，約 35 MB |
| `../.claude/launch.json` | 新增 `evolution-viewer-node16`（埠 5184）。原設定以 Node 14（x64）啟動，與以 Node 16（arm64）安裝的 `node_modules` 不相容 |

## 不可破壞的不變量

1. 模型 1–3 的結果逐位元不變：`tests/stage3.test.ts` 與 `tests/experience.test.ts` 的 hash 測試必須保持通過且不改預期值。
2. `DEFAULT_CONFIG` 不可加入 `morphology` 欄位（模型 2/3 的狀態 hash 含設定 JSON）。
3. 形態基因只能附加在基因組尾端；第 0–74 位的意義不可變。
4. `develop`／`bodyFunction` 維持純函式；繪圖只讀 `ph.morph`。
5. `DEFAULT_MORPHOLOGY` 的係數是已發表實驗的條件。要改請另立設定或模型版本，不要原地修改。
6. 能量帳：任何新的成本都要進 `ledger`。

## 已知問題與風險

| 問題 | 影響 |
|---|---|
| 體型被選擇推到下限 0.40 | 退化跡象；`size` 的範圍或代謝尺度律需要檢討 |
| 所有環境都偏好吸收構造，實際速度維持 0.5–0.7 | 運動形態缺乏生態位；根源是移動中攝食的懲罰（`feedSpeed`） |
| 環境沒有選出不同身體 | 「不同條件有不同贏家」的願景尚未實現 |
| 多瓣型幾乎必然滅絕、類別不可再生 | 視覺多樣性隨時間下降 |
| 無性生殖使每類只剩 1–2 個譜系 | 中性對照的變異極大，統計檢定力低；族群內多樣性低 |
| 附肢不擺動 | 幾何真實，動態尚無 |
| 研究面板的角瓣折線圖在模型 4 無資料 | 介面有一塊空白圖表 |
| 模型 4 的存檔／讀檔、祖先預覽、實驗室批次未在瀏覽器實測 | 核心有測試，UI 流程未驗證 |
| 瀏覽器沒有 Worker | 1000 世代在瀏覽器 1× 需要數小時 |
| 結果檔 35 MB 未壓縮 | commit 前請決定是否全部納入版本控制 |

## 適合 Codex 的工作（規格明確、驗收可二元判定）

1. 研究面板：模型 4 世界以 `Sample.morph` 的時間序列（槽位出現率、推進／吸收面積、最高速）取代角瓣折線圖。
2. 附肢的次要動態：擺動幅度讀實際致動量（`o.speed` 與每 tick 航向變化），只在繪圖層，不得讀寫模擬狀態；`bladesOf` 的靜止幾何與測試保持不變。
3. 在瀏覽器實測模型 4 的存檔／讀檔、收藏、祖先預覽、實驗室批次、390×844 版面，修正發現的問題並記錄。
4. 觀察員播報：出生時構造型改變的事件（`morphotypeKey` 親子比較），措辭不得稱為「適應」。
5. Web Worker 快轉：核心在 Worker 執行、定期回傳快照；驗收為同 seed 的 `stateHash` 與主執行緒相同。
6. 把 `experiments/results/level3-audit/audit.ts` 的控制器反應函數與剔除試驗改為正式指令，並補跑模型 3 預設世界 8 個 seed。
7. `i18n.ts` 的「如何閱讀一個生命」說明補上模型 4 的讀法。
8. 修正 `launch.json` 或以同一個 Node 版本重裝相依套件，使原本的 `evolution-viewer` 設定可用。

## 需要高推理的工作（不要交給便宜模型直接做）

1. **生態重設計，讓運動形態有生態位**：例如資源斑塊會移動或耗竭後遷移、攝食懲罰改由幾何決定。這會改變科學結果，必須立新模型版本並重做 E3–E5。
2. **降低搭便車造成的漂變**（空間隔離的亞族群，或有性重組），以提高選擇檢定的檢定力並維持族群內多樣性。
3. **體型下限問題**的診斷與規則修正。
4. 以更多 seed 與更長世代重做 E3，使用同一組預先登記的門檻。
5. 可演化的食性（親和力成為連續基因），解決類別滅絕不可逆。
6. 每槽位獨立的控制器輸出；可變長度模組（真正的可變拓樸）。

## 需要創作者決定

- 何時把新世界預設切到模型 4。目前建議先不切：E4 未通過，長期畫面會收斂到吸收瓣為主的小型個體。
- **已由創作者決定（Mission 03）：不接受只靠色系；保留原豆形、多角、多瓣、接近原始方正的比例與內部紋理，再加新附肢。已實作，詳見工程報告。**
- **創作者已接受**附肢造形與配色。
- 實驗結果檔是否全部進版本控制。

## 重現

```sh
export PATH=~/.nvm/versions/node/v16.20.2/bin:$PATH   # 與 CI 釘選的 Node 16 一致
npm ci && npm run typecheck && npm test
npx vite-node experiments/morphology.ts -- geometry
npx vite-node experiments/morphology.ts -- perf
npx vite-node experiments/morphology.ts -- evolve functional 1          # 約 1.5 分鐘
sh experiments/morphology-compete.sh && python3 experiments/morphology-analyze.py
```

## Mission 03 接續結果

本文件上方為 Mission 02 的歷史交接；最新狀態以 [LEVEL3_ENGINEERING_REPORT](LEVEL3_ENGINEERING_REPORT.md) 為準。已完成形態時間序列、親子／祖先比較、構造型出生播報、存檔祖先基因驗證、網址模型參數修正及瀏覽器流程驗證。附肢維持剛性幾何，不添加虛構致動；Worker 與科學研究項目未納入這次工程修補。
