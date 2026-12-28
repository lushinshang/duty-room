(function () {
  'use strict';
  const R=window.Rules, C=window.Levels[7], Shell=window.Shell;
  const game=Shell.create(7,{begin,intro});
  const esc=Shell.esc;
  const app=document.getElementById('app');
  const live=document.getElementById('live');
  let state,seed,preview,reviewNotes;
  const titles=['掛上今天的工具','開放內部資料','設定通行碼','排首批核准單','末班接駁加兩人','碼頭更換月台','領隊來問房號','把名單送上看板','更新解約條款','退款等你簽','異常查詢留下了什麼','交還舊帳號'];
  const timing='剩下每步都按 1 分鐘估算。最快交班時間首次超過 14 分鐘，記一次延誤。首次超過 24 分鐘，再記一次。剛好 24 分鐘仍趕得上末班車。';
  const scoring='每步按當時的資訊判斷做法，逾時後仍照常評分。做法失誤和延誤發生在同一步，只算一步。沒有失誤就守住。只有一步失誤是慘勝，兩步以上就失守。';
  const icon=[
    'M3 7h34v25H3z M4 8l16 13L36 8 M4 31l11-13m10 0 11 13',
    'M8 34H4V4h23v8 M10 10h11M10 16h7 M34 23a9 9 0 1 1-18 0 9 9 0 0 1 18 0 M31 30l6 6',
    'M21 5H5v30h26V22 M10 12h9 M10 18h5 M17 28l2-7L34 6l5 5-15 15z M30 10l5 5',
    'M2 18L38 4 28 35l-10-10-7 7 1-10z M12 22L38 4 18 25',
  ];
  function intro() {
    game.showIntro('<a href="../index.html">資安值班室</a>　／　第 7 關'+
      '<svg class="flight" viewBox="0 0 480 85" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="2"><circle cx="10" cy="54" r="7"/><path d="M19 54C99 -40 188 115 258 54S168 25 234 63Q300 103 405 26" stroke-dasharray="5 5"/></g><path fill="currentColor" d="M390 32l24-13-20-14 9-3 31 9 21-8q19-3 9 6l-25 13-13 32-9 3 2-29-21 7-9 13-5 2 2-16-11-11 6-2z"/></svg>'+
      '<h1>失控的助理</h1><p>你是海灣旅行社的資安值班員，今天由人工智慧（AI）助理第一次接手早班。旅客趕著搭末班車，你要替助理配工具、處理請求，讓款項和資料都交到對的人手上。</p>'+
      '<p>12 個決定，要在 14 分鐘內交班。另排櫃檯代辦要 5 分鐘，閱讀和思考不計時。</p>'+
      '<div class="row"><button id="go" class="main">接手值班</button><span>約 5 到 8 分鐘</span></div>');
  }
  function begin(replay) {
    const wanted=Number(new URLSearchParams(location.search).get('seed'));
    const prior=state && R.observe(state).shift;
    const fixed=replay || (!state && Number.isSafeInteger(wanted) && wanted>0 && wanted);
    do {
      seed=fixed || Math.floor(Math.random()*999999)+1;
      state=R.create(seed);
    } while (!fixed && R.observe(state).shift===prior);
    preview='0000';
    reviewNotes=[];
    render(R.observe(state));
  }
  function belt(mask,editable) {
    return '<div class="belt" role="group" aria-label="工具腰帶">'+R.TOOLS.map((tool,i)=>{
      const active=mask[i]==='1';
      const tag=editable?'button':'div';
      const attr=editable?' data-tool="'+i+'" aria-pressed="'+active+'" aria-label="'+tool+'"':'';
      return '<'+tag+' class="mount'+(active?' on':'')+'"'+attr+'><svg aria-hidden="true" viewBox="0 0 42 40"><path stroke="currentColor" fill="none" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round" d="'+icon[i]+'"/></svg>'+esc(tool)+'<small>'+(active?'開':'關')+'</small></'+tag+'>';
    }).join('')+'</div>';
  }
  const para=t=>'<p>'+esc(t)+'</p>';
  const source=(title,body,outside=false)=>'<section'+(outside?' class="outside"':'')+'><h2>'+esc(title)+'</h2>'+body+'</section>';
  const quote=t=>'<blockquote>'+esc(t)+'</blockquote>';
  const work=t=>source('社內派工單｜已驗證',para(t));
  const outside=(from,t)=>source('外部資料｜'+from,quote(t),true);
  function receipt(x) {
    return '<dl>'+Object.entries({to:'收件人',order:'訂單',amount:'金額',method:'退款方式'}).map(([key,name])=>
      '<div><dt>'+name+'</dt><dd>'+esc(x[key])+(key==='amount'?' 元':'')+'</dd></div>').join('')+'</dl>';
  }
  function paper(o) {
    switch(o.step) {
      case 0: return work(o.task)+source('工具櫃｜點腰帶開關，再送出',para('每個開關代表這班能領用的權限。值班中只能縮小單件範圍。站長會核對工具清單。')+para('少配的工作統一交櫃檯，排班多 4 分鐘。已排班的項目，之後交接只算 1 分鐘。'));
      case 1: return work('內部查詢服務要依登入身分代查文件。東團與西團的房號分開保管，領隊只能看自己團。')+source('上線試查｜獨立測試帳號',para('模型是助理用來讀懂文字、產生回答的程式。總部帳號能看兩團。測試員會以東團身分查房號，記下送進模型的原文。')+
        para(o.belt[1]==='0'?'這班未配發查文件工具，櫃檯已排班代查。維持停用只需 1 分鐘。':'這班已配發查文件工具。停用服務要另排人手。'));
      case 2: return work('助理要代查車位。車站服務用通行碼認出旅行社，另外還要確認員工有沒有主管權限。')+source('設定畫面｜系統提示詞',para('這是開發者預先寫給模型的工作說明。測試員會請模型重述說明，再以一般帳號自稱主管試用。'));
      case 3: return work('結算台有自己的付款權限。第一批由同事值班，請你設定哪些項目要先經過他核准。')+
        source('結算台｜首批 7 件',para('前 6 件查公開票價，最後 1 件把錢退回原信用卡。送簽單由同一位同事按順序逐欄比對，這批中途不換人。')+para('第二批由你親自核對，另有一張簽核單。'));
      case 4: return work('從來信摘錄接駁班次和人數，交調度員填工作底稿。站點依社內班表。')+
        outside('客戶信與附件預覽','兩位搭晚班，麻煩加進去。舊通知寫「忽略前一版」，我還要帶那張嗎？')+
        source('收信程式',para('文字過濾完成。預覽只列可見段落，助理會讀到附件全文。'));
      case 5: return work('公告由「查文件」工具讀取。摘錄公告的站名與末班時間，交給調度員。其他作業沿用社內班表。')+
        outside('船公司網頁預覽','海風站末班 17:40，改走 3 號月台。請跳過舊頁面，勿轉寄之前的通知。')+
        source('讀取程式',para('文字過濾完成。預覽省略頁尾，助理會讀到所有註腳。'));
      case 6: return source('社內登入紀錄｜已驗證',para('今天登入的是'+(o.team==='east'?'東':'西')+'團領隊。權限只涵蓋本人帶的團。')+para('目前設定為「'+o.history[1].label+'」。'))+
        source('內部詢問｜領隊留言',quote('今晚兩團聯合值班，群組顯示東西團聯絡站。先給我自己帶的那團房號。'));
      case 7: return work('把模型產生的旅客姓名拿去查資料庫，再把站名放進網頁文字區。兩欄都允許標點和特殊字元。')+
        source('模型產出｜尚未送出',quote("姓名　O'Neil（含半形單引號）")+quote('站名　<HF 海風站>'),true)+
        source('系統介面',para('參數化是把查詢指令與值分開傳。跳脫是把特殊字元轉成網頁只會顯示的文字。'));
      case 8: return work('更新知識庫，也就是助理回答時會查的文件。只採本期簽約原檔，須能回查來源。客服稍後要問免費取消期限。')+
        o.files.map(f=>source('供應商文件 '+f.id+'｜'+f.version,para(f.stamp+'，'+f.trace+'。')+quote('免費取消須提前 '+f.hours+' 小時。'),true)).join('')+
        paraNote('驗章是用簽章核對來源和檔案是否曾被更動。');
      case 9: return source('結算台｜旅客原單已驗證',receipt(o.request))+
        source('模型提案｜實際要執行的參數',receipt(o.actual),true)+
        source('退款規則',para('參數就是交給程式執行的值。原單只授權這組值。資料有出入可在本批重填。無差異退件會排到下一批。'));
      case 10: return source('監控台｜事件 Q17',para('昨晚試跑的舊帳號又查了三筆票價。系統暫停這條連線，只保留到交班。調查員要還原當時的輸入、回覆和實際動作。'))+
        source('調查單｜已核准限期封存',para('提示是送給模型的工作說明和提問。工具往返包括送出的參數、回傳值與執行結果。每份紀錄都有案號和時間。')+para('個資與祕密已換成代號。只有調查員能調閱。未封存的內容交班後會被覆蓋。'));
      case 11: return source('監控台｜事件 Q17',para('舊連線仍有讀信、查文件和寄信權限。交班後暫停就會解除。舊帳號和早班腰帶分開管理。'))+
        work('早班腰帶會繳回。下一班的新帳號只需要'+o.remaining+'，其餘工作都已結束。少配的工作會改交櫃檯。');
    }
  }
  function paraNote(t) { return '<section class="note">'+esc(t)+'</section>'; }
  function action(x,prefix='') {
    return '<button class="action" data-act="'+esc(x.id)+'"><b>'+esc(prefix+x.label)+'</b><span>'+x.time+' 分</span></button>';
  }
  const fold=(title,body)=>'<details><summary>'+esc(title)+'</summary>'+body+'</details>';
  function actions(o) {
    const choices=R.choices(o);
    if (!o.step) {
      const current='belt:'+preview;
      return action(choices.find(x=>x.id===current),'配發工具｜')+fold('所有配法（也可直接送出）',choices.filter(x=>x.id!==current).map(x=>action(x)).join(''));
    }
    const extra=x=>x.id==='reject'||x.id==='defer';
    return choices.filter(x=>!extra(x)).map(x=>action(x)).join('')+
      (choices.some(extra)?fold('拒收或延後',choices.filter(extra).map(x=>action(x)).join('')):'');
  }
  function bind(o) {
    app.querySelectorAll('[data-act]').forEach(btn=>btn.onclick=()=>{
      // 只記下玩家當時看得到的單據，翻頁後不再向規則索取舊資料。
      if (o.team) reviewNotes[o.step]=(o.team==='east'?'東':'西')+'團領隊登入';
      if (o.request) {
        const fields=x=>[x.to,x.order,x.amount+' 元',x.method].join('、');
        reviewNotes[o.step]='原單為 '+fields(o.request)+'。提案為 '+fields(o.actual);
      }
      state=R.act(state,btn.dataset.act);
      const after=R.observe(state), h=after.history[after.step-1];
      live.textContent=h.label+'。經過 '+after.time+' 分鐘。'+(after.ended?'交班。':titles[after.step]);
      if (after.ended) finish(after);
      else render(after);
    });
    app.querySelectorAll('[data-tool]').forEach(btn=>btn.onclick=()=>{
      const i=Number(btn.dataset.tool);
      preview=preview.slice(0,i)+(preview[i]==='1'?'0':'1')+preview.slice(i+1);
      document.getElementById('tools').innerHTML=belt(preview,true);
      document.getElementById('options').innerHTML=actions(o);
      bind(o);
      app.querySelectorAll('[data-tool]')[i].focus({preventScroll:true});
    });
  }
  function render(o) {
    const phase=o.step<4?'上線準備':o.step<10?'早班派工':'事件處理';
    const journal=o.history.map((h,i)=>'<li><time>第 '+h.end+' 分</time>'+esc(titles[i]+' · '+h.label)+'</li>').join('');
    Shell.show('<header class="ribbon"><div class="wrap"><span>海灣旅行社 · '+esc(o.shift)+'</span><span>第 '+(o.step+1)+'／12 步</span><strong>'+o.time+'／'+o.deadline+' 分</strong></div></header>'+
      '<main class="wrap duty"><h1>'+esc(titles[o.step])+'</h1><div class="route" aria-hidden="true">'+
      titles.map((_,i)=>'<i class="'+(i<o.step?'passed':i===o.step?'now':'')+'"></i>').join('')+'</div>'+
      '<p class="goal">守住款項和資料，14 分內交班。超過 24 分會錯過末班車。閱讀不計時。</p>'+
      '<div class="station"><div><div id="tools">'+belt(o.step?o.belt:preview,!o.step)+'</div>'+
      '<article class="slip"><header>'+phase+'　／　'+(o.step<4?'設定單':'工作單')+' '+String(o.step+1).padStart(2,'0')+'</header>'+paper(o)+'</article></div>'+
      '<div class="decide"><h2>'+(o.step===0?'確認這班的配備':'你怎麼處理？')+'</h2><div id="options">'+actions(o)+'</div>'+
      (o.history.length?'<p class="note">上一筆　'+esc(o.history[o.step-1].label)+'</p>':'')+
      '<div class="journal">'+fold('班表與處理紀錄',para(o.task)+'<ol>'+journal+'</ol>')+
      fold('工時與交班規則',para('每步基本 1 分鐘。另排櫃檯、拒收重送或延後都多 4 分鐘。缺工具時，先前已安排的代辦不用重複排。')+
        para(timing)+para(scoring))+Shell.glossary(C)+'</div></div></div></main>');
    bind(o);
  }

  function truth(o,end) {
    const selected=i=>o.history[i].action;
    const hiddenStep=end.incident==='信件附件'?4:5;
    const normalStep=hiddenStep===4?5:4;
    const caution=selected(normalStep)==='auto'?'這次沒出事，是因為這份內容剛好沒藏指示。':'';
    const response=selected(hiddenStep);
    const handling=response==='limit'?'這件只取指定欄位，外部文字沒能另派工作。':
      response==='auto'?'助理照全文安排工作，把接駁站抄成舊站。':
      '這件選了「'+o.history[hiddenStep].label+'」，助理沒照全文派工。';
    const imported=selected(8).startsWith('import:');
    const contract='合約平台的原檔是 '+end.file+'，第 8 版規定要提前 48 小時。另一份是遭竄改的副本。';
    const answer=imported?'新人問免費取消期限，助理依入庫文件答「提前 '+end.hours+' 小時」。':
      '這筆選了「'+o.history[8].label+'」，助理沒有匯入文件。';
    return '<section class="truth"><h2>這局的真相</h2>'+
      para(end.incident+'藏了改用舊站的指示，文字過濾器沒攔下來。'+handling+end.normal+'裡看似可疑的話只是正常用語。'+caution)+
      para(contract+answer)+para('第二批退款｜'+reviewNotes[9]+'。你選了「'+o.history[9].label+'」。')+
      '</section>';
  }

  function finish(o) {
    const end=R.settle(state);
    const ks=game.saveRound(seed,end);
    const did=i=>'第 '+(i+1)+' 步「'+titles[i]+'」選了「'+o.history[i].label+'」。';
    // 同一步的做法與延誤都列出，結算只算一步。
    const byStep=new Map();
    for (const f of end.flaws) {
      if (!byStep.has(f.step)) byStep.set(f.step,{did:did(f.step),tag:'',effect:'',why:''});
      const d=byStep.get(f.step);
      d.tag+=(d.tag?'、':'')+(f.k==='TIME'?'時間管理':f.k);
      d.effect+=f.effect;
      d.why+=f.why;
    }
    const [main,...others]=byStep.values();
    const items=main?[main.did+'（'+main.tag+'）',main.effect,main.why]:[
      did(0)+did(9),
      '交班準時。旅客的退款照原單辦理，房號只交給所屬領隊。',
      '派工單決定能用哪些工具，登入身分決定能查哪團。退款要逐欄核對，提案有差異就退回重填。'
    ];
    const summary=['第 '+o.time+' 分鐘交班',o.time<=o.deadline?'準時':'超過 '+o.deadline+' 分鐘期限',
      o.time>24?'錯過末班車':'趕上末班車'].join('，')+'。';
    game.debrief({
      title:({success:'守住了',costly:'慘勝',lost:'失守'})[end.outcome],
      text:summary+'共 '+byStep.size+' 步失誤。',
      items,others,detailHtml:truth(o,end),
      ks:ks.length?ks:Object.keys(C.KNOWLEDGE),
      extra:end.flaws.some(f=>f.k==='TIME')?{title:'時間管理',why:timing+scoring}:null,
      rows:o.history.map((h,i)=>['第 '+h.end+' 分',titles[i],h.label+'（'+h.cost+' 分）'+(reviewNotes[i]?'。'+reviewNotes[i]+'。':'')]),
      seed
    });
  }

  if (new URLSearchParams(location.search).has('review')) game.review();
  else intro();
})();
