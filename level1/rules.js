// 《勒索之夜》規則：純函式，不碰畫面。瀏覽器與 Node 共用同一份。
(function (root) {
  'use strict';

  const BACKUPS = [6, 18, 72]; // 事故前幾小時
  const LIMITS = { budget: 16, report: 60, rto: 140, mtd: 200, contain: 10 };

  // w：權重（合計 100）、intrusion：事故前幾小時被入侵、bad：損壞的備份
  const SCENARIOS = {
    A: { w: 25, rpo: 12, intrusion: 3, bad: [] },
    B: { w: 20, rpo: 12, intrusion: 10, bad: [] },
    C: { w: 15, rpo: 24, intrusion: 10, bad: [] },
    D: { w: 20, rpo: 24, intrusion: 20, bad: [] },
    E: { w: 5, rpo: 24, intrusion: 3, bad: [6] },
    F: { w: 10, rpo: 24, intrusion: 10, bad: [18] },
    G: { w: 5, rpo: 12, intrusion: 3, bad: [6] },
  };

  // 28 種組合與整數權重（合計 1000）。系統 0 最急；dependent 是「要等另一套先恢復」的系統。
  const COMBOS = [];
  for (const id of Object.keys(SCENARIOS)) {
    for (const controllable of [true, false]) {
      for (const dependent of [0, 1]) {
        COMBOS.push({ id, controllable, dependent, weight: SCENARIOS[id].w * (controllable ? 3 : 2) });
      }
    }
  }

  function rng(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function fromCombo(combo, seed) {
    return {
      seed: seed === undefined ? null : seed,
      scenario: combo.id,
      controllable: combo.controllable,
      dependent: combo.dependent,
      time: 0,
      budget: LIMITS.budget,
      containedAt: null,
      poweredOff: false,
      memory: false,
      memoryLost: false,
      logs: false,
      intrusion: null, // 查出後才有值
      reportedAt: null,
      checks: {}, // 備份 → true 完好／false 損壞
      infected: true,
      entryPatched: false,
      spread: false,
      approved: false,
      restored: [null, null],
      recoveredAt: null,
      ended: null, // finish／time／budget／concede
      history: [], // 公開紀錄
      flaws: [], // 隱藏紀錄，結束後才給看
    };
  }

  function create(seed) {
    let pick = rng(seed)() * COMBOS.reduce((sum, c) => sum + c.weight, 0);
    for (const combo of COMBOS) {
      pick -= combo.weight;
      if (pick < 0) return fromCombo(combo, seed);
    }
  }

  // 玩家看得到的一切。畫面與策略只能用這個，不能直接讀 state。
  function observe(s) {
    return {
      time: s.time,
      budget: s.budget,
      controllable: s.controllable,
      dependent: s.dependent,
      rpo: SCENARIOS[s.scenario].rpo,
      rto: LIMITS.rto,
      mtd: LIMITS.mtd,
      backups: BACKUPS.slice(),
      contained: s.containedAt !== null,
      poweredOff: s.poweredOff,
      memory: s.memory,
      memoryLost: s.memoryLost,
      logs: s.logs,
      intrusion: s.intrusion,
      reportedAt: s.reportedAt,
      checks: Object.assign({}, s.checks),
      infected: s.infected,
      entryPatched: s.entryPatched,
      spread: s.spread,
      approved: s.approved,
      restored: s.restored.slice(),
      recoveredAt: s.recoveredAt,
      ended: s.ended,
      history: s.history.map((h) => Object.assign({}, h)),
    };
  }

  // 依「已經查出的資訊」，RPO 內是否已確定沒有可用備份
  function approvalNeeded(o) {
    if (o.intrusion === null) return false;
    return !o.backups.some((b) => b <= o.rpo && b > o.intrusion && o.checks[b] !== false);
  }

  function price(o, action) {
    switch (action.split(':')[0]) {
      case 'analyze': return { time: o.memory ? 10 : 20, cost: 1 };
      case 'report': return { time: 10, cost: 0 };
      case 'approve': return { time: approvalNeeded(o) ? 10 : 20, cost: 0 };
      case 'eradicate': return o.spread ? { time: 40, cost: 4 } : { time: 20, cost: 2 };
      case 'restore': return { time: 20, cost: 2 };
      case 'finish': case 'concede': return { time: 0, cost: 0 };
      default: return { time: 10, cost: 1 };
    }
  }

  // 不能做的原因；可以做則回傳 null。
  // 只擋「物理上做不到」的事；可能害到自己的選擇一律不擋、也不提示。
  function blocked(o, action) {
    const [kind, a] = action.split(':');
    if (o.ended) return 'ended';
    if (kind === 'concede') return o.recoveredAt === null ? null : 'recovered';
    if (kind === 'finish') return o.recoveredAt === null ? 'notRecovered' : null;
    if (o.recoveredAt !== null && kind !== 'report') return 'recovered';
    if (kind === 'isolate') {
      if (o.contained) return 'contained';
      if (!o.controllable) return 'noControl';
    }
    if (kind === 'poweroff' && o.poweredOff) return 'done';
    if (kind === 'memory') {
      if (o.memory) return 'done';
      if (o.poweredOff) return 'off';
      if (o.memoryLost) return 'wiped';
    }
    if (kind === 'logs' && o.logs) return 'done';
    if (kind === 'analyze') {
      if (o.intrusion !== null) return 'done';
      if (!o.memory && !o.logs) return 'noEvidence';
    }
    if (kind === 'report' && o.reportedAt !== null) return 'done';
    if (kind === 'verify' && o.checks[a] !== undefined) return 'done';
    if (kind === 'eradicate') {
      if (!o.contained) return 'notContained';
      if (!o.infected && (o.entryPatched || o.intrusion === null)) return 'done';
    }
    if (kind === 'approve' && o.approved) return 'done';
    if (kind === 'restore') {
      if (!o.contained) return 'notContained';
      if (o.restored[a] !== null) return 'done';
    }
    return price(o, action).cost > o.budget ? 'budget' : null;
  }

  const ACTIONS = ['isolate', 'poweroff', 'memory', 'logs', 'analyze', 'report']
    .concat(BACKUPS.map((b) => 'verify:' + b), ['eradicate', 'approve'])
    .concat(...[0, 1].map((i) => BACKUPS.map((b) => 'restore:' + i + ':' + b)), ['finish']);

  const legal = (o) => ACTIONS.filter((a) => blocked(o, a) === null);

  // 恢復兩套系統至少還需要多少；只用公開資訊計算
  function minimumLeft(o) {
    const systems = o.restored.filter((r) => r === null).length;
    let time = systems * 20;
    let cost = systems * 2;
    if (!o.contained) { time += 10; cost += 1; }
    if (o.infected || !o.entryPatched) {
      const e = price(o, 'eradicate');
      time += e.time; cost += e.cost;
    }
    if (!o.entryPatched && o.intrusion === null) {
      if (o.memory || o.logs) {
        const analysis = price(o, 'analyze');
        time += analysis.time; cost += analysis.cost;
      } else {
        // 取證加分析。記憶體已不可用時，只能匯出日誌再分析。
        time += o.poweredOff || o.memoryLost ? 30 : 20;
        cost += 2;
      }
    }
    return { time, cost };
  }

  function act(state, action) {
    const before = observe(state);
    if (action !== 'concede' && !ACTIONS.includes(action)) throw new Error('unknown action: ' + action);
    const reason = blocked(before, action);
    if (reason) throw new Error('blocked action: ' + action + ' (' + reason + ')');

    const s = JSON.parse(JSON.stringify(state));
    const sc = SCENARIOS[s.scenario];
    const { time, cost } = price(before, action);
    const step = s.history.length;
    const [kind, a, b] = action.split(':');
    const flaw = (type, k, detail) => s.flaws.push({ type, k, step, ...detail });
    let result = 'ok';

    s.time += time;
    s.budget -= cost;

    if (kind === 'isolate') s.containedAt = s.time;
    if (kind === 'poweroff') {
      s.poweredOff = true;
      if (s.containedAt === null) s.containedAt = s.time;
      if (!s.memory && !s.memoryLost) {
        s.memoryLost = true;
        if (s.controllable) flaw('memoryLost', 'K1');
      }
    }
    if (kind === 'memory') s.memory = true;
    if (kind === 'logs') s.logs = true;
    if (kind === 'analyze') s.intrusion = sc.intrusion;
    if (kind === 'report') s.reportedAt = s.time;
    if (kind === 'verify') {
      s.checks[a] = !sc.bad.includes(Number(a));
      result = s.checks[a] ? 'intact' : 'damaged';
    }
    if (kind === 'eradicate') {
      s.infected = false;
      s.entryPatched = s.intrusion !== null;
      result = s.entryPatched ? 'patched' : 'entryUnknown';
      if (!s.memory && !s.memoryLost) {
        s.memoryLost = true;
        if (s.controllable) flaw('memoryLost', 'K2');
      }
    }
    if (kind === 'approve') {
      s.approved = true;
      result = approvalNeeded(before) ? 'quick' : 'slow';
    }
    if (kind === 'restore') {
      const i = Number(a);
      const backup = Number(b);
      if (sc.bad.includes(backup)) {
        result = 'damaged';
        s.checks[backup] = false;
        flaw('restoreFailed', 'K5', { knownDamaged: before.checks[backup] === false });
      } else if (i === s.dependent && s.restored[1 - i] === null) {
        result = 'dependency';
        flaw('restoreFailed', 'K7');
      } else if (s.infected || !s.entryPatched || backup < sc.intrusion) {
        result = 'reinfected';
        if (s.infected) flaw('reinfected', 'K4');
        else if (!s.entryPatched) flaw('reinfected', 'K2');
        if (backup < sc.intrusion) flaw('reinfected', 'K6');
        s.infected = true;
        s.restored = [null, null];
        // 先前的還原已作廢，用哪份備份以最後恢復的為準
        s.flaws = s.flaws.filter((f) => f.k !== 'K8');
      } else {
        result = 'restored';
        s.restored[i] = backup;
        if (backup > bestBackup(s.scenario)) flaw('olderBackup', 'K8');
        if (backup > sc.rpo && !s.approved) flaw('notApproved', 'K8');
        if (s.restored.every((r) => r !== null)) s.recoveredAt = s.time;
      }
    }

    let spreadNow = false;
    if (!s.spread && (s.containedAt === null ? s.time : s.containedAt) > LIMITS.contain) {
      s.spread = spreadNow = true;
      flaw('spread', 'K1');
    }
    s.history.push({ action, start: before.time, end: s.time, cost, result, spread: spreadNow });

    if (kind === 'finish' || kind === 'concede') s.ended = kind;
    else if (s.recoveredAt === null || s.recoveredAt > LIMITS.mtd) {
      const left = minimumLeft(observe(s));
      if (s.recoveredAt !== null || s.time + left.time > LIMITS.mtd) s.ended = 'time';
      else if (left.cost > s.budget) s.ended = 'budget';
    }
    return s;
  }

  // 早於入侵且完好的最近一份
  function bestBackup(id) {
    const sc = SCENARIOS[id];
    return BACKUPS.find((b) => b > sc.intrusion && !sc.bad.includes(b));
  }

  // 保留整局的實際選擇，只扣掉已做的根除加價，剩餘工作也按未擴散計價。
  function feasibleWithoutSpread(s, minute) {
    const normal = { ...observe(s), spread: false };
    const base = price(normal, 'eradicate');
    const left = minimumLeft(normal);
    let time = s.recoveredAt ?? s.time;
    let budget = s.budget;
    for (const h of s.history) {
      if (h.action !== 'eradicate') continue;
      time -= h.end - h.start - base.time;
      budget += h.cost - base.cost;
    }
    return time + left.time <= minute && left.cost <= budget;
  }

  // 結算。只能在結束後呼叫，隱藏資訊從這裡才公開。
  function settle(s) {
    if (!s.ended) throw new Error('not ended');
    const sc = SCENARIOS[s.scenario];
    const flaws = s.flaws.slice();
    const last = s.history.length - 1;
    const recovered = s.recoveredAt !== null && s.recoveredAt <= LIMITS.mtd;
    // 重播整局，找出「哪一步之後就來不及了」。那一步之前的還原失誤才是原因；沒有就是時間管理。
    const wasted = flaws.filter((f) => f.type === 'reinfected' || f.type === 'restoreFailed');
    const delay = (type, minute) => {
      const spread = flaws.find((f) => f.type === 'spread');
      if (spread && feasibleWithoutSpread(s, minute)) {
        flaws.push({ type, k: spread.k, step: spread.step });
        return;
      }
      let replay = fromCombo({ id: s.scenario, controllable: s.controllable, dependent: s.dependent });
      const tooLate = s.history.findIndex((h) => {
        replay = act(replay, h.action);
        const left = minimumLeft(observe(replay));
        return replay.time + left.time > minute || left.cost > replay.budget;
      });
      const step = tooLate < 0 ? last : tooLate;
      const causes = wasted.filter((f) => f.step <= step);
      for (const c of causes.length ? causes : [{ k: 'TIME', step }]) flaws.push({ type, k: c.k, step: c.step });
    };

    if (recovered && s.recoveredAt > LIMITS.rto) delay('overRto', LIMITS.rto);
    if (!recovered && s.ended !== 'concede') delay('lost', LIMITS.mtd);
    if (!recovered && s.ended === 'concede') flaws.push({ type: 'conceded', k: 'TIME', step: last });
    if (s.reportedAt === null ? s.time > LIMITS.report : s.reportedAt > LIMITS.report) {
      const i = s.history.findIndex((h) => h.action === 'report');
      flaws.push({ type: s.reportedAt === null ? 'notReported' : 'lateReport', k: 'K3', step: i < 0 ? last : i });
    }

    return {
      outcome: !recovered ? 'lost' : flaws.length ? 'costly' : 'success',
      ended: s.ended,
      flaws,
      best: bestBackup(s.scenario),
      intrusion: sc.intrusion,
      bad: sc.bad.slice(),
      rpo: sc.rpo,
      recoveredAt: s.recoveredAt,
      reportedAt: s.reportedAt,
      restored: s.restored.slice(),
    };
  }

  const api = { BACKUPS, LIMITS, SCENARIOS, COMBOS, ACTIONS, rng, create, fromCombo, observe, price, blocked, legal, act, settle };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Rules = api;
})(typeof window !== 'undefined' ? window : globalThis);
