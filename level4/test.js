// node level4/test.js
const { Worker, isMainThread, parentPort, workerData } = require('node:worker_threads');
// 只按驗收時玩家看得到的紀錄判定撤檔。
function gradeCancel(view) {
  const test = view.history[7];
  return test.action === 'retest' && JSON.parse(test.result).residual.length ? 'withdrawn' : 'cancel';
}

if (isMainThread) {
(function () {
  'use strict';
  const assert = require('node:assert/strict');
  const R = require('./rules.js');
  const S = require('./strategies.js');
  const C = require('./content.js');
  const cases = R.COMBOS;
  const keys = Array.from({ length: 8 }, (_, i) => 'K' + (i + 1));
  const total = cases.reduce((w, c) => w + c.weight, 0);
  assert.ok(cases.every(c => Number.isInteger(c.weight) && c.weight > 0));
  assert.equal(cases.length, 6 * 2 * 3 * 4 * 2);
  const run = (c, actions) => actions.reduce(R.act, R.fromCombo(c));
  function play(c, strategy) {
    let s = R.fromCombo(c);
    while (!R.observe(s).ended) {
      const o = R.observe(s);
      assert.ok(o.history.length < 14);
      const action = strategy(o);
      assert.ok(R.legal(o).includes(action), action + ' @' + o.history.length);
      assert.equal(R.blocked(o, action), null);
      s = R.act(s, action);
    }
    const history = R.observe(s).history;
    assert.ok(history.length >= 8);
    const end = R.settle(s);
    assert.equal(end.outcome === 'success', !end.flaws.length);
    assert.ok(['success','costly','lost'].includes(end.outcome));
    for (const f of end.flaws) {
      assert.ok(history[f.step] && Number.isInteger(f.step) && keys.includes(f.k) && f.type);
    }
    assert.equal(new Set(end.flaws.map(f => f.issue)).size, end.flaws.length);
    return { end, actions: history.map(h => h.action) };
  }
  function report(label, wins, n, limit) {
    console.log(label + '　' + wins + '/' + n + '　' + (100 * wins / n).toFixed(2) + '%');
    assert.ok(100 * wins <= n * limit, label);
  }
  function rate(label, make, limit) {
    let wins = 0;
    for (const c of cases) if (play(c, make()).end.outcome === 'success') wins += c.weight;
    report(label, wins, total, limit);
  }
  const paths = new Set(), profiles = new Map();
  for (const c of cases) {
    const { actions, end } = play(c, S.player());
    assert.equal(end.outcome, 'success', JSON.stringify({ c, actions, end }));
    assert.equal(actions[4], 'root:' + c.first);
    assert.equal(actions[5], 'root:' + c.second);
    assert.equal(actions[6], { bridge:'bridge', optional:'off', core:'keep' }[c.mode]);
    assert.equal(actions[8], c.mode === 'core' ? 'delay' : 'open');
    paths.add(actions.join('/'));
    const group = [c.first,c.second].sort().join('') + '-' + c.mode;
    profiles.set(group, (profiles.get(group) || 0) + 1);
  }
  assert.ok(paths.size >= 12);
  assert.equal(profiles.size, 18);
  assert.ok([...profiles.values()].every(x => x === 16));
  console.log('依證據判斷　' + cases.length + ' 局全勝 100%　' + paths.size + ' 條路徑');
  console.log('各組合全勝（每組 16 局）', [...profiles.keys()].join(' '));

  // 每項都要有只改一個動作、只引發該 K 後果的見證。刪除計分不能靠另一項補上。
  let recoveries = 0;
  for (const myth of keys) {
    rate(myth, () => S.player({ myth }), 80);
    let isolated = 0;
    for (const c of cases) {
      const good = play(c, S.player()).actions;
      const { actions, end } = play(c, S.learns(myth));
      assert.notEqual(end.outcome, 'lost', myth);
      const changes = actions.flatMap((a,i) => a === good[i] ? [] : [i]);
      if (changes.length === 1 && end.outcome === 'costly' && end.flaws.length === 1) {
        assert.equal(end.flaws[0].k, myth);
        assert.equal(end.flaws[0].step, changes[0]);
        isolated++;
      }
      if (changes.length) recoveries++;
    }
    assert.ok(isolated > 0, myth + ' 缺獨立代價');
    console.log('  單一步驟獨立歸因 ' + isolated + ' 局');
  }
  console.log('犯一次後改正　實際偏離 ' + recoveries + ' 局，失守 0');
  for (const plan of ['bridge','off','delay','strict','cancel','wait','mantra']) {
    rate('固定 ' + plan, () => S.player({ plan }), plan === 'cancel' ? 0 : 60);
  }
  // 即使其餘決定都依情境作對，只固定最後的元件措施和上線方式也過不了。
  for (const choice of ['bridge','off','keep','shield','strict']) {
    for (const release of ['open','delay','cancel']) {
      rate(choice + '/' + release, () => o => o.history.length === 6 ? choice :
        o.history.length === 8 ? release : S.player()(o), release === 'cancel' ? 0 : 60);
    }
  }
  let wins = 0;
  for (let i = 1; i <= 5000; i++) {
    const c = R.create(i).combo;
    if (play(c, S.random(R.rng(i + 50000), R.legal)).end.outcome === 'success') wins++;
  }
  report('隨機', wins, 5000, 5);

  const sampled = new Set();
  for (let i = 1; i <= 10000; i++) {
    const a = R.create(i);
    assert.deepEqual(a, R.create(i));
    sampled.add(JSON.stringify(a.combo));
  }
  assert.equal(sampled.size, cases.length);
  // 同一份夜班報告下，比對公開欄位、歷程、可用動作及費用。驗證前不能分辨真假和試售路徑。
  const seen = new Map();
  function compare(s, key) {
    const o = R.observe(s);
    for (const field of ['combo','seed','flaws','stale','first','second','truth']) assert.ok(!(field in o));
    const view = JSON.stringify([o, R.legal(o).map(a => [a, R.price(o,a)])]);
    if (seen.has(key)) assert.equal(view, seen.get(key));
    else seen.set(key, view);
  }
  for (const c of cases) {
    let s = R.fromCombo(c, 22);
    assert.throws(() => R.settle(s));
    const copy = JSON.stringify(s);
    const init = R.observe(s);
    init.history.push({});
    assert.equal(JSON.stringify(s), copy);
    for (const a of R.legal(R.observe(s))) {
      const next = R.act(s,a);
      const reports = a === 'verify' ? [c.first,c.second].filter(x => R.COVER[c.night].includes(x)) : [];
      compare(next, JSON.stringify([c.night,a,reports,c.night === 'sca' || a === 'scan:sca' ? c.mode : '']));
      assert.equal(JSON.stringify(s), copy);
    }
    for (let i = 0; i <= 7; i++) {
      const o = R.observe(s);
      compare(s, [i,c.night,o.mode,i >= 4 ? c.first + c.second : ''].join('/'));
      if (i < 7) s = R.act(s,S.player()(o));
    }
  }
  console.log('公開資訊、可重現性、動作與費用比對通過');

  // 審查回歸。步驟從零起算。以正確劇本為底，只替換列出的決定。
  function edit(c, changes) {
    const list = Object.assign(play(c, S.player()).actions, changes);
    return run(c, list);
  }
  const fixture = { first:'K1', second:'K2', night:'manual', stale:false, mode:'bridge' };
  function blame(changes, expected, c = fixture) {
    const state = edit(c, changes);
    const end = R.settle(state);
    if (end.ended === 'cancel')
      assert.equal(end.flaws.some(f => f.type === 'cancel'), gradeCancel(R.observe(state)) === 'cancel');
    const detail = JSON.stringify({changes,end});
    assert.deepEqual(end.flaws.map(f => f.k + '@' + f.step), expected, detail);
    const steps = new Set(expected.map(item => item.split('@')[1]));
    assert.equal(end.outcome, !steps.size ? 'success' : steps.size === 1 ? 'costly' : 'lost', detail);
    assert.equal(new Set(end.flaws.map(f => f.issue)).size, end.flaws.length, detail);
    return end;
  }
  for (const how of ['partial','filter']) {
    const s = edit(fixture, { 5:how + ':K1' });
    assert.equal(R.observe(s).work.K1, 'root');
    assert.ok(!JSON.parse(R.observe(s).history[7].result).residual.includes('K1'));
    blame({ 5:how + ':K1' }, ['K7@5']);
    const decoy = blame({4:how+':K3',5:'root:K3'}, ['K7@4','K7@5']);
    for (const f of decoy.flaws) assert.doesNotMatch(C.consequence(f,decoy),/回頭處理|完成根修|來不及改/);
  }
  const repaired = blame({4:'partial:K1',5:'root:K1'}, ['K1@4']);
  assert.equal(repaired.flaws[0].type,'partial');
  assert.deepEqual(repaired.flaws[0].effects,['trial','K2']);
  assert.match(C.consequence(repaired.flaws[0],repaired),/試售.*回頭處理取票.*來不及改查票/);
  const recovered = blame(['scan:sca','scan:source','scan:live','verify','filter:K1','root:K1','bridge','retest','open'], ['K5@4']);
  assert.deepEqual(recovered.flaws[0],{k:'K5',step:4,type:'variant',issue:'K1',effects:['K2']});
  assert.equal(recovered.outcome,'costly');
  assert.match(C.consequence(recovered.flaws[0],recovered),/先只過濾.*第四天回頭處理取票.*根修.*來不及改查票/);
  assert.doesNotMatch(C.consequence(recovered.flaws[0],recovered),/漏掉|變形/);
  blame({4:'filter:K1'}, ['K5@4']);
  blame({4:'root:K2',5:'defer'}, ['K7@4','K7@5']);
  blame({4:'root:K2',5:'root:K1'}, ['K7@4']);
  blame({4:'defer',5:'root:K1'}, ['K7@4']);
  blame({4:'root:K3',5:'root:K2'}, ['K7@4']);
  const early = blame({4:'partial:K2',5:'root:K1'}, ['K7@4','K2@4']);
  assert.match(C.consequence(early.flaws[0],early),/提早處理了/);
  const filtered = {4:'filter:K1',5:'partial:K1'};
  blame(filtered, ['K5@4','K7@5']);
  const kept = R.observe(edit(fixture,filtered));
  assert.equal(kept.work.K1,'filter');
  assert.match(C.narrate(kept.history[5]),/保留.*防火牆.*過濾/);
  const confirmed = ['scan:source','scan:live','wait','verify','defer','defer','keep','smoke','open'];
  const reports = R.observe(run(fixture,confirmed.slice(0,4))).findings;
  assert.equal(reports.K1,'confirmed');
  assert.equal(reports.K2,'confirmed');
  const skipped = blame(confirmed,['K6@2','K7@4','K7@5']);
  assert.deepEqual(skipped.flaws.map(f=>f.type),['missed','ignored','ignored']);
  blame({...confirmed,4:'root:K2',5:'root:K1'},['K6@2']);
  blame({...confirmed,4:'root:K2'},['K6@2','K7@5']);
  blame({...confirmed,5:'root:K1'},['K6@2','K7@4']);
  blame({3:'wait',4:'defer',5:'defer',6:'keep',7:'smoke',8:'open'},['K8@3']);
  assert.match(C.ACTION.off[1],/停用.*無須付.*重驗費/);
  assert.match(C.ACTION.delay[1],/換新元件並只複測元件/);
  const e2 = C.QUIZ.find(q => q.id === 'E2');
  for (const line of [e2.options[2],e2.explain,e2.evidence]) assert.match(line,/預存程序（Stored Procedure）/);
  for (const a of ['shield','strict']) assert.doesNotMatch(C.ACTION[a][1],/費|重驗/);
  assert.match(C.ACTION.strict[1],/封鎖.*標準票/);
  const ui = require('node:fs').readFileSync(__dirname + '/ui.js','utf8');
  assert.match(ui,/誤擋標準票.*缺少變形測試紀錄.*付費重驗/);
  assert.match(ui,/封版後複測仍有程式弱點時，撤檔算是止損，不另計失誤/);
  assert.equal(C.QUIZ.find(q => q.id === 'V2').options[0],'輸出時，本文與屬性分別編碼');
  assert.match(C.KNOWLEDGE.K5.simplified,/防火牆通常難以判斷誰有權看哪張票.*試售樣本.*簡化設定/);
  assert.match(C.QUIZ.find(q => q.id === 'M5').text,/若告警屬實就會改版/);
  for (const mode of ['core','bridge','optional']) {
    const c = { ...fixture, mode };
    const clean = blame({8:'cancel'},['K7@8'],c);
    assert.equal(clean.flaws[0].type,'cancel');
    assert.match(C.reason(clean.flaws[0],clean),{
      core:/明早.*更新檔.*一天改期費.*換版.*複測.*開賣/,
      bridge:/固定欄位.*監看.*標準票.*安全出票/,
      optional:/停用紀念票框.*仍能出標準票/,
    }[mode]);
    const smoke = blame({5:'partial:K2',7:'smoke',8:'cancel'},['K2@5','K7@8'],c);
    const why = C.reason(smoke.flaws[1],smoke);
    assert.match(why,/沒有複測證據.*放棄.*先複測再決定/);
    assert.doesNotMatch(why,/安全|開賣|標準票/);
    for (const a of ['keep','bridge','off','shield','strict']) {
      const charge = ['shield','strict'].includes(a) ? ['K5@6'] : [];
      if (mode === 'core') {
        const now = blame({6:a,8:'open'}, [...charge,'K7@8'], c);
        assert.equal(now.flaws.at(-1).type,'core');
        const delayed = blame({6:a,8:'delay'}, charge, c);
        if (charge.length) {
          assert.equal(delayed.flaws[0].type, a === 'shield' ? 'variant' : 'strict');
          assert.match(C.consequence(delayed.flaws[0],delayed),/付費重驗/);
        }
      }
      if (charge.length) blame({3:'wait',6:a,8:'cancel'}, ['K8@3','K5@6','K7@8'], c);
      for (const sale of ['open','delay']) {
        blame({0:'scan:manual',6:a,8:sale}, ['K6@0',...charge], c);
        blame({3:'wait',6:a,8:sale}, ['K8@3',...charge], c);
      }
    }
    for (const a of ['strict','shield']) blame({6:a,8:'delay'}, ['K5@6'], c);
    blame({7:'smoke'}, ['K8@7'], { ...c, stale:true });
  }
  const delayed = blame({6:'off',7:'smoke',8:'delay'}, ['K8@7'], {...fixture,mode:'core',stale:true});
  assert.match(C.consequence(delayed.flaws[0],delayed),/備援機仍是舊版售票程式，未同步/);
  blame({3:'wait',4:'root:K3',5:'root:K4'}, ['K8@3','K7@4','K7@5']);
  blame({2:'verify',3:'scan:live'}, ['K8@2']);
  blame({1:'wait',2:'scan:source',3:'scan:live'}, ['K8@1']);
  blame({1:'wait',2:'scan:live',5:'defer'}, ['K6@1']);
  blame({0:'wait',3:'wait',8:'delay'}, ['K6@0','K8@3']);
  // 檢測缺件與排程分開歸因。每條路徑也核對實際呈現的檢討與複測紀錄。
  for (const [method,k] of [['partial','K2'],['filter','K5']]) {
    const cancelled = blame({5:method+':K2',8:'cancel'},[k+'@5']);
    assert.deepEqual(cancelled.flaws[0].effects,['withdrawn']);
    assert.match(C.consequence(cancelled.flaws[0],cancelled),/複測證實弱點仍在，只能撤檔，本檔收入歸零/);
    assert.doesNotMatch(C.consequence(cancelled.flaws[0],cancelled),/開賣時|開賣後/);
    const smoke = blame({5:method+':K2',7:'smoke',8:'cancel'},[k+'@5','K7@8']);
    assert.deepEqual(smoke.flaws[0].effects,['wasted']);
    assert.equal(smoke.flaws[1].type,'cancel');
    assert.doesNotMatch(C.consequence(smoke.flaws[0],smoke),/開賣時|開賣後/);
  }
  const displaced = blame({4:'filter:K1',5:'root:K1',8:'cancel'},['K5@4']);
  assert.deepEqual(displaced.flaws[0].effects,['withdrawn']);
  const bothHidden = { ...fixture,first:'K2',second:'K4',night:'live' };
  const unscanned = ['scan:manual','scan:sca','wait','verify','defer','defer','bridge','retest','open'];
  const unseen = blame(unscanned,['K6@2'],bothHidden);
  assert.deepEqual(unseen.flaws[0].effects,['trial','K2','K4']);
  const stopped = blame({...unscanned,8:'cancel'},['K6@2'],bothHidden);
  assert.deepEqual(stopped.flaws[0].effects,['trial','withdrawn']);
  assert.doesNotMatch(C.consequence(unseen.flaws[0],unseen),/第四天回頭處理/);
  const discovery = C.narrate(R.observe(run(bothHidden,unscanned)).history[7]);
  assert.match(discovery,/複測發現查票.*複測發現海報/);
  assert.doesNotMatch(discovery,/仍能重現/);
  const wrongOrder = blame(['scan:source','scan:sca','wait','verify','root:K3','root:K1'],
    ['K6@2','K7@4'],{...fixture,second:'K3'});
  assert.deepEqual(wrongOrder.flaws.map(f=>f.effects),[[],['trial']]);
  const noInventory = blame({...confirmed,4:'root:K1',5:'root:K2',7:'retest'},['K6@2'],{...fixture,mode:'core'});
  assert.deepEqual(noInventory.flaws[0].effects,['exposed']);
  assert.match(C.consequence(noInventory.flaws[0],noInventory),/開賣後.*元件.*票檔/);
  const unverified = blame(['scan:manual','scan:source','scan:live','wait','root:K1','defer'],
    ['K8@3'],{...fixture,night:'sca'});
  assert.equal(unverified.outcome,'costly');
  assert.deepEqual(unverified.flaws[0].effects,['K2']);
  for (const [action,effect,words] of [
    ['keep','exposed',/開賣後.*元件/], ['off','blocked',/開賣後.*拿不到票/],
    ['shield','variant',/開賣後.*變形/], ['strict','blocked',/開賣後.*拿不到票/],
  ]) {
    for (const [step,k] of [[0,'K6@0'],[3,'K8@3']]) {
      const extra = ['shield','strict'].includes(action) ? ['K5@6'] : [];
      const end = blame({[step]:'wait',6:action,8:'open'},[k,...extra],{...fixture,mode:'core'});
      assert.deepEqual(end.flaws[0].effects,[effect]);
      assert.match(C.consequence(end.flaws[0],end),words);
      const late = blame({[step]:'wait',6:action,8:'delay'},[k,...extra],{...fixture,mode:'core'});
      assert.deepEqual(late.flaws[0].effects,[]);
    }
  }

  // 各列、欄依序為試售與開賣的 root、partial、filter，最後是未處理真弱點。
  // 用完整資料下的預期紀錄核對步驟與 K。A、B 分別代表本局的 first、second。
  const expectedCode = [
    ['K7@5','K7@5','K7@5','', 'B@5','K5@5','K7@5'],
    ['A@4','A@4 K7@5','A@4 K7@5','A@4','A@4 B@5','A@4 K5@5','A@4 K7@5'],
    ['K5@4','K5@4 K7@5','K5@4 K7@5','K5@4','K5@4 B@5','K5@4 K5@5','K5@4 K7@5'],
    ['K7@4','K7@4 A@5','K7@4 K5@5','K7@4 K7@5','K7@4 K7@5','K7@4 K7@5','K7@4 K7@5'],
    ['K7@4 B@4','K7@4 B@4 A@5','K7@4 B@4 K5@5','K7@4','K7@4 B@4 K7@5','K7@4 B@4 K7@5','K7@4 B@4 K7@5'],
    ['K7@4 K5@4','K7@4 K5@4 A@5','K7@4 K5@4 K5@5','K7@4','K7@4 K5@4 K7@5','K7@4 K5@4 K7@5','K7@4 K5@4 K7@5'],
    ['K7@4','K7@4 A@5','K7@4 K5@5','K7@4','K7@4 B@5','K7@4 K5@5','K7@4 K7@5'],
  ];
  let pairs = 0, comparisons = 0;
  for (const c of cases) {
    const list = play(c,S.player()).actions;
    const routes = [c.first,c.second];
    const choices = routes.flatMap(k => ['root:'+k,'partial:'+k,'filter:'+k]);
    const group = a => choices.includes(a) ? choices.indexOf(a) : 6;
    const labs = list.slice(0,4);
    // 再覆蓋未驗證、漏掉任一種檢測的情況，檢查併回缺件後仍能追溯後果。
    for (let omitted = -1; omitted < 4; omitted++) {
      const start = run(c,labs.map((a,i) => i === omitted ? 'wait' : a));
      const options = R.legal(R.observe(start));
      assert.equal(options.length,13);
      const scores = {};
      for (const a of options) {
        const next = R.act(start,a);
        assert.deepEqual(R.legal(R.observe(next)).sort(),options.slice().sort());
        scores[a] = {};
        for (const b of options) {
          const tested = list.slice(6,8).reduce(R.act,R.act(next,b));
          const end = R.settle(R.act(tested,list[8]));
          const detail = [c.first,c.second,c.mode,c.night,omitted,a,b].join('/');
          const unsafe = a !== 'root:'+c.first && a !== 'filter:'+c.first;
          const remaining = routes.filter(k => ![a,b].includes('root:'+k));
          assert.equal(end.trialSafe,!unsafe,detail);
          assert.deepEqual(end.residual,remaining,detail);
          // 延期只更新元件。撤檔沒有開賣損害，已根修的過濾也不會漏擋。
          const code = e => e.flaws.filter(f => f.step === 4 || f.step === 5);
          const corrected = f => f.type === 'variant' && !remaining.includes(f.issue);
          for (const sale of ['open','delay','cancel']) {
            const result = sale === end.ended ? end : R.settle(R.act(tested,sale));
            if (sale === 'cancel') {
              assert.deepEqual(code(result).map(f => f.k+'@'+f.step),
                code(end).map(f => f.k+'@'+f.step),detail);
              const cause = end.flaws.find(f => f.effects.includes(remaining[0]));
              assert.deepEqual(result.flaws.filter(f => f.effects.includes('withdrawn')).map(f => f.issue),
                remaining.length ? [cause.issue] : [],detail);
              for (const f of result.flaws) {
                assert.ok(f.effects.every(id => ['trial','wasted','withdrawn'].includes(id)),detail);
                assert.doesNotMatch(C.consequence(f,result),/開賣時|開賣後|來不及改/,detail);
              }
            } else assert.deepEqual(code(result),code(end),detail);
            for (const f of code(result).filter(corrected)) {
              assert.equal(a,'filter:'+f.issue,detail);
              assert.equal(b,'root:'+f.issue,detail);
              assert.deepEqual(f.effects,sale === 'cancel' ? ['withdrawn'] : remaining,detail);
              const line = C.consequence(f,result);
              if (sale === 'cancel') assert.match(line,/複測證實弱點仍在，只能撤檔，本檔收入歸零/,detail);
              else assert.ok(line.includes('回頭處理'+C.ROUTES[f.issue].name) && line.includes('來不及改'+C.ROUTES[remaining[0]].name),detail);
              assert.doesNotMatch(line,/變形|漏掉|沒有根修/,detail);
            }
          }
          const effects = unsafe ? ['trial',...remaining] : remaining;
          assert.deepEqual(end.flaws.flatMap(f => f.effects).filter(e => e !== 'wasted').sort(),effects.sort(),detail);
          for (const f of end.flaws) if (f.effects.includes('wasted')) {
            assert.deepEqual(f.effects,['wasted'],detail);
            assert.ok(f.step === 4 || f.step === 5,detail);
          }
          assert.equal(new Set(end.flaws.map(f => f.issue)).size,end.flaws.length,detail);
          assert.equal(new Set(end.flaws.map(f => f.k+'@'+f.step)).size,end.flaws.length,detail);
          for (const f of end.flaws) {
            if (f.effects.includes('trial')) assert.ok(f.step <= 4,detail);
            if (f.step >= 4) assert.ok(f.effects.length,detail);
            assert.ok(C.consequence(f,end).trim(),detail);
          }
          if (omitted === -1) {
            const expected = expectedCode[group(a)][group(b)].replaceAll('A',c.first).replaceAll('B',c.second);
            assert.equal(end.flaws.map(f => f.k+'@'+f.step).join(' '),expected,detail);
            const outcome = !expected ? 'success' : expected.includes('@4') && expected.includes('@5') ? 'lost' : 'costly';
            assert.equal(end.outcome,outcome,detail);
          }
          scores[a][b] = {success:0,costly:1,lost:2}[end.outcome];
          pairs++;
        }
      }
      function noWorse(before,after) {
        assert.ok(scores[after[0]][after[1]] <= scores[before[0]][before[1]],
          JSON.stringify({c,omitted,before,after}));
        comparisons++;
      }
      for (const k of routes) {
        const root = 'root:'+k;
        for (const other of options) {
          // 只換一個時段。先嘗試再根修，或從空班改為根修尚未修好的功能。
          if (other !== root) {
            noWorse(['defer',other],[root,other]);
            noWorse([other,'defer'],[other,root]);
          }
        }
        noWorse(['defer',root],['filter:'+k,root]);
        // 另測對已有線索的弱點先處理再根修。盲猜的錯誤修法仍須獨立計入。
        const finding = R.observe(start).findings[k];
        if (finding && finding !== 'alert') noWorse(['defer',root],['partial:'+k,root]);
        if (finding === 'alert') {
          // 未驗證時 defer 合理，錯修另計。比較同一個錯修之後有無補救。
          assert.equal(scores.defer[root],1);
          assert.equal(scores['partial:'+k][root],2);
        }
        noWorse(['partial:'+k,'defer'],['partial:'+k,root]);
      }
    }
  }
  assert.equal(pairs,cases.length*5*13*13);
  assert.ok(comparisons >= cases.length*5*2*(12*2+1));
  console.log('兩次改版逐項歸因 ' + pairs + ' 組，開賣、延期、撤檔共 ' + pairs*3 + ' 局，補救單調性 ' + comparisons + ' 次通過');
  blame({1:'wait',4:'partial:K2',5:'root:K2'}, ['K6@1','K2@4'], {...fixture,first:'K2',second:'K4'});
  const counts = new Set();
  for (const c of cases) {
    const o = R.observe(run(c,play(c,S.player()).actions.slice(0,4)));
    counts.add(Object.values(o.findings).filter(x => x !== 'false').length);
    assert.ok(!Object.values(o.findings).includes('alert'));
    assert.equal(o.mode, c.mode);
  }
  assert.ok(counts.size > 1);
  console.log('歸因回歸通過。程式真弱點數', [...counts]);
})();

(function () {
  'use strict';
  const assert = require('node:assert/strict');
  const R = require('./rules.js'), S = require('./strategies.js'), C = require('./content.js');
  const Shell = require('../shared/shell.js');
  const keys = Array.from({length:8},(_,i) => 'K'+(i+1));
  // 連夜班報告都不看。再測所有 12 種固定改版順序，避免手選一個弱策略。
  const fixed = (a,b,measure,release) =>
    ['scan:manual','scan:source','scan:live','verify','root:'+a,'root:'+b,measure,'retest',release];
  const denominator = R.COMBOS.reduce((sum,c) => sum+c.weight,0);
  function blind(list) {
    let wins = 0;
    for (const c of R.COMBOS) {
      const end = R.settle(list.reduce(R.act,R.fromCombo(c)));
      if (end.outcome === 'success') wins += c.weight;
    }
    assert.ok(wins*100 <= 60*denominator);
    return wins;
  }
  let best = 0;
  for (const a of keys.slice(0,4)) for (const b of keys.slice(0,4)) if (a !== b)
    best = Math.max(best,blind(fixed(a,b,'bridge','open')));
  console.log('完全固定口訣，12 種排程最佳值　' + best + '/' + denominator + '　' + (100*best/denominator).toFixed(2) + '%');
  for (const [label,list] of Object.entries({
    全開:fixed('K1','K2','strict','open'), 全拒:fixed('K3','K4','off','cancel'),
    全拖:['wait','wait','wait','wait','defer','defer','keep','smoke','delay'],
  })) {
    const n = blind(list);
    assert.equal(n,0);
    console.log(label + '　0/' + denominator + '　0.00%');
  }
  // 漏一類檢測，其他工作照常。直到複測之前，遺漏的資訊不能從費用或狀態洩漏。
  const views = new Map();
  let deviations=0;
  for (const c of R.COMBOS) {
    for (const tool of Object.keys(R.COVER).filter(t=>t!==c.night)) {
      const steps = Object.keys(R.COVER).filter(t=>t!==c.night && t!==tool).map(t=>'scan:'+t);
      steps.push('wait','verify','root:K1','root:K3','off');
      const s = steps.reduce(R.act,R.fromCombo(c));
      const o = R.observe(s);
      const key = JSON.stringify([tool,c.night,o.findings,o.mode]);
      const info = [o,R.ACTIONS.map(a=>[R.blocked(o,a),R.price(o,a)])];
      if (views.has(key)) assert.deepEqual(info,views.get(key));
      else views.set(key,info);
    }
    const player = S.player();
    let s = R.fromCombo(c);
    for (let i=0;i<9;i++) {
      const o = R.observe(s);
      assert.equal(o.left+o.history.filter(h => h.day===o.day).reduce((n,h)=>n+h.hours,0),4);
      for (const a of R.ACTIONS) assert.equal(R.legal(o).includes(a), R.blocked(o,a)===null);
      assert.equal(R.legal(o).filter(a=>R.price(o,a).hours>o.left).length,0);
      // 逐一換掉當前決定。往後只依當時能取得的證據繼續。
      for (const alternate of R.legal(o)) {
        if (alternate===player(o)) continue;
        deviations++;
        let retry=R.act(s,alternate);
        while (!R.observe(retry).ended) retry=R.act(retry,player(R.observe(retry)));
        const end=R.settle(retry);
        assert.notEqual(end.outcome,'lost',alternate);
        for (const f of end.flaws) assert.equal(f.step,i,JSON.stringify({c,i,alternate,f}));
      }
      s = R.act(s,player(o));
    }
    assert.deepEqual(R.legal(R.observe(s)),[]);
    assert.throws(()=>R.act(s,'open'));
  }
  assert.equal(deviations,14688);
  console.log('逐步替換所有其他動作　' + deviations + ' 次，失守 0，錯歸其他步驟 0');
  console.log('缺件資訊隔離、每日工時與時段驗證通過');
  const nonempty = x => assert.ok(typeof x === 'string' && x.trim() && !/undefined|null/.test(x),String(x));
  assert.deepEqual(Object.keys(C.KNOWLEDGE),keys);
  for (const a of R.ACTIONS) nonempty(C.actionName(a));
  const types = { evidence:['E',4], reverse:['R',4], multi:['M',5], figure:['V',3] };
  assert.deepEqual(C.QUIZ_TYPES.map(t=>t.id),Object.keys(types));
  for (const [type,[,n]] of Object.entries(types)) assert.ok(C.QUIZ.filter(q=>q.type===type).length>=n);
  assert.equal(new Set(C.QUIZ.map(q=>q.id)).size,C.QUIZ.length);
  function source(v) {
    nonempty(v.where); nonempty(v.source.name);
    assert.match(v.source.url,/^https:\/\/(cheatsheetseries|devguide|community)\.owasp\.org\//);
  }
  for (const k of keys) {
    const v = C.KNOWLEDGE[k];
    for (const key of ['title','why','myth','simplified','topic']) nonempty(v[key]);
    source(v);
    nonempty(v.study.name);
    assert.match(v.study.url,/^https:\/\/ipas\.hiiii-lin\.workers\.dev\/notes#主題-[568]：.+$/);
    assert.ok(C.QUIZ.filter(q=>q.k.includes(k)).length>=2,k);
  }
  const multi = new Set(), slots = new Set();
  let single = 0, longest = 0;
  for (const q of C.QUIZ) {
    assert.match(q.id,/^[ERMV]\d{1,2}$/);
    assert.equal(types[q.type][0],q.id[0]);
    assert.ok(q.k.length && q.k.every(k=>keys.includes(k)));
    nonempty(q.text); nonempty(q.explain); source(q);
    assert.equal(q.options.length,4);
    assert.equal(new Set(q.options).size,4);
    q.options.forEach(nonempty);
    assert.equal(new Set(q.answer).size,q.answer.length);
    assert.ok(q.answer.every(i=>Number.isInteger(i) && q.options[i]));
    if (q.type==='multi') {
      multi.add(q.answer.length);
      assert.match(q.text,/（複選）$/);
    } else {
      single++;
      assert.equal(q.answer.length,1);
      const a=q.answer[0];
      slots.add(a);
      if (q.options.every((x,i)=>i===a || x.length<q.options[a].length)) longest++;
    }
    if (q.type==='evidence') assert.ok(q.evidence.split('\n').length>=2);
    if (q.type==='figure') assert.match(q.figure,/<svg .*role="img" aria-label="[^"]{20,}"/);
    for (let mask=0;mask<16;mask++) {
      const picked = [0,1,2,3].filter(i=>mask & (1<<i));
      assert.equal(Shell.grade(q,picked),q.answer.reduce((n,i)=>n+(1<<i),0)===mask);
    }
  }
  assert.equal(slots.size,4);
  assert.deepEqual(multi,new Set([2,3]));
  assert.ok(longest*3<=single);
  console.log(C.QUIZ.length + ' 題，每個觀念至少兩題，單選正解唯一最長 ' + longest + '/' + single);
  const seen = new Set();
  for (let i=1;i<=2500;i++) {
    const pick=S.random(R.rng(i+17000),R.legal);
    let s=R.create(i);
    while (!R.observe(s).ended) {
      s=R.act(s,pick(R.observe(s)));
      nonempty(C.narrate(R.observe(s).history.at(-1)));
    }
    const end=R.settle(s);
    for (const f of end.flaws) {
      seen.add(f.type); nonempty(C.consequence(f,end)); nonempty(C.reason(f,end));
    }
  }
  console.log('隨機紀錄與檢討文案通過，涵蓋 ' + seen.size + ' 類後果');
})();
}

(function () {
  'use strict';
  const assert = require('node:assert/strict');
  const R = require('./rules.js'), C = require('./content.js');
  const source = require('node:fs').readFileSync(__dirname + '/rules.js','utf8');
  for (const m of require('./mutations.json')) assert.equal(source.split(m.find).length,2,m.k);

  // 判定器只接收畫面資料。按交件清單反查每份報告第一次出現的時段，
  // 其餘時段保留最後一次驗證（從未驗證就用最後一個空缺）。
  function gradeLab(view) {
    const actions = view.history.map(h => h.action);
    const slots = [0,1,2,3].filter(i => !view.scans.some(t =>
      t !== view.night && actions.indexOf('scan:' + t) === i));
    const check = actions.includes('verify') ? actions.lastIndexOf('verify') : slots.at(-1);
    const pending = Object.values(view.findings).includes('alert') ||
      (view.scans.includes('sca') && !view.mode);
    const fees = [];
    for (const i of slots) {
      if (i !== check) fees.push([i,'K6']);
      else if (pending) fees.push([i,'K8']);
    }
    assert.equal(fees.length,4 - view.scans.length + Number(pending));
    return fees;
  }

  // 獨立的判定表。先按當班的報告與改版紀錄列出各功能的資格，
  // 再列每種動作會有哪些代價。不以複測結果倒推當時的優先順序。
  function gradeMenu(view) {
    const slots = {};
    for (const k of Object.keys(view.scores)) {
      const status = view.findings[k];
      if (['false','isolated','unmatched'].includes(status)) slots[k] = 'exclude';
      else if (view.work[k]) {
        slots[k] = {
          root:'exclude', partial:'repair', filter:'repair',
        }[view.work[k]];
      } else if (status === 'public' && view.day === 3) slots[k] = 'later';
      else if (status && status !== 'alert') slots[k] = 'due';
      else slots[k] = 'unknown';
    }
    const busy = Object.values(slots).includes('due');
    const menu = { defer:busy ? ['K7'] : [] };
    for (const [k,slot] of Object.entries(slots)) {
      // 三欄依序是根修、錯修、過濾。後綴 ? 表示留到開賣才算修法失效。
      const miss = ['K7'];
      const order = busy ? ['K7'] : [];
      const choices = {
        due:[[],[k],['K5?']],
        later:[order,[...order,k+'?'],[...order,'K5?']],
        unknown:busy ? [miss,miss,miss] : [[],[k],['K5?']],
        repair:[[],miss,miss],
        exclude:[miss,miss,miss],
      };
      [menu['root:'+k],menu['partial:'+k],menu['filter:'+k]] = choices[slot];
    }
    return action => {
      const k = action.split(':')[1];
      const expected = menu[action];
      // 若另一個已驗證的弱點也要排修，隔天回頭根修就會用掉它的時段。
      const displaced = action === 'filter:'+k && view.day === 3 && !expected.includes('K7') &&
        Object.keys(slots).some(id => id !== k && ['due','later'].includes(slots[id]));
      return (report,last) => {
        // 只有盲改需要核對真偽。判斷是否補救直接看日誌。
        if (k && (!view.findings[k] || view.findings[k] === 'alert')) {
          if (!report.repaired.includes(k) && !report.residual.includes(k)) return ['K7'];
        }
        return expected.flatMap(cost => cost.endsWith('?')
          ? last === 'root:'+k && !displaced ? [] : [cost.slice(0,-1)] : [cost]);
      };
    };
  }

  function checkDates(line,history) {
    // 若新增其他帶日期的敘述，必須先補上其對應的日誌動作。
    for (const match of line.matchAll(/第\s*(\d+|[一二三四五六])\s*天([^。]*)/g)) {
      const day = Number(match[1]) || '〇一二三四五六'.indexOf(match[1]);
      const item = Object.entries(C.ROUTES).find(([,r]) => match[2].startsWith('回頭處理' + r.name));
      assert.ok(item,line);
      assert.ok(history.some(h => h.day === day && h.action === 'root:' + item[0]),line);
      assert.ok(history.some(h => h.day < day && (h.action === 'partial:' + item[0] || h.action === 'filter:' + item[0])),line);
      for (const [k,r] of Object.entries(C.ROUTES)) if (line.includes('來不及改' + r.name))
        assert.ok(!history.some(h => h.action.endsWith(':' + k)),line);
    }
  }

  let count = 0, monotonic = 0, retests = 0, compared = 0;
  const steps = end => new Set(end.flaws.map(f => f.step)).size;
  function checkCancel(tested,after,bad,reference) {
    retests++;
    const withdrawn = gradeCancel(after) === 'withdrawn';
    const cancel = R.settle(R.act(tested,'cancel'));
    const mistakes = steps(cancel);
    const fee = ['shield','strict'].includes(after.measure);
    const expected = bad + Number(fee) + Number(!withdrawn);
    if (mistakes !== expected || cancel.flaws.some(f => f.type === 'cancel') === withdrawn ||
        cancel.outcome !== (expected === 1 ? 'costly' : 'lost'))
      assert.fail(JSON.stringify({after,expected,cancel}));
    if (!withdrawn) return;
    const open = reference?.ended === 'open' ? reference : R.settle(R.act(tested,'open'));
    const losses = cancel.flaws.filter(f => f.effects.includes('withdrawn'));
    if (mistakes > steps(open) || losses.length !== 1 ||
        !open.flaws.some(f => f.step === losses[0].step && f.issue === losses[0].issue &&
          f.effects.includes(open.residual[0])))
      assert.fail(JSON.stringify({after,open,cancel}));
    compared++;
  }
  function checkPairs(start,view) {
    const fees = gradeLab(view);
    const day3 = gradeMenu(view);
    const [measure,sale] = { bridge:['bridge','open'], optional:['off','open'] }[view.mode] || ['keep','delay'];
    const actions = R.legal(view);
    const scores = {};
    let unpatched;
    for (const a of actions) {
      scores[a] = {};
      const scoreA = day3(a);
      const next = R.act(start,a);
      const fourth = R.observe(next);
      const day4 = gradeMenu(fourth);
      for (const b of R.legal(fourth)) {
        const scoreB = day4(b);
        const sealed = R.act(next,b);
        const tested = R.act(R.act(sealed,measure),'retest');
        const after = R.observe(tested);
        const report = JSON.parse(after.history[7].result);
        if (a === 'defer' && b === 'defer') unpatched = report.residual;
        const left = scoreA(report,b), right = scoreB(report,b);
        const end = R.settle(R.act(tested,sale));
        let i = 0;
        function match(step,k) {
          const actual = end.flaws[i++];
          if (!actual || step !== actual.step || k !== actual.k)
            assert.fail(JSON.stringify({after,fees,left,right,actual:end.flaws}));
        }
        for (const [step,k] of fees) match(step,k);
        for (const k of left) match(4,k);
        for (const k of right) match(5,k);
        if (i !== end.flaws.length) assert.fail(JSON.stringify({after,fees,left,right,actual:end.flaws}));
        const bad = fees.length + Number(!!left.length) + Number(!!right.length);
        assert.equal(end.outcome,bad === 0 ? 'success' : bad === 1 ? 'costly' : 'lost');
        // 共用前六步與獨立判定的改版成績，逐一走完所有元件措施。
        checkCancel(tested,after,bad,end);
        for (const other of R.legal(R.observe(sealed))) if (other !== measure) {
          const retry = R.act(R.act(sealed,other),'retest');
          checkCancel(retry,R.observe(retry),bad);
        }
        for (const f of end.flaws) {
          const line = C.consequence(f,end) + C.reason(f,end);
          if (line.includes('第')) checkDates(line,after.history);
        }
        scores[a][b] = {bad,entries:end.flaws.length};
        count++;
      }
    }
    // 對所有缺件順序比較。用有效根修取代空班，其他決定不動。
    function noWorse(before,after) {
      monotonic++;
      if (after.bad > before.bad || after.entries > before.entries)
        assert.fail(JSON.stringify({view,before,after}));
    }
    for (const k of unpatched) {
      const root = 'root:' + k;
      for (const other of actions) if (other !== root) {
        noWorse(scores.defer[other],scores[root][other]);
        noWorse(scores[other].defer,scores[other][root]);
      }
    }
  }
  // 檢測順序不同，常走到同一個改版起點（畫面資訊與缺件扣分都相同）。
  // 每種順序都核對缺件扣分；相同起點的兩次改版只窮舉一次。--full 則全部重跑。
  const full = process.argv.includes('--full');
  let starts = new Set(), orders = 0, classes = 0;
  function checkFees(start,view,fees) {
    let s = start;
    for (const a of ['defer','defer','keep','retest','open']) s = R.act(s,a);
    assert.deepEqual(R.settle(s).flaws.filter(f => f.step < 4).map(f => [f.step,f.k]),fees);
  }
  function walk(s) {
    const view = R.observe(s);
    if (view.stage === 'code') {
      const fees = gradeLab(view);
      const key = JSON.stringify([fees,view.scans.slice().sort(),Object.entries(view.findings).sort(),view.mode]);
      orders++;
      checkFees(s,view,fees);
      if (!full && starts.has(key)) return;
      starts.add(key);
      classes++;
      return checkPairs(s,view);
    }
    for (const action of R.legal(view)) walk(R.act(s,action));
  }
  const workers = 4;
  if (!isMainThread) {
    for (let i = workerData; i < R.COMBOS.length; i += workers) {
      starts = new Set();
      walk(R.fromCombo(R.COMBOS[i]));
      parentPort.postMessage({count,monotonic,retests,compared,orders,classes});
      count = monotonic = retests = compared = orders = classes = 0;
    }
    return;
  }
  let done = 0, exited = 0;
  for (let i = 0; i < workers; i++) {
    const worker = new Worker(__filename,{workerData:i,argv:full ? ['--full'] : []});
    worker.on('message', part => {
      count += part.count;
      monotonic += part.monotonic;
      retests += part.retests;
      compared += part.compared;
      orders += part.orders;
      classes += part.classes;
      if (++done % 48 === 0) console.log('窮舉情境 ' + done + '/' + R.COMBOS.length);
    });
    worker.on('exit', code => {
      assert.equal(code,0);
      if (++exited !== workers) return;
      assert.equal(done,R.COMBOS.length);
      assert.equal(orders,R.COMBOS.length * 6**4);
      if (full) assert.equal(classes,orders);
      assert.equal(count,classes * 13**2);
      assert.equal(monotonic,classes * 2 * 12 * 2);
      assert.equal(retests,count * 5);
      // 兩次改版只有兩種根修順序能消除全部程式弱點。
      assert.equal(compared,classes * (13**2 - 2) * 5);
      console.log('檢測順序 ' + orders + ' 種逐一核對缺件扣分，改版起點 ' + classes + ' 種' + (full ? '（完整窮舉）' : ''));
      console.log('逐步公開資訊、失誤步驟與筆數、檢討日期核對通過，共 ' + count + ' 組，單調性 ' + monotonic + ' 次');
      console.log('複測後 ' + retests + ' 組，仍有弱點的 ' + compared + ' 組撤檔失誤步數均不超過開賣');
    });
  }
})();
