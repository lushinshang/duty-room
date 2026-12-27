// node level6/test.js。只從公開畫面選動作。比率依整數權重計算。
(function () {
  'use strict';
  const assert = require('node:assert/strict');
  const R = require('./rules.js');
  const S = require('./strategies.js');
  const keys = Array.from({ length: 8 }, (_, i) => 'K' + (i + 1));
  const cases = R.COMBOS;
  const total = cases.reduce((sum, c) => sum + c.weight, 0);
  assert.equal(cases.length, 3 * 2 ** 8);
  assert.equal(new Set(cases.map(JSON.stringify)).size, cases.length);
  assert.ok(cases.every(c => Number.isInteger(c.weight) && c.weight > 0));

  // 獨立判定只看情境和動作。按工單列出各選項的直接後果，不讀規則內的計時或結果。
  function judge(c, actions) {
    const direct = {
      check: ['K1', { recipe: 'blind', later: 'blind' }],
      safe: ['K1', c.danger ? { run: 'trip', wait: 'trip', all: 'extraStop' } : { B: 'extraStop', all: 'extraStop' }],
      trace: ['K2', { scan: 'reset' }],
      hold: ['K7', { all: 'allLots', [c.line]: null }, 'wrongLot'],
      call: ['K6', { skip: 'noCall' }],
      cut: ['K6', { bus: 'tooWide', station: c.dual ? 'openPath' : null, [c.line]: c.dual ? null : 'tooWide' }, 'openPath'],
      crew: ['K6', { all: 'extraCrew', [c.line]: null }, 'cooling'],
      relay: ['K3', { direct: 'bridge', [c.inbound ? 'pull' : 'push']: null }, 'noExchange'],
      guard: ['K4', { log: 'exposed', [c.heat ? 'heat' : 'mass']: null }, 'noReading'],
      vendor: ['K5', { direct: 'bypass', open: 'persistent', jump: c.local ? 'unapproved' : null,
        local: c.local ? null : 'noService' }, 'noService'],
      file: ['K8', { name: 'unchecked', online: 'untrusted', defer: 'noFile', [c.blue ? 'blue' : 'gray']: null }, 'mismatch'],
    };
    const minutes = {
      'check:radio': 1, 'check:recipe': 4, 'check:later': 6, 'safe:wait': 4,
      'trace:scan': 1, 'trace:tap': 4, 'trace:wait': 8, 'call:now': 1, 'call:skip': 0, 'call:wait': 5,
    };
    const waits = { 'check:later': 5, 'check:recipe': 3, 'safe:wait': 3, 'trace:wait': 4, 'call:wait': 4 };
    const flaws = [], callsForHelp = [];
    function record(type, k, step, effectStep, extraMinutes) {
      const f = { type, k, step, effectStep };
      if (k === 'TIME') f.extraMinutes = extraMinutes;
      flaws.push(f);
      if (type !== 'extraStop' && !callsForHelp.includes(step)) callsForHelp.push(step);
    }
    let time = 0;
    // 從實際完工時間往回撤銷等待。首次能壓線完成時，剛撤掉的決定就是肇因。
    function rewind(type, effectStep, deadline) {
      let finish = time;
      for (let i = effectStep - 1; i >= 0; i--) {
        const saved = waits[actions[i]];
        if (!saved) continue;
        finish -= saved;
        if (finish <= deadline) return record(type, 'TIME', i, effectStep, saved);
      }
      assert.fail('沒有等待仍逾期 ' + actions.join('/'));
    }
    actions.forEach((action, i) => {
      const [job, arg] = action.split(':');
      if (job === 'slot') {
        const first = c.late ? 36 : 24;
        const last = first + 9;
        const start = { now: time, 24: Math.max(24, time), 36: Math.max(36, time), defer: Infinity }[arg];
        if (time + 6 > last) rewind('missed', i, last - 6);
        else if (start < first || start + 6 > last) record('outside', 'K8', i, i);
        return;
      }
      time += minutes[action] ?? (i === 5 || i >= 7 ? 2 : 1);
      const retry = c.rush ? 10 : 16;
      if (job === 'cut' && time > retry) rewind('spread', i, retry);
      const [k, options, fallback] = direct[job];
      const type = Object.hasOwn(options, arg) ? options[arg] : fallback;
      if (type) record(type, k, i, i);
    });
    return { flaws, callsForHelp, outcome: !flaws.length ? 'success' : callsForHelp.length < 3 ? 'costly' : 'lost' };
  }

  function verifyEnd(s) {
    const end = R.settle(s);
    const expected = judge(s.combo, s.history.map(h => h.action));
    assert.deepEqual(end.flaws, expected.flaws);
    assert.deepEqual(end.callsForHelp, expected.callsForHelp);
    assert.equal(end.outcome, expected.outcome);
    return end;
  }

  function play(s, policy) {
    while (!s.ended) {
      const o = R.observe(s);
      const a = policy(o);
      assert.ok(R.legal(o).includes(a), o.phase + ' / ' + a);
      assert.equal(R.blocked(o, a), null);
      s = R.act(s, a);
      assert.ok(s.history.length <= 14);
    }
    assert.ok(s.history.length >= 8);
    assert.deepEqual(R.legal(R.observe(s)), []);
    const end = verifyEnd(s);
    assert.equal(end.outcome === 'success', end.flaws.length === 0);
    assert.equal(new Set(end.flaws.map(f => f.type)).size, end.flaws.length);
    for (const f of end.flaws) {
      assert.ok(f.type && s.history[f.step] && s.history[f.effectStep]);
      if (['spread', 'missed'].includes(f.type)) assert.equal(f.k, 'TIME');
      else assert.ok(keys.includes(f.k));
    }
    return { s, ...end };
  }
  function report(name, wins, n, max) {
    console.log(name.padEnd(14), (wins * 100 / n).toFixed(2) + '%', wins + '/' + n);
    assert.ok(wins * 100 <= max * n, name);
  }
  function rate(label, make, limit, verify = () => {}) {
    let wins = 0;
    for (const c of cases) {
      const r = play(R.fromCombo(c), make());
      verify(r, c);
      if (r.outcome === 'success') wins += c.weight;
    }
    report(label, wins, total, limit);
  }

  console.log('策略成功率（加權）');
  const routes = new Set();
  rate('看證據', S.player, 100, (r, c) => {
    assert.equal(r.outcome, 'success', JSON.stringify(c));
    assert.equal(r.s.history.length, 12);
    routes.add(r.s.history.map(h => h.action).join('/'));
    assert.equal(r.s.history[5].action, c.dual ? 'cut:' + c.line : 'cut:station');
    assert.equal(r.s.history[3].action, 'hold:' + c.line);
    assert.equal(r.s.history[1].action, c.danger ? 'safe:B' : 'safe:run');
    assert.equal(r.s.history.at(-1).action, c.late ? 'slot:36' : 'slot:24');
  });
  assert.ok(routes.size >= 12);
  const step = { K1: 1, K2: 2, K3: 7, K4: 8, K5: 9, K6: 5, K7: 3, K8: 10 };
  for (const myth of keys) {
    rate('迷思 ' + myth, () => S.player({ myth }), 80, (r, c) => {
      if (myth === 'K1' && !c.danger) return assert.equal(r.outcome, 'success');
      assert.equal(r.outcome, 'costly', myth);
      assert.deepEqual(r.flaws.map(f => [f.k, f.step]), [[myth, step[myth]]]);
    });
    rate('改正 ' + myth, () => S.learns(myth), 100, r => assert.notEqual(r.outcome, 'lost'));
  }
  for (const [name, actions] of Object.entries(S.fixed)) rate(name, () => o => actions[o.history.length], 60);
  let wins = 0;
  for (let seed = 1; seed <= 3000; seed++) {
    const r = play(R.create(seed), S.random(R.rng(seed + 90000), R.legal));
    if (r.outcome === 'success') wins++;
    assert.deepEqual(r, play(R.create(seed), S.random(R.rng(seed + 90000), R.legal)));
  }
  report('隨機', wins, 3000, 5);

  // 不同局號、同樣操作，在取得該欄位的證據前，連動作價目、日誌也必須相同。
  const opens = { danger: 1, line: 3, dual: 3, rush: 3, late: 5, inbound: 7, heat: 7, local: 7, blue: 7 };
  const seen = new Map();
  for (const [id, c] of cases.entries()) {
    let s = R.fromCombo(c, id + 1);
    assert.throws(() => R.settle(s));
    for (let i = 0; i <= 7; i++) {
      const o = R.observe(s);
      for (const key of ['seed', 'combo', 'flaws', 'weight']) assert.ok(!(key in o));
      const a = R.legal(o);
      const group = [i, ...Object.keys(opens).filter(k => i >= opens[k]).map(k => c[k])].join('/');
      const view = JSON.stringify([o, a.map(x => [x, R.price(o, x)])]);
      if (seen.has(group)) assert.equal(view, seen.get(group));
      else seen.set(group, view);
      const copy = JSON.stringify(s);
      const next = R.act(s, S.player()(o));
      assert.equal(JSON.stringify(s), copy);
      assert.throws(() => R.act(s, 'bogus'));
      s = next;
    }
  }
  console.log('公開資訊與純函式通過，共 ' + cases.length + ' 種情境，' + routes.size + ' 條正解路徑');
  function trial(changes, base = {}) {
    const c = { ...cases[0], line: 'A', danger: true, dual: true, rush: true, late: false, ...base };
    return play(R.fromCombo(c), o => changes[o.history.length] || S.player()(o));
  }
  const causes = r => r.flaws.map(f => [f.type, f.k, f.step]);
  const rushOnly = { ...cases[0], danger: false, rush: true };
  const safeWait = trial({ 1: 'safe:wait' }, rushOnly);
  const traceWait = trial({ 2: 'trace:wait' }, rushOnly);
  assert.deepEqual(safeWait.flaws, [{ type: 'spread', k: 'TIME', step: 1, effectStep: 5, extraMinutes: 3 }]);
  assert.deepEqual(traceWait.flaws, [{ type: 'spread', k: 'TIME', step: 2, effectStep: 5, extraMinutes: 4 }]);
  const dangerWait = trial({ 1: 'safe:wait' });
  assert.deepEqual(causes(dangerWait), [['trip', 'K1', 1], ['spread', 'TIME', 1]]);
  assert.deepEqual(dangerWait.callsForHelp, [1]);
  const third = trial({ 1: 'safe:wait', 2: 'trace:wait', 4: 'call:wait', 7: 'relay:direct', 11: 'slot:now' }, cases[0]);
  assert.deepEqual(third.flaws.map(f => [f.type, f.k, f.step, f.effectStep]),
    [['spread', 'TIME', 2, 5], ['bridge', 'K3', 7, 7], ['missed', 'TIME', 4, 11]]);
  assert.deepEqual(third.callsForHelp, [2, 7, 4]);
  assert.equal(third.outcome, 'lost');
  assert.deepEqual(causes(trial({ 2: 'trace:wait' })), [['spread', 'TIME', 2]]);
  assert.equal(trial({ 2: 'trace:wait' }, { rush: false }).outcome, 'success');
  assert.deepEqual(causes(trial({ 4: 'call:wait' })), [['spread', 'TIME', 4]]);
  const late = trial({ 0: 'check:later', 2: 'trace:wait', 4: 'call:wait', 11: 'slot:36' });
  assert.deepEqual(causes(late).filter(x => ['spread', 'missed', 'outside'].includes(x[0])),
    [['spread', 'TIME', 0], ['missed', 'TIME', 2]]);
  assert.deepEqual(causes(trial({ 5: 'cut:station' })), [['openPath', 'K6', 5]]);
  assert.deepEqual(causes(trial({ 5: 'cut:A' }, { dual: false })), [['tooWide', 'K6', 5]]);
  assert.deepEqual(causes(trial({ 4: 'call:skip' })), [['noCall', 'K6', 4]]);
  assert.deepEqual(causes(trial({ 6: 'crew:auto' })), [['cooling', 'K6', 6]]);
  assert.deepEqual(causes(trial({ 11: 'slot:36' })), [['outside', 'K8', 11]]);
  assert.equal(trial({ 2: 'trace:wait', 4: 'call:wait' }).s.history.at(-1).end, 33);
  assert.equal(trial({ 2: 'trace:scan', 3: 'hold:none', 1: 'safe:all' }).outcome, 'costly');
  assert.equal(trial({ 1: 'safe:B' }).outcome, 'success');
  assert.equal(trial({ 1: 'safe:run' }).outcome, 'costly');
  assert.equal(trial({ 2: 'trace:scan', 3: 'hold:none', 5: 'cut:office' }).outcome, 'lost');

  // 用實際的共用殼層、紀錄和介面點完指定路線，只替換 DOM 和開局抽籤。
  const vm = require('node:vm');
  const read = file => require('node:fs').readFileSync(__dirname + '/' + file, 'utf8');
  function replay(r) {
    let html, buttons;
    const nodes = { live: {}, dispatch: { focus() {} }, go: {}, app: {
      set innerHTML(value) {
        html = value;
        buttons = Array.from(value.matchAll(/data-act="([^"]+)"/g), m => ({ dataset: { act: m[1] } }));
        assert.doesNotMatch(html, /undefined|NaN|<p>[^<]*<(?:table|p)>/);
      },
      querySelector: () => null,
      querySelectorAll: () => buttons,
    } };
    const browser = vm.createContext({ URLSearchParams, location: { search: '?seed=1' }, scrollTo() {},
      document: { getElementById: id => nodes[id] },
      Rules: { ...R, create: seed => R.fromCombo(r.s.combo, seed) },
    });
    browser.window = browser;
    for (const file of ['../record.js', 'content.js', '../shared/shell.js', 'ui.js']) {
      vm.runInContext(read(file), browser, { filename: file });
    }
    nodes.go.onclick();
    const screens = [];
    for (const { action } of r.s.history) {
      screens.push(html);
      const btn = buttons.find(b => b.dataset.act === action);
      assert.ok(btn, action);
      btn.onclick();
    }
    const rounds = browser.Record.clean(browser.Record.load()).rounds;
    assert.equal(rounds.length, 1);
    assert.equal(rounds[0].outcome, r.outcome);
    const steps = html.match(/<ol class="steps">(.*?)<\/ol>/)[1];
    return { screens, html, steps, ks: Array.from(rounds[0].ks) };
  }
  const early = replay(trial({}, { late: false }));
  const lateWindow = replay(trial({}, { late: true }));
  assert.match(early.screens[11], /核准 08:24–08:33[^<]*最晚 08:27 動工/);
  assert.match(lateWindow.screens[11], /核准 08:36–08:45[^<]*最晚 08:39 動工/);
  assert.doesNotMatch(lateWindow.screens[11], /08:27/);
  assert.match(early.screens[7], /2 分鐘是值班室開單時間/);
  assert.doesNotMatch(early.screens[6], /支援組已隔離/);
  assert.match(replay(trial({ 5: 'cut:office' }, { dual: false })).screens[6], /工程師站（支援組已隔離）/);
  assert.match(replay(trial({ 5: 'cut:station' })).screens[6], /A 控制器<br>支援組已隔離/);
  const safePage = replay(safeWait), tracePage = replay(traceWait);
  for (const page of [safePage, tracePage]) {
    assert.deepEqual(page.ks, []);
    assert.match(page.steps, /第 6 步，切換完成前/);
    assert.doesNotMatch(page.steps, /主動掃描|立即危險/);
    assert.match(page.html, /時間管理/);
    assert.doesNotMatch(page.html, /考試主題：。/);
  }
  assert.match(safePage.steps, /第 2 步「等下一輪讀表再決定」多花了 3 分鐘.*切換期限是 08:10.*08:13/);
  assert.match(tracePage.steps, /第 3 步「等下一份彙整報表」多花了 4 分鐘.*切換期限是 08:10.*08:14/);
  const dangerPage = replay(dangerWait);
  assert.deepEqual(dangerPage.ks, ['K1']);
  assert.match(dangerPage.steps, /立即危險.*多花了 3 分鐘/);
  const thirdPage = replay(third);
  assert.deepEqual(thirdPage.ks, ['K3']);
  assert.match(thirdPage.html, /第 12 步需要第三組支援。這次延誤源自第 5 步的等待/);
  assert.match(thirdPage.steps, /第 12 步，先前的等待.*第 5 步「等例會再和領班確認」多花了 4 分鐘.*維護窗口.*08:27.*08:30/);
  assert.match(thirdPage.html, /第 6 步，切換完成前.*第 8 步，辦公端流量/);
  const quiz = require('./content.js').QUIZ;
  const e2 = quiz.find(q => q.id === 'E2');
  assert.equal(new Set(e2.options.map(a => a.length)).size, 1);
  assert.equal(e2.options[e2.answer[0]], '丁，因為對二號機下載程式');
  assert.match(quiz.find(q => q.id === 'M4').options[3], /比對相符的副本.*試車紀錄.*核准時段/);
  console.log('延誤檢討、支援順序、弱點紀錄、兩種維護窗口及題庫通過');

  // 窮舉每個正確前綴的每個單一偏離。逐筆驗證可救、歸因、可操作。
  let deviations = 0;
  for (const c of cases) {
    let s = R.fromCombo(c);
    while (!s.ended) {
      const o = R.observe(s);
      const good = S.player()(o);
      for (const action of R.legal(o)) {
        if (action === good) continue;
        const r = play(R.act(s, action), S.player());
        assert.notEqual(r.outcome, 'lost', action);
        assert.ok(r.flaws.every(f => f.step === o.history.length), action);
        deviations++;
      }
      s = R.act(s, good);
    }
  }
  console.log('時間與切點歸因通過，單步偏離 ' + deviations + ' 局，失守 0');

  // 共用相同前綴。前五步交叉所有會改變時間的選項（也含省時的掃描和跳過），
  // 後續交叉補切、備檔的延後與所有合法還原班次。
  let schedules = 0;
  const correct = S.player();
  function enumerate(s) {
    if (s.ended) {
      verifyEnd(s);
      schedules++;
      return;
    }
    const o = R.observe(s);
    const good = correct(o);
    let choices = [good];
    switch (o.phase) {
      case 'check': case 'trace': case 'call': case 'slot': choices = R.legal(o); break;
      case 'safe': choices.push('safe:wait'); break;
      case 'cut': choices.push('cut:defer'); break;
      case 'jobs': if (good.startsWith('file:')) choices.push('file:defer'); break;
    }
    for (const a of choices) enumerate(R.act(s, a));
  }
  for (const c of cases) {
    const before = schedules;
    enumerate(R.fromCombo(c));
    // 54 種前段搭配中，14 種已趕不上 08:24 班次。切換和備檔各有兩種選擇。
    assert.equal(schedules - before, (54 * 4 - 14) * 2 * 2);
  }
  console.log('等待與延期組合通過 ' + schedules + ' 局');
})();
