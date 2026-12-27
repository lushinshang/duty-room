// 第 5 關。所有時間都是從接班起算的模擬分鐘。
(function (root) {
  'use strict';
  const COMBOS = [];
  // P 緊急修補、X 植入、N 例行改版。各維度獨立，不能由工單反推貨物。
  for (const order of ['PXN','PNX','XNP','XPN','NPX','NXP'])
    for (const breach of ['builder','mirror'])
      for (const host of ['pay','bill'])
        for (const door of ['bucket','port'])
          for (const peer of ['east','west'])
            COMBOS.push({ order, breach, host, door, peer, weight: breach === 'builder' ? 3 : 2 });

  const ARRIVAL = [40, 60, 80];
  const LIMIT = 30;
  const COST = {
    terms: 5, basic: 0, notice: 5,
    'fix:bucket': 5, 'fix:port': 5, delegate: 0, overhaul: 15,
    clean: 5, shared: 5, admin: 5,
    'allow:east': 5, 'allow:west': 5, open: 5, seal: 5,
    map: 5, walk: 15,
    'stop:pay': 5, 'stop:bill': 5, both: 5, online: 0,
    renew: 10, rotate: 5, rebuild: 5, remove: 5,
    verify: 5, fast: 5, pin: 5, watch: 15,
  };
  const groups = {
    contract: ['terms','basic','notice'],
    cloud: ['fix:bucket','fix:port','delegate','overhaul'],
    build: ['clean','shared','admin'],
    network: ['allow:east','allow:west','open','seal'],
    search: ['map','walk'],
    stop: ['stop:pay','stop:bill','both','online'],
    recover: ['renew','rotate','rebuild','remove'],
    lot: ['verify','fast','pin','watch'],
  };
  const group = a => Object.keys(groups).find(g => groups[g].includes(a));
  function rng(seed) {
    let n = seed >>> 0;
    return () => {
      n = (n + 0x6d2b79f5) >>> 0;
      let x = Math.imul(n ^ (n >>> 15), n | 1);
      x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
      return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
    };
  }
  function fromCombo(combo, seed = null) {
    return { seed, combo: { ...combo }, time: 0, history: [], choices: {}, noticeAt: null,
      lot: 0, report: null, ended: false };
  }
  function create(seed) {
    let n = rng(seed)() * COMBOS.reduce((t, c) => t + c.weight, 0);
    for (const c of COMBOS) if ((n -= c.weight) < 0) return fromCombo(c, seed);
  }
  function evidence(c, i) {
    // 公告只說明用途。兩份急件都驗簽通過。短樣本取自獨立的實機紀錄。
    const kind = c.order[i];
    const mirror = kind === 'X' && c.breach === 'mirror';
    return {
      signed: true, builder: mirror ? 'B9' : 'A2',
      bulletin: kind === 'N' ? 'format' : 'urgent',
      sample: kind === 'X' && !mirror ? 'erase' : 'quiet',
    };
  }
  function phase(s) {
    if (s.ended) return 'done';
    if (!s.choices.contract) return 'contract';
    if (['cloud','build','network'].some(g => !s.choices[g])) return 'setup';
    return ['search','stop','recover'].find(g => !s.choices[g]) || 'lot';
  }
  function observe(s) {
    return {
      phase: phase(s), time: s.time, ended: s.ended,
      door: s.combo.door, peer: s.combo.peer,
      noticeAt: s.noticeAt, choices: { ...s.choices },
      located: s.choices.search ? s.combo.host : null,
      lot: s.lot, arrival: ARRIVAL[s.lot] ?? null,
      report: s.report && { ...s.report },
      history: s.history.map(h => ({ ...h, report: h.report && { ...h.report } })),
    };
  }
  function legal(o) {
    if (o.ended) return [];
    if (o.phase === 'setup') return ['cloud','build','network'].filter(g => !o.choices[g]).flatMap(g => groups[g]);
    return groups[o.phase].filter(a => a !== 'verify' || !o.report);
  }
  const blocked = (o, a) => legal(o).includes(a) ? null : o.ended ? 'ended' : 'unavailable';
  const price = (o, a) => ({ time: COST[a] });

  function act(state, action) {
    const o = observe(state);
    if (blocked(o, action)) throw new Error('無法執行 ' + action);
    const s = { ...state, history: state.history.slice(), choices: { ...state.choices } };
    const g = group(action);
    const h = { action, start: s.time, end: s.time + COST[action], lot: g === 'lot' ? s.lot : null };
    s.time = h.end;
    if (g !== 'lot') s.choices[g] = action;
    if (g === 'contract') s.noticeAt = action === 'basic' ? 35 : 20;
    // 等待受害版本通報或貨物到達。等待不佔決定次數。
    if (phase(s) === 'search') s.time = Math.max(s.time, s.noticeAt);
    if (action === 'verify') {
      s.report = h.report = evidence(s.combo, s.lot);
    } else if (g === 'lot') {
      s.lot++;
      s.report = null;
      s.ended = s.lot === ARRIVAL.length;
    }
    if (phase(s) === 'lot') s.time = Math.max(s.time, ARRIVAL[s.lot]);
    h.wait = s.time - h.end;
    s.history.push(h);
    return s;
  }

  function settle(s) {
    if (!s.ended) throw new Error('還在值班');
    const c = s.combo, ch = s.choices, hs = s.history;
    const step = g => hs.findIndex(h => group(h.action) === g);
    const flaws = [];
    function fault(k, at, type, lot = null) {
      flaws.push({ k, step: at, type, lot });
    }
    const cloud = ch.cloud === 'overhaul' || ch.cloud === 'fix:' + c.door;
    const stop = ch.stop === 'stop:' + c.host;
    if (!cloud) fault('K5', step('cloud'), c.door);
    if (ch.build !== 'clean') fault('K6', step('build'), ch.build);
    if (ch.network !== 'allow:' + c.peer) fault('K7', step('network'), ch.network === 'open' ? 'outbound' : 'bank');
    if (ch.contract === 'notice') fault('K8', step('contract'), 'audit');
    if (!stop) fault('K1', step('stop'), ch.stop === 'both' ? 'shutdown' : 'miss');
    if (ch.recover !== 'renew') fault('K4', step('recover'), ch.recover);

    // 以正常排程為基準，記住每一段額外工時的來源。第 20 分等通知與開工取較晚者。
    // 分鐘重疊只算一次。下一批晚到的空檔先抵銷最早的延誤。
    const delays = [];
    const add = (k, at, minutes) => { if (minutes > 0) delays.push({ k, at, minutes }); };
    function absorb(minutes) {
      while (minutes > 0 && delays.length) {
        const used = Math.min(delays[0].minutes, minutes);
        delays[0].minutes -= used;
        minutes -= used;
        if (!delays[0].minutes) delays.shift();
      }
    }
    // 第一段使期限無法達成的積壓才負責。後加的工時另有代價。
    const late = (type, lot = null, slack = 0) => {
      for (const d of delays) {
        slack -= d.minutes;
        if (slack < 0) return fault(d.k, d.at, type, lot);
      }
      throw new Error('找不到延誤來源');
    };
    if (s.noticeAt > 20) add('K8', step('contract'), s.noticeAt - 20);
    add('TIME', step('cloud'), hs[step('search')].start - Math.max(20, s.noticeAt));
    if (ch.search === 'walk') {
      if (delays.length) fault('K1', step('search'), 'extraSearch');
      add('K1', step('search'), COST.walk - COST.map);
    }
    const stoppedAt = hs[step('stop')].end;
    if (hs[step('search')].end + COST.both > LIMIT) late('window');
    absorb(COST.both - COST[ch.stop] + COST.renew - COST[ch.recover]);

    const lots = [];
    for (const h of hs) {
      if (h.lot === null || h.action === 'verify') continue;
      const i = h.lot, at = hs.indexOf(h), a = h.action, kind = c.order[i];
      const checked = hs[at - 1].action === 'verify';
      const due = ARRIVAL[i] + 10;
      const start = checked ? hs[at - 1].start : h.start;
      const report = evidence(c, i);
      const caught = a === 'watch' && kind === 'X' && c.breach === 'mirror';
      lots.push({ kind, checked, caught, report, start, due, end: h.end, action: a });
      // 只有一筆漏洞被利用。若到貨時已來不及走最快的路，不能再怪後來的選擇。
      if (kind === 'P') {
        if (h.start + COST.fast > due) late('exploit', i, checked ? 0 : 5);
        else if (a === 'pin') fault('K2', at, 'unpatched', i);
        else if (a === 'watch') fault('K2', at, 'queue', i);
      }
      if (kind === 'N' && a !== 'watch') fault('K2', at, a === 'pin' ? 'format' : 'duplicate', i);
      if (kind === 'X' && a !== 'pin' && !caught) fault('K3', at, a === 'watch' ? 'silent' : 'poison', i);
      // 每隔 20 分鐘到貨，扣掉實際佔用後，空檔可消化前段積壓。
      absorb(20 - (h.end - start));
    }
    const count = new Set(flaws.map(f => f.step)).size;
    return {
      outcome: count >= 3 ? 'lost' : count ? 'costly' : 'success',
      flaws: flaws.sort((a, b) => a.step - b.step), lots, stoppedAt: stop || ch.stop === 'both' ? stoppedAt : null, cloud, stop,
      host: c.host, breach: c.breach, count,
    };
  }
  const api = { COMBOS, ARRIVAL, LIMIT, groups, group, rng, create, fromCombo, observe, legal, blocked, price, act, settle };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Rules = api;
})(typeof window !== 'undefined' ? window : globalThis);
