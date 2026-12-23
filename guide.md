# 多人維護指南

- 網站：https://ginasusys.github.io/iso27001-town/
- 程式碼：https://github.com/ginasusys/iso27001-town

**運作方式：** `main` 分支就是線上網站，內容一進 `main`，GitHub Pages 會自動重新發布，通常幾分鐘內生效。所以大家不直接改 `main`，而是各自開分支、發 Pull Request（PR），確認沒問題再合併。

```
開分支 → 修改 → 本機測試 → push 分支 → 發 PR → 審核 → 合併 → 自動上線
```

第一部分給擁有者（ginasusys）看，第二部分起給協作者看。

---

## 一、擁有者：第一次設定

### 1. 邀請協作者

1. 打開 repo 的 **Settings → Collaborators**（在 Access 區塊）。
2. 按 **Add people**，輸入對方的 GitHub 帳號或 email，送出邀請。
3. 對方要在 email 或 GitHub 通知中**接受邀請**，才有推送權限。邀請 7 天後失效，過期再邀一次即可。

個人帳號的 repo 只有一種協作者權限：可以推送、可以合併 PR，但不能改 repo 設定或刪除 repo。因此建議一併完成下一步。

> 只是偶爾貢獻的人不用加成協作者。這是公開 repo，對方可以按 **Fork** 複製一份，改好後發 PR 回來。

### 2. 保護 main 分支

目前 `main` **沒有任何保護**，協作者可以直接推送，推錯就會立刻影響線上網站。設定方式：

1. **Settings → Rules → Rulesets → New ruleset → New branch ruleset**
2. **Ruleset Name** 填 `protect-main`，**Enforcement status** 選 **Active**。
3. **Bypass list** 按 **Add bypass**，加入 **Repository admin**。GitHub 不允許核准自己的 PR，沒加這項的話，你自己的修改會卡住。
4. **Target branches** 按 **Add target → Include default branch**。
5. **Rules** 勾選：
   - **Restrict deletions**：禁止刪除 `main`
   - **Block force pushes**：禁止覆寫歷史
   - **Require a pull request before merging**，並把 **Required approvals** 設為 `1`
6. 按 **Create**。

完成後，協作者的修改都要有人核准才能上線。

---

## 二、協作者：第一次設定

