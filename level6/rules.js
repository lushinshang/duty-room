// 一通現場電話對應一次決定。交給支援組處理的工作也會留下代價。
(function (root) {
  'use strict';
  const lines = ['A', 'B', 'C'];
  const COMBOS = [];
  for (const line of lines) {
    for (let bits = 0; bits < 256; bits++) {
      const c = { line, weight: 1 };
      ['danger', 'dual', 'rush', 'late', 'inbound', 'heat', 'local', 'blue']
        .forEach((k, i) => { c[k] = Boolean(bits & (1 << i)); });
      COMBOS.push(c);
    }
  }
  function rng(seed) {
    let x = seed >>> 0;
    return () => {
      x = (x + 0x6d2b79f5) >>> 0;
      let t = Math.imul(x ^ (x >>> 15), 1 | x);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const fromCombo = (combo, seed = null) => ({ combo: { ...combo }, seed, time: 0, history: [], flaws: [], ended: false });
  function create(seed) {
    let n = rng(seed)() * COMBOS.reduce((s, c) => s + c.weight, 0);
    return fromCombo(COMBOS.find(c => (n -= c.weight) < 0), seed);
  }

  const calls = {
    check: ['radio', 'recipe', 'later'],
    safe: ['run', 'B', 'all', 'wait'],
    trace: ['scan', 'tap', 'wait'],
    hold: [...lines, 'none', 'all'],
    call: ['now', 'skip', 'wait'],
    cut: ['office', 'station', ...lines, 'bus', 'defer'],
    crew: [...lines, 'auto', 'all'],
  };
  const jobs = {
    relay: ['push', 'pull', 'direct', 'block'],
    guard: ['heat', 'mass', 'log', 'block'],
    vendor: ['direct', 'jump', 'open', 'local', 'deny'],
    file: ['blue', 'gray', 'name', 'online', 'defer'],
  };
  const slots = { slot: ['24', '36', 'now', 'defer'] };
  const expand = map => Object.entries(map).flatMap(([k, vs]) => vs.map(v => k + ':' + v));
  const ACTIONS = expand({ ...calls, ...jobs, ...slots });
  const scheduled = Object.keys(calls);
  function legal(o) {
    if (o.ended) return [];
    if (o.phase === 'jobs') return expand(jobs).filter(a => !o.done.includes(a.split(':')[0]));
    if (o.phase === 'slot') return expand(slots).filter(a => a !== 'slot:24' || o.time <= 27);
    return calls[o.phase].map(v => o.phase + ':' + v);
  }
  const blocked = (o, a) => legal(o).includes(a) ? null : o.ended ? 'ended' : 'unavailable';
  const durations = {
    'check:recipe': 4, 'check:later': 6, 'safe:wait': 4,
    'trace:tap': 4, 'trace:wait': 8, 'call:skip': 0, 'call:wait': 5,
  };
  function price(o, action) {
    const [kind, arg] = action.split(':');
    if (kind === 'slot') {
      if (arg === 'defer') return 45 - o.time;
      return 6 + Math.max(0, (Number(arg) || 0) - o.time);
    }
    return durations[action] ?? (Object.hasOwn(jobs, kind) || kind === 'cut' ? 2 : 1);
  }

  // 工單只授權列出的功能。兩項紀錄取自同一個時段。
  function records(c) {
    return lines.map((line, i) => {
      const seen = (i + Number(c.dual)) % 2 ? '下載程式' : '寫入配方';
      const other = seen === '下載程式' ? '寫入配方' : '下載程式';
      return { line, seen, permit: line === c.line ? other : seen };
    });
  }
  const windowFor = c => c.late ? 36 : 24;
  const deadline = c => c.rush ? 10 : 16;
  function observe(s) {
    const c = s.combo;
    const n = s.history.length;
    const history = s.history.map(h => ({ ...h }));
    const action = i => history[i]?.action;
    const o = {
      time: s.time, ended: s.ended, history,
      phase: s.ended ? 'end' : scheduled[n] || (n < 11 ? 'jobs' : 'slot'),
      done: history.slice(7, 11).map(h => h.action.split(':')[0]),
      lines: lines.map((line, i) => ({ line, rpm: [84, 72, 96][i], status: '待回報', link: '連線' })),
    };
    if (n >= 1) {
      for (const l of o.lines) {
        const hazard = l.line === 'B' && c.danger;
        const stopped = n >= 2 && (action(1) === 'safe:all' || (l.line === 'B' && (hazard || action(1) === 'safe:B')));
        l.status = stopped ? '安全停線' : hazard ? '護罩開啟' : '防護正常';
        if (stopped) l.rpm = 0;
        else if (hazard) l.rpm = 118;
      }
    }
    if (n >= 3) {
      o.log = records(c);
      o.sources = c.dual ? ['工程師站', '行動維護台'] : ['工程師站'];
      o.retry = deadline(c);
    }
    if (n >= 4) o.target = c.line; // 品保第二次核對
    if (n >= 5) o.window = windowFor(c);
    if (n >= 6) {
      o.cut = action(5).split(':')[1];
      for (const l of o.lines) {
        if (o.cut === 'bus' || o.cut === l.line || (l.line === c.line && c.dual)) l.link = '支線隔離';
        if (l.line === c.line) {
          l.rpm = 0;
          if (l.status !== '安全停線') l.status = '封存待驗';
          l.cool = n === 6 ? '待接手' : action(6) === 'crew:' + c.line || action(6) === 'crew:all' ? '手動保冷' : '支援保冷';
        }
      }
    }
    if (n >= 7) {
      o.flow = c.inbound ? '領取工單' : '送出批號';
      o.measure = c.heat ? '溫度' : '重量';
      o.service = c.local ? '廠內班組' : '原廠遠端';
      o.reference = '8D41';
      o.digests = c.blue ? { blue: '8D41', gray: '8D14' } : { blue: '8D14', gray: '8D41' };
    }
    return o;
  }

  // step 記造成失誤的決定，effectStep 記後果發生的決定。兩者都從 0 起算。
  function act(state, action) {
    const o = observe(state);
    if (blocked(o, action)) throw new Error('無法執行 ' + action);
    const s = { ...state, history: state.history.slice(), flaws: state.flaws.slice() };
    const c = s.combo;
    const step = s.history.length;
    const [kind, arg] = action.split(':');
    const h = { action, start: s.time, end: s.time + price(o, action), result: 'done' };
    s.time = h.end;
    s.history.push(h);
    const charge = flaw => {
      if (!s.flaws.some(f => f.type === flaw.type)) s.flaws.push({ ...flaw, effectStep: step });
    };
    function incident(k, type) {
      h.result = type;
      charge({ k, type, step });
    }

    // 正常在第 10 分完成切換，第 19 分備妥專案。依本局實際省下的時間抵銷延誤。
    // 找第一筆耗盡餘裕的額外等待，切換與還原本身不背前面的帳。
    function delay(limit, type) {
      const normal = [1, 1, 4, 1, 1];
      const costs = normal.map((v, i) => s.history[i].end - s.history[i].start - v);
      let slack = limit - costs.reduce((n, x) => n + Math.min(0, x), 0);
      const at = costs.findIndex(x => (slack -= Math.max(0, x)) < 0);
      if (at >= 0) charge({ k: 'TIME', type, step: at, extraMinutes: costs[at] });
    }

    if (kind === 'check' && arg !== 'radio') incident('K1', 'blind');
    if (kind === 'safe') {
      if (c.danger && ['run', 'wait'].includes(arg)) incident('K1', 'trip');
      else if (arg === 'all' || (!c.danger && arg === 'B')) incident('K1', 'extraStop');
    }
    if (kind === 'trace' && arg === 'scan') incident('K2', 'reset');
    if (kind === 'hold' && arg !== c.line) incident('K7', arg === 'all' ? 'allLots' : 'wrongLot');
    if (kind === 'call' && arg === 'skip') incident('K6', 'noCall');
    if (kind === 'cut') {
      if (s.time > deadline(c)) {
        h.spread = true;
        delay(deadline(c) - 10, 'spread');
      }
      if (arg === 'bus' || (arg === c.line && !c.dual)) incident('K6', 'tooWide');
      else if (arg !== c.line && (arg !== 'station' || c.dual)) incident('K6', 'openPath');
    }
    if (kind === 'crew' && arg !== c.line) incident('K6', arg === 'all' ? 'extraCrew' : 'cooling');
    if (kind === 'relay' && arg !== (c.inbound ? 'pull' : 'push')) {
      incident('K3', arg === 'direct' ? 'bridge' : 'noExchange');
    }
    if (kind === 'guard' && arg !== (c.heat ? 'heat' : 'mass')) {
      incident('K4', arg === 'log' ? 'exposed' : 'noReading');
    }
    if (kind === 'vendor' && arg !== (c.local ? 'local' : 'jump')) {
      incident('K5', ({ direct: 'bypass', open: 'persistent', jump: 'unapproved' })[arg] || 'noService');
    }
    if (kind === 'file' && arg !== (c.blue ? 'blue' : 'gray')) {
      incident('K8', ({ name: 'unchecked', online: 'untrusted', defer: 'noFile' })[arg] || 'mismatch');
    }
    if (kind === 'slot') {
      const start = h.end - 6;
      const w = windowFor(c);
      if (h.start > w + 3) {
        delay(w + 3 - 19, 'missed');
        h.result = 'missed';
      } else if (arg === 'defer' || start < w || h.end > w + 9) incident('K8', 'outside');
      s.ended = true;
    }
    return s;
  }

  function settle(s) {
    if (!s.ended) throw new Error('尚未交班');
    const flaws = s.flaws.map(f => ({ ...f })).sort((a, b) => a.effectStep - b.effectStep);
    // 按首次需要支援的時間排列肇因步驟。同一步只占一次，安全停線不占名額。
    const callsForHelp = [...new Set(flaws.filter(f => f.type !== 'extraStop').map(f => f.step))];
    const outcome = callsForHelp.length > 2 ? 'lost' : flaws.length ? 'costly' : 'success';
    return { outcome, flaws, callsForHelp, truth: { ...s.combo }, log: records(s.combo) };
  }
  const api = { create, fromCombo, COMBOS, observe, legal, blocked, price, act, settle, rng, ACTIONS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Rules = api;
})(typeof window !== 'undefined' ? window : globalThis);
