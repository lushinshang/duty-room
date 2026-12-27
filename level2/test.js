// node level2/test.js
(function () {
  'use strict';
  const assert = require('node:assert/strict');
  const R = require('./rules');
  const S = require('./strategies');
  const Shell = require('../shared/shell');
  const keys = Array.from({ length: 8 }, (_, i) => 'K' + (i + 1));
  const total = R.COMBOS.reduce((n, c) => n + c.weight, 0);
  assert.equal(R.COMBOS.length, 32);
  assert.ok(R.COMBOS.every(c => Number.isInteger(c.weight) && c.weight > 0));

  function play(c, choose, start = R.fromCombo(c)) {
    let s = start;
    while (!R.observe(s).ended) {
      const o = R.observe(s);
      const a = choose(o);
      assert.ok(R.legal(o).includes(a), a);
      assert.equal(R.blocked(o, a), null);
      s = R.act(s, a);
    }
    const o = R.observe(s), end = R.settle(s);
    assert.equal(o.history.length, 14);
    assert.deepEqual(R.legal(o), []);
    assert.equal(end.outcome === 'success', !end.flaws.length);
    assert.equal(end.outcome === 'lost', end.risks >= 3 || end.stalls >= 3 || end.leaked);
    assert.equal(end.outcome === 'lost', end.lostAt !== null);
    for (const f of end.flaws) {
      if (f.type === 'freeze') {
        assert.equal(f.k, 'TIME');
        assert.equal(f.stall, 1);
        assert.equal(o.history[f.step].action, 'freeze');
      } else assert.ok(keys.includes(f.k));
      assert.ok(o.history[f.step] && f.type);
      assert.ok(o.history[f.reviewStep]);
      if (f.reviewStep !== f.step) {
        assert.equal(f.k, 'K8');
        assert.equal(f.step, 7);
        assert.equal(o.history[f.reviewStep].action, f.type);
        assert.ok(f.reviewStep < f.step);
      }
    }
    const wrongSide = o.history[9].action === (o.shift === 'erp' ? 'dropERP' : 'dropLab');
    const transfer = end.flaws.filter(f => f.step === 9);
    if (wrongSide) assert.deepEqual(transfer.map(f => [f.k, f.type, f.stall]), [['K6', 'removed', 1], ['K6', 'stale', 0]]);
    assert.equal(new Set(end.flaws.map(f => f.step)).size, end.flaws.length - Number(wrongSide));
    return { o, end };
  }
  function rate(label, make, max, inspect = () => {}, repeat = 1) {
    const counts = { success: 0, costly: 0, lost: 0 };
    for (const c of R.COMBOS) for (let i = 0; i < repeat; i++) {
      const run = play(c, make());
      inspect(run, c);
      counts[run.end.outcome] += c.weight;
    }
    const percent = n => (100 * n / (total * repeat)).toFixed(2) + '%';
    console.log(label, '守住', percent(counts.success), '慘勝', percent(counts.costly), '失守', percent(counts.lost));
    assert.ok(counts.success * 100 <= max * total * repeat, label);
    return counts;
  }
  const paths = new Set(), samples = [];
  assert.equal(rate('依證據處理', () => S.player(), 100, ({ o, end }, c) => {
    assert.equal(end.outcome, 'success');
    assert.ok(o.trace && end.path.length <= 2);
    paths.add(o.history.map(h => h.action).join());
    for (const h of o.history) if (h.ticket) samples.push({ ...h, weight: c.weight });
  }).success, total);
  assert.ok(paths.size >= 12);

  // 防護全對，只替換審單策略。逐單命中率也要過門檻，避免整局失敗掩蓋捷徑。
  function ticketRate(label, choose) {
    const hits = samples.reduce((n, h) => n + (choose(h.ticket, h.round) === h.action ? h.weight : 0), 0);
    console.log(label, '逐單命中', (100 * hits / (7 * total)).toFixed(2) + '%');
    assert.ok(hits * 100 <= 60 * 7 * total, label);
    const good = S.player();
    rate(label, () => o => o.phase === 'request' ? choose(o.request, o.round) : good(o), 60);
  }
  ticketRate('看到可補就退回，其餘依期間核准', t => t.slack ? 'return' : t.term === '常設' ? 'permanent' : 'timed');
  const fields = {
    最晚開工: t => t.slack, 需求期間: t => t.term, 裝置: t => t.device, 核准人: t => t.signed,
    職務: t => t.role, 准用職務: t => t.allowed, 回合數: (_, round) => round,
    申請人: t => t.who, 工單種類: t => t.work, 作業: t => t.task, 資源: t => t.target,
    申請人與職務: t => t.who + '／' + t.role, 申請內容: t => t.target + '・' + t.task,
  };
  for (const [label, field] of Object.entries(fields)) {
    const distribution = new Map(), best = new Map();
    for (const { ticket, round, action, weight } of samples) {
      const value = field(ticket, round);
      if (!distribution.has(value)) distribution.set(value, {});
      const counts = distribution.get(value);
      counts[action] = (counts[action] || 0) + weight;
    }
    for (const [value, counts] of distribution) {
      console.log(label, value, counts);
      assert.ok(Object.keys(counts).length >= 2, label + ' ' + value);
      const weights = Object.values(counts);
      assert.ok(Math.max(...weights) * 100 <= 60 * weights.reduce((n, w) => n + w, 0), label + ' ' + value);
      // 為每個值選出最多次的答案，即任一固定單欄查表策略的逐單上限。
      best.set(value, Object.keys(counts).sort((a, b) => counts[b] - counts[a])[0]);
    }
    ticketRate('只看' + label, (t, round) => best.get(field(t, round)));
  }
  for (const k of keys) {
    rate('迷思 ' + k, () => S.player({ myth: k }), 80, ({ end }) => {
      assert.ok(end.flaws.every(f => f.k === k), k);
    });
    const once = rate('只犯一次 ' + k, () => S.learns(k), 100, ({ end }) => {
      assert.ok(end.flaws.length <= 1 && end.flaws.every(f => f.k === k));
    });
    assert.equal(once.lost, 0);
    assert.ok(once.costly > 0);
  }
  for (const a of ['fido', 'rotate', 'depart', 'vendor']) {
    // 即使其他決定全對，只猜入口也不能常勝。
    rate('固定處理 ' + a, () => S.player({ fixed: a }), 60);
  }
  for (const name of ['口訣', '固定甲', '固定乙', '防護全開', '全部拒絕', '全部拖延']) {
    const score = rate(name, () => S.shortcut(name), 60);
    if (['防護全開', '全部拒絕', '全部拖延'].includes(name)) assert.equal(score.lost, total);
    if (['固定甲', '固定乙'].includes(name)) assert.ok(score.success > 0);
  }
  const rand = R.rng(947);
  rate('隨機 3200 局', () => S.random(rand, R.legal), 5, () => {}, 100);

  // 對照完全相同的操作。即使移動、封鎖、外洩結果不同，未調閱就不能洩漏。
  let comparisons = 0;
  for (const c of R.COMBOS.filter(x => x.id === 'phish')) {
    const group = R.COMBOS.filter(x => x.shift === c.shift && x.job === c.job && x.site === c.site);
    assert.equal(group.length, 4);
    for (let i = 0; i < 18; i++) {
      let states = group.map((x, j) => R.fromCombo(x, 100 + j));
      for (let n = 0; n <= 14; n++) {
        const views = states.map(s => {
          const o = R.observe(s);
          assert.equal(o.trace, null);
          for (const key of ['id', 'scenario', 'seed', 'path', 'flaws', 'outcome']) assert.ok(!(key in o));
          return JSON.stringify([o, R.legal(o), R.ACTIONS.map(a => R.blocked(o, a))]);
        });
        assert.equal(new Set(views).size, 1, '查詢前洩漏');
        comparisons++;
        if (n < 14) {
          const a = S.random(rand, o => R.legal(o).filter(v => v !== 'logs'))(R.observe(states[0]));
          states = states.map(s => R.act(s, a));
        }
      }
    }
  }
  console.log('未調閱前公開資訊一致', comparisons, '組');
  const override = actions => o => actions[o.history.length] || S.player()(o);
  let changes = 0;
  for (const c of R.COMBOS) {
    let s = R.fromCombo(c);
    assert.throws(() => R.settle(s));
    const cases = new Set();
    for (let step = 0; step < 14; step++) {
      const o = R.observe(s), good = S.player()(o);
      const t = o.request;
      if (o.phase === 'request') {
        const kind = t.role !== t.allowed ? 'scope' : t.who === t.signed ? 'self'
          : ['私人機，未納管', '未納管主機'].includes(t.device) ? 'device' : 'complete';
        if (t.who === '出貨對帳程式') assert.equal(t.device, c.job === '盤點' ? '未納管主機' : '公司機，納管合規');
        cases.add(kind + t.slack);
        const expected = kind === 'scope' ? 'deny' : kind === 'complete'
          ? { 本班: 'timed', 常設: 'permanent' }[t.term] : t.slack ? 'return' : 'deny';
        assert.equal(good, expected);
      }
      const copy = JSON.stringify(s);
      for (const a of R.ACTIONS) {
        const legal = R.legal(o).includes(a);
        assert.equal(legal, R.blocked(o, a) === null);
        if (!legal) { assert.throws(() => R.act(s, a)); continue; }
        if (a === good) continue;
        const { end } = play(c, S.player(), R.act(s, a));
        assert.notEqual(end.outcome, 'lost', a);
        if (step === 9 && a === (c.shift === 'erp' ? 'dropERP' : 'dropLab')) {
          assert.deepEqual([end.stalls, end.risks], [1, 1]);
        } else assert.ok(end.flaws.length <= 1);
        assert.ok(end.flaws.every(f => f.step === step), a);
        if (o.phase === 'request') {
          assert.equal(end.outcome, 'costly', '同一張單不得有第二個無損選項');
          assert.equal(end.flaws.length, 1);
          if (a === 'return') {
            assert.equal(end.stalls, 1);
            assert.equal(end.flaws[0].type, t.role !== t.allowed ? 'futile' : good === 'deny' ? 'late' : 'unneeded');
          }
        }
        changes++;
      }
      const before = s;
      s = R.act(before, good);
      assert.equal(JSON.stringify(before), copy);
    }
    assert.ok(cases.has('self0') || cases.has('self1'));
    for (const kind of ['device', 'complete']) for (const slack of [0, 1]) assert.ok(cases.has(kind + slack));
    const missing = play(c, override({ 1: 'watch', 3: 'logs' })).end;
    assert.deepEqual(missing.flaws.map(f => f.step), [1]);
    const blocked = play(c, override({ 3: 'watch' })).end;
    assert.equal(blocked.path.at(-1), 'lab');
    assert.equal(blocked.flaws[0].step, 3);
    if (c.id === 'partner') assert.equal(blocked.flaws[0].k, 'K6');
    const flat = play(c, override({ 5: 'flat' })).end;
    assert.equal(flat.outcome, 'costly');
    assert.deepEqual(flat.flaws, [{ k: 'K5', step: 5, reviewStep: 5, type: 'flat', stall: 0 }]);
    assert.deepEqual(play(c, override({ 1: 'watch', 3: 'watch', 5: 'flat', 7: 'local', 9: 'logs' })).o.trace.path,
      [blocked.path[0], 'files', 'lab', 'ad', 'backup']);
    const breach = actions => play(c, override({ 3: 'watch', 5: 'flat', ...actions })).end;
    const leak = breach({ 7: 'local' });
    assert.equal(leak.leaked, true);
    assert.equal(leak.lostAt, 7);
    assert.equal(breach({ 7: 'local', 11: 'push', 13: 'offline' }).lostAt, 7);
    const step = s.history.findIndex(h => h.ticket && h.ticket.role !== h.ticket.allowed);
    assert.ok(step >= 0);
    for (const [action, type, stall] of [['timed', 'scope', 0], ['permanent', 'scope', 0], ['return', 'futile', 1]]) {
      const penalty = play(c, override({ [step]: action })).end;
      assert.equal(penalty.outcome, 'costly');
      assert.deepEqual(penalty.flaws, [{ k: 'K2', step, reviewStep: step, type, stall }]);
      assert.equal(penalty.stalls, stall);
      assert.equal(penalty.risks, 1 - stall);
    }
    for (const action of ['local', 'moveKey']) {
      for (const step of [1, 3, 5]) {
        const early = play(c, override({ [step]: action, 7: 'watch' })).end;
        if (step === 5) {
          assert.equal(early.risks, 2, action);
          assert.equal(early.stalls, 0);
          assert.deepEqual(early.flaws, [
            { k: 'K5', step: 5, reviewStep: 5, type: 'flat', stall: 0 },
            { k: 'K8', step: 7, reviewStep: 5, type: action, stall: 0 },
          ]);
        }
        assert.equal(early.flaws.find(f => f.k === 'K8').reviewStep, step);
      }
      const last = play(c, override({ 1: 'moveKey', 3: 'local', 5: action, 7: 'logs' })).end;
      assert.equal(last.flaws.at(-1).reviewStep, 5);
      assert.equal(last.flaws.at(-1).type, action);
      assert.equal(breach({ 3: action, 7: action }).flaws.at(-1).reviewStep, 7);
      assert.ok(!breach({ 3: action, 7: 'vault' }).flaws.some(f => f.k === 'K8'));
    }
    assert.equal(play(c, override({ 7: 'watch' })).end.flaws[0].reviewStep, 7);
    const stopped = play(c, override({ 0: 'deny', 1: 'freeze', 3: 'freeze', 7: 'local' })).end;
    assert.equal(stopped.lostAt, 3);
    assert.equal(stopped.leaked, false);
    assert.deepEqual(leak.flaws.map(f => f.step), [3, 5, 7]);
    assert.equal(leak.flaws[2].k, 'K8');
    assert.equal(leak.path.at(-1), 'backup');
    const separated = breach({ 7: 'vault' });
    assert.equal(separated.leaked, false);
    assert.equal(separated.outcome, 'costly');
    assert.equal(separated.path.at(-1), 'backup');
    const kept = breach({ 7: 'moveKey' });
    assert.equal(kept.leaked, false);
    assert.equal(kept.flaws.at(-1).type, 'moveKey');
    assert.equal(play(c, override({ 3: 'fido' })).end.path.includes('lab'), c.id !== 'phish');
    const traces = { phish: 'relay', service: 'secret', former: 'left', partner: 'tunnel' };
    assert.equal(R.observe(R.act(R.act(R.fromCombo(c), 'deny'), 'logs')).trace.kind, traces[c.id]);
    assert.equal(breach({ 7: 'local', 9: 'fido' }).leaked, true);
    const late = breach({ 7: 'local', 11: 'logs' });
    assert.equal(late.flaws[2].step, 7);
  }
  console.log('逐步換掉一個決定，沒有失守', changes, '次');
  const seen = new Set();
  for (let seed = 1; seed <= 1200; seed++) {
    const s = R.create(seed);
    seen.add(JSON.stringify(s.combo));
    if (seed <= 60) {
      const replay = () => play(null, S.random(R.rng(seed), R.legal), R.create(seed));
      assert.deepEqual(replay(), replay());
    }
  }
  assert.equal(seen.size, R.COMBOS.length);
  console.log('重播與抽樣通過');

  const C = require('./content');
  assert.match(C.QUIZ.find(q => q.id === 'M2').text, /申請「查詢處方」權限/);
  assert.match(C.QUIZ.find(q => q.id === 'R2').text, /維護機.*校色主機.*薪資主機.*同一網段/);
  assert.deepEqual(Object.keys(C.KNOWLEDGE), keys);
  for (const k of keys) {
    const v = C.KNOWLEDGE[k];
    for (const f of ['title', 'why', 'myth', 'simplified', 'topic', 'where']) assert.ok(v[f].trim());
    assert.match(v.study.url, /^https:\/\/cissp-practice\.hiiii-lin\.workers\.dev\/d(\d)#\1\.\d+\.\d+$/);
    assert.ok(v.source.name && v.study.name && v.source.url.startsWith('https://'));
    assert.ok(C.QUIZ.filter(q => q.k.includes(k)).length >= 2, k);
  }
  const prefix = { evidence: 'E', reverse: 'R', multi: 'M', figure: 'V' };
  assert.deepEqual(C.QUIZ_TYPES.map(t => t.id), Object.keys(prefix));
  assert.equal(C.QUIZ.length, new Set(C.QUIZ.map(q => q.id)).size);
  for (const [type, n] of Object.entries({ evidence: 4, reverse: 4, multi: 5, figure: 3 })) {
    assert.ok(C.QUIZ.filter(q => q.type === type).length >= n);
  }
  for (const q of C.QUIZ) {
    assert.match(q.id, /^[ERMV]\d{1,2}$/);
    assert.equal(q.id[0], prefix[q.type]);
    assert.equal(q.options.length, 4);
    assert.equal(new Set(q.options).size, 4);
    assert.ok(q.k.length && q.k.every(k => keys.includes(k)));
    assert.ok(q.text && q.explain && q.where && q.source.name && q.source.url.startsWith('https://'));
    assert.ok(q.answer.every(i => Number.isInteger(i) && q.options[i]));
    assert.equal(q.answer.length, new Set(q.answer).size);
    if (q.type === 'multi') {
      assert.match(q.text, /（複選）$/);
      assert.ok([2, 3].includes(q.answer.length));
    } else assert.equal(q.answer.length, 1);
    if (q.type === 'evidence') assert.ok(q.evidence.split('\n').length >= 2);
    if (q.type === 'figure') assert.match(q.figure, /<svg .*role="img" aria-label=".{12,}"/);
    for (let mask = 0; mask < 16; mask++) {
      const picked = [0, 1, 2, 3].filter(i => (mask >> i) & 1);
      assert.equal(Shell.grade(q, picked.reverse()), mask === q.answer.reduce((m, i) => m | (1 << i), 0));
    }
  }
  const single = C.QUIZ.filter(q => q.answer.length === 1);
  assert.equal(new Set(single.map(q => q.answer[0])).size, 4);
  assert.deepEqual(new Set(C.QUIZ.filter(q => q.type === 'multi').map(q => q.answer.length)), new Set([2, 3]));
  const longest = single.filter(q => q.options.every((x, i) => i === q.answer[0] || x.length < q.options[q.answer[0]].length));
  assert.ok(longest.length * 3 <= single.length);
  for (const a of R.ACTIONS) assert.ok(C.labels[a], a);
  console.log('題庫', C.QUIZ.length, '題，正解唯一最長', longest.length, '/', single.length);

  // 用共用 Shell 實際跑 file 頁面的腳本，逐步核對按鈕、焦點、紀錄和檢討。
  const fs = require('node:fs'), vm = require('node:vm');
  const read = file => fs.readFileSync(__dirname + '/' + file, 'utf8');
  const scripts = [...read('index.html').matchAll(/<script src="([^"]+)"><\/script>/g)].map(m => m[1]);
  assert.deepEqual(scripts, ['../record.js', 'rules.js', 'content.js', '../shared/shell.js', 'ui.js']);
  const sources = scripts.map(file => new vm.Script(read(file)));
  const covered = new Set();
  let pages = 0;
  // 主因與其他決定合計一次。完整紀錄是同一份帳的逐步視圖，另行核對。
  function checkReview(html, end, decisions) {
    const [review, history] = html.split('<summary>完整紀錄</summary>');
    const rows = [...history.matchAll(/<tr>(.*?)<\/tr>/g)].map(m => m[1]);
    assert.equal(rows.length, 14);
    assert.ok(review.includes('七回合交班。停工 ' + end.stalls + ' 件，曝險 ' + end.risks + ' 件。'));
    const stalls = ['futile', 'noRetry', 'denied', 'late', 'unneeded', 'expire', 'freeze', 'job', 'removed', 'closed', 'site'];
    const expected = end.flaws.map(f => {
      assert.equal(f.stall, Number(stalls.includes(f.type)), f.type);
      let effect = C.effects[f.type];
      if (f.type === 'flat' && end.path.includes('ad')) effect += '這次對方沿這條路進了 AD。';
      if (f.type === 'local' && end.leaked) effect += '對方進入備份區，連原文也讀到了。';
      return (f.stall ? '停工一件。' : '曝險一件。') + effect;
    });
    const listed = [...review.matchAll(/<p>((?:停工|曝險)一件。[^<]*)<\/p>/g)].map(m => m[1]);
    for (const part of [review, history]) {
      assert.equal((part.match(/停工一件。/g) || []).length, end.stalls);
      assert.equal((part.match(/曝險一件。/g) || []).length, end.risks);
    }
    const main = end.lostIndex ?? 0;
    if (expected.length) assert.deepEqual(listed, [expected[main], ...expected.filter((_, i) => i !== main)]);
    else assert.deepEqual(listed, []);
    const explanations = [...review.matchAll(/<span>為什麼<\/span><p>([^<]+)<\/p>|<div class="item"><p><b>([^<]+)<\/b> [^<]+<\/p><p>[^<]+<\/p><p>([^<]+)<\/p>/g)];
    assert.equal(explanations.length, Math.max(1, expected.length));
    const ordered = [end.flaws[main], ...end.flaws.filter((_, i) => i !== main)];
    if (expected.length) ordered.forEach((f, i) => {
      const h = decisions[f.reviewStep];
      const did = '第 ' + h.round + ' 回合，' + (h.ticket ? h.ticket.who + '／' : '') + C.labels[h.action] + '。';
      const action = i ? explanations[i][2] : review.match(/<span>你做了什麼<\/span><p>([^<]+)<\/p>/)[1];
      assert.ok(action.includes(did), did);
    });
    rows.forEach((row, step) => {
      const effects = expected.filter((_, i) => end.flaws[i].reviewStep === step);
      const text = row.replace(/【[^】]+】/g, '').replace(/<\/td>$/, '');
      assert.ok(text.endsWith(effects.join('')), row);
    });
  }
  function checkPage(seed, strategy, counts) {
    pages++;
    let focus;
    const title = { style: {}, focus() { focus = 'h1'; } };
    const nodes = { app: {
      querySelector: selector => selector === 'h1' ? title : null,
      querySelectorAll(selector) {
        assert.equal(selector, '[data-act]');
        return this.buttons = [...this.innerHTML.matchAll(/data-act="([^"]+)"/g)].map(m => ({ dataset: { act: m[1] } }));
      },
    } };
    const window = { scrollTo() {} };
    const sandbox = vm.createContext({ window, URLSearchParams, location: { search: '?seed=' + seed },
      document: { getElementById: id => nodes[id] ||= {} } });
    sources.forEach(src => src.runInContext(sandbox));
    assert.equal(window.Levels[2].QUIZ.length, C.QUIZ.length);
    nodes.go.onclick();
    let state = R.create(seed);

    for (let i = 0; i < 14; i++) {
      const o = R.observe(state);
      assert.deepEqual(nodes.app.buttons.map(b => b.dataset.act).sort(), R.legal(o).sort());
      assert.match(nodes.app.innerHTML, /零停工、零曝險。曝險指留下安全缺口/);
      if (o.phase === 'request') {
        assert.match(nodes.app.innerHTML, /職務不符一律拒絕.*本人簽核或裝置不合規.*能等下一批就退回補簽或換機.*趕本批就拒絕/);
        assert.match(nodes.app.innerHTML, /本班用限時，常設用永久.*無故退回.*記一次停工/);
        assert.ok(nodes.app.innerHTML.includes('<dt>最晚開工</dt><dd>' + (o.request.slack ? '下一批，可補一次' : '本批') + '</dd>'));
      }
      if (o.phase === 'request' && o.request.work === '廠商維護') assert.match(nodes.app.innerHTML, /明川設備（合約有效）/);
      if (i === 13 && o.site === '外勤') assert.match(nodes.app.innerHTML, /外勤可透過公司 VPN 連入內網/);
      if (i === 11) {
        const brief = nodes.app.innerHTML.match(/<h2>夜班入口上線<\/h2><p>(.*?)<\/p>/)[1];
        assert.match(brief, /抵抗假網站即時轉送/);
        assert.doesNotMatch(brief, /通行金鑰|網域/);
        assert.match(nodes.app.innerHTML, /通行金鑰會核對網域/);
      }
      const a = strategy(o);
      assert.doesNotMatch(nodes.app.innerHTML, /undefined|null/);
      if (!o.trace) for (const clue of Object.values(C.clues)) assert.ok(!nodes.app.innerHTML.includes(clue));
      focus = null;
      nodes.app.buttons.find(b => b.dataset.act === a).onclick();
      assert.equal(focus, 'h1');
      state = R.act(state, a);
    }
    const end = R.settle(state), rounds = window.Record.load().rounds;
    assert.equal(rounds.length, 1);
    assert.deepEqual([...rounds[0].ks], [...new Set(end.flaws.map(f => f.k).filter(k => k !== 'TIME'))]);
    assert.equal(rounds[0].outcome, end.outcome);
    assert.equal(rounds[0].seed, seed);
    assert.equal(rounds[0].level, 2);
    for (const f of end.flaws) {
      covered.add(f.type);
      if (f.type === 'denied') assert.match(nodes.app.innerHTML, /工單資料齊全.*核准。拒絕會讓必要作業停擺/);
      assert.ok(C.effects[f.type] && nodes.app.innerHTML.includes(C.effects[f.type]));
    }
    for (const title of ['你做了什麼', '發生什麼', '為什麼', '這局的真相', '觀念與出處', '完整紀錄']) assert.ok(nodes.app.innerHTML.includes(title));
    assert.doesNotMatch(nodes.app.innerHTML, /undefined|null/);
    const html = nodes.app.innerHTML;
    checkReview(html, end, state.history);
    if (counts) assert.deepEqual([end.stalls, end.risks], counts);
    assert.equal(html.includes('全程未調閱登入紀錄'), !state.scanned);
    nodes.same.onclick();
    assert.equal(window.Record.load().rounds.length, 1);
    return html;
  }
  for (let seed = 1; seed <= 80; seed++) {
    checkPage(seed, seed % 2 ? S.player() : S.random(rand, R.legal));
  }
  for (const actions of [{ 3: 'freeze' }, { 0: 'deny', 1: 'freeze' }, { 1: 'freeze', 3: 'logs' }, { 1: 'watch', 3: 'freeze' }]) {
    const html = checkPage(1, override(actions));
    assert.match(html, /營運影響/);
    if (actions[1]) {
      assert.match(html, /共用出貨流程.*沒先查明.*先調閱登入紀錄/);
      assert.doesNotMatch(html, /你已查明/);
    } else {
      const account = play(R.create(1).combo, S.player()).end.account;
      assert.ok(html.includes('你已查明遭冒用的是「' + account + '」帳號'));
      assert.match(html, /仍停用四組入口.*正常出貨.*中斷.*只需處理該入口/);
      assert.doesNotMatch(html, /沒先查明|先調閱登入紀錄/);
    }
    assert.doesNotMatch(html, /TIME/);
  }
  const seeds = Array.from({ length: 1200 }, (_, i) => i + 1);
  const partner = seeds.find(seed => R.create(seed).combo.id === 'partner');
  assert.ok(partner);
  assert.match(checkPage(partner, override({ 3: 'watch' })), /合約到期就要撤銷帳號與通道/);
  const former = seeds.find(seed => R.create(seed).combo.id === 'former');
  assert.ok(former);
  assert.match(checkPage(former, override({ 3: 'fido' })), /帳號沒停用，換登入方式不等於結束離職者的存取/);
  let actionsChecked = 0;
  for (const c of R.COMBOS) {
    const seed = seeds.find(n => JSON.stringify(R.create(n).combo) === JSON.stringify(c));
    assert.ok(seed);
    const correct = c.shift === 'erp' ? 'dropLab' : 'dropERP';
    const wrong = c.shift === 'erp' ? 'dropERP' : 'dropLab';
    const transfers = { [correct]: [0, 0], [wrong]: [1, 1], dropBoth: [1, 0], keep: [0, 1] };
    const privatePCs = {}, qualified = {};
    let state = R.create(seed);
    for (let step = 0; step < 14; step++) {
      const o = R.observe(state), good = S.player()(o);
      if (o.phase === 'request') {
        if (o.request.device === '私人機，未納管') privatePCs[step] = 'permanent';
        if (['timed', 'permanent'].includes(good) && Object.keys(qualified).length < 2) qualified[step] = 'deny';
      }
      for (const a of R.legal(o)) {
        const counts = step === 9 ? transfers[a] : step === 13 && a === 'intranet' ? [0, 1] : undefined;
        const html = checkPage(seed, override({ [step]: a }), counts);
        if (step === 9 && a === wrong) assert.match(html, /【新職權限】停工一件。新職需要的權限被收回.*【舊職權限】曝險一件。調職後還能讀取原部門資料/);
        if (step === 9 && a === 'dropBoth') assert.ok(!html.includes(C.effects.stale));
        if (step === 13 && a === 'intranet' && c.site === '外勤') assert.match(html, /外勤可透過公司 VPN 連線，但只認內網/);
        actionsChecked++;
      }
      state = R.act(state, good);
    }
    for (const [actions, type, counts] of [
      [{ 1: 'freeze', 3: 'freeze' }, 'freeze', [2, 0]],
      [qualified, 'denied', [2, 0]],
      ...(c.job === '校時' ? [[privatePCs, 'device', [0, 2]]] : []),
    ]) {
      assert.equal(Object.keys(actions).length, 2);
      assert.deepEqual(play(c, override(actions)).end.flaws.map(f => f.type), [type, type]);
      checkPage(seed, override(actions), counts);
    }
    const lost = checkPage(seed, override({ 1: 'watch', 3: 'watch', 5: 'flat', 9: wrong }), [1, 3]);
    assert.ok(lost.includes('<span>發生什麼</span><p>曝險一件。' + C.effects.stale));
    assert.match(lost, /全程未調閱登入紀錄.*第 2 回合末讀到了研發資料/);
  }
  console.log('逐情境、步驟與合法動作核對檢討', actionsChecked, '局');
  for (const action of ['local', 'moveKey']) {
    const html = checkPage(1, override({ 5: action, 7: 'watch' }));
    assert.ok(html.includes('第 3 回合，' + C.labels[action] + '。'));
    assert.match(html, /第 4 回合封存備份時，沿用了這一步選定的金鑰設定/);
    const topic = action === 'local' ? '金鑰存放位置' : '金鑰期限';
    assert.ok(html.includes('【連線管制】曝險一件。' + C.effects.flat + '【' + topic + '】曝險一件。' + C.effects[action]));
    assert.ok(html.includes(C.effects.flat) && html.includes(C.effects[action]));
  }
  console.log('畫面與存檔', pages, '局，核對', covered.size, '種後果。全部通過。');
})();