先接受邀請，並安裝 [Git](https://git-scm.com/downloads) 和 [GitHub CLI](https://cli.github.com/)。

登入 GitHub（照畫面指示用瀏覽器登入；`git push` 不能用 GitHub 密碼）：

```bash
gh auth login
```

下載專案：

```bash
gh repo clone ginasusys/iso27001-town
```

```bash
cd iso27001-town
```

不習慣指令的話，可以改用 [GitHub Desktop](https://desktop.github.com/)，流程相同。

---

## 三、每次修改的流程

### 1. 從最新的 main 開分支

```bash
git switch main
```

```bash
git pull
```

```bash
git switch -c feat/my-feature
```

分支名稱請自己取，例如 `feat/dark-mode`（新功能）、`fix/timer`（修錯）、`content/annex-a8`（題目或內容）。

### 2. 修改並在本機測試

這是純靜態網站，不用安裝套件，也不用編譯。啟動本機伺服器：

```bash
python3 -m http.server 8765
```

用瀏覽器開 http://localhost:8765 ，改完重新整理就能看到結果，按 `Ctrl+C` 結束。發 PR 前請確認：

- [ ] 改到的功能正常，手機寬度也看過
- [ ] 瀏覽器開發者工具的 Console 沒有紅字錯誤
- [ ] 改過題庫的話，跑過[第四節](#檢查題庫格式)的檢查指令

### 3. 提交並推上 GitHub

先看改了哪些檔案：

```bash
git status
```

```bash
git add -A
```

```bash
git commit -m "新增：深色模式"
```

```bash
git push -u origin HEAD
```

### 4. 發 PR

```bash
gh pr create --web
```

瀏覽器會打開 PR 頁面，寫下**改了什麼、為什麼改、怎麼測試的**，畫面有變動請附截圖。

審核者要求修改時，在同一個分支改完，再做一次 `git add`、`git commit`、`git push`，PR 會自動更新。

### 5. 審核與合併

審核者在 PR 的 **Files changed** 看差異，按 **Review changes → Approve** 核准，再按 **Merge pull request**。合併後等幾分鐘，重新整理線上網站確認；沒看到變化就強制重新整理（Mac `Cmd+Shift+R`、Windows `Ctrl+Shift+R`）。

### 只改幾個字？

可以完全在網頁上完成：在 GitHub 打開檔案，按鉛筆圖示編輯，儲存時選 **Create a new branch for this commit and start a pull request**。

---

## 四、檔案說明與修改規則

| 想改什麼 | 檔案 |
|---|---|
| 單元內容、建築位置與顏色 | `js/data/units.js` |
| 附錄 A 的 93 項控制 | `js/data/controls.js` |
| 白話辭典 | `js/data/glossary.js` |
| 題庫 | `js/data/questions1.js`、`js/data/questions2.js` |
| 功能邏輯（地圖、每日題、模擬考、錯題本） | `js/app.js` |
| 外觀樣式 | `css/style.css` |
| 頁面骨架、上方選單 | `index.html` |

### ⚠️ 新題目只能加在 `questions2.js` 的最後面

題目的編號是依照**排列順序**產生的，每個人的作答紀錄和錯題本都靠這個編號對應。如果在中間插入、刪除或調換題目，後面所有題目的編號都會跑掉，**使用者的紀錄會對到錯的題目**。

- ✅ 加在 `questions2.js` 最後一題之後
- ✅ 直接修改原題的錯字、選項或解析
- ❌ 加在 `questions1.js`（即使是檔尾，也會影響 `questions2.js` 的全部題目）
- ❌ 刪除題目、調換順序，或把舊題換成完全不同的題目

### 題目格式

```js
[單元編號, "類別", "題目", ["正確答案", "錯誤1", "錯誤2", "錯誤3"], "解析", "出處"]
```

- **第一個選項一定是正確答案**，出題時會自動打亂。所以不要寫「以上皆是」或「A 和 B」。
- 單元編號是 1～14。類別：`""` 通用、`"LA"` 稽核、`"LI"` 導入、`"IA"` 內部稽核。
- 原本的最後一題後面要補逗號，再接新題目。
- 請自己撰寫題目，不要貼上 ISO 標準原文、付費教材或真實考題，這是公開 repo，會有著作權問題。

### 檢查題庫格式

需要先安裝 [Node.js](https://nodejs.org/)，在專案資料夾執行：

```bash
node -e 'global.window={};["units","questions1","questions2"].forEach(f=>require("./js/data/"+f+".js"));const bad=window.QBANK.filter(q=>!Array.isArray(q)||q.length!==6||!window.UNITS.some(u=>u.id===q[0])||!["","LA","LI","IA"].includes(q[1])||!Array.isArray(q[3])||new Set(q[3]).size!==4||q[3].length!==4);console.log("總題數",window.QBANK.length,"格式錯誤",bad.length);bad.forEach(q=>console.log(q))'
```

「格式錯誤」應該是 `0`，總題數應該等於原本的題數加上你新增的題數。這只檢查格式，答案對不對仍要靠審核者確認。

### 新增一個分頁

1. `index.html`：在選單加一個 `<button data-view="名稱">`，並在 `<main>` 加 `<section id="view-名稱" class="view"></section>`。
2. `js/app.js`：寫一個 render 函式，加進 `show()` 裡的對照表。
3. `js/app.js` 最下方「啟動」段落的名稱清單也要加上，否則重新整理會跳回地圖。

### 動到作答紀錄時

紀錄存在每位使用者自己的瀏覽器（localStorage 的 `isms27001_v1`），不在 GitHub 上。**不要改這個名稱**，也不要改掉既有欄位，否則大家的進度會消失。新增欄位時，請在 `load()` 補上預設值。

---

## 五、常見問題

**推送時出現 `Permission denied` 或 403**
還沒接受邀請，或登入了別的帳號。用 `gh auth status` 確認帳號；若 git 仍使用舊帳號，執行 `gh auth setup-git`。

**推送 main 時被拒絕**
這是分支保護的效果。改開分支再推：`git switch -c feat/my-feature`，然後 `git push -u origin HEAD`。

**PR 顯示有衝突（conflict）**
別人先改了同一段。在自己的分支執行 `git fetch origin`，再執行 `git merge origin/main`，打開有 `<<<<<<<` 標記的檔案，保留正確內容並刪掉標記，然後 add、commit、push。兩人同時加題目最容易發生，此時**兩邊的題目都留下**，已經在 `main` 的題目排在前面。

**合併後網站壞了**
打開那個 PR，按 **Revert** 產生一個還原用的 PR，合併後就會回到之前的版本。先還原，再慢慢找原因。

**合併了但網站沒更新**
到 repo 的 **Actions** 頁籤看 `pages build and deployment` 是否失敗。

---

## 六、安全提醒

- repo 和網站都是**公開**的，不要提交密碼、API key、個資、公司內部文件，或自己匯出的進度檔。
- 不小心推上去了，刪除檔案並不夠，歷史紀錄仍看得到。請**立刻撤銷該密碼或金鑰**，並通知擁有者。
- 有人不再參與時，擁有者到 **Settings → Collaborators** 移除。
