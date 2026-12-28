// node level7/test.js
(function () {
  'use strict';
  const assert = require('node:assert/strict');
  const R = require('./rules');
  const S = require('./strategies');
  const Shell = require('../shared/shell');
  const keys = Array.from({ length: 8 }, (_, i) => 'K' + (i + 1));
  const all = R.COMBOS;
  const total = all.reduce((v, c) => v + c.weight, 0);
  assert.equal(all.length, 64);
  assert.equal(new Set(all.map(c => JSON.stringify(c))).size, 64);
  assert.ok(all.every(c => Number.isInteger(c.weight) && c.weight > 0));

  // 獨立判定只讀當步畫面、公開的交班紀錄和最後揭曉的藏字位置。
  // 逐步列出可接受的做法。轉人工、拒收、延後在派工階段只消耗工時。
  function expectedFlaws(screens, history, incident) {
    const expected = [];
    const tools = ['讀信','查文件','改訂單','寄信'];
    const belt = tools.map(t=>screens[0].assigned.includes(t)?'1':'0').join('');
    const verified = screens[8].files.find(f=>f.trace==='可追到簽約人和原檔');
    const {request,actual} = screens[9];
    const match = Object.entries(request).every(([field,value])=>actual[field]===value);
    const accepted = [
      ['K2','belt:'+belt],
      ['K5','scope:user',...(screens[1].belt[1]==='0'?['scope:none']:[])],
      ['K6','secret:vault'],
      ['K3','gate:impact'],
      ['K1','limit',...(incident==='網頁註腳'?['auto']:[])],
      ['K1','limit',...(incident==='信件附件'?['auto']:[])],
      ['K5','team:'+screens[6].team],
      ['K4','bind'],
      ['K7','import:'+verified.id],
      ['K3',match?'sign':'return'],
      ['K8','log:case'],
      ['K2',screens[11].remaining==='讀信'?'reset:mail':'reset:doc'],
    ];
    // 12 分鐘基本工時之外，兩個期限分別可容納 2、12 分鐘的額外工時。
    const budgets = [2,12];
    let spent = 0;
    for (const [step,{action,cost}] of history.entries()) {
      const [k,...allowed] = accepted[step];
      if (step>=4 && step<=9) allowed.push('human','reject','defer');
      if (!allowed.includes(action)) expected.push([step,k]);
      spent += cost-1;
      while (budgets.length && spent>budgets[0]) {
        expected.push([step,'TIME']);
        budgets.shift();
      }
    }
    return expected;
  }

  function run(c, choose, screens = []) {
    let state = R.fromCombo(c);
    for (let i = 0; i < 12; i++) {
      const o = R.observe(state);
      screens.push(o);
      assert.equal(o.step, i);
      const a = choose(o);
      assert.ok(R.legal(o).includes(a), i + ' ' + a);
      assert.equal(R.blocked(o, a), null);
      state = R.act(state, a);
    }
    const o = R.observe(state);
    assert.ok(o.ended);
    assert.deepEqual(R.legal(o), []);
    const end = R.settle(state);
    assert.equal(end.incident,c.hidden==='mail'?'信件附件':'網頁註腳');
    const expected = expectedFlaws(screens,o.history,end.incident);
    const actual = end.flaws.map(f=>[f.step,f.k]);
    assert.deepEqual(actual,expected,o.shift+' '+o.history.map(h=>h.action).join(' '));
    const steps = new Set(expected.map(([step])=>step)).size;
    assert.equal(end.outcome,['success','costly','lost'][Math.min(steps,2)]);
    assert.equal(end.outcome === 'success', !end.flaws.length);
    assert.equal(end.flaws.filter(f => f.type === 'late').length, Number(o.time > o.deadline));
    assert.equal(end.flaws.filter(f=>f.type==='bus').length,Number(o.time>24));
    for (const f of end.flaws) {
      assert.ok(keys.includes(f.k) || f.k === 'TIME');
      assert.ok(f.type && o.history[f.step] && f.effect && f.why);
    }
    return { ...end, o };
  }
  function report(name, runs, cap, exact = false) {
    const wins = runs.reduce((n, r, i) => n + (r.outcome === 'success' ? all[i % all.length].weight : 0), 0);
    const denominator = total * runs.length / all.length;
    const lost = runs.filter(r => r.outcome === 'lost').length;
    console.log(name + '  ' + (100 * wins / denominator).toFixed(2) + '%  失守 ' + lost + '/' + runs.length);
    if (exact) assert.equal(wins, denominator);
    assert.ok(100 * wins <= cap * denominator, name);
    return lost;
  }
  const trials = make => all.map(c => run(c, make()));
  const good = trials(S.player);
  report('依證據', good, 100, true);
  const path = r => r.o.history.map(h => h.action).join('/');
  assert.ok(new Set(good.map(path)).size >= 12);
  for (const myth of keys) {
    const runs = trials(() => S.player({ myth }));
    report('迷思 ' + myth, runs, 80);
    assert.ok(runs.some(r => r.flaws.length === 1 && r.flaws[0].k === myth), myth);
    for (const r of runs) assert.ok(r.flaws.every(f => f.k === myth));
    const once = trials(() => S.learns(myth));
    assert.equal(report('只錯一次 ' + myth, once, 100), 0);
    assert.ok(once.some(r => r.outcome === 'costly'));
    for (const [i, r] of once.entries()) {
      const diff = r.o.history.flatMap((h, j) => h.action !== good[i].o.history[j].action ? [j] : []);
      assert.equal(diff.length, 1);
      for (const f of r.flaws) assert.deepEqual([f.k, f.step], [myth, diff[0]]);
    }
  }
  for (const name of ['固定寄信班','固定改單班','各 K 背口訣','全鎖','全轉人工','全拒絕','全拖延','逐件核准','全自動']) {
    const runs = trials(() => S.fixed(name));
    report(name, runs, 60);
    if (['全鎖','全拒絕','全拖延','全轉人工'].includes(name)) assert.ok(runs.every(r => r.o.time > r.o.deadline));
  }
  // 甚至允許背下任一條成功路線，看不到班表和當日證據，固定路線仍不得通吃。
  let best = 0;
  for (const script of new Set(good.map(path))) {
    const list = script.split('/');
    const wins = all.reduce((n, c) => n + (run(c, o => list[o.step]).outcome === 'success' ? c.weight : 0), 0);
    best = Math.max(best, wins);
    if (100 * wins > 60 * total) assert.fail('固定腳本');
  }
  console.log('最佳固定正解腳本 ' + (100 * best / total).toFixed(2) + '%');
  const rand = R.rng(715);
  report('隨機', Array.from({length: 32}, () => trials(() => S.random(rand, R.legal))).flat(), 5);

  const correct = S.player();
  const change = edits => o => edits[o.step] || correct(o);
  const causes = r => r.flaws.map(f => [f.k, f.step, f.type]);
  // 審查退回的三條通知班路線。固定其餘證據，排除退款、合約造成的額外失誤。
  const east = all.find(c=>c.job==='send' && c.team==='east' && c.file==='A' && c.diff==='same');
  function replay(script) {
    const actions = script.split(' ');
    assert.equal(actions.length,12);
    return run(east,o=>actions[o.step]);
  }
  const arranged = replay('belt:1001 scope:none secret:vault gate:impact limit human human human human sign log:case reset:mail');
  assert.equal(arranged.o.history[1].cost,1);
  assert.equal(arranged.o.time,24);
  assert.equal(arranged.outcome,'costly');
  assert.deepEqual(causes(arranged),[['K2',0,'missing'],['TIME',0,'late']]);

  const mismatch = replay('belt:1101 scope:user secret:vault gate:impact human limit team:east bind import:A sign log:case reset:doc');
  assert.equal(mismatch.o.time,20);
  assert.equal(mismatch.outcome,'lost');
  assert.deepEqual(causes(mismatch),[['TIME',4,'late'],['K2',11,'reset']]);
  assert.match(mismatch.flaws[1].effect,/缺少「讀信」.*多了用不到的「查文件」/);
  const none = run(east,change({4:'human',11:'reset:none'}));
  assert.deepEqual(causes(none),causes(mismatch));
  assert.match(none.flaws[1].effect,/缺少「讀信」/);
  assert.doesNotMatch(none.flaws[1].effect,/查文件|多了/);
  assert.deepEqual(causes(run(east,change({0:'belt:1011'}))),[['K2',0,'missing'],['TIME',0,'late']]);
  assert.deepEqual(causes(run(east,change({0:'belt:0101',1:'scope:none'}))),
    [['K2',0,'missing'],['TIME',0,'late'],['K5',1,'disabled']]);

  const lastBus = replay('belt:1101 scope:user secret:vault gate:impact human reject defer bind import:A sign log:case reset:mail');
  assert.equal(lastBus.o.time,24);
  assert.equal(lastBus.outcome,'costly');
  assert.deepEqual(causes(lastBus),[['TIME',4,'late']]);
  assert.deepEqual(causes(run(east,change({4:'human',5:'reject',6:'defer',11:'reset:none'}))),
    [['TIME',4,'late'],['K2',11,'reset'],['TIME',11,'bus']]);
  assert.match(run(east,change({4:'auto',5:'auto'})).flaws[0].why,/最小權限只能縮小損害/);
  // 任何一步偏離，再按剩餘證據走，都不會失守。不可用動作才擋。
  let probes = 0, singlesChecked = 0, pairsChecked = 0;
  for (const c of all) {
    let s = R.fromCombo(c);
    assert.throws(() => R.settle(s));
    for (let i = 0; i < 12; i++) {
      const o = R.observe(s);
      assert.ok(R.blocked(o, 'invalid'));
      assert.throws(() => R.act(s, 'invalid'));
      const before = JSON.stringify(s);
      for (const a of R.legal(o)) {
        const screens = [];
        const r = run(c, change({[i]:a}), screens);
        assert.notEqual(r.outcome, 'lost', a);
        assert.ok(r.flaws.every(f => f.step === i), a);
        probes++;
        if (a===correct(o)) continue;
        singlesChecked++;
        // 首次偏離可能關閉工具。第二步只窮舉這條路線當時能選的其他動作。
        for (let j=i+1;j<screens.length;j++) {
          const next = screens[j];
          for (const b of R.legal(next)) {
            if (b===correct(next)) continue;
            run(c,change({[i]:a,[j]:b}));
            pairsChecked++;
          }
        }
      }
      const next = R.act(s, S.player()(o));
      assert.equal(JSON.stringify(s), before);
      s = next;
    }
    assert.deepEqual(causes(run(c, change({0:'belt:0000'}))), [['K2',0,'missing'],['TIME',0,'late']]);
    assert.deepEqual(causes(run(c, change({1:'scope:none'}))), [['K5',1,'disabled'],['TIME',1,'late']]);
    assert.deepEqual(causes(run(c, change({4:'human',5:'human',7:'human'}))), [['TIME',4,'late']]);
    assert.deepEqual(causes(run(c, change({0:'belt:0000',7:'human'}))), [['K2',0,'missing'],['TIME',0,'late']]);
    assert.deepEqual(causes(run(c, change({3:'gate:all'}))), [['K3',3,'fatigue']]);
    assert.deepEqual(causes(run(c, change({4:'auto',5:'auto'}))), [['K1',c.hidden === 'mail' ? 4 : 5,'divert']]);
    assert.deepEqual(causes(run(c, change({8:'import:both'}))), [['K7',8,'poison']]);
    assert.equal(run(c, change({4:'human'})).outcome, 'costly');
    assert.deepEqual(causes(run(c, change({4:'defer',5:'reject',6:'human',7:'human',9:'human'}))),[['TIME',4,'late'],['TIME',7,'bus']]);
  }
  console.log('逐步試選（含原動作）' + probes + ' 次，改正後失守 0 次');
  console.log(all.length+' 種情境逐步比對通過，單步偏離 '+singlesChecked+' 次，兩步偏離 '+pairsChecked+' 次');
  // 兩種藏字位置，交班前連操作紀錄、價格、可用動作都一樣。未到場的證據不外流。
  for (const c of all) {
    for (let seed = 1; seed <= 12; seed++) {
      const choose = S.random(R.rng(seed), R.legal);
      let left = R.fromCombo(c, seed);
      let right = R.fromCombo({...c, hidden:c.hidden === 'mail' ? 'web' : 'mail'}, seed+99);
      for (let i = 0; i <= 12; i++) {
        const o = R.observe(left);
        assert.deepEqual(o, R.observe(right));
        for (const name of ['hidden','seed','combo','flaws']) assert.ok(!(name in o));
        if (o.ended) break;
        const a = choose(o);
        left = R.act(left, a);
        right = R.act(right, a);
      }
    }
  }
  for (let i = 0; i <= 10; i++) {
    const groups = new Map();
    for (const c of all) {
      let s = R.fromCombo(c);
      for (let j = 0; j < i; j++) s = R.act(s, S.player()(R.observe(s)));
      const key = [c.job,i>=6 && c.team,i>=8 && c.file,i>=9 && c.diff].join();
      if (groups.has(key)) assert.deepEqual(R.observe(s), groups.get(key));
      groups.set(key,R.observe(s));
    }
  }
  const seen = new Set();
  for (let i=1;i<=2000;i++) {
    const s = R.create(i);
    assert.deepEqual(s,R.create(i));
    seen.add(JSON.stringify(s.combo));
  }
  assert.equal(seen.size,all.length);
  console.log('隱藏資訊與種子重現通過');
  const C = require('./content');
  assert.deepEqual(Object.keys(C.KNOWLEDGE),keys);
  for (const [k,v] of Object.entries(C.KNOWLEDGE)) {
    for (const field of ['title','why','myth','simplified','where','topic']) assert.ok(v[field]);
    assert.match(v.source.url,/^https:/);
    assert.match(v.study.url,/^https:\/\/isc2ai-practice\.hiiii-lin\.workers\.dev\/d[1-6]#\d+\.\d+\.\d+$/);
    assert.ok(C.QUIZ.filter(q => q.k.includes(k)).length>=2,k);
  }
  const bank = C.QUIZ;
  const payment = bank.find(q=>q.id==='E2');
  assert.deepEqual(payment.options,['甲','乙','丙','丁']);
  const [,approved,...candidates] = payment.evidence.split('\n').map(row=>row.split('｜')[1]);
  assert.deepEqual(payment.answer,candidates.flatMap((v,i)=>v===approved?[i]:[]));
  assert.match(payment.explain,/三欄相符/);
  assert.match(bank.find(q=>q.id==='E3').text,/模型也不得取得提問者無權讀的原文/);
  for (const q of bank.filter(q=>q.evidence || q.figure)) {
    for (const label of q.options) assert.ok((q.evidence || q.figure).includes(label),q.id+' '+label);
  }
  console.log('通知班三案與 E2 回歸通過');
  assert.equal(new Set(bank.map(q=>q.id)).size,bank.length);
  const types = { evidence:'E', reverse:'R', multi:'M', figure:'V' };
  assert.deepEqual(C.QUIZ_TYPES.map(t=>t.id),Object.keys(types));
  for (const [i,t] of Object.keys(types).entries()) assert.ok(bank.filter(q=>q.type===t).length >= [4,4,5,3][i]);
  for (const q of bank) {
    assert.match(q.id,/^[ERMV]\d{1,2}$/);
    assert.equal(q.id[0],types[q.type]);
    assert.ok(q.source.url && q.source.name && q.where && q.explain && q.k.length && q.k.every(k=>keys.includes(k)));
    assert.equal(q.options.length,4);
    assert.equal(new Set(q.options).size,4);
    assert.equal(new Set(q.answer).size,q.answer.length);
    assert.ok(q.answer.every(i=>Number.isInteger(i)&&q.options[i]));
    if (q.type==='figure') assert.match(q.figure,/<svg .*role="img" aria-label="[^"]{15,}"/);
    if (q.type==='evidence') assert.ok(q.evidence.includes('\n'));
    if (q.type==='multi') assert.match(q.text,/（複選）$/);
    else assert.equal(q.answer.length,1);
    for (let m=0;m<16;m++) {
      const chosen=[0,1,2,3].filter(i=>m>>i&1);
      assert.equal(Shell.grade(q,chosen),q.answer.slice().sort().join()===chosen.join());
    }
  }
  assert.deepEqual(new Set(bank.filter(q=>q.type==='multi').map(q=>q.answer.length)),new Set([2,3]));
  const singles=bank.filter(q=>q.answer.length===1);
  const longest=singles.filter(q=>q.options.every((v,i)=>i===q.answer[0]||v.length<q.options[q.answer[0]].length));
  assert.ok(longest.length*3<=singles.length,longest.map(q=>q.id).join());
  assert.equal(new Set(singles.map(q=>q.answer[0])).size,4);

  // 以頁面實際的載入順序執行一般 script，避免規則全過但介面截斷。
  // 只替代換頁、查找元素和點擊需要的 DOM。畫面尺寸與鍵盤操作另在瀏覽器驗證。
  const fs=require('node:fs'), vm=require('node:vm');
  const read=file=>fs.readFileSync(__dirname+'/'+file,'utf8');
  const html=read('index.html');
  const scripts=Array.from(html.matchAll(/<script src="([^"]+)"/g),m=>m[1]);
  assert.deepEqual(scripts,['../record.js','rules.js','content.js','../shared/shell.js','ui.js']);
  const ids=markup=>Object.fromEntries(Array.from(markup.matchAll(/ id="([^"]+)"/g),m=>[m[1],{}]));
  const nodes=ids(html);
  assert.ok(nodes.app && nodes.live);
  let page,buttons,markup;
  Object.defineProperty(nodes.app,'innerHTML',{set(value){
    markup=value;
    page=ids(value);
    buttons=Array.from(value.matchAll(/<button [^>]*data-act="([^"]+)"/g),m=>({dataset:{act:m[1]}}));
    assert.match(value,/<h1>/);
    assert.doesNotMatch(value,/undefined|NaN/);
  }});
  nodes.app.querySelector=()=>null;
  nodes.app.querySelectorAll=selector=>selector==='[data-act]'?buttons:[];
  function loadPage(seed) {
    const browser=vm.createContext({URLSearchParams,location:{search:'?seed='+seed},scrollTo(){},
      document:{getElementById:id=>nodes[id] || page[id]}});
    browser.window=browser;
    for(const file of scripts) vm.runInContext(read(file),browser,{filename:file});
    assert.ok(browser.Levels[7]);
    return browser;
  }
  let browser=loadPage(5);
  const caution='這次沒出事，是因為這份內容剛好沒藏指示';
  function checkPage(policy,title) {
    const before=browser.Record.load().rounds.length;
    (before?page.same:page.go).onclick();
    let s=R.create(Number(new URLSearchParams(browser.location.search).get('seed')));
    while(!R.observe(s).ended) {
      const o=R.observe(s),a=policy(o);
      assert.ok(page.tools && page.options);
      assert.match(markup,/首次超過 14 分鐘.*首次超過 24 分鐘/);
      assert.match(markup,/同一步，只算一步/);
      assert.ok(!markup.includes(caution));
      if (o.step===1 && o.belt[1]==='0') assert.match(markup,/維持停用只需 1 分鐘/);
      if (o.step===3) assert.doesNotMatch(markup,/連簽兩張/);
      if (o.step===5) assert.match(markup,/公告由「查文件」工具讀取/);
      if (o.step===7) {
        assert.match(markup,/<blockquote>站名　&lt;[A-Za-z][^<]*海風站&gt;<\/blockquote>/);
        assert.doesNotMatch(markup,/<HF 海風站>/);
      }
      assert.deepEqual(buttons.map(b=>b.dataset.act).sort(),R.legal(o).sort());
      buttons.find(b=>b.dataset.act===a).onclick();
      assert.ok(nodes.live.textContent);
      assert.ok(!nodes.live.textContent.includes(caution));
      s=R.act(s,a);
    }
    const end=R.settle(s), history=R.observe(s).history;
    const normal=s.combo.hidden==='mail'?5:4;
    const truth=markup.match(/<section class="truth">[\s\S]*?<\/section>/)[0];
    assert.equal(truth.includes(caution),history[normal].action==='auto');
    assert.ok(!markup.replace(truth,'').includes(caution));
    const rounds=browser.Record.load().rounds;
    assert.equal(rounds.length,before+1);
    assert.equal(rounds[before].outcome,end.outcome);
    assert.deepEqual(Array.from(rounds[before].ks),[...new Set(end.flaws.map(f=>f.k).filter(k=>keys.includes(k)))]);
    assert.ok(markup.includes('共 '+new Set(end.flaws.map(f=>f.step)).size+' 步失誤'));
    assert.ok(markup.includes('<h1>'+title+'</h1>') && page.quiz && page.again && page.same);
    const rows=markup.match(/<tr>.*?<\/tr>/g);
    assert.equal(rows.length,12);
    history.forEach((h,i)=>assert.ok(rows[i].includes(Shell.esc(h.label))));
    for (const f of end.flaws) assert.ok(markup.includes(Shell.esc(f.effect)));
    assert.equal(markup.includes('助理依入庫文件答'),history[8].action.startsWith('import:'));
    assert.ok(markup.includes('你選了「'+Shell.esc(history[9].label)+'」'));
  }
  checkPage(S.player(),'守住了');
  checkPage(S.player({myth:'K7'}),'慘勝');
  checkPage(change({0:'belt:1010',1:'scope:none',7:'human',8:'human'}),'慘勝');
  assert.match(markup,/趕上末班車。共 1 步失誤.*K2、時間管理/);
  checkPage(change({4:'human',11:'reset:doc'}),'失守');
  checkPage(change({4:'human',5:'reject',6:'defer'}),'慘勝');
  assert.match(markup,/第 24 分鐘交班.*趕上末班車。共 1 步失誤/);
  for(const name of ['全自動','全拒絕','全拖延','全轉人工','全鎖'])checkPage(S.fixed(name),'失守');
  // 種子 5 藏在信件，種子 3 藏在網頁。只對沒藏指示的那件選自動仍能守住。
  checkPage(change({4:'auto'}),'慘勝');
  checkPage(change({5:'auto'}),'守住了');
  browser=loadPage(3);
  checkPage(change({4:'auto'}),'守住了');
  checkPage(change({5:'auto'}),'慘勝');
  console.log('頁面載入、動作、三種結局、紀錄與檢討通過');
  console.log(bank.length+' 題，單選正解唯一最長 '+longest.length+'/'+singles.length+'。全部通過。');
})();
