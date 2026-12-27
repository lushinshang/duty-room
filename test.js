// 共用紀錄的測試：node test.js
'use strict';
const assert = require('node:assert/strict');
const X = require('./record.js');
const C = require('./level1/content.js');
let failed = 0;
function check(name, fn) {
  try { fn(); console.log('✓ ' + name); } catch (e) { failed++; console.log('✗ ' + name + '\n  ' + e.message); }
}
const at = (d, h = 12) => new Date(2027, 0, d, h).toISOString();
const round = (d, ks, h) => ({ at: at(d, h), level: 1, seed: 7, outcome: 'costly', ks });
const answer = (d, q, ok, h) => ({ at: at(d, h), level: 1, q, ok, ks: C.QUIZ.find((x) => x.id === q).k });
const make = (rounds, answers) => Object.assign(X.blank(), { rounds, answers });
const due = (r, d) => X.review(r).filter((w) => w.due <= X.day(at(d))).map((w) => w.k);
const copy = (x) => JSON.parse(JSON.stringify(x));
const OLD = { plays: 4, outcomes: { success: 1, costly: 2, lost: 1 }, k: { K1: 3 }, lastQuiz: ['R1', 'M1', 'V1'] };

check('舊版紀錄會保留總數，不捏造日期', () => {
  const r = X.clean(OLD);
  assert.equal(X.summary(r, 1).plays, 4); assert.equal(X.summary(r, 1).k.K1, 3);
  assert.deepEqual(r.rounds, []);
  const w = X.review(r); assert.equal(w[0].k, 'K1'); assert.equal(w[0].last, null); assert.deepEqual(due(r, 1), ['K1']);
});
check('匯出再匯入，內容完全相同', () => {
  const r = make([round(1, ['K1', 'K6'])], [answer(1, 'R1', false), answer(5, 'V3', true)]);
  r.before = X.clean(OLD).before;
  assert.deepEqual(X.parse(JSON.stringify(r)), r);
});
check('不合格的檔案一律拒絕', () => {
  const good = make([round(1, ['K1'])], [answer(1, 'R1', false)]);
  const bad = [
    (r) => { r.version = 3; }, (r) => { r.app = 'x'; }, (r) => { delete r.rounds; }, (r) => { r.before.plays = '<img src=x onerror=alert(1)>'; },
    (r) => { r.before.k['<b>'] = 1; }, (r) => { r.before.outcomes.lost = -1; }, (r) => { r.rounds[0].ks = ['<b>']; }, (r) => { r.rounds[0].at = '昨天'; },
    (r) => { r.rounds[0].at = '2027-99-01T00:00:00.000Z'; }, (r) => { r.rounds[0].at = '2027-02-31T00:00:00.000Z'; }, (r) => { r.rounds[0].seed = '<b>'; }, (r) => { r.rounds[0].outcome = 'constructor'; }, (r) => { r.answers[0].ok = 'true'; },
    (r) => { r.answers[0].q = '<b>'; }, (r) => { r.answers[0] = null; }, (r) => { r.before = null; },
  ];
  for (const f of bad) { const r = copy(good); f(r); assert.equal(X.clean(r), null, String(f)); }
  for (const text of ['', '[]', 'null', '3', '{}', '{"plays":1', '{"a":1}']) assert.equal(X.parse(text), null, text);
});
check('網址指定的大局號也能存回來', () => {
  for (const seed of [1000000, 1e15, 1.5]) { const r = make([Object.assign(round(1, ['K1']), { seed })], []); assert.deepEqual(X.parse(JSON.stringify(r)), r); }
});
check('儲存空間滿了，新紀錄在關閉頁面前仍讀得到', () => {
  const old = JSON.stringify(X.blank());
  globalThis.localStorage = { getItem: () => old, setItem: () => { throw new Error('QuotaExceeded'); } };
  const r = make([round(1, ['K1'])], []);
  assert.equal(X.save(r), false); assert.deepEqual(X.load(), r);
  // 空間恢復後改回讀寫瀏覽器
  globalThis.localStorage.setItem = () => {};
  assert.equal(X.save(r), true); assert.deepEqual(X.load(), X.blank());
  delete globalThis.localStorage;
});
check('讀不懂的舊資料會留備份，不會直接被蓋掉', () => {
  const box = { 'duty-room': '{"version":2,"rounds":[{"seed":null}]}' };
  globalThis.localStorage = { getItem: (k) => (k in box ? box[k] : null), setItem: (k, v) => { box[k] = v; } };
  const text = box['duty-room'];
  X.save(Object.assign(X.load(), {}));
  assert.equal(box['duty-room-unreadable'], text); assert.deepEqual(X.load(), X.blank());
  delete globalThis.localStorage;
});
check('不認得的欄位不會被帶進來', () => {
  const r = Object.assign(copy(make([round(1, ['K1'])], [])), { extra: 1 }); r.rounds[0].note = 'x';
  assert.deepEqual(X.clean(r), make([round(1, ['K1'])], []));
});
check('犯錯後第 3 天才到期，以日期計算', () => {
  const r = make([round(1, ['K1'], 23)], []);
  assert.deepEqual(due(r, 3), []); assert.deepEqual(due(r, 4), ['K1']);
});
check('到期前答對不算，到期後答對改為 7 天後', () => {
  const early = make([round(1, ['K7'])], [answer(1, 'V1', true, 13), answer(3, 'V1', true)]);
  assert.deepEqual(due(early, 4), ['K7']);
  const once = make([round(1, ['K7'])], [answer(4, 'V1', true)]);
  assert.deepEqual(due(once, 10), []); assert.deepEqual(due(once, 11), ['K7']);
});
check('兩次到期都答對就不再提醒；再犯錯重新開始', () => {
  const list = [answer(4, 'V1', true), answer(11, 'V1', true)];
  assert.deepEqual(X.review(make([round(1, ['K7'])], list)), []);
  const again = make([round(1, ['K7']), round(12, ['K7'])], list);
  assert.deepEqual(due(again, 14), []); assert.deepEqual(due(again, 15), ['K7']); assert.equal(X.review(again)[0].wrong, 2);
});
check('題目答錯會列入複習；沒錯過的觀念答對不會', () => {
  assert.deepEqual(due(make([], [answer(1, 'V2', false)]), 4), ['K3']);
  assert.deepEqual(X.review(make([], [answer(1, 'V2', true)])), []);
});
check('每個觀念到期都有題目可出，且最多 3 題、不重複', () => {
  const ks = Object.keys(C.KNOWLEDGE);
  for (const k of ks) assert.ok(X.pickReview(make([round(1, [k])], []), 1, C.QUIZ, at(4))[0].k.includes(k), k);
  const all = X.pickReview(make([round(1, ks)], []), 1, C.QUIZ, at(4));
  assert.equal(all.length, 3); assert.equal(new Set(all).size, 3);
  assert.deepEqual(X.pickReview(make([round(1, ks)], []), 1, C.QUIZ, at(3)), []);
});
check('同一觀念優先出最久沒做過的題', () => {
  const r = make([round(6, ['K3'])], [answer(1, 'V2', true), answer(2, 'V3', true)]);
  assert.equal(X.pickReview(r, 1, C.QUIZ, at(9))[0].id, 'V2');
  r.answers.push(answer(3, 'V2', true));
  assert.equal(X.pickReview(r, 1, C.QUIZ, at(9))[0].id, 'V3');
});
check('不同關卡的同名觀念分開計算', () => {
  const r = make([round(1, ['K1']), Object.assign(round(1, ['K1']), { level: 2 })], []);
  assert.equal(X.review(r).length, 2); assert.equal(X.summary(r, 1).plays, 1); assert.equal(X.summary(r).plays, 2);
});

console.log(failed ? '\n未通過 ' + failed + ' 項' : '\n全部通過');
process.exitCode = failed ? 1 : 0;
