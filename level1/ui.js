// 畫面：遊戲進行中只透過 Rules.observe() 取得資訊
(function () {
  'use strict';
  const R = window.Rules;
  const LEVEL = 1;
  const C = window.Levels[LEVEL];
  const Shell = window.Shell;
  const game = Shell.create(LEVEL, { begin, intro });
  const { on } = Shell;
  const app = document.getElementById('app');
  const live = document.getElementById('live');
  const START = 2 * 60 + 15; // 02:15

  let state = null;
  let backup = 6;
  let lastCombo = '';

  // —— 小工具 ——
  const clock = (minute) => {
    const t = START + minute;
    return String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0');
  };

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
    game.showIntro('<p><a href="../index.html">資安值班室</a>，第 1 關：勒索之夜</p><p class="clock">02:15</p><h1>兩套系統同時被加密</h1>' +
      '<p>你是清源自來水公司今晚的資安主管。派工調度和管網資料都打不開，桌面留著勒索信，加密還在蔓延。</p>' +
      '<p>公司是經指定的關鍵基礎設施提供者。你手上有 16 點人力、三份備份，和目的事業主管機關的通報窗口。</p>' +
      '<p>每個動作都會花掉時間或點數。看資料和思考不花時間。</p>' +
      '<div class="row"><button class="main" id="go">接手值班</button></div>');
  }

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
      Shell.glossary(C) + '</section>' +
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
    Shell.focus(heading);
  }

  // —— 檢討 ——
  const tag = (k) => k === 'TIME' ? '時間管理' : k;
  const why = (k) => k === 'TIME' ? C.TIME_WHY : C.KNOWLEDGE[k].why;

  function finish() {
    const end = R.settle(state);
    const ks = game.saveRound(state.seed, end);
    const o = R.observe(state);
    const out = C.OUTCOMES[end.outcome];
    const [main, ...others] = C.decisions(end);
    function did(d) {
      if (d.type === 'notReported') return '從頭到尾都沒有通報目的事業主管機關。';
      const h = o.history[d.step];
      return clock(h.end) + ' ' + C.actionName(h.action) + '。' + (d.count > 1 ? '（這一局共 ' + d.count + ' 次）' : '');
    }

    const items = main
      ? [did(main), main.effect, main.ks.map((k) => tag(k) + '：' + why(k)).join(' ')]
      : ['查出入侵在事故前 ' + end.intrusion + ' 小時，選了 ' + end.best + ' 小時前的備份' + (end.best > end.rpo ? '，並取得業務核准。' : '。'),
         '兩套系統在第 ' + end.recoveredAt + ' 分鐘恢復，沒有再感染。',
         '這是早於入侵、檔案完好的最近一份備份。' + (end.best > end.rpo ? '它超出 RPO ' + end.rpo + ' 小時，所以由業務端決定是否接受損失。' : '它也在 RPO ' + end.rpo + ' 小時之內。')];

    game.debrief({
      title: out.title,
      text: (out.text || C.ENDED[end.ended]) + (o.spread && main.type !== 'spread' ? ' ' + C.SPREAD : ''),
      items,
      detailHtml: '<h2 style="margin-top:34px">這一夜的真相</h2>' + pipe(o, end) +
        '<p class="scale">紅色是入侵之後的時間，上方框線是 RPO ' + end.rpo + ' 小時的範圍。這一局最適合的是 ' + end.best + ' 小時前的備份。</p>',
      others: others.map((d) => ({
        did: did(d), tag: d.ks.map(tag).join('、'), effect: d.effect,
        why: d.ks.filter((k) => !main.ks.includes(k)).map(why).join(' '),
      })),
      ks: ks.length ? ks : ['K1', 'K5', 'K6', 'K7', 'K8'],
      extra: end.flaws.some((f) => f.k === 'TIME') ? { title: '時間管理', why: C.TIME_WHY } : null,
      rows: o.history.map((h) => [clock(h.end), C.actionName(h.action), C.narrate(h, o)]),
      seed: state.seed,
    });
    const foul = app.querySelector('.foul');
    requestAnimationFrame(() => requestAnimationFrame(() => { foul.style.width = foul.dataset.width; }));
  }

  if (new URLSearchParams(location.search).has('review')) game.review();
  else intro();
})();
