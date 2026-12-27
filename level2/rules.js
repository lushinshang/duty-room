// 《內網迷宮》。以動作序號為時間軸。每兩步的最後才移動一次。
(function (root) {
  'use strict';
  const incidents = {
    phish: { start: 'desk', fix: 'fido', k: 'K3', account: '林芷安', kind: 'relay' },
    service: { start: 'erp', fix: 'rotate', k: 'K6', account: '庫存同步程式', kind: 'secret' },
    former: { start: 'desk', fix: 'depart', k: 'K6', account: '陳健文', kind: 'left' },
    partner: { start: 'erp', fix: 'vendor', k: 'K6', account: '東安維修', kind: 'tunnel' },
  };
  const COMBOS = [];
  for (const id of Object.keys(incidents)) for (const shift of ['erp', 'lab'])
    for (const job of ['校時', '盤點']) for (const site of ['廠內', '外勤'])
      COMBOS.push({ id, shift, job, site, weight: 1 });

  function rng(seed) {
    let n = seed >>> 0;
    return () => {
      n = (n + 0x6d2b79f5) >>> 0;
      let x = Math.imul(n ^ (n >>> 15), n | 1);
      x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
      return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
    };
  }
  const copy = x => JSON.parse(JSON.stringify(x));
  function fromCombo(combo, seed = null) {
    return {
      combo: { ...combo }, seed, history: [], flaws: [], path: [incidents[combo.id].start],
      stopped: false, scanned: false, ended: false, delay: 0,
      gate: 'flat', keys: 'local', grants: [], moves: [],
    };
  }
  function create(seed) {
    let ticket = rng(seed)() * COMBOS.reduce((n, c) => n + c.weight, 0);
    return fromCombo(COMBOS.find(c => (ticket -= c.weight) < 0), seed);
  }

  // 八種班表只依公開的交接、維護和作業條件輪替，與異常登入的來源無關。
  const duties = [
    { who: '杜明哲', work: '主管要求', role: '研發主管', task: '查閱未公開設計圖', target: 'lab', term: '本班' },
    { who: '邱詠晴', work: '廠商維護', vendor: '明川設備（合約有效）', role: '維修員', task: '每班校正測試台', target: 'lab', term: '常設' },
    { who: '黃彥均', work: '外勤叫料', role: '工程師', task: '查零件庫存', target: 'erp', term: '本班' },
    { who: '方昕', work: '出貨檢驗', role: '品管員', task: '每班確認檢驗結果', target: 'erp', term: '常設' },
    { who: '許心怡', work: '試產支援', role: '試產員', task: '核對一批血氧機的校正值', target: 'lab', term: '本班' },
    { who: '姚寧', work: '調職交接', role: '採購員', task: '核對交接清單上的採購單', target: 'erp', term: '本班' },
    { who: '出貨對帳程式', work: '服務帳號', role: '對帳程式', task: '每班核對出貨單', target: 'erp', term: '常設' },
  ];
  function requests({ shift, job, site }) {
    const list = duties.map(t => ({ ...t, allowed: t.role, signed: '值班經理', device: '公司機，納管合規', slack: 0 }));
    const lab = shift === 'lab', field = site === '外勤', inventory = job === '盤點';
    const offset = 2 * Number(field) + Number(inventory);
    // 前四人輪流交件。可等與趕本批的兩張單中，只有一張由本人簽核。
    const [ready, retry, rush, mobile] = Array.from({ length: 4 }, (_, i) => list[(offset + i) % 4]);
    ready.slack = Number(lab);
    retry.slack = 1;
    const self = lab ? retry : rush;
    self.signed = self.who;

    // 試產與採購其中一人申請其他職務的作業。另一人與對帳程式輪流使用未納管裝置。
    const [outside, staff] = lab ? [list[4], list[5]] : [list[5], list[4]];
    const { task, target, term, role } = duties[offset];
    Object.assign(outside, { task, target, term, allowed: role, slack: Number(field) });
    const [other, unmanaged] = inventory ? [staff, list[6]] : [list[6], staff];
    other.slack = 1 - ready.slack;
    mobile.device = '私人機，未納管';
    unmanaged.device = inventory ? '未納管主機' : mobile.device;
    mobile.slack = Number(inventory && lab !== field);
    unmanaged.slack = 1 - mobile.slack;

    // 八份班表的首張單各自排定，避免同一回合總是同一種處置。
    const start = (lab ? [0, 1, 6, 5] : [4, 4, 3, 2])[offset];
    return list.slice(start).concat(list.slice(0, start));
  }

  const tickets = ['permanent', 'timed', 'return', 'deny'];
  const common = ['logs', 'fido', 'otp', 'rotate', 'depart', 'vendor', 'watch'];
  const keyOps = ['vault', 'local', 'moveKey'];
  const windows = {
    1: ['freeze'], 2: ['freeze'],
    3: ['clock', 'inventory', 'flat', 'seal'],
    5: ['dropERP', 'dropLab', 'keep', 'dropBoth'],
    6: ['passkey', 'push', 'close'],
    7: ['inside', 'field', 'intranet', 'offline'],
  };
  const ACTIONS = [...new Set([...tickets, ...common, ...keyOps, ...Object.values(windows).flat()])];
  const legal = o => o.ended ? [] : o.phase === 'request' ? tickets.slice()
    : [...(windows[o.round] || []), ...(o.round <= 4 ? keyOps : []), ...common];
  const blocked = (o, a) => legal(o).includes(a) ? null : o.ended ? 'ended' : 'unavailable';

  function observe(s) {
    const { shift, job, site } = s.combo;
    const round = Math.min(7, 1 + Math.floor(s.history.length / 2));
    const { account, kind } = incidents[s.combo.id];
    return copy({
      round, shift, job, site, phase: s.history.length % 2 ? 'defense' : 'request',
      request: requests(s.combo)[round - 1], history: s.history, ended: s.ended,
      trace: s.scanned ? { account, kind, path: s.path, moves: s.moves } : null,
      delay: s.delay, gate: s.gate, keys: s.keys, grants: s.grants,
    });
  }

  // 一張單只產生一個直接後果。先判斷職務，再看能否補件，最後看時效。
  function handle(s, t, a, mark) {
    const grant = a === 'permanent' || a === 'timed';
    if (grant) s.grants.push({ who: t.who, target: t.target, term: a });
    if (a === 'return') s.delay++;
    if (t.role !== t.allowed) {
      if (grant) mark('K2', 'scope');
      else if (a === 'return') mark('K2', 'futile', 1);
    } else if (t.who === t.signed || t.device.includes('未納管')) {
      const self = t.who === t.signed;
      const k = self ? 'K4' : 'K7';
      if (grant) mark(k, self ? 'self' : 'device');
      else if (a === 'deny' && t.slack) mark(k, 'noRetry', 1);
      else if (a === 'return' && !t.slack) mark(k, 'late', 1);
    } else if (!grant) {
      mark('K1', a === 'deny' ? 'denied' : 'unneeded', 1);
    } else if (a === 'permanent' && t.term === '本班') mark('K1', 'excess');
    else if (a === 'timed' && t.term === '常設') mark('K1', 'expire', 1);
  }

  // 只在工單實際上線的回合檢查。事後改設定不會回溯抹去已發生的曝險。
  function defend(s, round, a, mark) {
    const incident = incidents[s.combo.id];
    if (a === 'logs') s.scanned = true;
    if (a === incident.fix || a === 'freeze') s.stopped = true;
    if (keyOps.includes(a)) s.keys = a;
    if (a === 'freeze') mark('TIME', 'freeze', 1);
    if (round === 3) {
      if (windows[3].includes(a)) s.gate = a;
      const needed = s.combo.job === '校時' ? 'clock' : 'inventory';
      if (s.gate === 'flat') mark('K5', 'flat');
      else if (s.gate !== needed) mark('K5', 'job', 1);
    }
    if (round === 4 && s.keys !== 'vault') {
      // 封存時才計分。先前選金鑰的那一步可能另有入口或維護事件。
      const prior = keyOps.includes(a) ? -1 : s.history.findLastIndex(h => keyOps.includes(h.action));
      mark('K8', s.keys, 0, s.history.length, prior < 0 ? s.history.length : prior);
    }
    if (round === 5) {
      const dropNew = s.combo.shift === 'erp' ? 'dropERP' : 'dropLab';
      if (a === dropNew || a === 'dropBoth') mark('K6', 'removed', 1);
      const dropOld = s.combo.shift === 'erp' ? 'dropLab' : 'dropERP';
      if (a !== dropOld && a !== 'dropBoth') mark('K6', 'stale');
    }
    if (round === 6 && a !== 'passkey') mark('K3', a === 'close' ? 'closed' : 'portal', a === 'close' ? 1 : 0);
    if (round === 7 && a !== (s.combo.site === '廠內' ? 'inside' : 'field')) {
      const shut = ['offline', 'inside', 'field'].includes(a);
      mark('K7', shut ? 'site' : 'trust', shut ? 1 : 0);
    }

    // 圖上細線只能讀，粗線允許轉接。分段後專用程式仍可連，遭冒用的帳號不能走。
    const at = s.path.at(-1);
    const next = { desk: 'files', erp: 'files', files: 'lab', lab: 'ad', ad: 'backup' }[at];
    const cut = at === 'lab' && s.gate !== 'flat';
    if (next && !s.stopped && !cut) {
      s.path.push(next);
      // 第二回合才查，第一回合用掉了唯一能先取證再處置的機會。
      if (next === 'lab') mark(incident.k, incident.kind, 0, a === 'logs' && s.history[1].action !== 'logs' ? 1 : 3);
    }
    s.moves.push(s.path.at(-1));
  }

  // 營運損失和曝險都由同一份事件帳計算，紀錄以造成後果的那一步為準。
  function act(state, action) {
    const o = observe(state);
    if (blocked(o, action)) throw new Error('無法執行 ' + action);
    const s = copy(state), step = s.history.length;
    function mark(k, type, stall = 0, cause = step, reviewStep = cause) {
      s.flaws.push({ k, step: cause, reviewStep, type, stall });
    }
    if (o.phase === 'request') handle(s, o.request, action, mark);
    else defend(s, o.round, action, mark);
    s.history.push({ action, round: o.round, ticket: o.phase === 'request' ? o.request : null });
    s.ended = step === 13;
    return s;
  }

  function settle(s) {
    if (!s.ended) throw new Error('尚未交班');
    const { kind, account, fix } = incidents[s.combo.id];
    const fixedAt = s.history.findIndex(h => h.action === fix);
    // 依發生順序記住首次失守，不讓後來的代價搶走主因。
    let stalls = 0, risks = 0, lostIndex = null;
    for (const [index, f] of s.flaws.entries()) {
      const count = f.stall ? ++stalls : ++risks;
      if (lostIndex === null && (count === 3 || (f.type === 'local' && s.path.includes('backup')))) lostIndex = index;
    }
    const leaked = s.path.includes('backup') && s.flaws.some(f => f.type === 'local');
    const lostAt = lostIndex === null ? null : s.flaws[lostIndex].step;
    return copy({ fixedAt, lostAt, lostIndex, outcome: lostAt !== null ? 'lost' : s.flaws.length ? 'costly' : 'success',
      flaws: s.flaws, risks, stalls, path: s.path, moves: s.moves, leaked, account, kind });
  }

  const api = { COMBOS, ACTIONS, create, fromCombo, observe, legal, blocked, act, settle, rng };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Rules = api;
})(typeof window !== 'undefined' ? window : globalThis);
