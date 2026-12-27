(function () {
  'use strict';
  const R = window.Rules, C = window.Levels[2], Shell = window.Shell;
  const { esc } = Shell;
  const game = Shell.create(2, { intro, begin });
  const app = document.getElementById('app'), live = document.getElementById('live');
  const params = new URLSearchParams(location.search);
  let state, seed;
  const short = { ...C.names, erp: 'ERP', ad: 'AD' };
  const route = path => path.map(n => short[n]).join(' → ');
  const node = {
    desk: [55, 53, 'M-10 -8h20v13h-20zM0 5v4m-7 0H7'],
    erp: [55, 167, 'M-10 -8h20v17h-20zM-10 -3h20M-4 -3V9M-10 3h20'],
    files: [180, 53, 'M-11 -8h8l4 4h10V9h-22zM-10 0h20'],
    lab: [305, 53, 'M-5 -10H5M-3 -10v8l-7 11h20L3 -2v-8M-6 3H6'],
    ad: [305, 167, 'M-4 -10h8v7h-8zM0 -3v4m-8 2V1H8v2M-11 4h6v6h-6zM5 4h6v6H5z'],
    backup: [180, 167, 'M-10 -6a10 4 0 1 0 20 0a10 4 0 1 0 -20 0v13q10 7 20 0V-6M-10 1q10 7 20 0'],
  };
  function map(o, trace) {
    const path = trace ? trace.path : [];
    const gate = { flat: '整段互通', seal: '已斷開', clock: '僅校時', inventory: '僅盤點' }[o.gate];
    const key = { local: '同區', vault: '金鑰庫・新鑰', moveKey: '金鑰庫・原鑰' }[o.keys];
    const desc = '工作站和 ERP 都通往檔案。檔案通往研發。研發到 AD ' + gate +
      '。AD 通往備份。備份金鑰' + key + '。' + (trace ? '入侵足跡 ' + route(path) : '尚未調閱登入紀錄。');
    function wire(a, b, d, width) {
      const lit = path.some((n, i) => n === a && path[i + 1] === b);
      return '<path d="' + d + '" fill="none" stroke="' + (lit ? '#ffd27a' : '#90dcd3') + '" stroke-width="' +
        width + '" marker-end="url(#' + (lit ? 'hot' : 'cold') + ')"/>';
    }
    const marker = (id, color) => '<marker id="' + id + '" markerUnits="userSpaceOnUse" markerWidth="10" markerHeight="12" refX="9" refY="6" orient="auto"><path d="M0 0L10 6L0 12Z" fill="' + color + '"/></marker>';
    const boxes = Object.entries(node).map(([id, [x, y, icon]]) => {
      const hit = path.includes(id), color = hit ? '#ffd27a' : '#90dcd3';
      return '<g transform="translate(' + x + ' ' + y + ')"><rect x="-40" y="-33" width="80" height="66" rx="8" stroke="' + color +
        '" stroke-width="' + (hit ? 3 : 1) + '" fill="' + (hit ? '#493d2b' : '#193f4c') + '"/><path d="' + icon +
        '" transform="translate(0 -12)" fill="none" stroke="' + color + '" stroke-width="1.8" stroke-linejoin="round"/>' +
        '<text y="22" font-size="17">' + short[id] + '</text>' +
        (hit ? '<circle cx="-33" cy="-28" r="11" fill="#ffd27a"/><text x="-33" y="-23" style="fill:#14303b" font-size="14">' + (path.indexOf(id) + 1) + '</text>' : '') + '</g>';
    }).join('');
    const read = o.grants.some(g => g.target === 'erp') ? wire('', '', 'M55 86V131', 2) : '';
    const research = o.grants.some(g => g.target === 'lab') ? wire('', '', 'M55 20V7H305V18', 2) : '';
    return '<figure class="map"><svg viewBox="0 0 360 219" role="img" aria-label="' + esc(desc) + '">' +
      '<defs><pattern id="grid" width="14" height="14" patternUnits="userSpaceOnUse"><circle cx="4" cy="4" r=".85" fill="#365362"/></pattern>' +
      marker('cold', '#90dcd3') + marker('hot', '#ffd27a') + '</defs><rect width="360" height="219" fill="url(#grid)"/>' +
      wire('desk', 'files', 'M95 53H138', 6) + wire('erp', 'files', 'M92 134L143 87', 6) +
      wire('files', 'lab', 'M220 53H263', 6) + wire('ad', 'backup', 'M265 167H222', 6) +
      (o.gate === 'seal' ? '' : wire('lab', 'ad', 'M305 86V132', o.gate === 'flat' ? 6 : 2)) +
      read + research + boxes + '<text x="248" y="115" font-size="15">' + gate + '</text></svg>' +
      '<div class="readout">解密金鑰　<b>' + key + '</b>　直接核准 ' + o.grants.length + ' 件</div>' +
      '<figcaption>粗線可轉往下一站。細線只供核准的工作使用。' +
      (trace ? '<br><strong>足跡</strong>　' + esc(route(path)) : '<br>足跡未調閱') + '</figcaption></figure>';
  }

  const goals = '守住要零停工、零曝險。曝險指留下安全缺口。任一項累計 3 件，或備份原文外洩，就失守。其餘是慘勝。';
  const terms = 'ERP 管出貨和庫存，AD 管帳號和群組。';
  function intro() {
    game.showIntro('<p><a href="../index.html">資安值班室</a>　／　第 2 關</p><h1>內網迷宮</h1>' +
      '<p>你在禾澄醫材值夜班，第一車血氧機天亮就要出貨。有人冒用公司帳號，入口還不明。</p>' +
      map({ gate: 'flat', keys: 'local', grants: [] }, null) +
      '<p>你有 7 回合攔住對方，也要讓產線照常出貨。每回合先審一張單，再用 1 點做一件事，接著對方沿權限走一步。</p>' +
      '<p class="note">' + terms + ' 解密金鑰能把加密資料還原成原文。約 5 至 8 分鐘</p><div class="row"><button id="go" class="main">接手夜班</button></div>');
  }
  function begin(same) {
    const wanted = Number(params.get('seed'));
    seed = same ?? (!seed && Number.isSafeInteger(wanted) && wanted > 0 ? wanted : 1 + Math.floor(Math.random() * 999999));
    state = R.create(seed);
    desk(R.observe(state));
  }

  const cost = { permanent: '持續有效，直到撤銷', timed: '交班到期，不自動續期', return: '延後 1 批，窗口複審', deny: '不開通，本單結案' };
  function buttons(o, list) {
    const choices = R.legal(o).filter(a => list.includes(a));
    if (!choices.length) return '';
    return '<div class="choices">' + choices.map(a => '<button type="button" class="act" data-act="' + a + '">' + esc(C.labels[a]) +
      (cost[a] ? '<small>' + cost[a] + '</small>' : '') + '</button>').join('') + '</div>';
  }
  function ticket(o) {
    const t = o.request;
    const lines = [['申請人', t.who + '／' + t.role], ['申請內容', short[t.target] + '・' + t.task], ['准用職務', t.allowed],
      ['核准人', t.signed], ['裝置', t.device], ['需求期間', t.term], ['最晚開工', t.slack ? '下一批，可補一次' : '本批']];
    if (t.vendor) lines.splice(1, 0, ['廠商', t.vendor]);
    return '<div class="strip"><span>開通單 0' + o.round + '</span>身分已驗證</div><h2>' + esc(t.work) + '</h2><dl>' +
      lines.map(([k, v]) => '<dt>' + k + '</dt><dd>' + esc(v) + '</dd>').join('') +
      '</dl><p><b>公司規則</b>　職務不符一律拒絕。職務相符，但本人簽核或裝置不合規時，能等下一批就退回補簽或換機，趕本批就拒絕，由備援接手。</p>' +
      '<p>資料齊全就立即核准，本班用限時，常設用永久。即使可等下一批，無故退回也會占用複審窗口，記一次停工。</p>' +
      '<p class="note">退回要等一批，由窗口補齊後代辦，不能換職務。服務帳號是程式用的身分。</p>' + buttons(o, R.legal(o));
  }
  const keys = ['vault', 'local', 'moveKey'];
  const incident = ['logs', 'watch', 'fido', 'otp', 'vendor', 'rotate', 'depart', 'freeze'];
  const keyTask = '第 4 回合末封存。備份加密後要用金鑰解開。原鑰本批起不能再用。預設換新鑰存同區。備份區帳號可讀同區金鑰，無權使用獨立金鑰庫。';
  const methods = '工作階段是登入後持續有效的狀態。員工通行金鑰會核對網域，也就是網站名稱。一次性密碼靠人輸入。輪替會換新密鑰、停用舊密鑰。';
  function mission(o) {
    const old = o.shift === 'lab' ? 'ERP' : '研發';
    const next = short[o.shift];
    return {
      1: ['異常登入', '有一組帳號正被冒用。登入紀錄能比對人事、程式和遠端連線。對方最快第 2 回合末讀到研發資料。'],
      2: ['第二次連線', '本回合末，仍在檔案區活動的帳號可以讀取研發資料。員工登入、程式密鑰、離職帳號與廠商通道各自管理。'],
      3: ['研發區維護', '本回合末要從研發連到 AD。工單只列「' + o.job + '程式」。目前整段互通，也適用於遠端連線。專用通道只認指定程式。'],
      4: ['封存備份', keyTask],
      5: ['調職生效', '接班人吳珊從' + old + '調到' + next + '組。本回合末只做新職。現在兩邊都能用。'],
      6: ['夜班入口上線', '另一套夜班系統本回合末啟用。員工須能登入，驗證要能抵抗假網站即時轉送。預設用密碼加手機同意推播。'],
      7: ['最後一批校正', '只准在「' + o.site + '」作業。本回合末每次連線都要符合職務、裝置與地點限制。目前只核對公司網路。外勤可透過公司 VPN 連入內網。'],
    }[o.round];
  }
  function defense(o) {
    const [title, brief] = mission(o);
    const primary = o.round < 3 ? incident : o.round === 4 ? keys : R.legal(o).filter(a => !incident.includes(a) && !keys.includes(a));
    const group = (title, text, list) => '<details><summary>' + title + '</summary><p>' + text + '</p>' + buttons(o, list) + '</details>';
    return '<div class="strip">防護工單　／　任選一項，花 1 點</div><h2>' + title + '</h2><p>' + brief + '</p>' +
      (o.round < 3 ? '<p class="note">' + methods + '</p>' : '<p class="note">這批設定本回合末生效。若改做別的事，沿用目前設定。</p>') +
      buttons(o, primary) + (o.round >= 3 ? group('改處理登入或調紀錄', methods, incident) : '') +
      (o.round < 4 ? group('先處理備份金鑰', keyTask, keys) : '');
  }
  const actionText = h => (h.ticket ? h.ticket.who + '／' : '') + C.labels[h.action];
  const order = h => '第 ' + h.round + ' 回合';
  function desk(o) {
    const request = o.phase === 'request';
    const last = o.history.at(-1);
    const track = Array.from({ length: 7 }, (_, i) => '<i class="' + (i + 1 < o.round ? 'past' : i + 1 === o.round ? 'now' : '') + '"></i>').join('');
    app.innerHTML = '<header class="bar"><div class="wrap"><h1>內網迷宮　<b>' + o.round + ' / 7</b></h1><span class="track" aria-hidden="true">' +
      track + '</span><span>' + (request ? '審單' : '防護') + '・剩 1 點</span></div></header><main class="wrap desk"><section>' +
      map(o, o.trace) + (o.trace ? '<p class="bulletin"><b>登入紀錄</b>　' + esc(C.clues[o.trace.kind]) + '</p>' : '') +
      '<p class="note">' + terms + ' 對方每回合末走一步，進研發就算曝險。</p><p>' + goals + '</p></section>' +
      '<section class="sheet work">' + (request ? ticket(o) : defense(o)) + '</section>' +
      '<section class="secondary"><p>' + (last ? '上一項　' + esc(actionText(last)) : '夜班開始，尚無操作。') + '</p>' +
      '<details><summary>班表與計分</summary><div class="item"><p>每回合審單一次，再用 1 點防護。下回合重給 1 點。閱讀不花點數。</p>' +
      '<p>第 2 回合末可到研發。第 3 回合切換研發連線。第 4 回合封存備份。第 5 至 7 回合依序調職、開夜班入口、連線校正。</p>' +
      '<p>作業受阻算停工，安全缺口算曝險。每張申請單、每回合到期的管制分開計算。同類缺失發生兩次算兩件，一個決定也可能留下多種缺失。長期設定只在規定生效的回合檢查一次，之後不重扣。</p><p>申請單只開給具名對象，不能用來轉接。</p></div></details>' +
      '<details><summary>值班紀錄・補件 ' + o.delay + ' 次</summary><ol class="log">' + o.history.map(h => '<li>' + order(h) + '　' + esc(actionText(h)) + '</li>').join('') +
      '</ol></details>' + Shell.glossary(C) + '</section></main>';
    app.querySelectorAll('[data-act]').forEach(el => { el.onclick = () => step(el.dataset.act); });
    // 手機上，發現新足跡時才把整張網路圖捲回來。其餘保留圖說與紀錄。
    const moves = o.trace?.moves;
    const fresh = last?.action === 'logs' || (request && moves && moves.at(-1) !== moves.at(-2));
    let y = 0;
    if (last && !fresh && window.matchMedia?.('(max-width:820px)').matches) {
      y = app.querySelector('figcaption').getBoundingClientRect().top + window.scrollY -
        app.querySelector('.bar').offsetHeight;
    }
    window.scrollTo(0, y);
    Shell.focus(app.querySelector('h1'));
  }
  function step(action) {
    state = R.act(state, action);
    const o = R.observe(state);
    live.textContent = C.labels[action] + '。' + (o.ended ? '交班結算' : '第 ' + o.round + ' 回合，' + (o.phase === 'request' ? '審單' : '防護')) +
      (o.trace ? '。足跡 ' + route(o.trace.path) : '');
    if (o.ended) finish(o, R.settle(state));
    else desk(o);
  }

  function finish(o, end) {
    const ks = game.saveRound(seed, end);
    const decisions = end.flaws.map(f => {
      const h = o.history[f.reviewStep];
      const tag = f.k === 'TIME' ? '營運影響' : f.k;
      let effect = C.effects[f.type];
      let why;
      if (f.type === 'freeze') {
        const checked = o.history.slice(0, f.step).some(entry => entry.action === 'logs');
        why = checked
          ? '你已查明遭冒用的是「' + end.account + '」帳號，卻仍停用四組入口，連正常出貨也一起中斷。只需處理該入口。'
          : '四組入口共用出貨流程。沒先查明哪個帳號遭冒用就全部停用，會連正常出貨一起中斷。先調閱登入紀錄，再針對遭冒用的帳號處理。';
      } else why = C.KNOWLEDGE[f.k].why;
      if (f.type === 'tunnel') why = '合約到期就要撤銷帳號與通道。東安維修已無維護任務，應結束連線並停用廠商帳號。';
      if (f.type === 'left' && h.action === 'fido') why = '帳號沒停用，換登入方式不等於結束離職者的存取。應停用離職帳號，結束所有連線。';
      if (f.reviewStep !== f.step) why = '第 4 回合封存備份時，沿用了這一步選定的金鑰設定。' + why;
      if (f.step === 1 && f.type === end.kind) why = '第 2 回合才調閱，已沒有點數在對方進入研發前處理入口。' + why;
      if (f.type === 'relay' && h.action === 'otp') why = '撤掉舊登入後，假網站又轉送一次性密碼。對方重新登入。' + why;
      if (f.reviewStep === f.step && f.step >= 5 && !h.ticket && (incident.includes(h.action) || (h.round === 3 && keys.includes(h.action)))) {
        why = '本回合的點數用在別處，「' + mission({ ...o, round: h.round })[0] + '」沿用了原設定。' + why;
      }
      if (f.type === 'flat' && end.path.includes('ad')) effect += '這次對方沿這條路進了 AD。';
      if (f.type === 'local' && end.leaked) effect += '對方進入備份區，連原文也讀到了。';
      if (f.type === 'removed') {
        why = '這次新職在' + short[o.shift] + '組，該保留這一邊。' + why;
      }
      if (f.type === 'stale') why = '調職後應收回' + (o.shift === 'erp' ? '研發' : 'ERP') + '組的舊權限。';
      if (f.type === 'trust' && o.site === '外勤') why = '外勤可透過公司 VPN 連線，但只認內網會漏查職務、裝置與地點。' + why;
      if (f.type === 'job') why = '維護單要用' + o.job + '程式連到 AD。' + why;
      if (f.type === 'site') why = '這次核准地點是' + o.site + '。' + why;
      if (f.type === 'noRetry') why = (h.ticket.signed === h.ticket.who ? '還有一批時間，能請另一位經理簽核。' : '還有一批時間，能換公司備機。') + why;
      if (f.type === 'futile') why = '補件能換機、補簽，不能改職務。' + why;
      if (f.type === 'late') why = '本批就得開工，補件要多等一批。應拒絕這張單，讓備援接手。' + why;
      if (f.type === 'denied') why = '這張工單資料齊全，應依需求期間核准。拒絕會讓必要作業停擺。';
      if (f.type === 'unneeded') why = '職務相符、由他人核准且裝置合規，應直接' + C.labels[h.ticket.term === '本班' ? 'timed' : 'permanent'] + '。';
      const transfer = { removed: '新職權限', stale: '舊職權限' }[f.type];
      return { reviewStep: f.reviewStep, did: order(h) + '，' + actionText(h) + '。' + (transfer ? '【' + transfer + '】' : ''), tag,
        topic: transfer || { flat: '連線管制', local: '金鑰存放位置', moveKey: '金鑰期限' }[f.type] || tag,
        effect: (f.stall ? '停工一件。' : '曝險一件。') + effect, why };
    });
    const main = decisions[end.lostIndex ?? 0];
    const fixed = o.history[end.fixedAt];
    const items = main ? [(main.tag === '營運影響' ? main.tag + '｜' : '') + main.did, main.effect, main.why] :
      [order(fixed) + '，' + actionText(fixed) + '。', '對方沒讀到研發資料。七張單都在時限內處理完。', C.clues[end.kind] +
        '這次針對該入口處理，又把研發到 AD 的連線限給' + o.job + '程式。'];
    const unchecked = o.trace ? '' : end.path.includes('lab')
      ? '全程未調閱登入紀錄，未能及時辨認遭冒用的入口，對方在第 2 回合末讀到了研發資料。'
      : '全程未調閱登入紀錄，當班無法從紀錄確認是哪個入口遭冒用。';
    const archive = end.leaked ? '備份區和解密金鑰一起失守，原文外洩。' :
      end.path.includes('backup') ? '對方取得備份密文，沒有拿到獨立保管的解密金鑰。' : '對方沒有進入備份區。';
    const title = { success: '守住了', costly: '慘勝', lost: '失守' }[end.outcome];
    game.debrief({
      title, seed, items, text: '七回合交班。停工 ' + end.stalls + ' 件，曝險 ' + end.risks + ' 件。' + archive,
      others: decisions.filter(d => d !== main),
      detailHtml: '<section class="truth"><h2>這局的真相</h2><p>' + esc(unchecked + C.clues[end.kind]) + '</p>' + map(o, end) +
        '<p>研發連線要供' + o.job + '程式使用。接班人調到' + short[o.shift] + '組。最後的校正地點是' + o.site +
        '。</p><p class="note">' + goals + '</p><p class="note">補充出處　' +
        Shell.link(C.SRC.jit) + '（Terminology）、' + Shell.link(C.SRC.attack) + '（工作階段遭竊）、' +
        Shell.link(C.SRC.secret) + '（§2.7）</p></section>',
      ks: [...new Set([...ks, ...Object.keys(C.KNOWLEDGE)])],
      rows: o.history.map((h, i) => {
        const t = h.ticket, effects = decisions.filter(x => x.reviewStep === i);
        const detail = t ? (t.vendor ? t.vendor + '，' : '') + t.task + '。' + t.role + '申請，限' + t.allowed + '。核准人' + t.signed + '。' + t.device +
          '。' + t.term + '，' + (t.slack ? '可等一批。' : '本批。') : '回合末足跡到' + short[end.moves[h.round - 1]] + '。';
        return ['第 ' + h.round + ' 回', actionText(h), detail + effects.map(d =>
          (effects.length > 1 ? '【' + d.topic + '】' : '') + d.effect).join('')];
      }),
    });
  }
  if (params.has('review')) game.review();
  else intro();
})();
