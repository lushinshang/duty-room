// 第 4 關。四個檢測時段、兩次改版、元件處置、驗收、開賣。
(function (root) {
  'use strict';
  const COVER = { manual:['K1'], source:['K2','K4'], live:['K3'], sca:[] };
  const SCORES = { K1:6.5, K2:9.8, K3:6.1, K4:8.6 };
  const routes = Object.keys(SCORES);
  const methods = Object.keys(COVER);
  const COMBOS = [];
  for (const first of routes) for (const second of routes) if (second !== first) {
    for (const mode of ['bridge','optional','core']) for (const night of methods) {
      for (const stale of [false,true]) COMBOS.push({ first, second, mode, night, stale, weight:1 });
    }
  }
  function rng(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  // 同一弱點也可能只存在於不隨售票版發行的舊模組。
  function status(c, id) {
    if (id === c.first) return 'trial';
    if (id === c.second) return 'public';
    if ((id === 'K1' && c.mode === 'bridge') || (id === 'K4' && c.mode === 'optional')) return 'isolated';
    return 'false';
  }
  function collect(s, tool) {
    if (!s.scans.includes(tool)) s.scans.push(tool);
    for (const k of COVER[tool]) if (!s.findings[k]) s.findings[k] = 'alert';
  }
  function fromCombo(combo, seed = null) {
    const s = { combo:{ ...combo }, seed, scans:[], findings:{}, mode:null, work:{},
      changes:[], measure:null, test:null, history:[], ended:null };
    collect(s, combo.night);
    return s;
  }
  function create(seed) {
    let n = rng(seed)() * COMBOS.reduce((sum,c) => sum + c.weight, 0);
    for (const c of COMBOS) if ((n -= c.weight) < 0) return fromCombo(c,seed);
  }

  const stages = ['lab','lab','lab','lab','code','code','package','test','release'];
  const hours = [2,2,2,2,4,4,2,2,0];
  const menu = {
    lab:[...methods.map(t => 'scan:' + t), 'verify','wait'],
    code:[...routes.flatMap(k => ['root:' + k,'partial:' + k,'filter:' + k]), 'defer'],
    package:['bridge','off','shield','strict','keep'],
    test:['retest','smoke'],
    release:['open','delay','cancel'],
  };
  const ACTIONS = Object.values(menu).flat();
  function observe(s) {
    const i = s.history.length;
    return {
      night:s.combo.night, scans:s.scans.slice(), findings:{ ...s.findings }, scores:{ ...SCORES },
      mode:s.mode, work:{ ...s.work }, measure:s.measure, test:s.test,
      day:[1,1,2,2,3,4,5,5,5,5][i], left:[4,2,4,2,4,4,4,2,0,0][i],
      stage:stages[i] || 'end', ended:s.ended, history:s.history.map(h => ({ ...h })),
    };
  }
  function blocked(o, action) {
    if (o.ended) return 'ended';
    return menu[o.stage].includes(action) ? null : 'window';
  }
  const legal = o => o.ended ? [] : menu[o.stage].slice();
  const price = (o, action) => ({ hours:blocked(o,action) ? null : hours[o.history.length], days:action === 'delay' ? 1 : 0 });

  function act(state, action) {
    const o = observe(state);
    if (blocked(o,action)) throw Error('沒有這個工作時段 ' + action);
    const s = { ...state, scans:o.scans, findings:o.findings, work:o.work, history:o.history };
    const [kind,k] = action.split(':');
    const c = s.combo;
    let result = '';
    if (kind === 'scan') collect(s,k);
    if (kind === 'verify') {
      for (const id of Object.keys(s.findings)) {
        const value = status(c,id);
        // 上線批次要和元件清單交叉比對，光靠個別報告只能確認真假。
        s.findings[id] = s.scans.includes('sca') ? value :
          ['trial','public'].includes(value) ? 'confirmed' : 'unmatched';
      }
      if (s.scans.includes('sca')) s.mode = c.mode;
      result = JSON.stringify({ findings:s.findings, mode:s.mode });
    }
    if (o.history.length === 4) s.investigation = investigation(o);
    if (o.stage === 'code') s.changes = [...state.changes, assessChange(o,kind,k)];
    if (o.stage === 'code' && k) {
      if (s.work[k] === 'root') result = 'kept-root';
      else if (s.work[k] === 'filter' && kind === 'partial') result = 'kept-filter';
      else s.work[k] = kind;
    }
    if (o.stage === 'package') s.measure = action;
    if (o.stage === 'test') {
      // 複測含核對版本、補發漏掉的部署。不能把錯的修法變成對的。
      s.test = action;
      const fixed = [c.first,c.second].filter(id => s.work[id] === 'root');
      const residual = [c.first,c.second].filter(id => !fixed.includes(id));
      result = action === 'smoke' ? 'home' : JSON.stringify({
        synced:c.stale && fixed.length > 0,
        repaired:fixed.sort(), residual,
        discovered:residual.filter(id => !o.findings[id] || o.findings[id] === 'alert'),
        component:packageResult(s.measure,c.mode),
      });
    }
    if (o.stage === 'release') s.ended = action;
    s.history.push({ action, day:o.day, hours:price(o,action).hours, result });
    return s;
  }

  function packageResult(measure, mode) {
    if (measure === 'strict') return 'blocked';
    if (measure === 'off') return mode === 'optional' ? 'offline' : 'blocked';
    if (measure === 'shield') return 'variant';
    if (measure === 'bridge') return mode === 'bridge' ? 'limited' : 'exposed';
    return 'exposed';
  }

  // 只在決定當下排優先順序。confirmed 已重現但不知道批次，兩者可任選。
  function assessChange(o,how,id) {
    const trial = o.day === 3;
    const due = routes.filter(k => trial
      ? ['trial','confirmed'].includes(o.findings[k])
      : ['trial','confirmed','public'].includes(o.findings[k]) && !o.work[k]);
    // 只過濾過的弱點仍待根修。若補救擠掉其他待修工作，回溯前一班。
    const prior = o.work[id];
    const evidence = o.findings[id];
    const recovery = how === 'root' && (prior === 'partial' || prior === 'filter');
    const early = trial && evidence === 'public';
    let priority = null;
    if (['false','isolated','unmatched'].includes(evidence)) priority = 'decoy';
    else if (prior && (prior === 'root' || how !== 'root')) priority = 'repeat';
    else if (due.length && !due.includes(id) && !recovery) priority = early ? 'order' : 'ignored';

    // 提早動到已驗證的開賣功能時，排錯順序與修法失效是同一決定的兩種代價。
    const checkMethod = !priority || priority === 'order';
    return { step:o.history.length, id, how, priority,
      displaced:recovery && prior === 'filter' && due.length > 0,
      blind:!!id && (!evidence || evidence === 'alert'),
      immediate:checkMethod && how === 'partial' && trial && !early,
      needsCorrection:checkMethod && (how === 'partial' || how === 'filter') };
  }

  // 驗證只涵蓋當時的報告。重掃、空班或多做的驗證擠掉了哪些工作？
  function investigation(o) {
    const seen = new Set([o.night]);
    const spare = [];
    let lastScan = -1, lastCheck = -1;
    o.history.slice(0,4).forEach(({action},i) => {
      const [kind,t] = action.split(':');
      if (kind === 'scan' && !seen.has(t)) {
        seen.add(t);
        lastScan = i;
      } else {
        spare.push(i);
        if (kind === 'verify') lastCheck = i;
      }
    });
    const pending = lastCheck < 0 || lastCheck < lastScan;
    const slot = lastCheck < 0 ? spare.pop() : spare.splice(spare.indexOf(lastCheck),1)[0];
    const missing = methods.filter(t => !seen.has(t));
    return { missed:Object.fromEntries(missing.map((t,i) => [t,spare[i]])),
      unchecked:pending ? slot : null };
  }

  function settle(s) {
    if (!s.ended) throw Error('尚未決定是否開賣');
    const c = s.combo, flaws = [];
    function add(k,step,type,issue) {
      const flaw = { k,step,type,issue,effects:[] };
      flaws.push(flaw);
      return flaw;
    }
    const { first,second } = c;
    const selling = s.ended !== 'cancel';
    const residual = [first,second].filter(id => s.work[id] !== 'root');
    const withdrawn = !selling && s.test === 'retest' && residual.length > 0;
    const [a,b] = s.changes;
    const trialSafe = a.id === first && (a.how === 'root' || a.how === 'filter');

    // 缺件各收一次費。把每個未查或未驗的項目連到其負責的報告。
    const { missed, unchecked } = s.investigation;
    const missing = {};
    for (const [tool,step] of Object.entries(missed))
      missing[tool] = add('K6',step,'missed',tool);
    const unverified = unchecked === null ? null : add('K8',unchecked,'unverified','evidence');
    const unknown = { package:missing.sca || unverified };
    for (const tool of methods) for (const id of COVER[tool]) {
      if (missing[tool] || s.findings[id] === 'alert') unknown[id] = missing[tool] || unverified;
    }

    // 一次改版可能同時選錯優先順序、留下錯誤修法。判斷是否補救到封版為止，撤檔不抹掉錯修。
    const priority = {}, technique = {};
    for (const decision of s.changes) {
      const { step,id,how,blind,immediate,needsCorrection } = decision;
      // 盲改是否改到無關功能只影響這次嘗試，不能用真相重排當時的工作。
      const type = blind && id !== first && id !== second ? 'decoy' : decision.priority;
      if (type) priority[step] = add('K7',step,type,step === 4 ? 'trial' : 'release');
      if (type === 'decoy') continue;
      const displaced = decision === a && (selling || withdrawn) && b.displaced && !type;
      if (immediate || displaced || (needsCorrection && residual.includes(id))) {
        technique[id] = how === 'filter' ? add('K5',step,'variant',id) : add(id,step,'partial',id);
      }
    }

    // 先定失誤，再逐筆分派實際損害。不可用未公開的開放批次追究排程責任。
    if (!trialSafe) {
      const cause = unknown[first] || (a.id === first && technique[first]) || priority[4] || unknown.package;
      cause.effects.push('trial');
    }
    if (selling || withdrawn) {
      for (const id of residual) {
        const cause = unknown[id] || technique[id] || priority[5] || priority[4] || technique[a.id];
        cause.effects.push(withdrawn ? 'withdrawn' : id);
        if (withdrawn) break; // 整檔收入只損失一次，歸到第一個殘留弱點的肇因。
      }
      if (c.stale && s.test === 'smoke' && [first,second].some(k => s.work[k] === 'root'))
        add('K8',7,'stale','backup');
    }

    // 即使沒有另外外洩，無效的改版也用掉了整班四小時。
    for (const f of flaws) if ((f.step === 4 || f.step === 5) && !f.effects.length)
      f.effects.push('wasted');

    const component = packageResult(s.measure,c.mode);
    if (s.measure === 'shield') add('K5',6,'variant','package');
    if (s.measure === 'strict') add('K5',6,'strict','package');
    if (!selling) {
      if (!withdrawn) add('K7',8,'cancel','sale');
    } else if (!s.mode) {
      if (s.ended === 'open' && ['blocked','exposed','variant'].includes(component))
        unknown.package.effects.push(component);
    } else if (s.mode === 'core') {
      if (s.ended === 'open') add('K7',8,'core','sale');
    } else if (!['shield','strict'].includes(s.measure)) {
      if (['blocked','exposed'].includes(component)) add('K7',6,component,'package');
      else if (s.ended === 'delay') add('K7',8,'delay','sale');
    }
    flaws.sort((a,b) => a.step - b.step);
    const causes = new Set(flaws.map(f => f.step)).size;
    return { outcome:!causes ? 'success' : causes === 1 ? 'costly' : 'lost', flaws,
      changes:s.history.slice(4,6).map(h => h.action),
      first,second, mode:c.mode, stale:c.stale, trialSafe,residual,
      truth:Object.fromEntries(routes.map(k => [k,status(c,k)])),
      component:!selling ? 'cancel' : s.ended === 'delay' ? 'updated' : component,
      ended:s.ended };
  }
  const api = { COMBOS, ACTIONS, COVER, rng, create, fromCombo, observe, legal, blocked, price, act, settle };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Rules = api;
})(typeof window !== 'undefined' ? window : globalThis);
