# 新增第 N 關

## 檔案與入口

- 建立 `levelN/{index.html,content.js,rules.js,ui.js,strategies.js,test.js}`。首頁 `index.html` 加入該關的 `content.js`，把原列改成 `<a class="level" data-level="N" href="levelN/index.html">`，保留關號、標題、`<span class="state">開始</span>` 和簡介。連結直接寫在 HTML，首頁自動指定黃底的 `.next`。
- 關卡頁載入 `../shared/style.css`，提供 `#app` 和 `#live[aria-live="polite"]`，依序載入 `../record.js`、`rules.js`、`content.js`、`../shared/shell.js`、`ui.js`。關卡專屬樣式與互動留在關內。
- `content.js` 用立即執行函式封裝。瀏覽器執行 `(window.Levels = window.Levels || {})[N] = api`，Node 用 `module.exports = api`。首頁只載入各關內容，內容不可依賴 Rules、Shell 或 DOM。

## content.js

- `KNOWLEDGE[k]` 提供 `title, why, myth, simplified, topic, source, where, study`。所有 `source, study` 都是 `{name, url}`。
- `QUIZ_TYPES` 按出題順序列出 `{id, name}`。`QUIZ` 每題有 `id, type, k, text, options, answer, explain, source, where`。題型 `type` 對應題型的 `id`，`multi` 為複選。`k` 是觀念編號陣列，`answer` 是從 0 起算的不重複選項索引陣列。可附純文字 `evidence` 或自編 SVG 字串 `figure`。每種題型至少兩題以便輪替，每個觀念都要有複習題。
- `record.js` 驗證題號為一個大寫英文字母加 1–2 位數字，字母代表題型，同關內一對一對應。觀念編號為 K 加 1–2 位數字。結局限 `success / costly / lost`。保留已發行的編號與意義。
- 選填 `GLOSSARY`（`[名詞, 解釋]` 的陣列）、`GLOSSARY_NOTE`、`SOURCE_NOTE`、`NEXT`（測驗後的下一局提示）。

## Shell 與畫面

```js
const game = Shell.create(N, { begin, intro }); // begin(seed) 無參數時開新局
function intro() {
  game.showIntro('<h1>本關標題</h1><div class="row"><button class="main" id="go">接手值班</button></div>');
}
if (new URLSearchParams(location.search).has('review')) game.review();
else intro();
```

- `showIntro(bodyHtml)` 自動接上名詞、紀錄、清除與 `#go`。支援 `?seed=正整數` 固定首局。進行中只依 `observe(state)` 顯示資訊。新關卡的每個 `legal(o)` 動作都要有一個可點的 `[data-act="完整動作字串"]` 元素，含所有參數。動作後更新 `#live`，焦點移到標題。
- 結束後呼叫一次 `const ks = game.saveRound(seed, end)`，從 `end.flaws[].k` 取出本關已登錄的觀念並去重，連同 `end.outcome` 存檔。呼叫 `game.debrief({title, text, items, others, detailHtml, ks, extra, rows, seed})`。三步驟 `items` 為「決定、後果、原因」三個字串，`rows` 為完整紀錄的二維文字陣列，`ks` 為要展示的觀念。可選的 `others` 為 `{did, tag, effect, why}` 陣列，`extra` 為補充觀念 `{title, why}`，`detailHtml` 放本關圖解。
- 檢討頁自動綁定 `#quiz` 到 `game.quiz()`，並提供重玩。`game.review()` 出本關到期題，無題返回開場。兩流程共用 `game.askAll(questions, reviewing)`。
- `Shell.show(html)` 換頁並聚焦標題，另有 `focus(element)`、`on(id, fn)`、`esc(text)`、`link(source)`、`evidence(text)`、`glossary(content)`。HTML 參數與 `figure` 只用可信內容，插入文字先用 `Shell.esc`。Node 可用 `require('../shared/shell.js')` 測 `pickQuiz(content, rand, lastIds)` 和 `grade(question, chosen)`。

## 規則與測試

`rules.js` 在瀏覽器提供 `window.Rules`，Node 匯出相同的 `create(seed), fromCombo(combo, seed), COMBOS, observe(state), legal(o), blocked(o, action), act(state, action), settle(state), rng(seed)`。合法時 `blocked` 回傳 `null`。`strategies.js` 匯出 `player({myth}), learns(myth), random(rand, legal)`，各自回傳只讀取公開觀察值的策略函式。執行 `node test.js` 與 `node levelN/test.js`。
