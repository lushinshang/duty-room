(function () {
  'use strict';
  const assert = require('node:assert/strict');
  const R = require('./rules.js');
  const S = require('./strategies.js');
  const Shell = require('../shared/shell.js');
  const keys = Array.from({ length: 8 }, (_, i) => 'K' + (i + 1));
  const all = R.COMBOS;
  assert.ok(all.length >= 12 && all.every(c => Number.isInteger(c.weight) && c.weight > 0));
  const total = all.reduce((n, c) => n + c.weight, 0);
  const path = s => R.observe(s).history.map(h => h.action);
  function run(s, strategy) {
    while (!s.ended) {
      const o = R.observe(s);
      const a = strategy(o);
      assert.ok(o.history.length < 14);
      assert.ok(R.legal(o).includes(a), path(s) + ' → ' + a);
      assert.equal(R.blocked(o, a), null);
      s = R.act(s, a);
    }
    assert.ok(path(s).length >= 8);
    const end = R.settle(s);
    assert.equal(end.outcome === 'success', end.flaws.length === 0);
    for (const f of end.flaws) {
      const action = path(s)[f.step];
      assert.ok(action && f.type);
      if (action === 'overhaul') {
        assert.equal(f.k,'TIME');
        assert.ok(['window','exploit'].includes(f.type));
      } else assert.ok(keys.includes(f.k));
      if (['window','exploit','extraSearch'].includes(f.type))
        assert.equal(f.k, { basic:'K8', walk:'K1', overhaul:'TIME' }[action]);
    }
    return { s, end };
  }
  const play = (c, p) => run(R.fromCombo(c), p);
  const pct = (n, count) => (100 * n / count).toFixed(2) + '%';
  function rate(label, make, max, check = () => {}) {
    let wins = 0, lost = 0;
    for (const c of all) {
      const r = play(c, make());
      check(r, c);
      if (r.end.outcome === 'success') wins += c.weight;
      if (r.end.outcome === 'lost') lost += c.weight;
    }
    console.log(label, '成功', pct(wins, total), '失守', pct(lost, total));
    assert.ok(100 * wins <= max * total, label);
  }
  const routes = new Set();
  rate('看證據，' + all.length + ' 種', S.player, 100, ({ s, end }) => {
    assert.equal(end.outcome, 'success');
    routes.add(path(s).join());
  });
  assert.ok(routes.size >= 12);
  for (const myth of keys) {
    let isolated = 0;
    rate('迷思 ' + myth, () => S.player({ myth }), 80, ({ end }) => {
      if (end.flaws.length) {
        assert.deepEqual([...new Set(end.flaws.map(f => f.k))], [myth]);
        isolated++;
      }
    });
    assert.ok(isolated);
    rate(myth + ' 只錯一次', () => S.learns(myth), 100, ({ s, end }, c) => {
      const right = path(play(c, S.player()).s);
      const diffs = path(s).flatMap((a, i) => a === right[i] ? [] : [i]);
      assert.equal(diffs.length, 1);
      assert.equal(end.outcome, 'costly');
      assert.deepEqual([...new Set(end.flaws.map(f => f.step))], diffs);
    });
  }
  for (const mode of ['全放行', '全拒絕', '全拖延', '防護全開', '背口訣']) {
    rate(mode, () => S.fixed(mode), 60);
  }
  // 連其餘控制都做對，只把三批的去向寫死。窮舉 27 種排法。
  let best = 0;
  for (let i = 0; i < 27; i++) {
    const script = [1, 3, 9].map(n => ['fast', 'pin', 'watch'][Math.floor(i / n) % 3]);
    const score = all.reduce((v, c) => v + (play(c, S.player({ script })).end.outcome === 'success' ? c.weight : 0), 0);
    best = Math.max(best, score);
  }
  console.log('固定三批最佳成功', pct(best, total));
  assert.ok(best * 100 <= total * 60);
  let wins = 0;
  const seeds = new Set();
  for (let i = 1; i <= 3000; i++) {
    const s = R.create(i);
    seeds.add(JSON.stringify(s.combo));
    assert.deepEqual(s, R.create(i));
    if (run(s, S.random(R.rng(9000 + i), R.legal)).end.outcome === 'success') wins++;
  }
  assert.equal(seeds.size, all.length);
  console.log('隨機 3000 局成功', pct(wins, 3000));
  assert.ok(wins <= 150);

  // 同一組公開工單，掩住未查的部署表和批次。即使盲放也不能從日誌或價格偷看。
  const view = s => {
    const o = R.observe(s);
    return [o, R.legal(o).map(a => [a, R.price(o, a)])];
  };
  const go = (c, actions) => actions.reduce(R.act, R.fromCombo(c));
  const base = all[0];
  const start = ['terms', 'fix:' + base.door, 'clean', 'allow:' + base.peer];
  const ready = [...start, 'map', 'stop:' + base.host, 'renew'];
  for (const c of all) {
    const twin = { ...c, host: base.host, order: base.order, breach: base.breach };
    for (let i = 0; i <= start.length; i++) {
      const a = start.slice(0, i);
      assert.deepEqual(view(go(c, a)), view(go(twin, a)));
    }
    const same = { ...twin, host: c.host };
    for (const tail of [[], ['fast'], ['watch', 'fast'], ['pin', 'watch', 'fast']]) {
      assert.deepEqual(view(go(c, ready.concat(tail))), view(go(same, ready.concat(tail))));
    }
  }
  const initial = R.create(42);
  const frozen = JSON.stringify(initial);
  assert.throws(() => R.settle(initial));
  assert.throws(() => R.act(initial, 'fast'));
  R.act(initial, 'terms');
  assert.equal(JSON.stringify(initial), frozen);
  for (const key of ['seed','combo','order','breach','flaws','host']) assert.ok(!(key in R.observe(initial)));
  console.log('未查證前的公開資料、價格與動作相同。');

  // 給捷徑額外優勢：其他工單全對，甚至可預知三份公告的順序。
  // 同一串公告只能挑一條路。依權重找最佳路線，含觀察也會攔下的批次。
  const buckets = new Map();
  for (const c of all) {
    const { end } = play(c, S.player());
    const key = [c.door, c.peer, c.host, ...end.lots.map(l => l.report.bulletin)].join();
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key).push(c);
  }
  let upper = 0;
  for (const cases of buckets.values()) {
    let top = 0;
    for (let i = 0; i < 27; i++) {
      const script = [1, 3, 9].map(n => ['fast','pin','watch'][Math.floor(i / n) % 3]);
      const score = cases.reduce((n, c) => n + (play(c, S.player({ script })).end.outcome === 'success' ? c.weight : 0), 0);
      top = Math.max(top, score);
    }
    upper += top;
  }
  console.log('只看公告（最佳上限）', pct(upper, total));
  assert.ok(upper * 100 <= total * 60);
  rate('只看公告，急件走快線', S.bulletinOnly, 60);

  const follow = (prefix, combo = base) => run(go(combo, prefix), S.player()).end;
  const delayed = ['basic', ...ready.slice(1,4), 'walk', ...ready.slice(5)];
  const double = follow(delayed);
  assert.equal(double.outcome, 'costly');
  assert.deepEqual([...new Set(double.flaws.map(f => f.step))], [0, 4]);
  assert.equal(double.flaws.filter(f => f.type === 'window').length, 1);
  assert.equal(double.flaws.find(f => f.type === 'window').step, 0);
  assert.equal(double.flaws.find(f => f.step === 4).k, 'K1');
  assert.equal(follow(delayed.concat('verify','pin','verify','fast')).outcome, 'lost');
  assert.equal(follow([...delayed.slice(0,5),'both','renew']).outcome, 'lost');
  for (const suffix of [['pin'],['watch'],['verify','pin'],['verify','watch']]) {
    const e = follow(delayed.concat(suffix));
    assert.equal(e.count, 2);
    assert.deepEqual(e.flaws.filter(f => f.lot === 0).map(f => f.step), [0]);
  }
  // 等通報的空檔能抵銷全面改設定的工時。晚到的貨也會消化積壓。
  assert.deepEqual([...new Set(follow(['basic','overhaul', ...ready.slice(2)]).flaws.map(f => f.k))], ['K8']);
  const reset = follow(['terms','overhaul', ...ready.slice(2)]);
  assert.equal(reset.count,1);
  assert.equal(reset.outcome,'costly');
  assert.deepEqual(reset.flaws.map(f => [f.k,f.type,f.step]), [['TIME','window',1],['TIME','exploit',1]]);
  for (const c of all) {
    const { s, end } = play(c,S.player({ myth:'K5' }));
    assert.equal(end.outcome,'costly');
    assert.deepEqual(end.flaws.map(f => [path(s)[f.step],f.k,f.type]), [['delegate','K5',c.door]]);
  }
  assert.equal(follow(['terms','overhaul', ...ready.slice(2)], { ...base, order:'XPN' }).flaws.length, 1);
  assert.equal(follow(ready).stoppedAt, 30);
  for (const breach of ['builder','mirror']) {
    const c = { ...base, breach };
    const results = script => play(c, S.player({ script })).end;
    const [p,x,n] = results(['fast','pin','watch']).lots;
    assert.equal(p.report.signed && x.report.signed, true);
    const onlyDiff = Object.keys(p.report).filter(k => p.report[k] !== x.report[k]);
    assert.deepEqual(onlyDiff, [breach === 'builder' ? 'sample' : 'builder']);
    assert.equal(n.report.bulletin, 'format');
    for (const a of ['pin','fast','watch']) {
      assert.equal(results(['fast',a,'watch']).outcome,
        a === 'pin' || (a === 'watch' && breach === 'mirror') ? 'success' : 'costly');
      assert.equal(results(['fast','pin',a]).outcome, a === 'watch' ? 'success' : 'costly');
    }
  }
  console.log('驗過延誤歸因、重疊工時、兩種植入與改版。');

  // 同一段已查證資料之後，未拆封的箱子不應影響日誌和下一步。
  for (const c of all) {
    const twin = { ...c, order: c.order[0]+c.order[2]+c.order[1] };
    for (const tail of [['verify'],['verify','pin'],['verify','watch','pin']]) {
      assert.deepEqual(view(go(c,ready.concat(tail))), view(go(twin,ready.concat(tail))));
    }
  }
  const C = require('./content.js');
  const read = name => require('node:fs').readFileSync(__dirname + '/' + name,'utf8');
  const window = { Levels: { 1:'保留' } };
  require('node:vm').runInNewContext(read('content.js'), { window });
  assert.equal(window.Levels[1], '保留');
  assert.equal(window.Levels[5].QUIZ.length, C.QUIZ.length);
  assert.deepEqual(Object.keys(C.KNOWLEDGE),keys);
  for (const k of keys) {
    const v = C.KNOWLEDGE[k];
    for (const p of ['title','why','myth','simplified','where','topic']) assert.ok(v[p]);
    assert.ok(v.source.name && v.study.name);
    assert.match(v.source.url,/^https:\/\/(www\.cisa\.gov|nvlpubs\.nist\.gov|aws\.amazon\.com|docs\.aws\.amazon\.com|docs\.github\.com|cheatsheetseries\.owasp\.org)\//);
    assert.match(v.study.url,/^https:\/\/ipas\.hiiii-lin\.workers\.dev\/notes#主題-\d+：.+$/);
    assert.ok(C.QUIZ.filter(q => q.k.includes(k)).length >= 2,k);
  }
  assert.deepEqual(Object.keys(C.ACTION).sort(), Object.values(R.groups).flat().sort());
  const available = R.observe(go(base,ready));
  assert.deepEqual(R.legal(available).sort(), ['fast','pin','verify','watch']);
  const checked = R.observe(go(base,ready.concat('verify')));
  assert.deepEqual(R.legal(checked).sort(), ['fast','pin','watch']);
  assert.match(C.reportLines({ ...checked.report, bulletin:'format' })[0][1],/停收.*撞號.*轉換/);
  const stopBoth = follow(ready.slice(0,5).concat('both'));
  assert.equal(stopBoth.stop,false);
  assert.match(C.stopText(stopBoth),/全停.*中斷/);
  assert.doesNotMatch(C.stopText(stopBoth),/正確/);
  const mirror = follow(ready,{ ...base, breach:'mirror' });
  assert.match(C.truth(mirror.lots[1],mirror), /釘選.*隔離觀察/);
  assert.match(C.ACTION.delegate,/證書涵蓋我方設定/);
  assert.match(C.KNOWLEDGE.K8.where,/GV.SC-05 源自 NIST CSF 2.0/);
  for (const m of require('./mutations.json')) {
    assert.equal(read('rules.js').split(m.find).length,2,m.k);
  }
  const attribution = {
    contract:'K8', cloud:'K5', build:'K6', network:'K7', search:'K1', stop:'K1', recover:'K4',
  };
  const types = new Set();
  // 每個單獨換掉的動作都要能說明，失誤不能跑到後續正常動作。
  for (const c of all) {
    const right = S.player();
    let s = R.fromCombo(c);
    while (!R.observe(s).ended) {
      const o = R.observe(s), next = right(o);
      for (const a of R.legal(o)) {
        if (R.group(a) !== R.group(next) || a === next || next === 'verify') continue;
        const { end } = run(R.act(s, a),right);
        assert.notEqual(end.outcome,'lost');
        for (const f of end.flaws) {
          assert.equal(f.step,o.history.length, a);
          const expected = a === 'overhaul' ? 'TIME' : R.group(a) === 'lot'
            ? (c.order[o.lot] === 'X' ? 'K3' : 'K2') : attribution[R.group(a)];
          assert.equal(f.k,expected,a);
          types.add(f.type);
          assert.ok(C.consequence(f,end) && !/undefined|null/.test(C.consequence(f,end)));
        }
      }
      s = R.act(s,next);
    }
  }
  for (const f of double.flaws) {
    types.add(f.type);
    assert.ok(C.consequence(f,double) && !/undefined|null/.test(C.consequence(f,double)));
  }
  console.log('逐步替換動作，驗過 ' + types.size + ' 種後果及其原因。');
  const specs = { evidence:['E',4], reverse:['R',4], multi:['M',5], figure:['V',3] };
  assert.deepEqual(C.QUIZ_TYPES.map(t => t.id),Object.keys(specs));
  assert.equal(new Set(C.QUIZ.map(q => q.id)).size,C.QUIZ.length);
  for (const [t,[,min]] of Object.entries(specs)) assert.ok(C.QUIZ.filter(q => q.type === t).length >= min);
  const lengths = new Set(), positions = new Set();
  let longest = 0, single = 0;
  for (const q of C.QUIZ) {
    assert.match(q.id,/^[A-Z]\d{1,2}$/);
    assert.equal(q.id[0],specs[q.type][0]);
    assert.ok(q.k.length && q.k.every(k => keys.includes(k)));
    assert.ok(q.text && q.explain && q.where && q.source.url && q.source.name);
    assert.equal(q.options.length,4);
    assert.equal(new Set(q.options).size,4);
    assert.ok(q.answer.every(i => Number.isInteger(i) && q.options[i]));
    assert.equal(q.answer.length,new Set(q.answer).size);
    if (q.type === 'evidence') assert.ok(q.evidence.split('\n').length >= 2);
    if (q.type === 'figure') assert.match(q.figure, /^<svg .*role="img".*aria-label=".{12,}"/);
    if (q.type === 'multi') {
      lengths.add(q.answer.length);
      assert.match(q.text,/（複選）$/);
    } else {
      assert.equal(q.answer.length,1);
      const i = q.answer[0];
      positions.add(i);
      single++;
      if (q.options.every((opt,j) => i === j || opt.length < q.options[i].length)) longest++;
    }
    for (let bits=0; bits<16; bits++) {
      const list = [3,2,1,0].filter(i => bits & (1<<i));
      assert.equal(Shell.grade(q,list),q.answer.reduce((v,i) => v | (1<<i),0) === bits);
    }
  }
  assert.deepEqual(lengths,new Set([2,3]));
  assert.equal(positions.size,4);
  assert.ok(3*longest <= single);
  let last = [];
  for (let i=0;i<100;i++) {
    const draw = Shell.pickQuiz(C,R.rng(i),last);
    assert.deepEqual(draw.map(q => q.type),Object.keys(specs));
    assert.ok(draw.every(q => !last.includes(q.id)));
    last = draw.map(q => q.id);
  }
  console.log(C.QUIZ.length + ' 題。單選正解唯一最長 ' + longest + '/' + single + '。');

  // 透過真實 ui.js 的 onclick 走完值班。只替換 DOM 和共用殼層的輸出端。
  let begin, buttons, html, result, saves = 0;
  const app = { querySelectorAll(sel) {
    assert.equal(sel,'[data-act]');
    return buttons;
  } };
  const live = {};
  const record = { rounds:[] };
  const browser = { Levels:{ 5:C }, Record:{ load:() => record, save:r => assert.equal(r,record) } };
  require('node:vm').runInNewContext(read('../shared/shell.js'), {
    window:browser, document:{ getElementById:id => id === 'app' ? app : live },
  });
  const storage = browser.Shell.create(5,{});
  const shell = { ...Shell, create(level, handlers) {
    assert.equal(level,5);
    begin = handlers.begin;
    return {
      showIntro(body) { assert.match(body,/id="go"/); },
      saveRound(seed, end) { saves++; return storage.saveRound(seed,end); },
      debrief(data) { result = data; },
    };
  }, show(body) {
    html = body;
    buttons = [...body.matchAll(/<button data-act="([^"]+)"/g)].map(m => ({ dataset:{ act:m[1] } }));
  } };
  require('node:vm').runInNewContext(read('ui.js'), {
    window:{ Levels:{ 5:C }, Rules:R, Shell:shell }, URLSearchParams, location:{ search:'' },
    document:{ getElementById:id => id === 'app' ? app : live },
  });
  const unique = new Map();
  for (let i=1;i<=3000;i++) unique.set(JSON.stringify(R.create(i).combo),i);
  const replaceChoices = changes => {
    const player = S.player();
    return o => { const a = player(o); return changes[R.group(a)] ?? a; };
  };
  for (const seed of unique.values()) for (const strategy of [S.player(),
    replaceChoices({ cloud:'overhaul' }), replaceChoices({ contract:'basic', cloud:'overhaul' }),
    replaceChoices({ contract:'notice', cloud:'overhaul' }), replaceChoices({ lot:'fast' }), S.player({ myth:'K5' }),S.fixed('防護全開'),S.random(R.rng(seed),R.legal)]) {
    let s = R.create(seed);
    result = null;
    const before = saves;
    begin(seed);
    while (!R.observe(s).ended) {
      const o = R.observe(s);
      assert.deepEqual(buttons.map(b => b.dataset.act).sort(), R.legal(o).sort());
      assert.doesNotMatch(html,/undefined|null/);
      assert.doesNotMatch(html,/批號|兩路急件|多個配送管道/);
      if (o.phase === 'search') assert.match(html,/受害版本是零錢模組 3.8/);
      if (o.phase === 'lot') assert.match(html,/到貨後，須在 10 分內完成部署/);
      if (o.report?.bulletin === 'format') {
        assert.match(html,/停收.*撞號/);
        assert.match(html,/快線.*不轉單號.*隔離觀察.*轉單號/);
      }
      const a = strategy(o);
      buttons.find(b => b.dataset.act === a).onclick();
      assert.ok(live.textContent.includes(C.ACTION[a]));
      s = R.act(s,a);
    }
    const end = R.settle(s);
    assert.equal(saves,before+1);
    assert.deepEqual([...record.rounds.at(-1).ks], [...new Set(end.flaws.map(f => f.k).filter(k => keys.includes(k)))]);
    assert.ok(result.ks.every(k => keys.includes(k)));
    const overlap = s.choices.contract === 'basic' && s.choices.cloud === 'overhaul';
    assert.equal(/等待通報的空檔抵銷了重設工時.*擠壓/.test(result.detailHtml),overlap);
    const decisions = [{ did:result.items[0], effect:result.items[1], why:result.items[2] }, ...result.others];
    for (const f of end.flaws) {
      const d = decisions.find(d => d.did.includes('第 ' + (f.step+1) + ' 步'));
      if (f.k === 'TIME') {
        assert.match(d.tag || d.did,/工時/);
        assert.match(d.why,/只需關掉出問題的那一項.*停機前的查案時間/);
      }
      if (f.type === 'poison') {
        assert.equal(d.effect.startsWith('這箱未查驗'),!end.lots[f.lot].checked);
        assert.match(d.why,/驗簽.*簽章/);
      }
    }
    assert.equal(result.rows.length,path(s).length);
    assert.equal(result.others.length,Math.max(0,end.count-1));
    assert.equal(result.title,{ success:'守住了',costly:'慘勝',lost:'失守' }[end.outcome]);
    assert.doesNotMatch(JSON.stringify(result),/undefined|null/);
    if (R.observe(s).choices.stop === 'both') {
      assert.match(result.detailHtml,/兩個服務全停/);
      assert.doesNotMatch(result.detailHtml,/已正確停機/);
    }
    if (end.breach === 'mirror') assert.match(result.detailHtml,/釘選可擋下，隔離觀察也會攔到/);
  }
  console.log('畫面、按鈕、存檔與檢討 ' + saves + ' 局。');
  console.log('第 5 關全部通過。');
})();
