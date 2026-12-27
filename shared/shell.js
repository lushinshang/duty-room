// 各關共用的畫面與紀錄流程。載入時不存取 DOM，抽題與判分也能在 Node 測試。
(function (root) {
  'use strict';

  function pickQuiz(content, rand, lastIds = []) {
    return content.QUIZ_TYPES.map((t) => {
      const all = content.QUIZ.filter((q) => q.type === t.id);
      const fresh = all.filter((q) => !lastIds.includes(q.id));
      const pool = fresh.length ? fresh : all;
      return pool[Math.floor(rand() * pool.length)];
    });
  }

  function grade(q, chosen) {
    return chosen.length === q.answer.length && q.answer.every((i) => chosen.includes(i));
  }

  const el = (id) => document.getElementById(id);
  const on = (id, fn) => { const node = el(id); if (node) node.onclick = fn; };
  function focus(target) {
    if (!target) return;
    target.tabIndex = -1;
    target.focus({ preventScroll: true });
  }
  function show(html) {
    const app = el('app');
    app.innerHTML = html;
    root.scrollTo(0, 0);
    const title = app.querySelector('h1');
    if (title) {
      focus(title);
      title.style.outline = 'none';
      title.style.boxShadow = 'none';
    }
  }

  const entities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  const esc = (text) => String(text).replace(/[&<>"']/g, (ch) => entities[ch]);
  function link({ name, url }) {
    if (!/^https?:\/\//i.test(url)) return esc(name);
    return '<a href="' + esc(encodeURI(url)) + '" target="_blank" rel="noopener">' + esc(name) + '</a>';
  }
  const evidence = (text) => text ? '<pre class="evidence" tabindex="0" role="region" aria-label="判讀資料">' + esc(text) + '</pre>' : '';
  const note = (text) => text ? '<p class="note">' + esc(text) + '</p>' : '';
  function glossary(content) {
    if (!content.GLOSSARY) return '';
    return '<details><summary>名詞</summary><div class="item">' +
      content.GLOSSARY.map(([term, meaning]) => '<p><b>' + esc(term) + '</b>：' + esc(meaning) + '</p>').join('') +
      note(content.GLOSSARY_NOTE) + '</div></details>';
  }

  function steps(items) {
    return '<ol class="steps">' + ['你做了什麼', '發生什麼', '為什麼'].map((title, i) =>
      '<li><span>' + title + '</span><p>' + esc(items[i]) + '</p></li>').join('') + '</ol>';
  }
  function otherDecisions(items) {
    if (!items.length) return '';
    return '<details><summary>其他可以改善的決定（' + items.length + '）</summary>' +
      items.map(({ did, tag, effect, why }) => '<div class="item"><p><b>' + esc(did) + '</b> ' + esc(tag) +
        '</p><p>' + esc(effect) + '</p>' + (why ? '<p>' + esc(why) + '</p>' : '') + '</div>').join('') + '</details>';
  }
  function knowledge(content, ks, extra) {
    return '<details><summary>觀念與出處</summary>' + ks.map((k) => {
      const v = content.KNOWLEDGE[k];
      return '<div class="item"><p><b>' + esc(k) + ' ' + esc(v.title) + '</b></p><p>' + esc(v.why) +
        '</p><p>常見迷思：' + esc(v.myth) + '</p><p>遊戲簡化：' + esc(v.simplified) +
        '</p><p>出處：' + link(v.source) + '，' + esc(v.where) + '</p><p>延伸閱讀：' + link(v.study) + '</p></div>';
    }).join('') + (extra ? '<div class="item"><p><b>' + esc(extra.title) + '</b></p><p>' + esc(extra.why) + '</p></div>' : '') +
      note(content.SOURCE_NOTE) + '</details>';
  }
  function fullHistory(rows) {
    return '<details><summary>完整紀錄</summary><table>' + rows.map((row) =>
      '<tr>' + row.map((cell) => '<td>' + esc(cell) + '</td>').join('') + '</tr>').join('') + '</table></details>';
  }

  function create(level, { begin, intro }) {
    const C = root.Levels[level];
    const Rec = root.Record;
    const app = el('app');
    const live = el('live');

    function records() {
      const r = Rec.summary(Rec.load(), level);
      if (!r.plays && !r.answered) return '';
      const mistakes = Object.keys(r.k).filter((k) => r.k[k] && C.KNOWLEDGE[k]).sort((a, b) => r.k[b] - r.k[a]).slice(0, 3);
      return '<details open><summary>你的紀錄</summary><div class="item"><p>玩過 ' + r.plays + ' 局：守住 ' + r.outcomes.success + '、慘勝 ' + r.outcomes.costly + '、失守 ' + r.outcomes.lost + '。' + (r.answered ? '題目答對 ' + r.correct + '／' + r.answered + ' 題。' : '') + '</p>' +
        (mistakes.length ? '<p>最常卡住：' + mistakes.map((k) => esc(C.KNOWLEDGE[k].title) + '（' + r.k[k] + ' 局）').join('、') + '。</p>' : '') +
        '<p>複習安排、下載與匯入紀錄都在<a href="../index.html">首頁</a>。</p><p style="margin-top:8px"><button class="quiet" id="clear">清除紀錄</button></p></div></details>';
    }

    function showIntro(bodyHtml) {
      show('<main class="wrap page night">' + bodyHtml + glossary(C) + records() + '</main>');
      on('go', () => begin());
      on('clear', () => {
        if (root.confirm('所有關卡的紀錄都會清除，無法復原。想保留的話，先到首頁下載。要清除嗎？')) {
          Rec.save(Rec.blank());
          intro();
        }
      });
    }

    function saveRound(seed, end) {
      const ks = [...new Set(end.flaws.map((f) => f.k).filter((k) => C.KNOWLEDGE[k]))];
      const record = Rec.load();
      record.rounds.push({ at: new Date().toISOString(), level, seed, outcome: end.outcome, ks });
      Rec.save(record);
      return ks;
    }

    function debrief({ title, text, items, others = [], detailHtml = '', ks, extra, rows, seed }) {
      const topics = [...new Set(ks.map((k) => C.KNOWLEDGE[k].topic))];
      show('<main class="wrap page"><h1>' + esc(title) + '</h1><p>' + esc(text) + '</p>' + steps(items) +
        '<div class="row"><button class="main" id="quiz">換個情境，做 ' + C.QUIZ_TYPES.length + ' 題</button><button class="quiet" id="again">再玩一局</button><button class="quiet" id="same">同一局重來</button></div>' +
        detailHtml + otherDecisions(others) + knowledge(C, ks, extra) + fullHistory(rows) +
        note('本局對應的考試主題：' + topics.join('、') + '。局號 ' + seed + '。') + '</main>');
      on('quiz', quiz);
      on('again', () => begin());
      on('same', () => begin(seed));
    }

    // —— 關末測驗與複習題 ——
    function quiz() {
      // 每種題型避開最近做過的那一題
      const last = {};
      for (const a of Rec.load().answers) if (a.level === level) last[a.q[0]] = a.q;
      askAll(pickQuiz(C, Math.random, Object.values(last)), false);
    }

    const dueQuestions = () => Rec.pickReview(Rec.load(), level, C.QUIZ, new Date());

    function askAll(questions, reviewing) {
      const total = questions.length;
      const results = [];

      function ask(n) {
        const q = questions[n];
        const multi = q.type === 'multi';
        const order = q.options.map((_, i) => i);
        for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
        const hint = multi ? '。全部選對才算答對。' : q.evidence ? '。證據超出畫面時，可左右捲動。' : '';
        show('<main class="wrap page"><h1>' + (reviewing ? '複習' : '') + '第 ' + (n + 1) + ' 題，共 ' + total + ' 題</h1><p>' + esc(C.QUIZ_TYPES.find((t) => t.id === q.type).name) + hint + '</p>' +
          '<fieldset class="question"><legend hidden>選項</legend><p>' + esc(q.text) + '</p>' + (q.figure || '') +
          evidence(q.evidence) +
          order.map((i) => '<label class="option" data-i="' + i + '"><input type="' + (multi ? 'checkbox' : 'radio') + '" name="o" value="' + i + '"><span>' + esc(q.options[i]) + '</span></label>').join('') + '</fieldset>' +
          '<div id="feedback"></div><div class="row"><button class="main" id="check" disabled>看解答</button></div></main>');
        const inputs = [...app.querySelectorAll('[name=o]')];
        const chosen = () => inputs.filter((x) => x.checked).map((x) => Number(x.value));
        const check = el('check');
        inputs.forEach((x) => { x.onchange = () => { check.disabled = !chosen().length; }; });
        check.onclick = () => {
          const picked = chosen();
          const ok = grade(q, picked);
          results.push(ok);
          const record = Rec.load();
          record.answers.push({ at: new Date().toISOString(), level, q: q.id, ok, ks: q.k });
          Rec.save(record);
          inputs.forEach((x) => {
            const i = Number(x.value);
            const label = x.closest('.option');
            x.disabled = true;
            const right = q.answer.includes(i);
            if (right) label.classList.add('right');
            else if (picked.includes(i)) label.classList.add('wrong');
            const tag = right ? (picked.includes(i) ? '正解' : '正解，你沒選') : picked.includes(i) ? '你選的' : '';
            if (tag) label.lastElementChild.insertAdjacentHTML('beforeend', '<em>' + tag + '</em>');
          });
          el('feedback').innerHTML = '<h2>' + (ok ? '答對了' : '這題沒答對') + '</h2><p>' + esc(q.explain) + '</p><p class="note">出處：' + link(q.source) + '，' + esc(q.where) + '</p>';
          live.textContent = (ok ? '答對了。' : '這題沒答對。') + q.explain;
          check.textContent = n < total - 1 ? '下一題' : '看結果';
          check.onclick = () => (n < total - 1 ? ask(n + 1) : done());
          check.scrollIntoView({ block: 'nearest' });
        };
      }

      function done() {
        const score = '<main class="wrap page"><h1>' + total + ' 題答對 ' + results.filter(Boolean).length + ' 題</h1>';
        if (reviewing) {
          const more = dueQuestions();
          show(score + '<p>答錯的觀念 3 天後再複習。答對的 7 天後再確認一次，兩次都對就不再提醒。</p>' +
            '<p>題庫還小，同一題可能再出現。記得答案不等於會用，請說得出理由。</p>' +
            '<div class="row">' + (more.length ? '<button class="main" id="more">再複習 ' + more.length + ' 題</button>' : '') + '<button class="' + (more.length ? 'quiet' : 'main') + '" id="again">玩一局</button></div><p><a href="../index.html">回首頁看複習安排</a></p></main>');
          on('more', () => askAll(more, true));
          on('again', () => begin());
          return;
        }
        show(score +
          '<p>這只是即時回饋。想知道有沒有真的記住，過 3 到 7 天再做沒看過的同主題題目。' + (results.includes(false) ? '答錯的觀念已排進首頁的複習清單。' : '') + '</p>' +
          (C.NEXT ? '<p>' + esc(C.NEXT) + '</p>' : '') +
          '<div class="row"><button class="main" id="again">再玩一局</button><button class="quiet" id="home">回本關開頭</button></div><p><a href="../index.html">看其他關卡</a></p></main>');
        on('again', () => begin());
        on('home', intro);
      }
      ask(0);
    }

    function review() {
      const due = dueQuestions();
      if (due.length) askAll(due, true);
      else intro();
    }

    return { showIntro, saveRound, debrief, quiz, review, askAll };
  }

  const api = { create, show, focus, on, esc, link, evidence, glossary, pickQuiz, grade };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Shell = api;
})(typeof window !== 'undefined' ? window : globalThis);
