(function () {
  'use strict';
  const R = window.Rules, C = window.Levels[5], S = window.Shell;
  const game = S.create(5, { begin, intro });
  const app = document.getElementById('app'), live = document.getElementById('live');
  const esc = S.esc;
  let state, seed, first = true;
  const stations = ['上游','套件庫','建置','映像檔','雲端'];
  const icons = [
    'M-25 10H25V-13L5-3V-13L-13-4V-21H-22Z M-15 2h5m7 0h5m7 0h5',
    'M-24 11V-9L0-22L24-9V11Z M-13 11V-3H13V11 M-12 4h24',
    'M-25 11V-17H25V11Z M-15-3l7-6m-7 6l7 6m23-6L8-9m7 6L8 3M-3 4L3-10',
    'M-22-12L0-22L22-12V5L0 15L-22 5Z M-22-12L0-2L22-12M0-2V15M-11-17L11-7V1',
    'M-18 10a11 11 0 0 1-1-22a16 16 0 0 1 31-1a12 12 0 1 1 5 23Z',
  ];
  function crate(i, x, from, prior = false) {
    return '<g class="' + (prior ? 'prior' : 'crate') + '" style="--from:' + from + 'px;transform:translateX(' + x + 'px);' +
      (prior ? 'opacity:0' : '') + '"><path d="M-28 63H28V106H-28Z" fill="#ffd27a" stroke="#0d2731" stroke-width="3"/>' +
      '<path d="M-28 63L-18 54H38L28 63Z" fill="#ffe8b7"/><path d="M28 63L38 54V96L28 106Z" fill="#bd7b39"/>' +
      '<path d="M-21 63L-11 54H0L-10 63V87L-16 83L-21 87Z" fill="#b76932"/>' +
      '<text x="8" y="96" font-size="27" font-weight="bold" text-anchor="middle" fill="#14303b">' + (i+1) + '</text></g>';
  }
  function belt(o) {
    const lot = o ? o.lot : 0;
    const active = o && o.phase === 'lot';
    const last = o && o.history[o.history.length-1];
    let cargo = '';
    if (last && last.lot !== null && last.action !== 'verify') {
      const prev = o.history[o.history.length-2];
      const to = { fast:736, pin:-50, watch:532 }[last.action];
      cargo += crate(last.lot, to, prev.action === 'verify' ? 380 : 228, true);
    }
    if (active) cargo += crate(lot, o.report ? 380 : 228, o.report ? 228 : 76);
    if (lot < 3 && !active) cargo += crate(0,76,40);
    const label = !o ? '建置輸送帶' : active ? '第 ' + (lot+1) + ' 箱 · ' + (o.report ? '已查驗' : '待處置') : o.ended ? '本班封箱' : '上游備貨中';
    return '<div class="track"><div class="signal"><b>' + label + '</b><span>到貨　40 ／ 60 ／ 80 分</span></div>' +
      '<svg viewBox="0 0 760 145" aria-hidden="true"><path d="M0 50H760" stroke="#3b5e69" stroke-dasharray="2 6"/>' +
      icons.map((d,i) => '<g transform="translate(' + (76+i*152) + ' 28)" fill="none" stroke="#83e0cf" stroke-linejoin="round" stroke-width="3"><path d="' + d + '"/>' +
        (i < 4 ? '<path d="M55-2H95m-8-7l8 7-8 7" stroke="#618894"/>' : '') + '</g>').join('') +
      '<rect x="13" y="108" width="734" height="28" rx="14" fill="#0c242e" stroke="#85a5ad" stroke-width="3"/>' +
      Array.from({length:23},(_,i) => '<circle cx="' + (28+32*i) + '" cy="122" r="7" fill="none" stroke="#618894" stroke-width="4"/>').join('') +
      '<path class="tread" d="M30 108H730" stroke-width="4" stroke="#d3dfe0" stroke-dasharray="16 16"/>' + cargo + '</svg>' +
      '<div class="stations">' + stations.map(x => '<span>' + x + '</span>').join('') + '</div></div>';
  }
  function intro() {
    game.showIntro('<p><a href="../index.html">資安值班室</a>　／　第 5 關</p><h1>有毒的更新</h1>' + belt() +
      '<p>你在金融科技公司的平台組值班。上游團隊提供的共用程式（套件）疑遭植入惡意程式，線上服務已出現異常。</p>' +
      '<p>你要找出受害服務，讓另一個繼續接單，再決定三箱更新的去向。只有一組人，查案、改雲端設定和修補都用同一份工時。讀資料和思考不計時。</p>' +
      '<div class="row"><button id="go" class="main">接手值班</button><span class="note">10–13 個決定，約 5–8 分鐘</span></div>');
  }
  function begin(same) {
    const preset = Number(new URLSearchParams(location.search).get('seed'));
    seed = same ?? (first && Number.isSafeInteger(preset) && preset > 0 ? preset : 1 + Math.floor(Math.random()*999999));
    first = false;
    state = R.create(seed);
    desk(R.observe(state));
  }
  const tag = h => (h.lot === null ? '' : '第 ' + (h.lot+1) + ' 箱 · ') + C.ACTION[h.action];
  function detail(h,o) {
    let text = '';
    const g = R.group(h.action);
    if (g === 'contract') text = '受害版本通報將在第 ' + o.noticeAt + ' 分送達。';
    if (g === 'search') text = '受影響的是' + C.HOST[o.located] + '。';
    if (h.report) text = C.reportLines(h.report).map(row => row.join('／')).join('。');
    if (h.wait) text += ' 等待 ' + h.wait + ' 分。';
    return text;
  }
  const span = h => h.start + '–' + h.end + ' 分';
  function log(o) {
    return '<aside class="log"><h2>本班目標</h2><p class="note">第 25 分前定位，30 分前只停受害服務。守住帳本、維持交易、按時修補。期限含當分。</p>' +
      '<h2>值班日誌</h2><ol>' + o.history.slice().reverse().map(h => '<li><time>' + span(h) + '</time>' +
        esc(tag(h)) + (detail(h,o) ? '<p class="note">' + esc(detail(h,o)) + '</p>' : '') + '</li>').join('') +
      '<li><time>0 分</time>付款、對帳各有一組主機。監控偵測到異常啟動。</li></ol>' +
      S.glossary(C) + '<details><summary>結局怎麼算</summary><p>沒有失誤就守住。1 或 2 步失誤是慘勝，3 步以上失守。同一步造成多項損失只算一次。</p></details></aside>';
  }
  function report(r) {
    return '<div class="sheet"><dl>' + C.reportLines(r).map(([k,v]) =>
      '<dt>' + k + '</dt><dd>' + esc(v) + '</dd>').join('') + '</dl></div>';
  }
  function instructions(o) {
    const host = C.HOST[o.located];
    switch (o.phase) {
      case 'contract': return ['簽下這班的支援條款',
        '合約現在生效。公司要在第 20 分得知受害版本，還要能追蹤弱點修補、查核紀錄。客服例行彙報在第 35 分。訂通報時限可在第 20 分收到受害版本通報。'];
      case 'setup': return ['處理交接工單',
        '受害版本通報在第 ' + o.noticeAt + ' 分送達。三張工單全結案才能定位受害版本，順序自訂。之後定位至少 5 分，停機另要 5 分。'];
      case 'search': return ['追查昨晚安裝的套件',
        '第 ' + o.noticeAt + ' 分收到通報。受害版本是零錢模組 3.8。請查出哪個服務正在使用。軟體物料清單（SBOM）列出各映像檔使用的元件版本。部署表列出每台主機實際執行哪個映像檔，剛核對過。'];
      case 'stop': return ['決定暫停哪個服務',
        '昨晚的部署紀錄已核對。零錢模組 3.8 啟動後會改寫交易，兩個服務可獨立停機。' +
        '<div class="sheet">付款　映像 P12　零錢模組 ' + (o.located === 'pay' ? '3.8' : '3.7') +
        '<br>對帳　映像 B24　零錢模組 ' + (o.located === 'bill' ? '3.8' : '3.7') + '</div>'];
      case 'recover': return ['復原' + host + '服務',
        '證據已保存。' + host + '的服務金鑰已被複製，別人可拿它冒用服務身分。套件外的啟動檔也被改過。備用區有經核對的乾淨版本。復原作業會接替原機。'];
      case 'lot': return ['第 ' + (o.lot+1) + ' 箱　選擇更新流程',
        '第 ' + o.arrival + ' 分到貨。清算漏洞已遭利用。可用的修補程式到貨後，須在 10 分內完成部署。若是這箱，期限是第 ' + (o.arrival+10) + ' 分。' +
        (o.report ? report(o.report) : '<div class="sheet">封條完整。尚未讀取這箱的查驗單。</div>') +
        '核准來源為發行組 A2 站。實機啟動時應只讀設定檔。' +
        (o.report ? '' : '簽章用來核對簽署者和檔案。來源證明記錄誰在哪裡建置。實機樣本來自獨立測試機。')];
    }
  }
  function jobs(o) {
    const exposure = o.door === 'bucket' ? '存對帳檔的儲存桶開放公開讀取。管理埠限內網。' : '儲存桶限內部讀取。遠端管理用的連接埠對全網開放。';
    const job = {
      contract:['合約範圍',''], cloud:['雲端入口',exposure + ' 兩處都應限內部使用。我方持有設定權。雲端商的稽核證書涵蓋機房。'],
      build:['建置機','建置是把程式打包成映像檔。只需讀程式，把成品寫入候選區。共用機的打包目錄留有外包檔案。隔離機用完即銷毀。'],
      network:['服務對外連線','本班只和' + C.BANK[o.peer] + '清算。監控也看到陌生站台的連線請求。規則套用後會先送測試交易。'],
      search:['定位方式',''], stop:['接單狀態',''], recover:['復原範圍',''],
      lot:['處置規格','快線只做基本測試，不轉單號。隔離觀察會試跑並轉單號，遇陌生外連就攔下，否則自動上線。釘選鎖住現用版，下一箱可另行放行。今晚不補送。'],
    };
    const actions = R.legal(o);
    return Object.keys(job).map(g => {
      const list = actions.filter(a => R.group(a) === g);
      if (!list.length) return '';
      return '<section class="job"><h2>' + job[g][0] + '</h2><p>' + job[g][1] + '</p><div class="buttons">' +
        list.map(a => '<button data-act="' + a + '"><span>' + C.ACTION[a] + '</span><small>' +
          R.price(o,a).time + ' 分</small></button>').join('') + '</div></section>';
    }).join('');
  }
  function desk(o) {
    const [title, introText] = instructions(o);
    const cap = o.phase === 'lot' ? '已處理 ' + o.lot + '／3 箱' : '定位 25 分 · 停機 30 分';
    S.show('<header class="readout"><div class="wrap"><b>第 ' + o.time + ' 分</b><span>決定 ' + (o.history.length+1) +
      '</span><span>' + cap + '</span></div></header><main class="wrap desk"><div>' + belt(o) +
      '<h1>' + title + '</h1><div class="lead">' + introText + '</div>' + jobs(o) + '</div>' + log(o) + '</main>');
    app.querySelectorAll('[data-act]').forEach(btn => { btn.onclick = () => step(btn.dataset.act); });
  }
  function step(a) {
    state = R.act(state,a);
    const o = R.observe(state), h = o.history[o.history.length-1];
    live.textContent = '第 ' + o.time + ' 分。' + tag(h) + '。' + detail(h,o);
    if (o.ended) finish(o);
    else desk(o);
  }
  function finish(o) {
    const end = R.settle(state);
    const ks = game.saveRound(seed, end);
    const steps = new Map();
    for (const f of end.flaws) {
      const h = o.history[f.step];
      const time = f.k === 'TIME';
      if (!steps.has(f.step)) steps.set(f.step, {
        did:'第 ' + (f.step+1) + ' 步（' + span(h) + '）' + tag(h),
        tag:time ? '工時' : f.k, effect:'',
        why:time ? '只需關掉出問題的那一項，全面重設占用了停機前的查案時間。' : C.KNOWLEDGE[f.k].why,
      });
      steps.get(f.step).effect += C.consequence(f,end);
    }
    const [main, ...others] = steps.values();
    const bad = end.lots.findIndex(l => l.kind === 'X');
    const poison = end.lots[bad];
    const items = main ? [(main.tag === '工時' ? '【工時】' : '') + main.did, main.effect, main.why] : [
      '只停了' + C.HOST[end.host] + '，完成金鑰輪替和重建。第 ' + (bad+1) + ' 箱選了「' + C.ACTION[poison.action] + '」。',
      '植入版沒有進入正式環境。清算漏洞及時補上，改版也完成了單號轉換。',
      C.truth(poison,end),
    ];
    const map = o.door === 'bucket' ? '儲存桶公開讀取' : '管理埠對外開放';
    const data = '<h2>這局的真相</h2>' + belt(o) + '<p>受害版本零錢模組 3.8 在' + C.HOST[end.host] + '。' + C.stopText(end) +
      '原本的雲端入口是' + map + '，' + (end.cloud ? '已關閉。' : '仍開放。') + '</p>' +
      (o.choices.contract === 'basic' && o.choices.cloud === 'overhaul'
        ? '<p>本局等待通報的空檔抵銷了重設工時，平常全面重設會擠壓停機前的查案時間。</p>' : '') +
      '<p>清算對象是' + C.BANK[o.peer] + '。' + (o.choices.network === 'open' ? '陌生外連也通了。' : '陌生外連被擋下。') +
      '外連規則無法阻止本機刪檔，也不能保證送到銀行的內容都合規。</p>' +
      end.lots.map((l,i) => '<section class="truth"><h3>第 ' + (i+1) + ' 箱　' + C.ACTION[l.action] + '</h3>' +
        '<p class="note">' + (l.checked ? '有查驗' : '未查驗，以下為事後核對') + ' · 第 ' + l.end + ' 分處置完畢</p>' +
        report(l.report) + '<p>' + C.truth(l,end) + '</p></section>').join('') +
      '<p class="note">建置帳號的權限原則另見 ' + S.link(C.privilege) +
        '。外連管制與限制見 ' + S.link(C.egress) + '、' + S.link(C.abuse) + '。</p>';
    game.debrief({
      title:{ success:'守住了', costly:'慘勝', lost:'失守' }[end.outcome],
      text:end.count ? '有 ' + end.count + ' 步造成損失。同一步的後果合併列出。' : '三箱處置完畢。健康服務持續接單。',
      items, others, detailHtml:data, ks:ks.length ? ks : Object.keys(C.KNOWLEDGE),
      rows:o.history.map(h => [span(h),tag(h),detail(h,o)]), seed,
    });
  }
  if (new URLSearchParams(location.search).has('review')) game.review();
  else intro();
})();
