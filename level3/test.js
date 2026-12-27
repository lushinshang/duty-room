// node level3/test.js
(function () {
  'use strict';
  const assert = require('node:assert/strict');
  const R = require('./rules.js');
  const S = require('./strategies.js');
  const combos = R.COMBOS;
  const ks = Array.from({ length: 8 }, (_, i) => 'K' + (i + 1));
  const weight = combos.reduce((n, c) => n + c.weight, 0);
  assert.ok(combos.length >= 12 && combos.every(c => Number.isInteger(c.weight) && c.weight > 0));
  const view = R.observe;
  const run = (s, seq) => seq.reduce(R.act, s);
  function play(s, choose) {
    while (!view(s).ended) {
      const o = view(s);
      assert.ok(o.history.length < 14);
      const a = choose(o);
      assert.ok(R.legal(o).includes(a), a);
      assert.equal(R.blocked(o, a), null);
      s = R.act(s, a);
    }
    const end = R.settle(s), log = view(s).history;
    assert.ok(log.length >= 8 && log.length <= 14);
    assert.equal(log.filter(h => h.action.startsWith('send:')).length, 2);
    assert.ok(['success', 'costly', 'lost'].includes(end.outcome));
    assert.equal(end.outcome === 'success', end.flaws.length === 0);
    for (const f of end.flaws) assert.ok(ks.includes(f.k) && log[f.step] && f.type && f.effect && f.loss > 0);
    assert.equal(end.loss, end.base + end.flaws.reduce((n, f) => n + f.loss, 0));
    return { end, log };
  }
  const report = (label, wins, total, max) => {
    console.log(label, (wins / total * 100).toFixed(2) + '%', '(' + wins + '/' + total + ')');
    assert.ok(wins * 100 <= total * max, label);
  };
  function rate(label, make, max, check = () => {}) {
    let wins = 0;
    for (const c of combos) {
      const result = play(R.fromCombo(c), make());
      check(result, c);
      if (result.end.outcome === 'success') wins += c.weight;
    }
    report(label, wins, weight, max);
    return wins;
  }
  console.log('成功率（情境依權重）');
  const paths = new Set();
  assert.equal(rate('依證據決定', S.player, 100, ({ end, log }) => {
    assert.equal(end.outcome, 'success');
    assert.ok(end.approved);
    paths.add(log.map(h => h.action).join('/'));
  }), weight);
  assert.ok(paths.size >= 12);
  console.log(combos.length, '種情境，', paths.size, '種正解路徑');
  let recoveries = 0;
  for (const myth of ks) {
    rate(myth + ' 迷思', () => S.player({ myth }), 80, ({ end }) => {
      assert.ok(end.flaws.every(f => f.k === myth), myth + ' 連帶誤判');
    });
    for (const c of combos) {
      const { end } = play(R.fromCombo(c), S.learns(myth));
      assert.notEqual(end.outcome, 'lost', myth);
      if (end.flaws.length) recoveries++;
    }
  }
  assert.ok(recoveries >= weight * 8 / 5);
  console.log('一次失誤後改正，失守 0 /', recoveries, '（只計有失誤的局）');
  for (const label of ['固定甲案', '固定乙案', '每個觀念都套口訣', '防護全開', '全部拒絕', '全部拖延']) {
    rate(label, () => S.fixed(label), 60);
  }
  let wins = 0, losses = 0;
  const seen = new Set();
  for (let i = 1; i <= 2000; i++) {
    const s = R.create(i);
    assert.deepEqual(s, R.create(i));
    seen.add(JSON.stringify(s.combo));
    const { end } = play(s, S.random(R.rng(i + 100000), R.legal));
    if (end.outcome === 'success') wins++;
    if (end.outcome === 'lost') losses++;
  }
  assert.equal(seen.size, combos.length);
  assert.ok(losses > 0);
  report('隨機', wins, 2000, 5);

  // 以已揭露的資料分組。連動作清單、價格、紀錄都必須相同。
  function compare(seq, group) {
    const known = new Map();
    for (const c of combos) {
      const s = R.fromCombo(c, combos.indexOf(c) + 1), old = JSON.stringify(s);
      const o = view(run(s, seq));
      assert.equal(JSON.stringify(s), old);
      for (const key of ['combo', 'seed', 'flaws', 'scenario']) assert.ok(!(key in o));
      const key = group(c);
      const data = JSON.stringify([o, R.legal(o), R.legal(o).map(a => R.price(o, a))]);
      if (known.has(key)) assert.ok(known.get(key) === data, '資料外洩 ' + seq);
      known.set(key, data);
    }
    assert.ok(known.size < combos.length);
  }
  const audits = ['audit:AB', 'audit:CD', 'audit:EF'];
  compare([], () => 0);
  for (const a of audits) {
    compare([a], c => c[a.slice(-2)]);
    for (const b of audits.filter(v => a !== v)) {
      compare([a, b], c => [c[a.slice(-2)], c[b.slice(-2)]].join());
    }
  }
  compare(['rush', 'fund:A'], () => 0);
  compare([...audits, 'fund:A'], c => [c.AB, c.CD, c.EF].join());
  compare(['rush'], () => 0);
  compare(['rush', 'fund:late'], () => 0);
  const firstCase = [...audits, 'fund:B', 'control:none'];
  compare(firstCase, c => [c.AB, c.CD, c.EF, c.first].join());
  const third = [...firstCase, 'send:5:0', 'policy:log'];
  compare(third, c => [c.AB, c.CD, c.EF, c.first, c.proof].join());
  compare([...third, 'ai:limit'], c => [c.AB, c.CD, c.EF, c.first, c.proof, c.second].join());
  console.log('通過初始、部分評估與跳過評估的資訊隔離測試');
  // 以獨立預期值驗證每一種程序組合。逐步替換正解，保留其他決定。
  const reached = new Set();
  for (const c of combos) {
    let s = R.fromCombo(c);
    const right = S.player();
    while (!view(s).ended) {
      const o = view(s), i = o.history.length, best = right(o);
      const event = o.phase === 'dispatch';
      const need = o.q === 2 ? [4, 5, 7][c.first] : c.second ? 7 : 2;
      if (event) assert.equal(best, 'send:' + need + ':0');
      for (const a of R.legal(o)) {
        if (a === best || a.startsWith('audit:')) continue;
        // 所有互斥選項都測。每種事件各測一次完整的發送矩陣。
        if (event && reached.has(o.q + '/' + need)) continue;
        const { end } = play(R.act(s, a), right);
        assert.equal(end.outcome, 'costly', a);
        assert.ok(end.flaws.every(f => f.step === i), '多扣或歸因錯誤 ' + a);
        if (event) {
          const [, mask, wait] = a.split(':').map(Number);
          const expected = [1, 2, 4].filter(bit => (need ^ mask) & bit ||
            (bit & mask & need) && wait > ({ 1: 72, 2: 21, 4: 0 })[bit]);
          assert.deepEqual(end.flaws.map(f => f.bit), expected);
        }
      }
      if (event) reached.add(o.q + '/' + need);
      s = R.act(s, best);
    }
  }
  assert.equal(reached.size, 5);
  const jam = run(R.fromCombo(combos.find(c => c.CD)), [...audits, 'fund:both']);
  assert.equal(R.blocked(view(jam), 'control:basic'), 'budget');
  assert.deepEqual(play(jam, S.player()).end.flaws.map(f => [f.k, f.step]), [['K1', 3]]);
  console.log('逐項替換決策、跨季歸因、三條程序與期限通過');

  // 固定同一串動作，只換保單或事件。未獲理賠與漏報不能互相取代。
  const c0 = combos[0];
  const prefix = [...audits, 'fund:A', 'control:none', 'send:4:0'];
  const withPolicy = a => run(R.fromCombo(c0), [...prefix, a, 'ai:limit']);
  const rejected = withPolicy('policy:drill');
  const both = play(R.act(rejected, 'send:0:0'), S.player()).end;
  assert.deepEqual(both.flaws.map(f => [f.k, f.type, f.step, f.loss]),
    [['K3', 'denied', 6, 320], ['K6', 'omitted', 8, 16]]);
  assert.equal(both.loss, 420);
  const delegated = play(withPolicy('policy:delegate'), S.player()).end;
  assert.deepEqual(delegated.flaws.map(f => [f.k, f.type, f.step, f.loss]), [['K3', 'liability', 6, 36]]);
  assert.deepEqual(view(rejected).current.D, [400, 500, 0.01, 0.02]);
  assert.deepEqual(view(withPolicy('policy:log')).current.D, [80, 100, 0.01, 0.02]);
  assert.deepEqual(view(withPolicy('policy:log')).current.A, [32, 40, 0.5, 0.75]);
  const reviewed = R.act(withPolicy('policy:log'), 'send:2:0');
  assert.equal(play(reviewed, S.player()).end.actual.C[3], 2);
  assert.deepEqual(play(R.act(reviewed, 'review:F'), S.player()).end.flaws.map(f => f.k), ['K8']);
  const conditional = ['rush', 'fund:late', 'control:late'];
  for (const c of combos) {
    const s = run(R.fromCombo(c), conditional);
    const o = view(s);
    assert.equal(o.budget, c.CD ? 0 : 12);
    assert.deepEqual(o.current[c.AB ? 'B' : 'A'], [32, 40, 0.5, 0.75]);
    assert.equal(o.current.C[3], c.CD ? 1.2 : 1);
    assert.deepEqual(play(s, S.player()).end.flaws.map(f => [f.k, f.step]), [['K1', 0]]);
  }
  console.log('保險拒賠、履約、法定程序、地圖移動、條件採購退費通過');

  const C = require('./content.js');
  assert.deepEqual(Object.keys(C.KNOWLEDGE), ks);
  for (const k of ks) {
    const v = C.KNOWLEDGE[k];
    for (const field of ['title', 'why', 'myth', 'simplified', 'where', 'topic']) assert.ok(v[field]);
    assert.ok(v.source.name && v.study.name && v.source.url.startsWith('https://'));
    assert.match(v.study.url, /^https:\/\/cissp-practice\.hiiii-lin\.workers\.dev\/d1#1\.\d+\.\d+$/);
    assert.ok(C.QUIZ.filter(q => q.k.includes(k)).length >= 2);
  }
  const bank = C.QUIZ;
  assert.equal(new Set(bank.map(q => q.id)).size, bank.length);
  const minimum = { evidence: 4, reverse: 4, multi: 5, figure: 3 };
  assert.deepEqual(C.QUIZ_TYPES.map(t => t.id), Object.keys(minimum));
  for (const t in minimum) assert.ok(bank.filter(q => q.type === t).length >= minimum[t]);
  for (const q of bank) {
    assert.match(q.id, /^[ERMV]\d{1,2}$/);
    assert.equal(q.type, ({ E: 'evidence', R: 'reverse', M: 'multi', V: 'figure' })[q.id[0]]);
    assert.ok(q.k.length && q.k.every(k => ks.includes(k)) && q.explain && q.text && q.source.url && q.where);
    assert.equal(q.options.length, 4);
    assert.equal(new Set(q.options).size, 4);
    assert.equal(q.answer.length, new Set(q.answer).size);
    assert.ok(q.answer.every(i => Number.isInteger(i) && q.options[i]));
    if (q.type === 'multi') assert.match(q.text, /（複選）$/);
    else assert.equal(q.answer.length, 1);
    if (q.type === 'figure') assert.match(q.figure, /<svg .*role="img" aria-label=".{12,}"/);
    if (q.type === 'evidence') assert.ok(q.evidence.split('\n').length > 1);
  }
  assert.deepEqual(new Set(bank.filter(q => q.type === 'multi').map(q => q.answer.length)), new Set([2, 3]));
  const single = bank.filter(q => q.answer.length === 1);
  assert.equal(new Set(single.map(q => q.answer[0])).size, 4);
  const longest = single.filter(q => q.options.every((x, i) => i === q.answer[0] || x.length < q.options[q.answer[0]].length));
  assert.ok(longest.length * 3 <= single.length);
  console.log(bank.length, '題，單選正解唯一最長', longest.length + '/' + single.length);
})();
