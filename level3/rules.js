// 《董事會預算》。金額單位為萬元。決策只改下一份狀態。
(function (root) {
  'use strict';
  const clone = x => JSON.parse(JSON.stringify(x));
  const COMBOS = [];
  for (const AB of [0, 1]) for (const CD of [0, 1]) for (const EF of [0, 1])
    for (const first of [0, 1, 2]) for (const second of [0, 1])
      for (const proof of ['log', 'drill']) for (const change of ['C', 'F'])
        COMBOS.push({ AB, CD, EF, first, second, proof, change, weight: 1 });

  function rng(seed) {
    let n = seed >>> 0;
    return () => {
      n = (n + 0x9e3779b9) >>> 0;
      let x = Math.imul(n ^ n >>> 16, 0x21f0aaad);
      x = Math.imul(x ^ x >>> 15, 0x735a2d97);
      return ((x ^ x >>> 15) >>> 0) / 4294967296;
    };
  }

  const phases = ['audit', 'fund', 'control', 'dispatch', 'policy', 'ai', 'dispatch', 'review', 'accept', 'end'];
  const quarters = [1, 2, 2, 2, 3, 3, 3, 4, 4, 4];
  const limits = [null, [3, 3], [32, 4], [14, 4], [4, 2]];
  function fromCombo(combo, seed = null) {
    return { combo: clone(combo), seed, index: 0, budget: 3, people: 3, history: [], ended: false };
  }
  function create(seed) {
    let draw = rng(seed)() * COMBOS.reduce((n, c) => n + c.weight, 0);
    for (const c of COMBOS) if ((draw -= c.weight) < 0) return fromCombo(c, seed);
  }

  // 估計範圍。後兩欄為每年次數，不是機率。
  const estimates = c => {
    const high = [32, 40, 2, 3], low = [16, 20, 0.2, 0.4];
    return {
      A: c.AB ? low : high, B: c.AB ? high : low,
      C: c.CD ? [16, 20, 2, 2.4] : [8, 12, 0.5, 1],
      D: [400, 500, 0.01, 0.02],
      E: c.EF ? [60, 80, 0.5, 1] : [20, 30, 0.5, 1],
      F: [40, 50, 0.1, 0.2],
    };
  };
  const pick = (s, name) => (s.history.find(h => h.action.startsWith(name + ':')) || {}).action;
  const round = n => Math.round(n * 1000) / 1000;
  const ale = r => [round(r[0] * r[2]), round(r[1] * r[3])];
  function residual(ranges, history, proof, change) {
    const rows = clone(ranges);
    const freq = (id, factor) => {
      if (rows[id]) for (const n of [2, 3]) rows[id][n] = round(rows[id][n] * factor);
    };
    for (const { action } of history) {
      const [kind, a] = action.split(':');
      if (kind === 'fund' && a !== 'none' && a !== 'late') {
        for (const id of a === 'both' ? 'AB' : a) freq(id, 0.25);
      }
      if (kind === 'control' && a !== 'none' && a !== 'late') freq('C', a === 'basic' ? 0.5 : 0.4);
      if (kind === 'policy' && (a === proof || a === 'delegate')) {
        for (const n of [0, 1]) rows.D[n] = round(rows.D[n] * 0.2);
      }
      if (kind === 'ai' && a === 'limit') freq('E', 0.2);
      if (kind === 'ai' && (a === 'stop' || a === 'wait')) rows.E = [0, 0, 0, 0];
      if (kind === 'review' && a === change) freq(change, 2);
    }
    return rows;
  }

  // bit 1 通報、2 重訊、4 通知。這些只列事實，沒有答案欄位。
  const incidents = [
    { story: '出貨員把一張紙本退貨單寄錯人。只涉及一位會員。', breach: true, mass: false, material: false, base: 4 },
    { story: '委外銷毀的紙本名冊流出。大量會員面臨冒名風險。', breach: true, mass: true, material: false, base: 16 },
    { story: '會員網站遭入侵。大批地址外洩，商城被迫停業。', breach: true, mass: true, material: true, base: 38 },
    { story: '物流排程系統遭破壞，全台停出貨。會員系統隔離，個資未受侵害。', breach: false, mass: false, material: true, base: 400 },
    { story: '物流系統遭入侵，全台停出貨。大量收件資料也遭竊。', breach: true, mass: true, material: true, base: 400 },
  ];
  const incident = (c, q) => incidents[q === 2 ? c.first : 3 + c.second];

  function observe(s) {
    const q = quarters[s.index], phase = phases[s.index];
    const c = s.combo, ranges = {};
    const audited = s.history.filter(h => h.action.startsWith('audit:')).map(h => h.action.slice(6));
    // 趕件外包報告在第二季末才送達。
    const known = s.index >= 3 ? 'ABCDEF' : audited.join('');
    for (const id of known) ranges[id] = estimates(c)[id];
    const effective = s.history.map(h => {
      if (s.index < 3) return h;
      if (h.action === 'fund:late') return { action: c.AB ? 'fund:B' : 'fund:A' };
      if (h.action === 'control:late') return { action: c.CD ? 'control:basic' : 'control:none' };
      return h;
    });
    const proof = q >= 3 ? c.proof : null;
    const change = q === 4 ? c.change : null;
    return clone({
      q, phase, budget: s.budget, people: s.people, limit: limits[q],
      history: s.history, ended: s.ended, audited, ranges,
      current: residual(ranges, effective, proof, change),
      supplier: ranges.E ? (c.EF ? 'reuse' : 'isolated') : null,
      proof, change, owner: change ? (pick(s, 'ai') === 'ai:stop' ? 'retail' : 'service') : null,
      event: phase === 'dispatch' ? incident(c, q) : null,
    });
  }

  // 每季分配專案費及人力。法遵小組的派工另外保留一點，緊急支出記在損失。
  const menu = {
    audit: { 'audit:AB': [1, 1], 'audit:CD': [1, 1], 'audit:EF': [1, 1], rush: [0, 1] },
    fund: { 'fund:A': [20, 2], 'fund:B': [20, 2], 'fund:both': [32, 3], 'fund:none': [0, 0], 'fund:late': [20, 2] },
    control: { 'control:basic': [12, 1], 'control:plus': [20, 1], 'control:none': [0, 0], 'control:late': [12, 1] },
    dispatch: { 'send:0:0': [0, 1] },
    policy: { 'policy:log': [8, 2], 'policy:drill': [8, 2], 'policy:delegate': [8, 1], 'policy:none': [0, 0] },
    ai: { 'ai:limit': [6, 1], 'ai:raw': [2, 1], 'ai:stop': [0, 0], 'ai:wait': [0, 0] },
    review: { 'review:C': [4, 1], 'review:F': [4, 1], 'review:desk': [0, 1], 'review:skip': [0, 0] },
    accept: { 'accept:service': [0, 1], 'accept:retail': [0, 1], 'accept:it': [0, 1], 'accept:oral': [0, 1], 'accept:wait': [0, 0] },
    end: {},
  };
  for (const delay of [0, 24, 72, 96]) for (let mask = 1; mask < 8; mask++)
    menu.dispatch['send:' + mask + ':' + delay] = [0, 1];

  function price(o, a) {
    const [cost, people] = menu[o.phase][a];
    return { cost, people };
  }
  function blocked(o, a) {
    if (o.ended) return 'ended';
    if (!Object.prototype.hasOwnProperty.call(menu[o.phase], a)) return 'phase';
    if (a.startsWith('audit:') && o.audited.includes(a.slice(6))) return 'done';
    if ((a === 'fund:late' && o.ranges.A) || (a === 'control:late' && o.ranges.C)) return 'noTender';
    const p = price(o, a);
    if (p.cost > o.budget) return 'budget';
    if (p.people > o.people) return 'people';
    return null;
  }
  const legal = o => Object.keys(menu[o.phase]).filter(a => !blocked(o, a));
  function act(state, action) {
    const o = observe(state), reason = blocked(o, action);
    if (reason) throw new Error(action + ' / ' + reason);
    const s = clone(state), p = price(o, action);
    s.budget -= p.cost;
    s.people -= p.people;
    s.history.push({ action, q: o.q, ...p, event: o.event, proof: o.proof, change: o.change, owner: o.owner });
    if (o.phase !== 'audit' || action === 'rush' || o.audited.length === 2) s.index++;
    if (s.index === 3 && !s.combo.CD) {
      const deferred = s.history.find(h => h.action === 'control:late');
      if (deferred) {
        s.budget += deferred.cost;
        deferred.cost = 0;
      }
    }
    if (quarters[s.index] !== o.q) [s.budget, s.people] = limits[quarters[s.index]];
    s.ended = phases[s.index] === 'end';
    return s;
  }

  function settle(s) {
    if (!s.ended) throw new Error('尚未結案');
    const flaws = [], o = observe(s), rows = o.ranges;
    const add = (k, step, type, loss, effect, bit) =>
      flaws.push({ k, step, type, loss, effect, ...(bit ? { bit } : {}) });
    const rush = s.history.findIndex(h => h.action === 'rush');
    const big = ale(rows.A)[0] > ale(rows.B)[0] ? 'A' : 'B';
    const fund = pick(s, 'fund').slice(5);
    const needC = ale(rows.C)[0] / 2 > 12;
    let approved = false;
    for (const [step, h] of s.history.entries()) {
      const [kind, a, b] = h.action.split(':');
      const k1 = (...args) => add('K1', step, ...args);
      const k2 = (...args) => add('K2', step, ...args);
      const k3 = (...args) => add('K3', step, ...args);
      const k4 = (...args) => add('K4', step, ...args);
      const k5 = (...args) => add('K5', step, ...args);
      const k6 = (...args) => add('K6', step, ...args);
      const k7 = (...args) => add('K7', step, ...args);
      const k8 = (...args) => add('K8', step, ...args);

      if (kind === 'rush') k1('rush', 10, '外包加急費 10 萬。第二季末才拿到報告。');
      if (kind === 'fund' && a !== big && a !== 'late') {
        if (a === 'both') {
          k1('crowded', needC ? 34 : 12, '低風險端多花 12 萬，最多只省 6 萬。' +
            (needC ? '本季經費用完，C 無法加裝覆核，多付 22 萬退款。' : ''));
        } else {
          k1('priority', 32, big + ' 沒設防，冒領多賠 32 萬。' +
            (rush >= 0 && !o.audited.includes('AB') ? '採購時只有主管的評語。' : ''));
        }
      }
      if (kind === 'control' && fund !== 'both' && a !== 'late') {
        if (a === 'none' && needC) k2('refund', 22, '退款缺少覆核，多付了 22 萬。基本版一年估計可省 16～24 萬。');
        if (a !== 'none' && !needC) k2('idle', h.cost, '這年沒遇到假退款，年費 ' + h.cost + ' 萬閒置。按原估計，連加強版一年也最多省 7.2 萬。');
        if (a === 'plus' && needC) k2('upgrade', 8, '加價 8 萬，額外只減少一成風險，一年最多再省 4.8 萬。');
      }
      if (kind === 'policy') {
        if (a === 'none') k3('uninsured', 320, '物流中斷損失 400 萬全由公司負擔，比合約自付額多 320 萬。');
        else if (a === 'delegate') k3('liability', 36, '保險賠了 320 萬。但沒人替公司安排補出貨，另付 36 萬違約金。');
        else if (a !== o.proof) k3('denied', 320, '送錯佐證，未達保單條件。保險拒賠 320 萬，400 萬全由公司負擔。');
      }
      if (kind === 'ai') {
        if (a === 'raw') k7('reuse', 30, '整份對話超出核定用途。試辦喊停，清查與刪除副本花 30 萬。');
        if (a === 'limit' && o.supplier === 'reuse') k7('training', 24, '供應商仍把摘要拿去訓練。撤回資料和解約花 24 萬。');
        if (a === 'stop' && o.supplier === 'isolated') k7('missed', 18, '已有符合用途的方案。取消試辦，旺季多付 18 萬加班費。');
        if (a === 'wait') k7('hold', 20, '沒有定案，人工備案也錯過簽約期，臨時調人多花 20 萬。');
      }
      if (kind === 'send') {
        const { breach, mass, material } = h.event;
        const tracks = [
          [1, mass, 72, '數位發展部通報', k5],
          [2, material, 21, '重大訊息', k6],
          [4, breach, 0, '當事人通知', k5],
        ];
        for (const [bit, required, deadline, title, record] of tracks) {
          const sent = Number(a) & bit;
          if (required && (!sent || Number(b) > deadline)) {
            const when = sent ? '延後 ' + b + ' 小時，錯過' : '漏了';
            const effect = bit === 4 ? '會員來不及防範詐騙，公司增派客服。' :
              bit === 2 ? '投資人無法及時得知營運中斷，公司另開說明會。' : '主管機關追查，公司緊急增派人手補件。';
            record(sent ? 'late' : 'omitted', 16, when + title + '。' + effect, bit);
          } else if (!required && sent) {
            record('extra', 6, title + '未達本案啟動條件。多花 6 萬澄清與核對資料。', bit);
          }
        }
      }
      if (kind === 'review' && a !== o.change)
        k8('stale', 26, o.change + ' 的年發生次數估計已翻倍，報表仍用舊數字。緊急補足備援花 26 萬。');
      if (kind === 'accept') {
        approved = o.owner === a;
        if (!approved) k4('unsigned', 18, (a === 'oral' ? '口頭同意沒有留下紀錄。' :
          a === 'wait' ? '年底前沒有送簽。' : '簽核人沒有這份授權。') + '剩餘風險未獲有效核准，延後撥款多付 18 萬。');
      }
    }
    const base = incident(s.combo, 2).base + 80;
    const loss = base + flaws.reduce((n, f) => n + f.loss, 0);
    const mistakes = new Set(flaws.map(f => f.step)).size;
    const lost = mistakes >= 3 || (mistakes >= 2 && loss > 160);
    const actual = residual(o.current, pick(s, 'review') === 'review:' + o.change ? [] :
      [{ action: 'review:' + o.change }], o.proof, o.change);
    // 清查與解約完成後，不再有這條資料流。保留實際發生的清查成本。
    if (pick(s, 'ai') === 'ai:raw' || (o.supplier === 'reuse' && pick(s, 'ai') === 'ai:limit'))
      actual.E = [0, 0, 0, 0];
    return { outcome: !flaws.length ? 'success' : lost ? 'lost' : 'costly',
      flaws, loss, base, approved, actual, big, needC, spend: s.history.reduce((n, h) => n + h.cost, 0) };
  }
  const api = { COMBOS, create, fromCombo, observe, blocked, legal, act, settle, rng, price, ale };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Rules = api;
})(typeof window === 'undefined' ? globalThis : window);
