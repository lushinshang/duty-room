'use strict';
// 執行：node test.js（任一門檻未達時以非零結束）
const assert = require('node:assert/strict');
const R = require('./rules.js');
const S = require('./strategies.js');

let failed = 0;
function check(name, fn) {
  try { const note = fn(); console.log('✓ ' + name + (note ? '：' + note : '')); }
  catch (e) { failed++; console.log('✗ ' + name + '：' + e.message.split('\n')[0]); }
}

function play(state, strategy) {
  for (let i = 0; i < 60 && !state.ended; i++) {
    const action = strategy(R.observe(state));
    if (!action || R.blocked(R.observe(state), action)) { state = R.act(state, 'concede'); break; }
    state = R.act(state, action);
  }
  assert.ok(state.ended, '超過 60 步仍未結束');
  return { state, end: R.settle(state) };
}

const TOTAL = R.COMBOS.reduce((n, c) => n + c.weight, 0);
assert.equal(TOTAL, 1000);
// 回傳千分比整數，避免浮點誤差
function rate(make, filter = () => true) {
  return R.COMBOS.filter(filter).reduce((n, c) => n + (play(R.fromCombo(c), make()).end.outcome === 'success' ? c.weight : 0), 0);
}
const pct = (n) => (n / TOTAL * 100).toFixed(1) + '%';
const atMost = (n, limit) => { assert.ok(n <= limit * 10, pct(n) + ' 超過 ' + limit + '%'); return pct(n) + '（門檻 ≤' + limit + '%）'; };
const MYTHS = ['K1', 'K2', 'K3', 'K4', 'K5', 'K6', 'K7', 'K8'];
const name = (c) => c.id + (c.controllable ? '可控' : '不可控') + c.dependent;

console.log('— 策略模擬（「成功」比例）');
check('依情境判斷：28 種組合都成功', () => {
  const runs = R.COMBOS.map((c) => ({ c, r: play(R.fromCombo(c), S.player()) }));
  const bad = runs.filter((x) => x.r.end.outcome !== 'success').map((x) => name(x.c));
  assert.deepEqual(bad, []);
  assert.equal(runs.length, 28);
  const t = runs.map((x) => x.r.state.recoveredAt);
  return Math.min(...t) + '–' + Math.max(...t) + ' 分鐘，最多 ' + Math.max(...runs.map((x) => R.LIMITS.budget - x.r.state.budget)) + ' 點';
});
for (const myth of MYTHS) check('迷思 ' + myth, () => atMost(rate(() => S.player({ myth })), 80));
check('網路可控時一律關機', () => atMost(rate(() => S.player({ myth: 'K1' }), (c) => c.controllable), 0));
for (const b of R.BACKUPS) check('固定選 ' + b + ' 小時備份', () => atMost(rate(() => S.player({ order: [b] })), 50));
check('只看 RPO 猜備份（最佳順序）', () => {
  const [a, b, c] = R.BACKUPS;
  const orders = [[a, b, c], [a, c, b], [b, a, c], [b, c, a], [c, a, b], [c, b, a]];
  const best = [12, 24].map((rpo) => Math.max(...orders.map((order) => rate(() => S.player({ order }), (x) => R.SCENARIOS[x.id].rpo === rpo))));
  return atMost(best[0] + best[1], 60);
});
check('隨機（1,000 個 seed）', () => {
  let wins = 0;
  for (let seed = 1; seed <= 1000; seed++) {
    if (play(R.create(seed), S.random(R.rng(seed + 1e6), R.legal)).end.outcome === 'success') wins++;
  }
  return atMost(wins, 5);
});
check('只重複單一動作', () => {
  let n = 0;
  for (const a of R.ACTIONS) n += rate(() => () => a);
  return atMost(n, 0);
});
check('任一迷思犯一次後改正：0 次失守', () => {
  let time = 0, cost = 0;
  for (const myth of MYTHS) for (const c of R.COMBOS) {
    const { state, end } = play(R.fromCombo(c), S.learns(myth));
    assert.notEqual(end.outcome, 'lost', myth + ' ' + name(c));
    time = Math.max(time, state.recoveredAt); cost = Math.max(cost, R.LIMITS.budget - state.budget);
  }
  return '最慢 ' + time + ' 分鐘、最多 ' + cost + ' 點';
});

console.log('— 規則');
const combo = (id, controllable = true, dependent = 0) => R.fromCombo({ id, controllable, dependent });
const run = (s, actions) => actions.reduce(R.act, s);

