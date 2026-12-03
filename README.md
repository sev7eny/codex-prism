# Codex Prism — 非官方 Windows 移植版

將 [RMvdesi / Obsidian Prism v1.0.8](https://github.com/RMvdesi/obsidian-prism/tree/v1.0.8) 的主題、流光、動畫與外觀互動移植到 Windows Codex Desktop。此專案是獨立衍生作品，並非 OpenAI 或 RMvdesi 發布或背書的官方產品。

**[下載 Windows 安裝包](https://github.com/sev7eny/codex-prism/releases/tag/codex-v1.0.5)** · [完整安裝與設定說明](plugins/codex-prism/README.md) · [驗證範圍](CODEX-VALIDATION.md)

## 安裝

1. 安裝 Microsoft Store／MSIX 版 Codex Desktop。
2. 從 Release 下載 `Codex-Prism-1.0.5-Windows.zip`，完整解壓後執行 `Install.cmd`。
3. 等手上的工作完成，從系統匣完整退出 Codex，再從開始選單開啟 **Codex Prism 插件版**。
4. 展開左側欄，在底部點 **Prism 外觀** 調整效果。

安裝器使用 Codex 隨附的 Node.js 與 CLI，不需要另外安裝 npm、Node.js 或 Python。沿用原有的 Codex 登入、聊天及工作區設定檔。更新時重新執行新版安裝包；移除時使用開始選單的 **移除 Codex Prism 插件**。

## 已適配的外觀

- 四套深淺配色、強調色、圓角和動效檔位。
- 首頁與聊天背景輝光、波紋，以及跟隨滑鼠的輸入框流光。
- 像素夥伴、模型週期表與 3D 鍵盤。
- 上下文用量圓環與可展開的液體膠囊。
- 圖片／影片桌布及外觀設定匯入、匯出。

聊天、工具、權限、審查、工作區與模型切換透過 Codex 原生流程運作。桌面樣式由專用啟動入口透過本機父子程序管道載入；不修改 Codex 安裝檔。這不是 Codex 官方提供的桌面主題 API。

## 相容性與限制

此版本已在 Windows 的 Codex **26.1120.6357.0** 實際登入視窗驗證會話點擊及拖曳。其他作業系統、所有 Codex 版本及多台實體電腦尚未完整驗證。Codex 更新介面結構後可能需要重新適配。

這是部分外觀與互動的移植，**尚未達到原版全功能或逐像素 1:1**。原版 Antigravity 編排器、專案分區、思考翻譯、Omni 檔案預覽／Diff、模型跑分與額度預測等流程未移植。詳細對照見[插件說明](plugins/codex-prism/README.md)。

## 原始碼與重現安裝包

`codex-port` 是 Codex 移植分支，基於原版 `v1.0.8`；`main` 保留 fork 時的上游內容。Codex 可執行原始碼位於 `plugins/codex-prism/`，全部為可閱讀的 JavaScript、CSS 與資源，沒有額外編譯步驟。

使用 Python 3 執行以下命令，可從本分支重新產生 `dist/` 中的離線安裝包：

```powershell
python -B -X utf8 "codex-tools/build-release.py"
```

原倉庫根目錄的 Antigravity 程式和 npm 指令屬於上游版本；安裝 Codex 移植版請使用本頁的 Release 安裝包。

## 授權與來源

Built upon [Obsidian Prism](https://github.com/RMvdesi/obsidian-prism) by [RMvdesi](https://github.com/RMvdesi), licensed under **GPL-3.0-only**. Copyright © 2026 RMvdesi and upstream contributors.

完整授權及上游 MIT 元件聲明保留於 [LICENSE](plugins/codex-prism/LICENSE)、[NOTICE](plugins/codex-prism/NOTICE) 和 [THIRD_PARTY_NOTICES.md](plugins/codex-prism/THIRD_PARTY_NOTICES.md)。修改檔案保留適配日期與說明；散布衍生版本時應遵守相同授權及署名條件。
