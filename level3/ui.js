(function () {
  'use strict';
  const R = window.Rules, C = window.Levels[3], S = window.Shell;
  const game = S.create(3, { begin, intro });
  const app = document.getElementById('app');
  const esc = S.esc;
  let state, seed;
  const names = { A: '點數冒領', B: '禮券冒領', C: '假退款', D: '物流停擺', E: '客服助理', F: '庫存錯置' };
  // 主管的評等是起點，沒有用到情境或種子。次數在前，衝擊在後。
  const opinion = { A: '高高', B: '低低', C: '高中', D: '低高', E: '中中', F: '中低' };
  const people = { service: '客服處長', retail: '營運處長' };
  const evidence = { log: '異地備份紀錄', drill: '復原演練報告' };
  const headings = {
    audit: '第一季，先查哪兩項？', fund: '先保點數，還是禮券？', control: '退款要多一道覆核嗎？',
    policy: '一次停擺，公司扛得住嗎？', ai: '客服 AI 要上線了嗎？',
    dispatch: '事故來電，今天週一 10:00', review: '年末盤點，哪裡變了？', accept: '誰來簽這本清冊？',
  };
  const labels = {
    'audit:AB': '查 A、B 的冒領紀錄', 'audit:CD': '查 C、D 的退款與停運成本',
    'audit:EF': '查 E、F 的資料用途與庫存紀錄', rush: '剩下的交外部加急評估',
    'fund:A': '只保 A 點數', 'fund:B': '只保 B 禮券', 'fund:both': '兩邊都裝', 'fund:none': '維持原流程',
    'fund:late': '預留一套，依季末報告選年度損失較高者',
    'control:basic': '基本版，年次數減 50%', 'control:plus': '加強版，年次數減 60%',
    'control:none': '沿用原審核流程', 'control:late': '預留基本版，季末估計至少省 12 萬才買',
    'policy:log': '投保，交備份紀錄，公司安排補出貨', 'policy:drill': '投保，交演練報告，公司安排補出貨',
    'policy:delegate': '投保，備齊指定文件，補出貨也交保險公司', 'policy:none': '接受全額自付，自己補出貨',
    'ai:limit': '限用訂單狀態摘要，依原約試辦', 'ai:stop': '取消導入，簽妥人工備案',
    'ai:raw': '串接完整對話，依原約上線', 'ai:wait': '保留名額，下年再議',
    'review:C': '重算全表，另查 C 退款量', 'review:F': '重算全表，另查 F 庫存量',
    'review:desk': '依原業務量重算全表', 'review:skip': '只附採購單與年初報告',
    'accept:retail': '營運處長簽准並歸檔', 'accept:service': '客服處長簽准並歸檔',
    'accept:it': '資安長自行簽准並歸檔', 'accept:oral': '授權主管口頭同意，不歸檔', 'accept:wait': '留到明年再送',
  };
  const pair = xs => xs[0] === xs[1] ? String(xs[0]) : xs.join('～');
  const tracks = mask => ['報數位部', '發重大訊息', '通知當事人'].filter((_, i) => mask & (1 << i)).join('＋') || '三項都不送';
  function title(a) {
    if (labels[a]) return labels[a];
    const [, mask, delay] = a.split(':');
    return (Number(delay) ? '等 ' + delay + ' 小時後，' : '') + tracks(Number(mask));
  }

  // 刻度分段，保留低頻區。相近的字母以引線錯開，實心小點留在原座標。
  const xs = [0, 0.02, 0.1, 0.5, 1, 3, 5], ys = [0, 10, 20, 40, 100, 500];
  function scale(stops, value) {
    const i = stops.findIndex(x => x >= value);
    if (i < 0) return stops.length - 1;
    return i ? i - 1 + (value - stops[i - 1]) / (stops[i] - stops[i - 1]) : 0;
  }
  function point(id, r) {
    const level = { 低: 1, 中: 2.9, 高: 4.7 };
    const [x, y] = r ? [scale(xs, r[3]), scale(ys, r[1])] : [...opinion[id]].map(k => level[k]);
    return [46 + 47 * x, 215 - 35 * y];
  }
  const text = (x, y, str, attrs = '') => '<text x="' + x + '" y="' + y + '" ' + attrs + '>' + esc(str) + '</text>';
  const line = (x, y, u, v, color, dash = '') => '<path d="M' + x + ' ' + y + ' L' + u + ' ' + v + '" stroke="' + color + '" ' + dash + '/>';
  const dot = (x, y, r, fill) => '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + fill + '"/>';
  function chart(rows, initial = {}) {
    const label = [], pins = [], used = [];
    const qualitative = !Object.keys(rows).length;
    let back = text(12, 19, qualitative ? '衝擊 ↑ 主管初估' : '衝擊 ↑ 單次萬元') + text(339, 260, qualitative ? '可能性 → 主管初估' : '可能性 → 年發生次數', 'text-anchor="end"');
    xs.forEach((n, i) => {
      const x = 46 + i * 47;
      back += line(x, 32, x, 215, '#375362') + text(x, 237, qualitative ? ({ 1: '低', 3: '中', 5: '高' }[i] || '') : n, 'text-anchor="middle"');
    });
    ys.forEach((n, i) => {
      const y = 215 - i * 35;
      back += line(46, y, 338, y, '#375362') + text(36, y + 5, qualitative ? ({ 1: '低', 3: '中', 5: '高' }[i] || '') : n, 'text-anchor="end"');
    });
    for (const id of Object.keys(names)) {
      const r = rows[id], color = r ? '#94ded1' : '#ffd27a';
      label.push(id + names[id] + (r ? '年次數上端 ' + r[3] + ' 次，每次估至 ' + r[1] + ' 萬' : '主管估次數與衝擊為' + opinion[id]));
      const [x, y] = point(id, r);
      if (initial[id]) {
        const [u, v] = point(id, initial[id]);
        if (x !== u || y !== v) back += dot(u, v, 4, '#e9f4fa') + line(u, v, x, y, '#e9f4fa', 'stroke-dasharray="4 3" stroke-width="2"');
      }
      let px = x, py = y;
      const free = (a, b) => used.every(([u, v]) => Math.hypot(a - u, b - v) >= 28);
      if (!free(x, y)) {
        const positions = [];
        for (let i = 53; i <= 328; i += 5) for (let j = 36; j <= 211; j += 5)
          if (free(i, j)) positions.push([i, j, Math.hypot(x - i, y - j)]);
        [px, py] = positions.sort((a, b) => a[2] - b[2])[0];
        back += line(px, py, x, y, color) + dot(x, y, 3, color);
      }
      used.push([px, py]);
      pins.push(dot(px, py, 12, color) + text(px, py + 5, id, 'class="pin" text-anchor="middle"'));
    }
    return '<svg class="chart" viewBox="0 0 354 270" role="img" aria-label="風險地圖。' + esc(label.join('。')) + '">' + back + pins.join('') + '</svg>';
  }
  function ledger(rows, active = '') {
    return '<table class="ledger"><thead><tr><th>風險</th><th>單次（萬）</th><th>次／年</th><th>年損（萬）</th></tr></thead><tbody>' +
      Object.keys(names).map(id => {
        const r = rows[id], levels = opinion[id];
        const cells = r ? [pair(r.slice(0, 2)), pair(r.slice(2)), pair(R.ale(r))] : [levels[1], levels[0], '未估'];
        return '<tr' + (active.includes(id) ? ' data-now' : '') + '><th scope="row"><b>' + id + '</b>' + names[id] + '</th>' +
          cells.map(v => '<td>' + esc(v) + '</td>').join('') + '</tr>';
      }).join('') + '</tbody></table>';
  }
  const key = '<p class="mapnote note">黃點只示意主管評等。綠點取區間上端。白線從年初連到處置後。刻度不等距。</p>';
  function intro() {
    game.showIntro('<p><a href="../index.html">資安值班室</a>　／　第 3 關</p><h1>董事會預算</h1>' +
      '<p>你是上市網路藥妝店「晴禾」的資安長。四季內要管好六項風險，遇到事故還要決定通知誰。</p>' +
      '<div class="cover">' + chart({}) + '<p class="note">A 點數　B 禮券　C 退款　D 物流<br>E 客服人工智慧（AI）助理　F 庫存</p></div>' +
      '<p>每季的錢和人力不能留到下季，光靠主管的高、中、低也可能看走眼。年底董事會要看總損失、對外程序和誰簽准了承擔風險。</p>' +
      '<div class="row"><button class="main" id="go">開第一次預算會議</button><span>約 5～8 分鐘</span></div>');
  }
  function begin(same) {
    const wanted = Number(new URLSearchParams(location.search).get('seed'));
    seed = same || (!seed && Number.isSafeInteger(wanted) && wanted > 0 ? wanted : Math.floor(Math.random() * 9999999) + 1);
    state = R.create(seed);
    desk(R.observe(state));
  }

  function brief(o) {
    const aiDecision = o.history.find(h => h.action.startsWith('ai:'));
    const info = {
      audit: ['點數組催著要錢。禮券組說很少有人冒領。每次花 1 萬和 1 點人力，可查兩項的單次損失和年發生次數。',
        '可查三次。其餘也可外包，另付加急費 10 萬，第二季採購後才交報告。'],
      fund: ['點數和禮券各有一套身分查核。各自能讓冒領次數減少 75%。兩套合買共 32 萬。',
        '本季還要審 C。退款覆核基本版 12 萬，年次數減半。加強版 20 萬，減 60%。三項都只用一年，以年度損失減少額扣除年費，選淨效益最高的組合。'],
      control: ['只影響 C 假退款。年費一次付清。單次損失不變，兩版沒有其他效益。',
        '少掉的年度損失要足以抵銷年費。沒有法定必買項目。'],
      policy: ['D 物流停擺。倉庫主管說，近十年都沒停過。董事會規定，公司每次自付最多 100 萬。保費 8 萬，符合條件賠停業損失的八成。',
        '這張保單只認「' + evidence[o.proof] + '」，投保時須交一份，缺件不賠。合約只有金錢給付。客戶訂單要求公司當天安排補出貨。'],
      ai: ['E 客服要導入人工智慧（AI）助理。試辦只准用訂單狀態摘要來回覆，禁止另作訓練。限用摘要能讓資料誤用次數減少八成。',
        o.supplier === 'reuse' ? '評鑑報告指出，廠商會保留每筆輸入訓練模型，本年度無法退出。' :
          '評鑑報告指出，廠商只在回覆時處理資料，不留存、不訓練。',
        '董事會要在用途合規下節省加班費。可行時，試辦比人工省 18 萬人事費。今天也是人工備案簽約日。'],
      review: ['新監測紀錄到了。各措施的減幅均符合預估，但年初報表還沒計入業務量變動。',
        (o.change === 'C' ? '退貨通路擴增，退款申請量翻倍。庫存作業量持平。' : '新倉上線，庫存異動量翻倍。退款量持平。') +
          '每筆出錯率不變。全表可用實測資料覆核，現場只夠再查一項。'],
      accept: ['處置後還可能承受的損失，叫剩餘風險。負責管理風險的人叫風險擁有者。年底前要由獲授權的擁有者核准接受，留下金額、理由和簽名。',
        '授權表　取消 AI 計畫就由營運處長負責整冊，其他狀態由客服處長負責。年度決議為「' + (aiDecision ? labels[aiDecision.action] : '') + '」。'],
    };
    if ((o.phase === 'fund' && !o.ranges.A) || (o.phase === 'control' && !o.ranges.C))
      info[o.phase].push('外包單可先預留經費，收到評估再依條件採購。沒買就退回。');
    if (o.event) {
      const e = o.event;
      return [
        e.story + ' 直接損失 ' + e.base + ' 萬。',
        (e.breach ? '已查明公司違反個資法導致外洩，可個別聯絡。' + (e.mass ? '已危及大量會員權益。' : '未危及正常營運或大量會員權益。') : '') +
        (e.material ? '已造成公司重大影響。' : '公司未受重大影響。'),
        '事發、知悉與查明都在此刻。明天營業，09:00 開盤。沒有新聞稿、媒體報導、記者會或其他申報事由。',
      ];
    }
    return info[o.phase];
  }
  function button(o, a) {
    const reason = R.blocked(o, a);
    if (reason && reason !== 'budget' && reason !== 'people') return '';
    const { cost, people: points } = R.price(o, a);
    const costText = (a.endsWith(':late') ? '預留 ' : '') + cost + ' 萬 · ' + points + ' 點';
    const caption = o.event ? esc(title(a)).replace(/＋/g, '<br>＋') : esc(title(a));
    return '<button data-act="' + esc(a) + '"' + (reason ? ' disabled' : '') + '>' +
      caption + (o.event ? '' : '<small>' + costText +
        (reason ? '　' + (reason === 'budget' ? '經費不足' : '人力不足') : '') + '</small>') + '</button>';
  }
  function choices(o) {
    const actions = R.legal(o);
    if (o.event) {
      const batch = delay => '<div class="choices send">' + actions.filter(a => a.endsWith(':' + delay)).map(a => button(o, a)).join('') + '</div>';
      return '<h2>派工表　0 萬 · 1 點</h2><p>選一組同時送出。沒選的管道本案不送。多送要負擔額外查核費。</p>' +
        '<div class="memo"><p><b>報數位部</b>　個資事故危及正常營運或大量當事人權益時，知悉後 72 小時內送數位發展部。</p>' +
        '<p><b>發重大訊息</b>　對公司有重大損害或影響時，在指定系統向市場公開。期限為次一營業日開盤兩小時前。</p>' +
        '<p><b>通知當事人</b>　違法致個資受侵害，查明後即時通知本人。簡訊說明事實、措施和查詢管道。</p></div>' +
        '<h2>現在送</h2>' + batch(0) +
        [24, 72, 96].map(d => '<details><summary>等 ' + d + ' 小時再送</summary>' + batch(d) + '</details>').join('');
    }
    const all = o.phase === 'control' ? ['control:basic', 'control:plus', 'control:none', 'control:late'] : actions;
    return '<div class="choices">' + all.map(a => button(o, a)).join('') + '</div>';
  }
  function meter(name, id, left, max, unit) {
    return '<div><label for="' + id + '">' + name + '<span><strong>' + left + '</strong> / ' + max + ' ' + unit + '</span></label>' +
      '<meter id="' + id + '" min="0" max="' + max + '" value="' + left + '"></meter></div>';
  }
  function logRows(o) {
    return o.history.map((h, i) => {
      const a = h.action;
      let note = h.event ? h.event.story : h.proof && a.startsWith('policy:') ? '指定' + evidence[h.proof] : '';
      if (a.startsWith('audit:')) note = [...a.slice(6)].map(id => id + ' 年估 ' + pair(R.ale(o.ranges[id])) + ' 萬').join('，');
      if (a === 'rush') note = '第二季末交件，另付加急費 10 萬';
      if (a.startsWith('ai:')) note = o.supplier === 'reuse' ? '輸入會用於訓練' : '不保留輸入';
      if (a.startsWith('review:')) note = h.change + ' 作業量翻倍';
      if (a.startsWith('accept:')) note = '授權給' + people[h.owner];
      if (a === 'fund:late' && o.ranges.A) note = '季末採購 ' + (R.ale(o.ranges.A)[0] > R.ale(o.ranges.B)[0] ? 'A' : 'B');
      return ['第 ' + (i + 1) + ' 步 · 第 ' + h.q + ' 季', title(a), h.cost + ' 萬／' + h.people + ' 點。' + note];
    });
  }
  function desk(o) {
    const active = ({ fund: 'AB', control: 'C', policy: 'D', ai: 'E', review: 'CF' })[o.phase];
    const log = logRows(o);
    const status = ['audit', 'fund'].includes(o.phase) && o.ranges.E ? '<p>客服評鑑　' +
      (o.supplier === 'reuse' ? '輸入會用來訓練，不能退出。' : '只在回覆時使用，不留存、不訓練。') + '</p>' : '';
    const previous = o.history[o.history.length - 1];
    const receipt = previous && previous.action.startsWith('audit:') ? '。' + log[log.length - 1][2].split('。')[1] : '';
    const compact = o.event || ['ai', 'accept', 'review'].includes(o.phase);
    S.show('<header class="top"><div class="ribbon wrap"><div><strong>第 ' + o.q + ' 季</strong>　晴禾 ／ 預算會議</div>' +
      meter('剩餘經費', 'cash', o.budget, o.limit[0], '萬') + meter('可用人力', 'staff', o.people, o.limit[1], '點') + '</div></header>' +
      '<main class="board wrap' + (compact ? ' compact' : '') + '"><section class="left">' +
      '<div class="plot">' + chart(o.current, o.ranges) + ledger(o.current, active) + key + '</div><div class="reference">' +
      '<p class="note">單次損失（SLE）× 年發生次數（ARO）＝年度損失估計（ALE）。次數可小於 1。這是年化估計，不是本年帳單。</p>' +
      '<details><summary>會議紀錄（' + log.length + '）</summary>' + log.slice().reverse().map(row =>
        '<div class="item">' + row.map(esc).join('<br>') + '</div>').join('') + '</details>' + S.glossary(C) + '</div></section>' +
      '<section class="agenda"><div class="heading"><p class="lead">議程 ' + (log.length + 1) + ' ／ 最多 11 項</p><h1>' + headings[o.phase] + '</h1>' +
      (log.length ? '<p class="news note">上一步　' + esc(log[log.length - 1][1] + receipt) + '</p>' : '') + '</div>' +
      '<div class="work"><div class="memo">' + brief(o).map(p => '<p>' + esc(p) + '</p>').join('') + status + '</div>' + choices(o) +
      '<details><summary>董事會目標與結算</summary><div class="item"><p>控制損失、遵守法規、留下有效簽核。每季重新分配錢和人力，讀資料不花時間。</p>' +
      '<p>沒有額外損失就守住了。三筆決定出錯，或至少兩筆出錯且總損失超過 160 萬，就失守。其他有額外損失的情況算慘勝。</p>' +
      '<p>總損失含事故自付、應變加支和無效支出。專案費另列，兩者不可加總。額外對外作業是公司成本，並非法定罰鍰。</p></div></details></div></section></main>');
    app.querySelectorAll('[data-act]').forEach(el => {
      el.onclick = () => {
        state = R.act(state, el.dataset.act);
        const after = R.observe(state);
        document.getElementById('live').textContent = title(el.dataset.act) + '。' + (after.ended ? '年度結算' : headings[after.phase]);
        if (after.ended) finish(after);
        else desk(after);
      };
    });
  }

  function finish(o) {
    const end = R.settle(state);
    game.saveRound(seed, end);
    const rows = logRows(o);
    const decisions = [];
    for (const f of end.flaws) {
      let d = decisions.find(v => v.step === f.step);
      if (!d) {
        d = { step: f.step, did: rows[f.step].slice(0, 2).join('　'), ks: [], effect: '' };
        decisions.push(d);
      }
      if (!d.ks.includes(f.k)) d.ks.push(f.k);
      d.effect += f.effect + '（損失 ' + f.loss + ' 萬）';
    }
    for (const d of decisions) {
      d.tag = d.ks.join('、');
      d.why = d.ks.map(k => C.KNOWLEDGE[k].why).join(' ');
    }
    const [first, ...others] = decisions;
    const verdict = !first ? '沒有額外損失。' : decisions.length >= 3 ? '至少三筆決定造成損失。' :
      end.outcome === 'lost' ? '兩筆決定造成損失，合計連同事故自付已超過 160 萬。' :
      '有 ' + decisions.length + ' 筆可改善的決定，董事會要求補正。';
    const events = o.history.filter(h => h.event).map(h => {
      const e = h.event;
      const duties = [e.mass && '72 小時內報數位部', e.material && '週二 07:00 前發重大訊息', e.breach && '查明後即時通知當事人'].filter(Boolean);
      return '<p><b>第 ' + h.q + ' 季</b>　' + esc(e.story) + ' 直接損失 ' + e.base + ' 萬。' + duties.join('、') + '。</p>';
    }).join('');
    const refs = ['notice', 'retail', 'clock'].map(k => S.link(C.SRC[k])).join('、');
    const net = end.loss - end.base;
    const details = '<section class="truth"><h2>這局的真相</h2>' +
      '<p>第一筆事故自付 ' + o.history.find(h => h.event).event.base + ' 萬。物流損失 400 萬，' +
      (end.flaws.some(f => ['denied', 'uninsured'].includes(f.type)) ? '未獲理賠，多負擔的 320 萬已計入下列差額。' : '理賠 320 萬，自付 80 萬。') +
      '基準損失 ' + end.base + ' 萬，這局多損失 ' + net + ' 萬。無效支出已算入損失，專案支出不可再加一次。</p>' +
      '<p>年初 ' + end.big + ' 每年估損 64～120 萬，查核可省 48～90 萬。另一案最多省 6 萬。C 基本版估計可省 ' +
      (end.needC ? '16～24' : '2～6') + ' 萬，年費 12 萬。</p>' +
      '<p>保單要求' + evidence[o.proof] + '。客服廠商' + (o.supplier === 'reuse' ? '堅持用輸入訓練，應改用人工。' : '允許只用摘要回覆，可限用試辦。') +
      '清冊由' + people[o.owner] + '核准才有效。</p>' + events +
      '<h2>年底剩餘風險估計</h2><p>' + o.change + ' 的業務量變成兩倍。下圖已計入這項變動。若客服助理沒上線或已停用，該項歸零。白線起點是年初估計。</p>' +
      chart(end.actual, o.ranges) + ledger(end.actual) + '<p class="note">法規補充　' + refs + '</p></section>';
    game.debrief({
      title: { success: '守住了', costly: '慘勝', lost: '失守' }[end.outcome],
      text: '年度總損失 ' + end.loss + ' 萬。專案支出 ' + end.spend + ' 萬。剩餘風險' +
        (end.approved ? '已簽准。' : '未獲有效核准。') + verdict,
      items: first ? [first.did, first.effect, first.why] :
        ['先查六案，優先保護 ' + end.big + '，並核對理賠條件。', '兩起事故按適用程序處理，物流獲賠 320 萬。', '分開看年度損失、單次上限和法定義務，低頻的停擺也有人負責。'],
      others, detailHtml: details, ks: Object.keys(C.KNOWLEDGE), rows, seed,
    });
  }
  if (new URLSearchParams(location.search).has('review')) game.review();
  else intro();
})();