check('相同 seed 與動作得到相同結果', () => {
  for (let seed = 1; seed <= 200; seed++) {
    const go = () => play(R.create(seed), S.random(R.rng(seed), R.legal)).state;
    assert.deepEqual(go(), go());
  }
});
check('seed 能抽到全部 28 種組合', () => {
  const seen = new Set();
  for (let seed = 1; seed <= 3000; seed++) { const s = R.create(seed); seen.add(s.scenario + s.controllable + s.dependent); }
  assert.equal(seen.size, 28);
});
check('act 不改動傳入的狀態', () => {
  const s = combo('A'); const copy = JSON.stringify(s); R.act(s, 'isolate'); assert.equal(JSON.stringify(s), copy);
});
check('未查出前，公開資訊看不出差別', () => {
  const quiet = ['isolate', 'poweroff', 'memory', 'logs', 'report', 'eradicate', 'approve'];
  let n = 0;
  for (const group of ['ABG', 'CDEF']) for (const controllable of [true, false]) for (const dependent of [0, 1]) {
    for (let seed = 1; seed <= 30; seed++) {
      const rand = R.rng(seed);
      let states = [...group].map((id) => combo(id, controllable, dependent));
      for (let i = 0; i < 8; i++) {
        const views = states.map((s) => { const o = R.observe(s); return JSON.stringify([o, R.legal(o), R.ACTIONS.map((a) => R.price(o, a))]); });
        assert.equal(new Set(views).size, 1); n++;
        const options = R.legal(R.observe(states[0])).filter((a) => quiet.includes(a));
        if (!options.length || states[0].ended) break;
        const a = options[Math.floor(rand() * options.length)];
        states = states.map((s) => R.act(s, a));
      }
    }
  }
  return n + ' 次比對';
});
check('觀察值不含隱藏欄位', () => {
  const o = R.observe(R.create(7));
  for (const key of ['scenario', 'flaws', 'seed', 'best', 'bad']) assert.ok(!(key in o), key);
});
check('驗證備份不會透露是否含後門', () => {
  const [b, c] = ['A', 'B'].map((id) => R.observe(R.act(combo(id), 'verify:6')));
  assert.deepEqual(b, c);
});
check('再感染分得清原因', () => {
  const start = ['isolate', 'memory', 'analyze'];
  const ks = (s) => s.flaws.filter((f) => f.type === 'reinfected').map((f) => f.k);
  assert.deepEqual(ks(run(combo('A'), start.concat('restore:1:6'))), ['K4']);
  assert.deepEqual(ks(run(combo('A'), ['isolate', 'eradicate', 'restore:1:6'])), ['K2']);
  assert.deepEqual(ks(run(combo('B'), start.concat('eradicate', 'restore:1:6'))), ['K6']);
});
check('超過 10 分鐘才圍堵就會擴散', () => {
  assert.equal(R.act(combo('A'), 'isolate').spread, false);
  assert.equal(run(combo('A'), ['report', 'isolate']).spread, true);
});
check('根除後不能再擷取記憶體，再感染後也一樣', () => {
  const s = run(combo('A'), ['isolate', 'eradicate', 'restore:1:6']);
  assert.equal(R.blocked(R.observe(s), 'memory'), 'wiped');
});
check('危險選擇不會被擋下', () => {
  const o = R.observe(run(combo('E'), ['isolate', 'verify:6']));
  for (const a of ['restore:0:6', 'restore:1:6']) assert.equal(R.blocked(o, a), null);
});
check('恢復後補通報不影響 RTO', () => {
  const s = play(combo('A', false), S.player({ myth: 'K3' }));
  assert.deepEqual(s.end.flaws.map((f) => f.type), ['lateReport']);
});
check('期限剛好相等算準時', () => {
  const s = run(combo('A'), ['isolate', 'memory', 'analyze', 'eradicate', 'report']);
  assert.equal(s.reportedAt, 60);
  const { end } = play(s, S.player());
  assert.equal(end.outcome, 'success');
});
check('每個失誤都有動作與 K 編號或時間管理', () => {
  let n = 0; const seen = new Set();
  const verify = ({ state, end }) => {
    if (end.outcome !== 'success') assert.ok(end.flaws.length);
    for (const f of end.flaws) { n++; seen.add(f.type); assert.ok(state.history[f.step]); assert.match(f.k, /^(K[1-8]|TIME)$/); }
  };
  for (let seed = 1; seed <= 2000; seed++) verify(play(R.create(seed), S.random(R.rng(seed), R.legal)));
  for (const myth of MYTHS) for (const c of R.COMBOS) verify(play(R.fromCombo(c), S.player({ myth })));
  return n + ' 個失誤、' + seen.size + ' 種類型';
});
const causes = (end, type) => end.flaws.filter((f) => !type || f.type === type).map((f) => f.type + ':' + f.k);
check('歸因：記憶體只記第一次失去的原因', () => {
  const s = run(combo('A'), ['isolate', 'eradicate', 'poweroff', 'concede']);
  assert.deepEqual(causes(R.settle(s), 'memoryLost'), ['memoryLost:K2']);
});
check('歸因：未滿 60 分鐘就結束，不算沒通報', () => {
  assert.deepEqual(causes(R.settle(R.act(combo('A'), 'concede'))), ['conceded:TIME']);
});
check('歸因：早已注定逾時，不怪後來的失誤', () => {
  const s = run(combo('A'), ['isolate', 'memory', 'analyze', 'report', 'eradicate', 'verify:6', 'verify:18', 'verify:72', 'approve', 'restore:0:6', 'restore:1:6', 'restore:0:6', 'finish']);
  assert.deepEqual(causes(R.settle(s), 'overRto'), ['overRto:TIME']);
});
check('歸因：失誤造成的逾時，記在該失誤', () => {
  const s = run(combo('B', false), ['poweroff', 'report', 'logs', 'analyze', 'eradicate', 'restore:1:6', 'eradicate', 'approve', 'restore:1:18', 'restore:0:18', 'finish']);
  assert.deepEqual(causes(R.settle(s), 'overRto'), ['overRto:K6']);
});
check('歸因：作廢的還原不算多丟資料', () => {
  const s = run(combo('B'), ['isolate', 'report', 'memory', 'analyze', 'eradicate', 'restore:1:72', 'restore:0:6', 'eradicate', 'approve', 'restore:1:18', 'restore:0:18', 'finish']);
  assert.deepEqual(causes(R.settle(s)).filter((x) => /K8/.test(x)), []);
});
check('系統恢復後不能再交出指揮權', () => {
  const s = run(combo('A'), ['isolate', 'memory', 'analyze', 'report', 'eradicate', 'restore:1:6', 'restore:0:6']);
  assert.equal(R.blocked(R.observe(s), 'concede'), 'recovered');
});
check('自動結算前，確實已無法恢復', () => {
  // 對自動結束的局面，從前一步起用正確做法也救不回來
  let n = 0;
  for (let seed = 1; seed <= 2000; seed++) {
    const { state } = play(R.create(seed), S.random(R.rng(seed), R.legal));
    if (state.ended !== 'budget' && state.ended !== 'time') continue;
    if (state.recoveredAt !== null) continue;
    let s = Object.assign(JSON.parse(JSON.stringify(state)), { ended: null });
    for (let i = 0; i < 30 && s.recoveredAt === null; i++) {
      const a = S.player()(R.observe(s));
      if (R.blocked(R.observe(s), a)) break;
      s = Object.assign(R.act(s, a), { ended: null });
    }
    assert.ok(s.recoveredAt === null || s.recoveredAt > R.LIMITS.mtd, 'seed ' + seed); n++;
  }
  return n + ' 局';
});

