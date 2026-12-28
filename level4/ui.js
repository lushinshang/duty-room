(function () {
  'use strict';
  const R = window.Rules, C = window.Levels[4], Shell = window.Shell;
  const {esc} = Shell;
  const game = Shell.create(4,{begin,intro});
  const app = document.getElementById('app'), live = document.getElementById('live');
  const ids = Object.keys(C.ROUTES);
  let state, seed, previous;

  function intro() {
    game.showIntro('<p><a href="../index.html">資安值班室</a>　04 ／ 網站保衛戰</p>' +
      '<div class="ticket"><b>D−5</b><span>星港音樂祭<br>首波售票<i></i></span></div>' +
      '<h1>開賣前的最後兩次改版</h1>' +
      '<p>你帶領售票網站的資安小組，五天後就要開賣。第三晚先給會員試售，用的是真實資料。</p>' +
      '<p>每天只有四小時，程式只排得到兩次改版。查明告警、守住試售，再決定要準時開賣還是付費改期。</p>' +
      '<p class="note">一局 9 個決定，約 5–8 分鐘。看資料和思考不扣工時。</p>' +
      '<div class="row"><button class="main" id="go">接手夜班報告</button></div>');
  }
  function begin(s) {
    const wanted = Number(new URLSearchParams(location.search).get('seed'));
    if (!previous && s === undefined && Number.isSafeInteger(wanted) && wanted > 0) s = wanted;
    do {
      seed = s ?? 1 + Math.floor(Math.random()*999999);
      state = R.create(seed);
    } while (s === undefined && R.observe(state).night === previous);
    previous = R.observe(state).night;
    desk();
  }

  // 節點與路徑共用同一個座標系，告警掛在資料被使用的位置。
  function network(o) {
    const tags = {alert:'待驗',trial:'試售',public:'開賣',false:'誤報',isolated:'隔離',confirmed:'已重現',unmatched:'待核版'};
    function pin(k,x,y) {
      const found = k === 'pkg' ? o.scans.includes('sca') : o.findings[k];
      const name = k === 'pkg' ? '出票元件' : C.ROUTES[k].name;
      const status = k === 'pkg' ? (o.mode ? '核版' : '待驗') : tags[found];
      return '<g transform="translate(' + x + ' ' + y + ')"><rect x="-51" y="-12" width="102" height="24" rx="4" fill="' +
        (found ? '#ffd27a' : '#bcd1d5') + '"/><text class="flag" y="5">' + name + ' · ' + (found ? status : '未查') + '</text></g>';
    }
    const label = '瀏覽器經網站應用程式防火牆到應用程式，再分往資料庫或內部服務。留言在瀏覽器顯示，取票和出票元件在應用程式，查票用資料庫，海報由伺服器代抓。' +
      ids.map(k=>C.ROUTES[k].name+'，'+ (C.STATUS[o.findings[k]] || '未查')+'。').join('') +
      '出票元件' + (o.mode ? '已核對版本' : o.scans.includes('sca') ? '待驗證' : '未查') + '。';
    return '<figure class="map"><figcaption><b>售票請求路徑</b><span>網站應用程式防火牆（WAF）</span></figcaption>' +
      '<svg viewBox="0 0 342 226" role="img" aria-label="' + label + '">' +
      '<g class="trace"><path d="M78 29H147m-8-6 8 6-8 6M194 29H261m-8-6 8 6-8 6"/>' +
      '<path d="M306 29H338V105H59V142m-6-8 6 8 6-8M284 105V142m-6-8 6 8 6-8M171 105V120"/></g>' +
      '<g class="nodes"><rect x="34" y="13" width="46" height="32" rx="4"/>' +
      '<path d="M149 15l22-6 22 6v14q0 12-22 19-22-7-22-19z"/>' +
      '<rect x="262" y="13" width="44" height="32" rx="4"/>' +
      '<path d="M38 151v22c0 10 42 10 42 0v-22z"/><ellipse cx="59" cy="151" rx="21" ry="5"/>' +
      '<rect x="262" y="148" width="44" height="13" rx="3"/><rect x="262" y="165" width="44" height="13" rx="3"/></g>' +
      '<path class="lines" d="M35 22h43M41 17h2m4 0h2M44 29h25m-25 7h13M153 22h36m-34 9h32m-16-16v7m-9 0v9m18-9v9m-9 0v9M277 21l-8 8 8 8m14-16 8 8-8 8M38 162c0 10 42 10 42 0M269 154h4m-4 17h4"/>' +
      '<text x="57" y="62">瀏覽器</text><text x="171" y="62">WAF 防火牆</text><text x="284" y="62">應用程式</text>' +
      '<text x="59" y="195">資料庫</text><text x="284" y="195">內部服務</text>' +
      pin('K3',57,82) + pin('K1',284,82) + pin('pkg',171,131) + pin('K2',59,211) + pin('K4',284,211) +
      '</svg></figure>';
  }

  function reports(o) {
    const row = k => {
      const r = C.ROUTES[k], v = o.findings[k];
      const fact = {alert:r.detail, false:r.clear, trial:'會員可用，接觸真實個資。' + r.proof,
        public:'開賣前未對外。' + r.proof, isolated:'只在隔離舊站重現，沒有正式資料，已另排維護。',
        confirmed:r.proof, unmatched:'上線清單尚未比對。'}[v];
      return '<p><b>' + r.name + ' · ' + C.STATUS[v] + '</b>　' + o.scores[k].toFixed(1) +
        '<span>' + fact + '</span></p>';
    };
    const pkg = o.scans.includes('sca') ? '<p><b>第三方出票元件 · ' + (o.mode ? '已核對版本' : '待驗證') +
      '</b><span>' + (C.MODES[o.mode] || '套件版本落在廠商公告範圍。需查實際用途和開放批次。') + '</span></p>' : '';
    const table = '<p class="note">數字是共通弱點評分系統（CVSS）的基本分數，滿分 10 分。</p>' +
      ids.filter(k => o.findings[k]).map(row).join('');
    const lab = o.stage === 'lab';
    const night = lab ? '<p><b>夜班已做' + C.TOOLS[o.night][0] + '</b><span>' + C.TOOLS[o.night][1] + '</span></p>' : '';
    return '<section class="report">' + night + (o.stage === 'code' ? '<h2>程式檢測報告</h2>' + table :
      '<details' + (o.history.at(-1)?.action === 'verify' ? ' open' : '') + '><summary>檢測報告與分數</summary>' +
      table + (lab ? pkg : '') + '</details>') + (lab ? '' : pkg) + '</section>';
  }
  function schedule(o) {
    return '<details' + (o.stage === 'package' ? ' open' : '') + '><summary>五天班表與驗收條件</summary><div class="item">' +
      '<p>每天 4 小時，不累計。前兩天交四種檢測報告和驗證紀錄，夜班的報告也算。缺件要另付補測或補驗費。</p>' +
      '<p>第三、四天各改版一次。第三晚試售，第五晚開賣。兩次都要保住個資和出票功能。</p>' +
      '<p>第五天處理元件、驗收並決定開賣。更新檔第六天早上到。可以付費延一天等新版，不能追加程式改版。</p>' +
      '<p>封版後複測仍有程式弱點時，撤檔算是止損，不另計失誤。</p>' +
      '<p>計畫停用元件無須付重驗費。防火牆誤擋標準票或缺少變形測試紀錄，即使改期也要付費重驗。</p>' +
      '<p>目標是安全售票，把不必要的費用降到零。一次決定造成損失算慘勝，兩個以上的決定各有損失就失守。</p></div></details>';
  }
  function brief(o) {
    return ({
      lab:'第二天收班前要交四種檢測報告和驗證紀錄。夜班已交一份。驗證只涵蓋當下的報告，缺件要付費補測或補驗。',
      code:(o.day === 3 ? '今晚試售，會員會用真實資料。' : '試售已結束，今天是最後一次程式改版。') +
        '一次只能動一個功能。試售流量只有已知樣本，公開流量也有變形請求。先前的修改會保留。',
      package:'出票元件明早才有更新檔。今晚的措施要能保住標準票的出票流程。',
      test:'主機和分擔流量的備援機都會接單，各自接收新版本。今天還能補發版本，程式已經封版。',
      release:'今晚要能安全出票。延一天要付改期費，可等元件更新。原本的程式修改和試售紀錄都會保留。',
    })[o.stage];
  }
  function actions(o) {
    function button(a) {
      const [kind,k] = a.split(':');
      const info = kind === 'scan' ? C.TOOLS[k][1] + (o.scans.includes(k) ? '已有報告。' : '') :
        k ? '' : C.ACTION[a][1];
      const cost = R.price(o,a);
      return '<button class="act" data-act="' + esc(a) + '"><b>' +
        (cost.days ? '改期 1 天' : cost.hours + ' 小時') + '</b>' + esc(C.actionName(a)) +
        (info ? '<small>' + esc(info) + '</small>' : '') + '</button>';
    }
    const legal = R.legal(o);
    if (o.stage !== 'code') return legal.map(button).join('');
    return ids.map((k,i) => {
      const r = C.ROUTES[k];
      const choices = legal.filter(a => a.endsWith(':' + k));
      if (i%2) choices.reverse();
      const note = { K3:'編碼會轉換特殊字元。內容安全政策限制瀏覽器能執行的程式。',
        K4:'白名單列出允許連線的位置。轉址會引導主機改連別處。雲端中繼資料含主機設定。' }[k];
      return '<details><summary>' + r.name + ' ／ ' + r.label + '　<span>' +
        (C.STATUS[o.findings[k]] || '未查') + '</span></summary><p>' + r.detail + '</p>' +
        (note ? '<p class="note">' + note + '</p>' : '') + choices.map(button).join('') + '</details>';
    }).join('') + button('defer');
  }
  const stamp = h => '第 ' + h.day + ' 天 · ' + h.hours + ' 小時';
  function desk() {
    const o = R.observe(state);
    const last = o.history.at(-1);
    const title = {lab:'這班要查什麼？',code:'哪個功能先改？',package:'出票元件怎麼處理？',
      test:'如何驗收這一版？',release:'今晚開賣嗎？'}[o.stage];
    const history = o.history.map(h => '<li>' + stamp(h) + '<br><b>' + esc(C.actionName(h.action)) +
      '</b><br>' + esc(C.narrate(h)) + '</li>').join('');
    Shell.show('<header class="watch"><div class="wrap"><strong>第 ' + o.day + ' 天 ／ 5</strong>' +
      '<span>剩 ' + o.left + ' 小時</span><div class="ticks" aria-hidden="true">' +
      [1,2,3,4].map(n => '<i class="' + (n<=o.left?'lit':'') + '"></i>').join('') +
      '</div><span>決定 ' + (o.history.length+1) + ' ／ 9</span></div></header>' +
      '<main class="wrap desk"><section>' + network(o) + reports(o) +
      '</section>' +
      '<section><h1>' + title + '</h1><div class="brief">' + brief(o) + '</div>' +
      (last && last.action !== 'verify' && !last.action.startsWith('scan:') ? '<div class="receipt"><b>上一班 · ' + esc(C.actionName(last.action)) + '</b><p>' +
        esc(C.narrate(last)) + '</p></div>' : '') +
      (o.stage === 'code' ? '<p class="note">展開功能選擇改法。防火牆能過濾進站請求。</p>' : '') +
      schedule(o) + '<div class="acts">' + actions(o) + '</div>' + Shell.glossary(C) +
      '<details><summary>值班日誌（' + o.history.length + '）</summary><ol class="log">' + history +
      '</ol></details></section></main>');
    app.querySelectorAll('[data-act]').forEach(el => { el.onclick = () => step(el.dataset.act); });
  }
  function step(action) {
    state = R.act(state, action);
    const o = R.observe(state);
    live.textContent = C.actionName(action) + '。' + C.narrate(o.history.at(-1));
    if (o.ended) finish(o);
    else desk();
  }
  function truth(end,o) {
    const status = ids.map(k => {
      const r = C.ROUTES[k], result = end.truth[k];
      const fact = result === 'false' ? r.clear : result === 'isolated' ? '只有隔離舊站受影響。' : r.proof;
      return '<p><b>' + r.name + ' · ' + C.STATUS[result] + '</b>　' + fact + '</p>';
    }).join('');
    const incident = end.residual.map(k => C.ROUTES[k].name + '仍有弱點。' + C.ROUTES[k].harm).join('');
    const stale = end.flaws.some(f => f.type === 'stale');
    return '<h2>這局的真相</h2><div class="truth">' + status + '<p><b>第三晚試售</b>　' +
      (end.trialSafe ? (o.history[4].action.startsWith('filter') ? '樣本規則攔住這批請求。' : '改版已生效。') : C.ROUTES[end.first].harm) +
      '</p><p><b>出票元件</b>　' + C.MODES[end.mode] + '</p><p><b>' +
      ({open:'第五晚開賣',delay:'第六晚開賣',cancel:'撤檔'})[end.ended] + '</b>　' +
      C.componentText[end.component] +
      (end.mode === 'core' && end.ended === 'delay' && o.measure === 'off' ?
        '計畫停用期間沒有接單。改期仍需付費，無須付誤擋重驗費。' : '') +
      (end.ended === 'cancel' ? '' : (incident || (stale ? '' : '兩台主機的售票程式已修好。')) +
      (stale ? '備援機仍是舊版售票程式，未同步。' : '')) + '</p></div>';
  }
  function finish(o) {
    const end = R.settle(state);
    const ks = game.saveRound(seed,end);
    const did = step => '第 ' + (step+1) + ' 個決定，' + C.actionName(o.history[step].action) + '。';
    const byStep = new Map();
    for (const f of end.flaws) {
      if (!byStep.has(f.step)) byStep.set(f.step,{did:did(f.step),tag:[],effect:'',why:''});
      const d = byStep.get(f.step);
      d.effect += C.consequence(f,end);
      if (!d.tag.includes(f.k)) { d.why += C.reason(f,end); d.tag.push(f.k); }
    }
    const [main,...others] = Array.from(byStep.values(),d => ({...d,tag:d.tag.join('、')}));
    const win = {
      bridge:'先限縮欄位，派人監看，明早更新並複測。',
      optional:'暫停紀念票框，保留標準票。',
      core:'付一天改期費，等更新複測完才開賣。',
    }[end.mode];
    game.debrief({
      title:({success:'守住了',costly:'慘勝',lost:'失守'})[end.outcome],
      text:main ? '有 ' + byStep.size + ' 個決定帶來損失。' + C.componentText[end.component] :
        (end.ended === 'delay' ? '晚一天開賣，保住每張票。' : '如期開賣，標準票順利送達。'),
      items:main ? [main.did, main.effect, main.why] :
        ['先改' + C.ROUTES[end.first].name + '，再改' + C.ROUTES[end.second].name + '。' + win,
          '會員試售和正式開賣都沒有資料外洩，也沒有多付驗收費。',
          C.ROUTES[end.first].name + '最先接觸真實資料。' + C.MODES[end.mode]],
      others, detailHtml:truth(end,o), ks:ks.length ? ks : [end.first,end.second,'K5','K6','K7','K8'],
      rows:o.history.map((h,i) => ['#' + (i+1) + ' ' + stamp(h),C.actionName(h.action),C.narrate(h)]),seed,
    });
  }
  // 共用測驗會把解答按鈕改成下一題，移開焦點以免連按跳題。
  app.addEventListener('click', e => {
    if (e.target.id === 'check') {
      const heading = app.querySelector('#feedback h2');
      if (heading) { Shell.focus(heading); heading.scrollIntoView({block:'nearest'}); }
    }
  });
  if (new URLSearchParams(location.search).has('review')) game.review();
  else intro();
})();
