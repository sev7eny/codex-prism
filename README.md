# Codex Prism · Windows 動效版

**[下載 1.1.3-local.2 安裝包](https://github.com/sev7eny/codex-prism/raw/refs/heads/codex-port/downloads/Codex-Prism-1.1.3-local.2-Windows.zip)** · [新版圖集與驗證](docs/screenshots/1.1.3/README.md) · [上一版圖集](docs/screenshots/1.1.1/README.md) · [外掛設定](plugins/codex-prism/README.md) · [1.1.0-local.1 驗證紀錄](CODEX-VALIDATION.md)

Codex Prism 將 [RMvdesi 的 Obsidian Prism](https://github.com/RMvdesi/obsidian-prism) 移植到 Windows Codex Desktop。在對話旁開啟工作台，就能查看執行步驟、比較圖片，或對照另一段對話。訊息傳送、工具執行、權限確認與模型切換仍由 Codex 處理。

![深色對話旁的 Prism 工作台，右側畫廊列出對話中已載入的圖片](docs/screenshots/1.1.3/photos-dark.png)

> 截圖來自隔離測試環境與離線互動預覽。對話、側欄項目、模型名稱和活動統計均為示範資料。

## 1.1.3-local.2 更新

2026-12-19 · 本次 Windows 移植版更新著重在切換、按壓和閱讀時的回饋。

- **對話與側欄**　選取背景跟著會話移動。按住時間、會話列邊緣、複製和編輯時，點擊範圍維持原大小。
- **工作台**　切換分頁時滑動選取底色。步驟增減時相鄰列平順移位，完成時畫出勾號。
- **圖片畫廊**　停留 130 毫秒才放大縮圖。掃過多張圖時，縮圖不會接連放大。
- **首頁與設定**　改善數字換位、鍵盤焦點及窄窗布局。系統減少動態效果時，主要切換改用短淡化，也可從「Prism 外觀」關閉動效。

## 安裝或更新

1. 安裝 Microsoft Store／MSIX 版 Codex Desktop。下載上方 Windows ZIP，**完整解壓**後執行 `Install.cmd`。更新時也用這個步驟。
2. 等正在執行的工作完成，從系統匣完整退出 Codex。
3. 從開始選單搜尋 **Codex Prism 插件版**。日常啟動使用背景啟動器，無需保留終端視窗。
4. 到左側欄底部開啟 **工作台** 或 **Prism 外觀**。視窗太窄時，可從標題列的分欄圖示開啟工作台。

安裝器使用 Codex 隨附的 Node.js 與 CLI。沿用現有登入、聊天與工作區設定，無須另裝 npm 或 Python。從原本的 Codex 圖示啟動可使用原生介面。移除時，從開始選單執行 **移除 Codex Prism 插件**。

## 工作台

| 功能 | 用法 |
| --- | --- |
| [執行步驟](docs/screenshots/1.1.3/dock-dark.png) | 點選步驟回到對話中的位置。批次折疊只處理明確完成的步驟，保留待確認、執行中與狀態不明的項目。可在原對話復原。 |
| [圖片畫廊](docs/screenshots/1.1.3/photos-light.png) | 滑鼠停在縮圖上可預覽，點開可拖曳、縮放或用方向鍵換圖。連按比較鍵可切換並排、滑桿及單圖。 |
| [對照閱讀](docs/screenshots/1.1.3/reader-dark.png) | 點「暫存目前對話」再切換對話，或選取兩份暫存並排閱讀。暫存內容唯讀，只在目前視窗的記憶體中保留。 |

| 拖曳滑桿比較圖片 | 切換對話後對照閱讀 |
| --- | --- |
| ![圖片比較分隔線](docs/screenshots/1.1.0/wipe-preview.png) | ![左邊為目前對話，右邊為暫存的對話文字](docs/screenshots/1.1.0/split-preview.png) |

畫廊和暫存只讀取頁面已載入的內容。每個視窗最多暫存 8 頁，每頁最多保留最近 100 則、90,000 字的純文字。按 **⌄** 收起會保留暫存，按 **×** 關閉會清空。分享螢幕或切換帳號前請先清空。

## 對話與外觀

| 深色對話與輸入框 | 淺色對話與側邊欄 |
| --- | --- |
| ![深色輸入框焦點與側欄光條](docs/screenshots/1.1.3/chat-dark.png) | ![淺色主題、程式碼區與輸入框](docs/screenshots/1.1.3/chat-light.png) |
| **首頁對話活動** | **淺色外觀設定** |
| ![首頁活動熱圖與模型分布](docs/screenshots/1.1.3/studio-dark.png) | ![外觀設定與場景預設](docs/screenshots/1.1.3/settings-light.png) |

在「Prism 外觀」切換配色、流光、字元波紋、像素夥伴與動效檔位，或匯入、匯出外觀。首頁活動可收合。選取本機圖片或影片後，可套用原圖、柔光、暮色或輕雪。動效會配合系統的減少動態效果設定。

## 相容性與來源

這是非官方移植版，未獲 OpenAI 或 RMvdesi 背書。專用捷徑透過本機父子程序管道載入介面資源，不修改 Codex 安裝檔。1.1.0-local.1 已在 Windows Codex **26.1209.2770.0** 用獨立設定檔驗證啟動。新版 Codex 若調整介面結構，部分入口或效果可能需要重新適配。

`codex-port` 以原版 [v1.0.8](https://github.com/RMvdesi/obsidian-prism/tree/v1.0.8) 為基礎，參考 v1.0.9 的工作台設計，並移植 [v1.1.0-beta.1](https://github.com/RMvdesi/obsidian-prism/releases/tag/v1.1.0-beta.1) 的六個視覺模組。`main` 保留 fork 時的上游內容。Antigravity 的編排器、思考翻譯、Omni 檔案預覽、模型跑分等專屬功能未移植。詳見[功能對照](plugins/codex-prism/README.md)。

## 從原始碼打包

外掛位於 [plugins/codex-prism](plugins/codex-prism)。從本分支根目錄用 Python 3 執行下列指令，腳本會核對 `release-files.json` 的 SHA-256 並將安裝包寫入 `dist/`。

```powershell
python -B -X utf8 "codex-tools/build-release.py"
```

[本版 ZIP](downloads/Codex-Prism-1.1.3-local.2-Windows.zip) 的 SHA-256 為 `85d8e9c88f46c779b7d6c4b353e5f0d2d7b888e319aced89b9689b6f75d09ca6`。重建包採固定時間戳，解壓後的 46 個檔案與此 ZIP 逐一相同。

## 授權

Obsidian Prism is an independent open-source project and is not affiliated with or endorsed by Google LLC.

Built upon [Obsidian Prism](https://github.com/RMvdesi/obsidian-prism) by [RMvdesi](https://github.com/RMvdesi), licensed under **GPL-3.0-only**. Copyright © 2026 RMvdesi and upstream contributors.

完整授權與上游元件聲明見 [LICENSE](plugins/codex-prism/LICENSE)、[NOTICE](plugins/codex-prism/NOTICE) 和 [THIRD_PARTY_NOTICES.md](plugins/codex-prism/THIRD_PARTY_NOTICES.md)。

<details>
<summary>Obsidian Prism 上游專案致謝</summary>

- [0DNANCY/agy-claude-style](https://github.com/0DNANCY/agy-claude-style)
- [ATtacK030130/antigrative-dashboard](https://github.com/ATtacK030130/antigrative-dashboard)
- [LLYSH-HANNARI/antigravity-Codex-Claude-effort-slider](https://github.com/LLYSH-HANNARI/antigravity-Codex-Claude-effort-slider)
- [yiheng8023/antigravity-chinese](https://github.com/yiheng8023/antigravity-chinese)
- [Nwflower/dsh-claude-style](https://github.com/Nwflower/dsh-claude-style)
- [Microqian2th/dsh-codex-effort-slider](https://github.com/Microqian2th/dsh-codex-effort-slider)
- [mobius/dsh-performance-slider](https://github.com/mobius/dsh-performance-slider)
- [claudenoshujin/claude-web](https://github.com/claudenoshujin/claude-web)
- [wp3171216237/dsh-TUI](https://github.com/wp3171216237/dsh-TUI)

原始版權與授權條款請見 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。

</details>