console.log('— 內容與題庫');
const C = require('./content.js');
check('每個 K 都有觀念、迷思、簡化說明、出處與讀書會連結', () => {
  assert.deepEqual(Object.keys(C.KNOWLEDGE), MYTHS);
  for (const k of Object.values(C.KNOWLEDGE)) {
    for (const f of ['title', 'why', 'myth', 'simplified', 'where', 'topic']) assert.ok(k[f]);
    for (const link of [k.source, k.study]) { assert.match(link.url, /^https:/); assert.ok(!link.url.includes('115-2-l2')); }
  }
});
check('每種結果都有敘述', () => {
  for (let seed = 1; seed <= 1000; seed++) {
    let s = R.create(seed);
    const strategy = S.random(R.rng(seed), R.legal);
    while (!s.ended) {
      s = R.act(s, strategy(R.observe(s)));
      const text = C.narrate(s.history[s.history.length - 1], R.observe(s));
      assert.ok(text && !/undefined|null/.test(text), text);
    }
    const end = R.settle(s);
    for (const f of end.flaws) assert.ok(!/undefined|null/.test(String(C.consequence(f, end))), f.type + f.k);
  }
});
check('題庫：每種題型至少 2 題，正解索引有效', () => {
  for (const t of C.QUIZ_TYPES) assert.ok(C.QUIZ.filter((q) => q.type === t.id).length >= 2);
  for (const q of C.QUIZ) {
    assert.ok(q.answer.every((i) => q.options[i])); assert.ok(q.source.url && q.where && q.explain);
    assert.equal(q.type === 'multi', q.answer.length > 1); assert.equal(q.type === 'figure', Boolean(q.figure));
  }
  const single = C.QUIZ.filter((q) => q.answer.length === 1);
  const longest = single.filter((q) => q.options.every((x, i) => i === q.answer[0] || x.length < q.options[q.answer[0]].length)).length;
  return C.QUIZ.length + ' 題，單選正解最長 ' + longest + '/' + single.length;
});
check('抽題：三種題型各一，且不和上一局重複', () => {
  let last = [];
  for (let seed = 1; seed <= 500; seed++) {
    const picked = C.pickQuiz(R.rng(seed), last);
    assert.deepEqual(picked.map((q) => q.type), ['reverse', 'multi', 'figure']);
    const ids = picked.map((q) => q.id);
    assert.ok(!ids.some((id) => last.includes(id))); last = ids;
  }
});
check('複選少選、多選都不算對', () => {
  const q = C.QUIZ.find((x) => x.id === 'M1');
  assert.equal(C.grade(q, [1, 0]), true);
  for (const wrong of [[], [0], [0, 1, 2], [0, 2]]) assert.equal(C.grade(q, wrong), false);
});

console.log(failed ? '\n未通過 ' + failed + ' 項' : '\n全部通過');
process.exitCode = failed ? 1 : 0;
