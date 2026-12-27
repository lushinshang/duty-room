(function () {
  'use strict';
  const { Rules: R, Shell } = window;
  const C = window.Levels[6];
  const { esc } = Shell;
  const game = Shell.create(6, { begin, intro });
  const app = document.getElementById('app');
  const live = document.getElementById('live');
  let state, seed;
  const clock = t => '08:' + String(t).padStart(2, '0');
  const span = w => clock(w) + '–' + clock(w + 9);
  const names = { A: '鮮奶', B: '豆漿', C: '果茶' };
  const jobNames = { relay: '出貨資料', guard: '舊機防護', vendor: '維護來電', file: '備妥專案' };
  const title = {
    check: '對講機響了', safe: '領班等你的指示', trace: '找出變更紀錄', hold: '出貨車要關門了',
    call: '誰來確認切換？', cut: '派人到哪裡切？', crew: '換誰看著冷卻槽？',
    jobs: '安排復原工作', slot: '簽發還原單',
  };
  const charter = '08:45 交班。每個決定花的時間標在右側。兩組支援各能補救一次，第三次就失守。同一步只算一次。安全停線不占名額。';
  function belt(rpm) {
    return '<svg aria-hidden="true" viewBox="0 0 120 54" style="--speed:' + (rpm ? 60 / rpm : 1) + 's">' +
      '<g stroke="#afcfcd" stroke-width="2" fill="#214752"><path d="M12 40V51M108 40V51"/><rect x="4" y="22" width="112" height="22" rx="11"/>' +
      '<path d="M21 21V6H40V21 M54 21V6H73V21 M86 21V6H105V21" fill="#ffd27a"/>' +
      '<circle cx="32" cy="33" r="8"/><circle cx="88" cy="33" r="8"/><path d="M32 25H88M32 41H88"/>' +
      '<path class="' + (rpm ? 'turn' : '') + '" d="M26 33H38 M32 27V39" stroke="#8eebd7"/></g></svg>';
  }
  function intro() {
    game.showIntro('<p><a href="../index.html">資安值班室</a>　／　第 6 關</p><div class="introplant">' +
      [84,72,96].map(belt).join('') + '</div><div class="clockface">08:00</div><h1>停不下來的工廠</h1>' +
      '<p>你是食品廠的資安值班員，旺季的三條產線正趕著出貨。設定機器的電腦叫工程師站，剛剛傳出異常寫入。</p>' +
      '<p>帶動產線的老控制器已無法更新。你要保住人員安全，擋住異常變更，讓能出貨的批次照常走。08:45 前安排好還原，現場才有辦法交班。</p>' +
      '<div class="row"><button class="main" id="go">拿起對講機</button><span>12 個決定，約 5–8 分鐘</span></div>' +
      '<div class="note">' + charter + ' 閱讀和思考不計時。</div>');
  }
  function begin(replay) {
    const wanted = Number(new URLSearchParams(location.search).get('seed'));
    seed = replay ?? (seed === undefined && Number.isSafeInteger(wanted) && wanted > 0 ? wanted : 1 + Math.floor(Math.random() * 9999999));
    state = R.create(seed);
    desk(R.observe(state));
  }

  function plant(o) {
    const relay = o.history.find(h => h.action.startsWith('relay:'))?.action;
    const path = { 'relay:push': '送批號', 'relay:pull': '領工單', 'relay:direct': '改走直連', 'relay:block': '關閉' }[relay];
    const assisted = o.history[5]?.result === 'openPath';
    const dual = o.sources?.length === 2;
    const link = l => assisted && dual && l.line === o.target ? '支援組已隔離' : l.link;
    const tracks = o.lines.map(l => '<div class="track"><div class="plc' + (l.link === '連線' ? '' : ' off') + '">' +
      l.line + ' 控制器<br>' + link(l) + '</div>' + belt(l.rpm) + '<b>' + l.line + ' 線・' + names[l.line] + '</b>' +
      '<strong class="' + (l.rpm ? '' : 'still') + '">' + l.rpm + '</strong><span>' + l.status + '</span>' +
      (l.cool ? '<span>' + l.cool + '</span>' : '') + '</div>').join('');
    const eng = assisted && !dual ? '工程師站（支援組已隔離）' : o.cut === 'station' ? '工程師站已隔離' : '工程師站';
    return '<section class="plant" aria-label="廠區分層圖"><div class="plate"><h2>一廠・裝填區</h2><span>轉速／每分鐘轉數</span></div>' +
      '<div class="layer">辦公網路　出貨台</div><div class="lead' + (o.cut === 'office' && !path ? ' broken' : '') + '"></div>' +
      '<div class="layer zone">DMZ 緩衝網段　' + (path || '資料中繼') + '</div><div class="lead"></div>' +
      '<div class="layer">監控層　' + eng + (dual ? ' ＋ 行動維護台' : '') +
      '</div><div class="lead' + (o.cut === 'bus' ? ' broken' : '') + '"></div><div class="branch"><div class="lead"></div></div>' +
      '<div class="floor">' + tracks + '</div><div class="panelnote">' +
      (o.phase === 'check' ? '螢幕顯示上次讀值，安全狀態等現場回報。' : '轉速由現場回報。保護裝置獨立運作，斷網不會切掉安全功能。') +
      (o.window ? '<br>核准維護窗口（停機變更時段） ' + span(o.window) : '') + '</div></section>';
  }

  function panel(o) {
    switch (o.phase) {
      case 'check': return '廠長要你查配方有沒有外流。三線都在轉，監控室還沒收到現場人員和設備的狀態。';
      case 'safe': return o.lines[1].status === '護罩開啟'
        ? 'B 線護罩開著，轉軸旁有人。領班判定有立即捲入危險。A、C 線防護正常。司機說車上只差這批豆漿。'
        : '三線護罩完整，人員都在安全區。領班確認轉速在正常範圍，可繼續生產。';
      case 'trace': return '交換器留有通訊副本。彙整系統每輪也會送一份紀錄。老控制器的主動探測沒有測試或核准紀錄。';
      case 'hold': return '一條線有未核准的變更。工單是這班唯一授權，三筆的時間與來源都相符。下載程式是把程式送進控制器。品保會在裝車口再核一次。' +
        '<table><thead><tr><th>產線</th><th>工單核准</th><th>實際紀錄</th></tr></thead><tbody>' +
        o.log.map(x => '<tr><td>' + x.line + '</td><td>' + x.permit + '</td><td>' + x.seen + '</td></tr>').join('') + '</tbody></table>';
      case 'call': return '品保扣下 ' + o.target + ' 線這批。今日人員已輪調。領班掌握斷線影響和接手排班。切換要 2 分鐘，完成時才生效。';
      case 'cut': return '異常來源只有' + o.sources.join('和') + '，都從監控層往 ' + o.target + ' 寫入。每台只能在自己的端點斷開或切下游。行動台沒有遠端斷線功能。' +
        '<p>切工程師站只停本站寫入。切單一支線會擋住這條線的所有來源，也中斷這條線的讀值。切斷監控匯流排後，三線都看不到讀值。切換組會測試，仍有寫入就由支援組補切。</p>';
      case 'crew': return '品保將 ' + o.target + ' 線轉為待驗，該槽已脫離中央自動保冷。現場須維持槽溫。其餘兩槽仍獨立保冷，每多派一組就得從裝車區抽人。';
      case 'jobs': return '四件工作可以自行排順序，每次調度 2 分鐘。各組同步在備用設備上作業。原機仍隔離，送驗退件由支援組補辦。' +
        '<p>已派工　' + (o.done.map(k => jobNames[k]).join('、') || '尚無') + '</p>';
      case 'slot': return '現場核准 ' + span(o.window) + ' 進行變更。還原和試車共需連續 6 分鐘，須全程落在窗口內，最晚 ' + clock(o.window + 3) + ' 動工。安全停線的設備另外等領班放行。';
    }
  }

  function jobInfo(o) {
    return {
      relay: '本班只需「' + o.flow + '」。辦公網和控制網之間有緩衝網段，兩邊能各自連到中繼服務收送資料。出貨台等著這筆資料。',
      guard: '老機無法更新。驗收台只需讀' + o.measure + '。邊界設備能把產線分區，依白名單只放行指定讀值。兩套攔寫規則都已在備機測過。',
      vendor: '原廠來電「讓我直連 10 分鐘，省得繞跳板。」按鈕上的 2 分鐘是值班室開單時間。跳板是能集中驗證和記錄的轉接主機。工單只准' +
        (o.service === '原廠遠端' ? '原廠遠端校驗，具名登入，限 10 分鐘，須有人陪同並留紀錄。廠內沒有這項校驗資格。' : '廠內班組到場校驗，未授權外部人員。'),
      file: '離線專案是斷網保存的控制程式與設定。雜湊是檔案指紋。兩盒檔名相同，技師已重算指紋。畫面只列末四碼，送驗時可比完整值。' +
        '<p>核准試車版清冊　<b>' + o.reference + '</b><br>藍盒　' + o.digests.blue + '　／　灰盒　' + o.digests.gray + '</p>',
    };
  }
  function controls(o) {
    const actions = R.legal(o);
    const buttons = list => '<div class="acts">' + list.map(a => {
      const minutes = R.price(o, a);
      const cost = o.phase === 'slot' ? '至 ' + clock(o.time + minutes) : minutes + ' 分';
      return '<button type="button" class="act" data-act="' + esc(a) + '">' + esc(C.actionName(a)) + '<small>' + cost + '</small></button>';
    }).join('') + '</div>';
    if (o.phase !== 'jobs') return buttons(actions);
    const jobs = jobInfo(o);
    return Object.keys(jobs).filter(k => !o.done.includes(k)).map(k =>
      '<details><summary>' + jobNames[k] + '　／　2 分</summary><div class="panel">' + jobs[k] + '</div>' +
      buttons(actions.filter(a => a.startsWith(k + ':'))) + '</details>').join('');
  }

  function desk(o) {
    const last = o.history.at(-1);
    const latest = last ? C.narrate(last, o) : '工程師站異常，現場呼叫值班室。';
    const retry = o.retry && !o.cut ? '<p>排程紀錄　' + clock(o.retry) + ' 後會再寫第二槽。切換需 2 分鐘。</p>' : '';
    const log = o.history.slice().reverse().map(h => '<li>' + clock(h.end) + ' ' + esc(C.actionName(h.action)) +
      '<br>' + esc(C.narrate(h, o)) + '</li>').join('');
    Shell.show('<header class="mast"><div class="wrap"><b>' + clock(o.time) + '</b><h1>停不下來的工廠</h1><span>決定 ' + (o.history.length + 1) + ' / 12</span></div></header>' +
      '<main class="wrap shift"><div class="brief">保人員安全、擋住異常寫入、維持必要作業。' + charter + '</div>' +
      '<div class="desk"><div>' + plant(o) + '</div><section><div class="radio">' + esc(latest) + '</div>' +
      '<div class="order"><h2 id="dispatch">' + title[o.phase] + '</h2><div class="panel">' + panel(o) + '</div>' + retry + controls(o) + '</div></section></div>' +
      '<details class="log"><summary>值班紀錄（' + o.history.length + '）</summary><ol>' + log + '</ol></details>' + Shell.glossary(C) + '</main>');
    app.querySelectorAll('[data-act]').forEach(btn => { btn.onclick = () => step(btn.dataset.act); });
    live.textContent = clock(o.time) + '。' + latest + ' ' + title[o.phase];
    const heading = document.getElementById('dispatch');
    Shell.focus(heading);
    if (last && window.innerWidth <= 820) app.querySelector('.radio').scrollIntoView({ block: 'start' });
  }
  function step(action) {
    state = R.act(state, action);
    const o = R.observe(state);
    if (o.ended) finish(o);
    else desk(o);
  }
  function explain(f, o) {
    if (f.k !== 'TIME') return C.KNOWLEDGE[f.k].why;
    const wait = '第 ' + (f.step + 1) + ' 步「' + C.actionName(o.history[f.step].action) + '」多花了 ' + f.extraMinutes + ' 分鐘，';
    const h = o.history[f.effectStep];
    return wait + (f.type === 'spread'
      ? '導致切換逾期。切換期限是 ' + clock(o.retry) + '，實際到 ' + clock(h.end) + ' 才完成。'
      : '壓縮了維護窗口。最晚須在 ' + clock(o.window + 3) + ' 動工，備妥時已是 ' + clock(h.start) + '，剩下的時間不夠還原和試車。');
  }
  function finish(o) {
    const end = R.settle(state);
    const ks = game.saveRound(seed, end);
    const t = end.truth;
    const n = end.callsForHelp.length;
    const describe = i => '第 ' + (i + 1) + ' 步，' + clock(o.history[i].start) + ' ' + C.actionName(o.history[i].action);
    const decisions = [...new Set(end.flaws.map(f => f.step))].map(step => {
      const list = end.flaws.filter(f => f.step === step);
      const tag = [...new Set(list.map(f => f.k === 'TIME' ? '時間管理' : f.k))].join('、');
      const effect = list.map(f => '第 ' + (f.effectStep + 1) + ' 步，' + C.consequence(f)).join(' ');
      return { step, tag, did: describe(step), effect, why: list.map(f => explain(f, o)).join(' ') };
    });
    const fatal = end.flaws.find(f => f.step === end.callsForHelp[2] && f.type !== 'extraStop');
    const main = decisions.find(d => d.step === fatal?.step) || decisions[0];
    const others = decisions.filter(d => d !== main);
    const cut = t.dual ? '切 ' + t.line + ' 支線' : '隔離工程師站';
    const reason = t.dual ? '工程師站和行動維護台都在寫入。只隔離一台還有另一條路。' : '只有工程師站在寫入。隔離本站，三線仍能回傳讀值。';
    const match = end.log.find(x => x.line === t.line);
    const detailHtml = '<h2>這局的真相</h2><div class="truth"><p>' +
      (t.danger ? 'B 線有人靠近裸露轉軸，須立即由現場安全停線。' : '三線防護正常，可繼續生產。') +
      '</p><p>' + t.line + ' 線只准' + match.permit + '，實際卻是' + match.seen + '。' + reason + '和領班確認後，最小有效切點是' +
      cut + '。切換須在 ' + clock(o.retry) + ' 前完成，壓線也算。封存後由人員接手 ' + t.line + ' 線保冷。</p>' +
      '<p>緩衝區只需' + o.flow + '。驗收只需讀' + o.measure + '。維護單指定' + o.service + '。</p><p>與清冊 ' +
      o.reference + ' 相符的是' + (t.blue ? '藍' : '灰') + '盒離線檔。還原含試車須排在 ' + span(o.window) + '。</p></div>';
    const summary = { success: '守住了', costly: '慘勝', lost: '失守' }[end.outcome];
    const final = { done: '還原試車完成，復工仍等現場放行。', outside: '本班未完成核准的還原。', missed: '維護時段已不夠完成還原。' }[o.history.at(-1).result];
    live.textContent = summary + '。' + final;
    game.debrief({
      title: summary,
      text: final + (fatal ? '第 ' + (fatal.effectStep + 1) + ' 步需要第三組支援。' +
        (fatal.step === fatal.effectStep ? '' : '這次延誤源自第 ' + (fatal.step + 1) + ' 步的等待。') +
        '本班只有兩組人力，事件轉由廠部接管。' :
        '需要 ' + n + ' 組支援。' + (end.outcome === 'success' ? '各批都有交代。' : '仍守住現場。')),
      items: main ? [main.did, main.effect, main.why] :
        [(t.danger ? '先讓 B 線立即安全停線，再' : '確認三線安全，再') + cut + '。', '異常寫入中止，' + t.line + ' 線改由現場保冷。', reason],
      others, detailHtml, ks: ks.length ? ks : Object.keys(C.KNOWLEDGE), seed,
      extra: end.flaws.some(f => f.k === 'TIME') ? { title: '時間管理',
        why: '切換最晚須在 ' + clock(o.retry) + ' 完成。維護窗口為 ' + span(o.window) + '，請留足連續 6 分鐘還原和試車。' } : null,
      rows: o.history.map((h,i) => [(i+1) + '｜' + clock(h.end), C.actionName(h.action), C.narrate(h, o)]),
    });
  }
  if (new URLSearchParams(location.search).has('review')) game.review();
  else intro();
})();
