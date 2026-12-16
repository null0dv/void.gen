# VOID FULL 更新紀錄

版本號寫在 `VERSION`。新的在上面。

## 4.1.0 · 2026-12-16

### 模型下載來源全部補齊

- `docs/models-v4.md` 補上所有生圖引擎和 LoRA 的下載來源。本機 66 個生圖模型／LoRA 都算了 SHA-256，跟 HuggingFace 與 Civitai 上的雜湊比對，53 個找到原始發布處。
- 新增引擎章節：Z-Image Turbo、Chroma1-HD、Anima（4 個主模型＋11 個 LoRA）、Krea 2／DesireX。
- SDXL 補上另外 8 個 checkpoint、10 個 LoRA；Klein 補 True V3 和 anime2real LoRA；Qwen 補 LoRA。
- Moody Moss、DesireX X3 主權重找到 Civitai 版本頁，不再是「尚未核實」。
- 原檔名跟 VOID 認的名字不一樣的，表裡標出原檔名，下載後照「存成」改名。
- 查不到公開來源的檔案另列在「沒有公開來源」，提醒自己備份。

### 自己訓練的 Nai 系列 LoRA 上雲端

- `nai alpha mix`、`Nai origen`、`Nai_emul style`、`Nai_Ferm style` 是自己訓練的，上傳到 HuggingFace 私人倉庫 `nullllllllllll/void-nai-loras`。上傳後讀回的 SHA-256 跟本機一樣。
- 私人倉庫要登入（或帶 token）才下載得到。

### 安裝與驗證

- `models.lock.json` 從 27 筆變 46 筆：新增的 HuggingFace 檔都記了大小和 SHA-256。
- 新增的列都用三欄表，Colab 自動下載的基本組不變，還是 24 個檔案。

## 4.0.x · 2026-11-07 ～ 2026-12-14

`VERSION` 停在 4.0.0 期間的更新，依 git 紀錄整理：

- **12-14** VOID FULL＋Pocket：新版儀表板；Pocket 的 RNG 混合跟 Full 共用同一份詞庫（`rng-mix-data.js`）；新增快速編輯、像素轉換頁。
- **12-01** 黑玻璃外觀（`void-glass.css`）、共用 RNG 詞庫、新增 Anima／Krea 2 引擎、Pocket RNG 升級；補上儀表板要讀的提示詞編輯與換裝連結檔。
- **11-22** VOID GEN CLOUD（Colab）：GPU 不夠時自動換機、下載後驗 SHA-256、加裝引擎／拉回成品／圖轉影片、雲端操作 skill。
- **11-19** Pocket 與桌面：各引擎建議設定、提示詞轉換、複製與一鍵寫實按鈕、提示詞旁的貼上鍵；拿掉 MOSS 引擎。
- **11-12** Pocket：多 LoRA 疊加、訪客混合作品庫、訪客角色扮演。
- **11-07** VOID FULL V4（4.0.0）。
