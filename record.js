// 遊玩紀錄：首頁和各關共用。除了 load / save，其餘都是純函式。
(function (root) {
  'use strict';
  const KEY = 'duty-room';
  const OUTCOMES = ['success', 'costly', 'lost'];
  const GAPS = [3, 7]; // 犯錯後第 3 天複習；答對後再隔 7 天確認一次

  // before：舊版只留下總數、沒有日期的紀錄（都是第 1 關）
  const blank = () => ({ app: KEY, version: 2, before: { plays: 0, outcomes: { success: 0, costly: 0, lost: 0 }, k: {} }, rounds: [], answers: [] });

  // —— 檢查外來資料：只留下認得的欄位，不合格就回傳 null ——
  const isCount = (n) => Number.isInteger(n) && n >= 0 && n < 1e6;
  const isK = (k) => typeof k === 'string' && /^K\d{1,2}$/.test(k);
  const isDate = (at) => typeof at === 'string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(at) && !isNaN(Date.parse(at)) && new Date(at).toISOString() === at; // 擋下 2/31 這種日期
  const isSeed = (n) => typeof n === 'number' && isFinite(n) && n >= 0; // 局號可由網址指定，不限大小
  const isObject = (x) => Boolean(x) && typeof x === 'object' && !Array.isArray(x);
  function clean(raw) {
    if (!isObject(raw)) return null;
    const old = raw.version === undefined ? raw : raw.version === 2 && raw.app === KEY ? raw.before : null;
    if (!isObject(old) || !isCount(old.plays) || !isObject(old.outcomes) || !isObject(old.k)) return null;
    if (!OUTCOMES.every((x) => isCount(old.outcomes[x])) || !Object.keys(old.k).every((k) => isK(k) && isCount(old.k[k]))) return null;
    const out = blank();
    out.before.plays = old.plays;
    for (const x of OUTCOMES) out.before.outcomes[x] = old.outcomes[x];
    for (const k of Object.keys(old.k)) out.before.k[k] = old.k[k];
    if (raw.version === undefined) return out;
    if (!Array.isArray(raw.rounds) || !Array.isArray(raw.answers)) return null;
    const common = (x) => isObject(x) && isDate(x.at) && isCount(x.level) && Array.isArray(x.ks) && x.ks.every(isK);
    if (!raw.rounds.every((x) => common(x) && isSeed(x.seed) && OUTCOMES.includes(x.outcome))) return null;
    if (!raw.answers.every((x) => common(x) && typeof x.q === 'string' && /^[A-Z]\d{1,2}$/.test(x.q) && typeof x.ok === 'boolean')) return null;
    out.rounds = raw.rounds.map((x) => ({ at: x.at, level: x.level, seed: x.seed, outcome: x.outcome, ks: x.ks.slice() }));
    out.answers = raw.answers.map((x) => ({ at: x.at, level: x.level, q: x.q, ok: x.ok, ks: x.ks.slice() }));
    return out;
  }
  function parse(text) {
    try { return clean(JSON.parse(text)); } catch (e) { return null; }
  }

  // —— 統計 ——
  function summary(record, level) {
    const mine = (x) => level === undefined || x.level === level;
    const s = { plays: 0, outcomes: { success: 0, costly: 0, lost: 0 }, k: {}, answered: 0, correct: 0 };
    if (level === undefined || level === 1) {
      s.plays = record.before.plays;
      Object.assign(s.outcomes, record.before.outcomes);
      Object.assign(s.k, record.before.k);
    }
    for (const r of record.rounds.filter(mine)) {
      s.plays++;
      s.outcomes[r.outcome]++;
      for (const k of r.ks) s.k[k] = (s.k[k] || 0) + 1;
    }
    for (const a of record.answers.filter(mine)) { s.answered++; if (a.ok) s.correct++; }
    return s;
  }

  // 使用者所在時區的日期序號，差 1 就是隔一天
  const day = (at) => { const d = new Date(at); return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5; };

  // —— 待複習的觀念，最該先複習的排前面 ——
  function review(record) {
    const weak = {};
    const id = (level, k) => level + ':' + k;
    for (const k of Object.keys(record.before.k)) {
      if (record.before.k[k]) weak[id(1, k)] = { level: 1, k, wrong: record.before.k[k], last: null, stage: 0, due: 0 };
    }
    const events = record.rounds.map((r) => ({ at: r.at, level: r.level, ks: r.ks, ok: false }))
      .concat(record.answers).sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0));
    for (const e of events) {
      for (const k of e.ks) {
        const w = weak[id(e.level, k)];
        if (!e.ok) {
          weak[id(e.level, k)] = { level: e.level, k, wrong: (w ? w.wrong : 0) + 1, last: e.at, stage: 0, due: day(e.at) + GAPS[0] };
        } else if (w && w.stage < GAPS.length && day(e.at) >= w.due) {
          // 還沒到期就答對不算，剛看過解答時答對證明不了什麼
          w.stage++;
          w.due = day(e.at) + GAPS[w.stage];
        }
      }
    }
    return Object.values(weak).filter((w) => w.stage < GAPS.length).sort((a, b) => a.due - b.due || b.wrong - a.wrong);
  }

  // 替到期的觀念挑題，最多 3 題；優先出最久沒做過的
  function pickReview(record, level, questions, now) {
    const seen = {};
    for (const a of record.answers) if (a.level === level && !(seen[a.q] > a.at)) seen[a.q] = a.at;
    const picked = [];
    for (const w of review(record)) {
      if (picked.length === 3) break;
      if (w.level !== level || w.due > day(now) || picked.some((q) => q.k.includes(w.k))) continue;
      const pool = questions.filter((q) => q.k.includes(w.k)).sort((a, b) => ((seen[a.id] || '') < (seen[b.id] || '') ? -1 : 1));
      if (pool.length) picked.push(pool[0]);
    }
    return picked;
  }

  // —— 存取瀏覽器 ——
  let memory = blank();
  let stored = true;
  function load() {
    if (!stored) return memory; // 上次沒寫進去，瀏覽器裡的是舊資料
    try {
      const text = localStorage.getItem(KEY);
      if (text === null) return blank();
      const record = parse(text);
      if (!record) localStorage.setItem(KEY + '-unreadable', text); // 讀不懂的先留一份，免得下次存檔蓋掉
      return record || blank();
    } catch (e) { return memory; }
  }
  // 回傳有沒有真的存進瀏覽器；停用儲存時只保留到關閉頁面
  function save(record) {
    memory = record;
    try { localStorage.setItem(KEY, JSON.stringify(record)); stored = true; } catch (e) { stored = false; }
    return stored;
  }

  const api = { blank, clean, parse, summary, day, review, pickReview, load, save };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Record = api;
})(typeof window !== 'undefined' ? window : globalThis);
