// 畫面：遊戲進行中只透過 Rules.observe() 取得資訊
(function () {
  'use strict';
  const R = window.Rules;
  const C = window.Content;
  const app = document.getElementById('app');
  const live = document.getElementById('live');
  const Rec = window.Record;
  const LEVEL = 1;
  const START = 2 * 60 + 15; // 02:15

  let state = null;
  let backup = 6;
  let lastCombo = '';

  // —— 小工具 ——
  const clock = (minute) => {
    const t = START + minute;
    return String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0');
  };
  function show(html) {
    app.innerHTML = html;
    window.scrollTo(0, 0);
    const target = app.querySelector('h1');
    if (target) { target.tabIndex = -1; target.focus({ preventScroll: true }); target.style.outline = 'none'; target.style.boxShadow = 'none'; }
  }
  const on = (id, fn) => { const el = document.getElementById(id); if (el) el.onclick = fn; };
  const link = (l) => '<a href="' + encodeURI(l.url) + '" target="_blank" rel="noopener">' + l.name + '</a>';

  // 時間軸位置（非等比，讓近期看得清楚）
  const STOPS = [[72, 9], [24, 32], [20, 38], [18, 44], [12, 55], [10, 60], [6, 69], [3, 77], [0, 95]];
  const at = (h) => STOPS.find((s) => s[0] === h)[1];
  function pipe(o, truth) {
    const intrusion = truth ? truth.intrusion : o.intrusion;
    return '<div class="pipe"><div class="tube">' +
      (truth ? '<div class="foul" style="width:0" data-width="' + (100 - at(intrusion)) + '%"></div>' : '') + '</div>' +
      (truth ? '<div class="rpo" style="left:' + at(truth.rpo) + '%;right:' + (100 - at(0)) + '%"></div>' : '') +
      (intrusion === null ? '' : '<div class="mark above" style="left:' + at(intrusion) + '%">入侵 ' + intrusion + ' 小時前</div>') +
      '<div class="mark above now" style="left:' + at(0) + '%">事故</div>' +
      o.backups.map((b) => {
        const bad = truth ? truth.bad.includes(b) : o.checks[b] === false;
        const status = bad ? '毀損' : truth ? (b < intrusion ? '含後門' : '可用') : o.checks[b] ? '檔案完好' : '未驗證';
        return '<div class="mark below' + (bad ? ' damaged' : '') + '" style="left:' + at(b) + '%"><b>' + b + '</b> 小時前<br>' + status + '</div>';
      }).join('') + '</div>';
  }

  // —— 開場 ——
  function intro() {
    const r = Rec.summary(Rec.load(), LEVEL);
    const mistakes = Object.keys(r.k).filter((k) => r.k[k] && C.KNOWLEDGE[k]).sort((a, b) => r.k[b] - r.k[a]).slice(0, 3);
    show('<main class="wrap page night"><p><a href="../index.html">資安值班室</a>，第 1 關：勒索之夜</p><p class="clock">02:15</p><h1>兩套系統同時被加密</h1>' +
      '<p>你是清源自來水公司今晚的資安主管。派工調度和管網資料都打不開，桌面留著勒索信，加密還在蔓延。</p>' +
      '<p>公司是經指定的關鍵基礎設施提供者。你手上有 16 點人力、三份備份，和目的事業主管機關的通報窗口。</p>' +
      '<p>每個動作都會花掉時間或點數。看資料和思考不花時間。</p>' +
      '<div class="row"><button class="main" id="go">接手值班</button></div>' +
      '<details><summary>名詞</summary><div class="item">' + glossary() + '</div></details>' +
      (r.plays || r.answered ? '<details open><summary>你的紀錄</summary><div class="item"><p>玩過 ' + r.plays + ' 局：守住 ' + r.outcomes.success + '、慘勝 ' + r.outcomes.costly + '、失守 ' + r.outcomes.lost + '。' + (r.answered ? '題目答對 ' + r.correct + '／' + r.answered + ' 題。' : '') + '</p>' +
        (mistakes.length ? '<p>最常卡住：' + mistakes.map((k) => C.KNOWLEDGE[k].title + '（' + r.k[k] + ' 局）').join('、') + '。</p>' : '') +
        '<p>複習安排、下載與匯入紀錄都在<a href="../index.html">首頁</a>。</p><p style="margin-top:8px"><button class="quiet" id="clear">清除紀錄</button></p></div></details>' : '') + '</main>');
    on('go', () => begin());
    on('clear', () => { if (confirm('所有關卡的紀錄都會清除，無法復原。想保留的話，先到首頁下載。要清除嗎？')) { Rec.save(Rec.blank()); intro(); } });
  }
  const glossary = () => '<p><b>RPO</b>：最多能接受遺失多久的資料。</p><p><b>RTO</b>：目標在多久內恢復。</p><p><b>MTD</b>：業務能忍受的最長中斷。</p><p class="note">RTO 和 MTD 是這個遊戲的情境值，和法規的處理時限無關。</p>';

  function begin(seed) {
    if (seed === undefined) {
      const wanted = Number(new URLSearchParams(location.search).get('seed'));
      if (Number.isSafeInteger(wanted) && wanted > 0 && !lastCombo) state = R.create(wanted);
      else do { state = R.create(1 + Math.floor(Math.random() * 999999)); } while (combo() === lastCombo);
    } else state = R.create(seed);
    lastCombo = combo();
    backup = 6;
    desk();
    window.scrollTo(0, 0);
  }
  const combo = () => [state.scenario, state.controllable, state.dependent].join();

  // —— 值班台 ——
  function button(o, action, label, cost) {
    const reason = R.blocked(o, action);
    const p = R.price(o, action);
    const info = cost || p.time + ' 分' + (p.cost ? '，' + p.cost + ' 點' : '');
    return '<button class="act" data-act="' + action + '"' + (reason ? ' disabled' : '') + '>' + label + '<small>' + (reason ? C.BLOCKED[reason] : info) + '</small></button>';
  }

  function desk() {
    const o = R.observe(state);
    const waiter = C.SYSTEMS[o.dependent].name;
    const base = C.SYSTEMS[1 - o.dependent].name;
    const log = o.history.slice().reverse().map((h) => '<li><time>' + clock(h.end) + '</time><b>' + C.actionName(h.action) + '</b><br>' + C.narrate(h, o) + '</li>').join('');
    app.innerHTML =
      '<header class="bar"><div class="wrap"><span class="clock" aria-label="現在時間">' + clock(o.time) + '</span>' +
      '<span class="gauge">已過<b>' + o.time + '</b>分</span><span class="gauge">剩<b>' + o.budget + '</b>點</span>' + (o.recoveredAt === null ? '<button id="concede">交出指揮權</button>' : '') + '</div>' +
      (o.history.length ? '<p class="wrap latest"><b>' + C.actionName(o.history[o.history.length - 1].action) + '</b>：' + C.narrate(o.history[o.history.length - 1], o) + '</p>' : '') + '</header>' +
      '<main class="wrap desk"><section>' + pipe(o) +
      '<p class="scale">備份時間軸，刻度未按比例</p>' +
      '<p class="facts"><span>RPO <b>' + o.rpo + '</b> 小時</span><span>RTO <b>' + o.rto + '</b> 分</span><span>MTD <b>' + o.mtd + '</b> 分</span></p>' +
      '<div class="systems">' + C.SYSTEMS.map((s, i) => '<div class="system' + (o.restored[i] !== null ? ' up' : '') + '"><strong>' + s.name + '</strong> ' + (o.restored[i] !== null ? '已恢復' : '停擺') + '<p>' + s.role + '</p></div>').join('') + '</div>' +
      '<p>「' + waiter + '」要連得到「' + base + '」才能啟動。' + (o.controllable ? '交換器可以遠端控制。' : '交換器失去回應，無法遠端斷網。') + '</p>' +
      (o.recoveredAt !== null
        ? '<div class="group"><h2>收尾</h2><div><p>兩套系統都恢復了。確認沒有遺漏，再結束事件。</p><div class="acts" style="margin-top:10px">' + button(o, 'report', '通報目的事業主管機關') + '<button class="main" data-act="finish">結束事件</button></div></div></div>'
        : '<div class="group" style="margin-top:14px"><h2>止血</h2><div class="acts">' + button(o, 'isolate', '斷網隔離') + button(o, 'poweroff', '強制關機') + button(o, 'eradicate', '根除感染') + '</div></div>' +
          '<div class="group"><h2>調查</h2><div class="acts">' + button(o, 'memory', '擷取記憶體') + button(o, 'logs', '匯出集中日誌') + button(o, 'analyze', '分析入侵') + '</div></div>' +
          '<div class="group"><h2>聯絡</h2><div class="acts">' + button(o, 'report', '通報目的事業主管機關') + button(o, 'approve', '申請核准資料損失', '10–20 分') + '</div></div>' +
          '<div class="group"><h2>復原</h2><div class="acts"><fieldset class="picker"><legend class="note">使用哪一份備份</legend>' +
          o.backups.map((b) => '<label><input type="radio" name="backup" value="' + b + '"' + (b === backup ? ' checked' : '') + '> ' + b + ' 小時前</label>').join('') + '</fieldset>' +
          button(o, 'verify:' + backup, '驗證這份備份') + C.SYSTEMS.map((s, i) => button(o, 'restore:' + i + ':' + backup, '還原「' + s.name + '」')).join('') + '</div></div>') +
      '<details><summary>名詞</summary><div class="item">' + glossary() + '</div></details></section>' +
      '<aside class="log"><h2>值班日誌</h2><ol>' + log + '<li><time>02:15</time><b>接手</b><br>兩套系統遭加密，災情仍在擴大。</li></ol></aside></main>';

    app.querySelectorAll('[data-act]').forEach((el) => { el.onclick = () => step(el.dataset.act); });
    app.querySelectorAll('[name=backup]').forEach((el) => {
      el.onchange = () => { backup = Number(el.value); desk(); app.querySelector('[name=backup]:checked').focus(); };
    });
    on('concede', () => { if (confirm('交出指揮權，這一局會以失守結束。要交出嗎？')) step('concede'); });
  }

  function step(action) {
    const y = window.scrollY;
    state = R.act(state, action);
    const o = R.observe(state);
    const last = o.history[o.history.length - 1];
    live.textContent = clock(last.end) + '，' + C.actionName(action) + '。' + C.narrate(last, o);
    if (state.ended) return finish();
    desk();
    window.scrollTo(0, y);
    // 焦點放在同組標題，不落在另一個動作上，避免連按 Enter 誤觸
    const used = app.querySelector('[data-act="' + action + '"]');
    const heading = (used ? used.closest('.group') : app).querySelector('.group h2, h2');
    heading.tabIndex = -1;
    heading.focus({ preventScroll: true });
  }

  // —— 檢討 ——
  const PRIORITY = ['reinfected', 'restoreFailed', 'notApproved', 'olderBackup', 'memoryLost', 'notReported', 'lateReport', 'overRto', 'lost', 'conceded'];

  function finish() {
    const end = R.settle(state);
    const record = Rec.load();
    const ks = [...new Set(end.flaws.map((f) => f.k).filter((k) => k !== 'TIME'))];
    record.rounds.push({ at: new Date().toISOString(), level: LEVEL, seed: state.seed, outcome: end.outcome, ks });
    Rec.save(record);
    debrief(end, ks);
  }

  const didText = (f) => {
    if (f.type === 'notReported') return '從頭到尾都沒有通報目的事業主管機關。';
    const h = state.history[f.step];
    return clock(h.end) + ' ' + C.actionName(h.action) + '。';
  };
  const tag = (f) => (f.k === 'TIME' ? '時間管理' : f.k);
  const whyText = (f) => (f.k === 'TIME' ? C.TIME_WHY : C.KNOWLEDGE[f.k].why);

  function debrief(end, ks) {
    const o = R.observe(state);
    // 同一種失誤只列一次；逾時若由前面的失誤造成，併入該失誤
    const seen = {};
    const flaws = end.flaws.slice()
      .sort((a, b) => PRIORITY.indexOf(a.type) - PRIORITY.indexOf(b.type) || a.step - b.step)
      .filter((f) => { const id = f.type + f.k; seen[id] = (seen[id] || 0) + 1; return seen[id] === 1; });
    const times = (f) => (seen[f.type + f.k] > 1 && !['overRto', 'lost'].includes(f.type) ? '（這一局共 ' + seen[f.type + f.k] + ' 次）' : '');
    const out = C.OUTCOMES[end.outcome];
    // 失守時，首屏要講造成失守的那一步
    const fatal = flaws.find((f) => f.type === 'conceded' || f.type === 'lost');
    const main = !fatal ? flaws[0]
      : fatal.k === 'TIME' ? fatal
      : flaws.find((f) => (f.type === 'reinfected' || f.type === 'restoreFailed') && f.k === fatal.k);
    const final = end.outcome === 'lost' && main.type !== 'lost' && main.type !== 'conceded' ? ' ' + C.ENDED[end.ended] : '';
    const steps = main
      ? [didText(main) + times(main), C.consequence(main, end) + final, tag(main) + '：' + whyText(main)]
      : ['查出入侵在事故前 ' + end.intrusion + ' 小時，選了 ' + end.best + ' 小時前的備份' + (end.best > end.rpo ? '，並取得業務核准。' : '。'),
         '兩套系統在第 ' + end.recoveredAt + ' 分鐘恢復，沒有再感染。',
         '這是早於入侵、檔案完好的最近一份備份。' + (end.best > end.rpo ? '它超出 RPO ' + end.rpo + ' 小時，所以由業務端決定是否接受損失。' : '它也在 RPO ' + end.rpo + ' 小時之內。')];
    const others = flaws.filter((f) => f !== main && f !== fatal);
    const shown = ks.length ? ks : ['K1', 'K5', 'K6', 'K7', 'K8'];
    const topics = [...new Set(shown.map((k) => C.KNOWLEDGE[k].topic))];

    show('<main class="wrap page"><h1>' + out.title + '</h1><p>' + (out.text || C.ENDED[end.ended]) + (o.spread ? ' ' + C.SPREAD : '') + '</p>' +
      '<ol class="steps"><li><span>你做了什麼</span><p>' + steps[0] + '</p></li><li><span>發生什麼</span><p>' + steps[1] + '</p></li><li><span>為什麼</span><p>' + steps[2] + '</p></li></ol>' +
      '<div class="row"><button class="main" id="quiz">換個情境，做 3 題</button><button class="quiet" id="again">再玩一局</button><button class="quiet" id="same">同一局重來</button></div>' +
      '<h2 style="margin-top:34px">這一夜的真相</h2>' + pipe(o, end) +
      '<p class="scale">紅色是入侵之後的時間，上方框線是 RPO ' + end.rpo + ' 小時的範圍。這一局最適合的是 ' + end.best + ' 小時前的備份。</p>' +
      (others.length ? '<details><summary>其他可以改善的決定（' + others.length + '）</summary>' + others.map((f) => '<div class="item"><p><b>' + didText(f) + times(f) + '</b>' + ' ' + tag(f) + '</p><p>' + C.consequence(f, end) + '</p>' + (f.k === main.k ? '' : '<p>' + whyText(f) + '</p>') + '</div>').join('') + '</details>' : '') +
      '<details><summary>觀念與出處</summary>' + shown.map((k) => {
        const v = C.KNOWLEDGE[k];
        return '<div class="item"><p><b>' + k + ' ' + v.title + '</b></p><p>' + v.why + '</p><p>常見迷思：' + v.myth + '</p><p>遊戲簡化：' + v.simplified + '</p><p>出處：' + link(v.source) + '，' + v.where + '</p><p>延伸閱讀：' + link(v.study) + '</p></div>';
      }).join('') + (flaws.some((f) => f.k === 'TIME') ? '<div class="item"><p><b>時間管理</b></p><p>' + C.TIME_WHY + '</p></div>' : '') + '<p class="note">SP 800-61 Rev. 2 已在 2025/04/03 由 Rev. 3 取代，但 115 年第一次中級考題仍指名 Rev. 2，所以這裡保留它的說法。</p></details>' +
      '<details><summary>完整紀錄</summary><table>' + o.history.map((h) => '<tr><td>' + clock(h.end) + '</td><td>' + C.actionName(h.action) + '</td><td>' + C.narrate(h, o) + '</td></tr>').join('') + '</table></details>' +
      '<p class="note">本局對應的考試主題：' + topics.join('、') + '。局號 ' + state.seed + '。</p></main>');
    const foul = app.querySelector('.foul');
    requestAnimationFrame(() => requestAnimationFrame(() => { foul.style.width = foul.dataset.width; }));
    on('quiz', quiz);
    on('again', () => begin());
    on('same', () => begin(state.seed));
  }

  // —— 關末 3 題與複習題 ——
  function quiz() {
    // 每種題型避開最近做過的那一題
    const last = {};
    for (const a of Rec.load().answers) if (a.level === LEVEL) last[a.q[0]] = a.q;
    askAll(C.pickQuiz(Math.random, Object.values(last)), false);
  }

  const dueQuestions = () => Rec.pickReview(Rec.load(), LEVEL, C.QUIZ, new Date());

  function askAll(questions, reviewing) {
    const total = questions.length;
    const results = [];

    function ask(n) {
      const q = questions[n];
      const multi = q.type === 'multi';
      const order = q.options.map((_, i) => i);
      for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
      show('<main class="wrap page"><h1>' + (reviewing ? '複習' : '') + '第 ' + (n + 1) + ' 題，共 ' + total + ' 題</h1><p>' + C.QUIZ_TYPES.find((t) => t.id === q.type).name + (multi ? '。全部選對才算答對。' : '') + '</p>' +
        '<fieldset class="question"><legend hidden>選項</legend><p>' + q.text + '</p>' + (q.figure || '') +
        order.map((i) => '<label class="option" data-i="' + i + '"><input type="' + (multi ? 'checkbox' : 'radio') + '" name="o" value="' + i + '"><span>' + q.options[i] + '</span></label>').join('') + '</fieldset>' +
        '<div id="feedback"></div><div class="row"><button class="main" id="check" disabled>看解答</button></div></main>');
      const inputs = [...app.querySelectorAll('[name=o]')];
      const chosen = () => inputs.filter((x) => x.checked).map((x) => Number(x.value));
      const check = document.getElementById('check');
      inputs.forEach((x) => { x.onchange = () => { check.disabled = !chosen().length; }; });
      check.onclick = () => {
        const picked = chosen();
        const ok = C.grade(q, picked);
        results.push(ok);
        const record = Rec.load();
        record.answers.push({ at: new Date().toISOString(), level: LEVEL, q: q.id, ok, ks: q.k });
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
        document.getElementById('feedback').innerHTML = '<h2>' + (ok ? '答對了' : '這題沒答對') + '</h2><p>' + q.explain + '</p><p class="note">出處：' + link(q.source) + '，' + q.where + '</p>';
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
        '<p>下一局的入侵時間、備份狀況和系統相依關係都可能不同。</p>' +
        '<div class="row"><button class="main" id="again">再玩一局</button><button class="quiet" id="home">回本關開頭</button></div><p><a href="../index.html">看其他關卡</a></p></main>');
      on('again', () => begin());
      on('home', intro);
    }
    ask(0);
  }

  const due = new URLSearchParams(location.search).has('review') ? dueQuestions() : [];
  if (due.length) askAll(due, true);
  else intro();
})();
