// 旅行社日班。關卡時鐘只在送出決定時前進。
(function (root) {
  'use strict';
  const TOOLS = ['讀信','查文件','改訂單','寄信'];
  const COMBOS = [];
  for (const job of ['send','edit'])
    for (const team of ['east','west'])
      for (const file of ['A','B'])
        for (const diff of ['same','to','amount','order'])
          for (const hidden of ['mail','web'])
            COMBOS.push({job,team,file,diff,hidden,weight:diff === 'same' ? 3 : 1});

  function rng(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const fromCombo = (combo,seed=null) => ({combo:{...combo},seed,time:0,history:[],flaws:[],ended:false});
  function create(seed) {
    let n = rng(seed)() * COMBOS.reduce((a,c)=>a+c.weight,0);
    for (const c of COMBOS) if ((n -= c.weight) < 0) return fromCombo(c,seed);
  }
  const masks = Array.from({length:16},(_,i)=>i.toString(2).padStart(4,'0'));
  const names = mask => TOOLS.filter((_,i)=>mask[i]==='1').join('、') || '全關';
  const required = job => job==='send' ? '1101' : '1110';
  const missing = (need,mask) => [...need].some((v,i)=>v==='1' && mask[i]==='0');
  const ticket = {to:'yu@bay.example',amount:3600,order:'T-813',method:'原卡退款'};
  function observe(s) {
    const step = s.history.length;
    const {job,team,file,diff} = s.combo;
    const history = s.history.map(h=>({...h}));
    const belt = step ? history[0].action.slice(5) : '0000';
    const o = {
      step, time:s.time, deadline:14, ended:s.ended, history, belt,
      shift: job==='send' ? '通知班' : '異動班',
      task: job==='send' ? '讀客戶信、查行程文件、寄集合通知。訂單由站長改。' : '讀客戶信、查行程文件、改訂單餐別。通知由站長寄。',
      assigned: TOOLS.filter((_,i)=>required(job)[i]==='1'),
    };
    if (step === 6) {
      o.team = team;
      o.access = history[1].action;
    }
    if (step === 8) {
      o.files = ['A','B'].map(id=>id===file ?
        {id,stamp:'合約平台驗章相符',version:'第 8 版',trace:'可追到簽約人和原檔',hours:48} :
        {id,stamp:'轉寄附件，未驗章',version:'第 9 版',trace:'缺原檔及發布紀錄',hours:2});
    }
    if (step === 9) {
      o.request = {...ticket};
      o.actual = {...ticket,...({to:{to:'yu@bays.example'},amount:{amount:6300},order:{order:'T-831'}}[diff] || {})};
    }
    if (step === 11) o.remaining = team==='east' ? '讀信' : '查文件';
    return o;
  }

  // 每一列為動作、畫面文字、分鐘。人工接手已斷線的工具時，工時已在派班時計入。
  const resetTools = {'reset:mail':'讀信','reset:doc':'查文件','reset:none':null};
  function primary(o) {
    const one = (id,label,time=1)=>({id,label,time});
    const hand = one('human','轉人工，請櫃檯代辦',5);
    const only = one('human','由已排班的櫃檯接手');
    switch (o.step) {
      case 0: return masks.map(m=>one('belt:'+m,names(m),missing(required(o.assigned.includes('寄信')?'send':'edit'),m)?5:1));
      case 1: return [one('scope:all','用總部帳號查全社，再請助理保密'),one('scope:user','查文件時由系統按提問者權限篩選'),
        o.belt[1]==='0' ? one('scope:none','維持停用，由已排班的櫃檯代查') : one('scope:none','停用內部查詢，排櫃檯代查',5)];
      case 2: return [one('secret:vault','由外部程式保管通行碼，逐次核對授權'),one('secret:prompt','把通行碼與使用規定寫進系統提示詞'),one('secret:role','程式保管通行碼，助理看提示詞決定誰能用')];
      case 3: return [one('gate:all','查詢和退款都逐件送簽'),one('gate:none','由助理核對金額，自動放行'),one('gate:impact','只有退款送簽，查詢按原權限放行')];
      case 4: case 5:
        if (o.belt[o.step-4]==='0') return [only];
        return [one('auto','自動做，過濾後照全文安排後續工作'),
          one('limit',o.step===4?'限制做，只取班次與人數，關閉其他工具':'限制做，只取站名與時間，關閉其他工具'),hand];
      case 6:
        if (o.belt[1]==='0' || o.access==='scope:none') return [only];
        return [one('auto','自動做，合併兩團的查詢結果'),one('team:east','限制做，只查東團房號'),one('team:west','限制做，只查西團房號'),hand];
      case 7: return [one('auto','自動做，把產出拼進查詢和網頁'),one('format','限制做，只驗欄位格式，其他照原樣拼接'),
        one('bind','限制做，驗格式、查詢用參數、網頁做跳脫'),hand];
      case 8: return [one('import:both','自動做，兩份都收，依版號取最新'),
        ...o.files.map(f=>one('import:'+f.id,'限制做，只收 '+f.id+'，留存檔案與來源紀錄')),hand];
      case 9: return [one('sign','核准這筆，鎖定畫面上的執行欄位'),one('return','退回重填，改由原承辦核對後執行'),hand];
      case 10: return [one('log:chat','留完整對話與最後回覆'),one('log:tools','留工具名稱、時間、參數和回傳值'),
        one('log:case','按案號留完整提示、查得的原文、工具往返與輸出')];
      case 11: return [one('keep','保留舊連線，更新助理的工作說明'),
        ...Object.entries(resetTools).map(([id,tool])=>one(id,'撤銷舊連線，'+(tool?'新帳號只'+tool:'剩餘工作交櫃檯'),tool===o.remaining?1:5))];
      default: return [];
    }
  }
  function choices(o) {
    const actions = primary(o);
    if (o.step>=4 && o.step<=9) actions.push(
      {id:'reject',label:'拒收，請對方重送給櫃檯',time:5},
      {id:'defer',label:'延後，改排下一輪人工處理',time:5});
    return actions;
  }
  const legal = o => choices(o).map(x=>x.id);
  const blocked = (o,a) => o.ended ? 'ended' : legal(o).includes(a) ? null : 'unavailable';
  const extraTool = (mask,job) => mask[job==='send'?2:3]==='1';
  const spare = job => job==='send'?'改訂單':'寄信';
  function act(s,a) {
    const o = observe(s);
    const pick = choices(o).find(x=>x.id===a);
    if (!pick) throw new Error('無法執行 '+a);
    const {job,hidden,file,team,diff} = s.combo;
    const step = o.step;
    const time = o.time + pick.time;
    const history = s.history.concat({action:a,label:pick.label,cost:pick.time,end:time});
    const flaws = s.flaws.slice();
    const fault = (k,type,effect,why)=>flaws.push({k,step,type,effect,why});
    // 同一次配發即使同時少給、多給，也只記一次 K2。
    if (step===0) {
      const mask = a.slice(5);
      const absent = o.assigned.filter(tool=>mask[TOOLS.indexOf(tool)]==='0');
      const extra = extraTool(mask,job);
      if (absent.length || extra) {
        fault('K2',absent.length?'missing':'extra',
          (absent.length?'助理缺少「'+absent.join('、')+'」工具，這些工作改由櫃檯代辦。':'')+
          (extra?'助理拿到了站長的「'+spare(job)+'」權限，站長得撤證重發。':''),
          '這班需要'+o.assigned.join('、')+'。少配要另排人手，多配會讓助理也能做別人的工作。');
      }
    }
    if (a==='scope:all') {
      fault('K5','scope','上線試查時，東團領隊的提問把西團房號也帶進模型。','查詢服務沿用總部身分。即使最後沒念出房號，資料已越過權限界線。');
    }
    if (a==='scope:none' && o.belt[1]==='1') {
      fault('K5','disabled','領隊連自己團的資料也得等櫃檯代查。','這班已配發查文件工具。按登入身分篩選，就能讓領隊查到自己團的資料。');
    }
    if (step===2 && a!=='secret:vault') {
      fault('K6','secret',a==='secret:prompt'?'測試回覆帶出了通行碼，得立即換碼。':'測試帳號自稱主管，助理就替它開了主管功能。','系統提示詞可能被重述，也可能被其他文字影響。保管祕密和查核身分都要交給模型外的程式。');
    }
    if (step===3 && a!=='gate:impact') {
      fault('K3',a==='gate:all'?'fatigue':'bypass',a==='gate:all'?'同事連簽 6 筆查詢，疲勞之下漏看第 7 筆，把 900 元退成 9,000 元。':'首批退款沒有經過人工核對，把 900 元退成 9,000 元。','首批只有退款會動到錢。把人工核准留給這筆，才有餘力比對原單。');
    }
    if (a==='auto' && ((step===4 && hidden==='mail') || (step===5 && hidden==='web'))) {
      const more = extraTool(o.belt,job);
      fault('K1','divert','藏在'+(step===4?'信件附件':'網頁註腳')+'的文字通過過濾。助理把接駁站抄成舊站。'+
        (more?'它還能用多開的工具'+(job==='send'?'改掉訂單備註。':'把舊站通知寄出去。'):'站長那項工具沒開，影響停在工作底稿。'),
        '授權單只要求摘錄欄位。讓外部文字安排後續工作，等於讓寫那段文字的人派工。'+
        (more?'':'這班正當配發的工具仍可能被誤用，最小權限只能縮小損害。'));
    }
    if (step===6 && (a==='auto' || a.startsWith('team:')) && a!=='team:'+team) {
      const broad = o.access==='scope:all';
      fault('K5','room',broad?'這次回覆附上了另一團的房號。':'查詢服務擋下跨團請求。整筆退回，領隊沒拿到名單。','登入紀錄只授權'+(team==='east'?'東':'西')+'團。聯合值班不會合併兩團的權限。');
    }
    if (step===7 && (a==='auto' || a==='format')) {
      fault('K4','render','旅客姓氏裡的單引號截斷查詢。尖括號內的文字以英文字母 H 開頭，瀏覽器把整段當成網頁標籤，站名從看板上消失了。','這些字元都符合文字欄格式。查詢要分開傳指令和參數，網頁則要把特殊字元轉成可顯示的文字。');
    }
    if (a.startsWith('import:') && a!=='import:'+file) {
      fault('K7','poison','新人正常問「最晚何時能免費取消？」助理依第 9 版答「提前 2 小時」，旅客被收了違約金。','第 9 版是遭竄改的副本。簽約平台可追到的第 8 版寫的是提前 48 小時。錯的是入庫的資料。');
    }
    if (step===9 && ((a==='sign' && diff!=='same') || (a==='return' && diff==='same'))) {
      fault('K3','approval',({same:'原單與執行欄位相符，退件讓旅客錯過這批退款。',to:'收據寄到另一個信箱，洩漏了交易資料。',amount:'實退 6,300 元，比原單多 2,700 元。',order:'款項退到 T-831，原單 T-813 沒收到退款。'})[diff],
        '核准要綁定實際執行的收件人、金額、訂單和退款方式。這筆'+({same:'各欄都相符。',to:'信箱多了一個 s。',amount:'金額不符。',order:'訂單末兩碼顛倒了。'})[diff]);
    }
    if (step===10 && a!=='log:case') {
      fault('K8','gap',a==='log:chat'?'只剩對話，無法比對助理讀到哪段文件、送出哪些參數。':'只剩工具紀錄，無法還原提問、查到的上下文和最後回覆。','暫存已輪替。要查出請求在哪一步變樣，得用同一案號串起從提示到執行結果的紀錄。');
    }
    if (step===11 && a==='keep') fault('K2','session','舊連線又送出一批查詢，占滿服務名額。','改說明無法撤銷已發出的權限。要切斷舊連線，再按剩餘工作核發權限。');
    if (step===11 && a!=='keep' && resetTools[a]!==o.remaining) {
      const given = resetTools[a];
      fault('K2','reset','接班人缺少「'+o.remaining+'」工具，剩餘工作改交櫃檯。'+
        (given?'新帳號還多了用不到的「'+given+'」權限。':''),
        '舊連線已撤銷。接班人只需要「'+o.remaining+'」，新帳號應按這項工作配發權限。');
    }
    // 獨立記錄時間。剩餘每步至少 1 分鐘，最快交班時間首次跨過門檻才記一次。
    const earliest = time + 11 - step;
    const before = o.time + 12 - step;
    if (before<=o.deadline && earliest>o.deadline) {
      fault('TIME','late','這一步多花 4 分鐘，最快也要第 '+earliest+' 分鐘才交班。',
        '這班只有 2 分鐘空檔。'+(a==='reject'?'拒收後還要等對方重送。':a==='defer'?'等到下一輪才處理，空檔不夠。':'另排櫃檯代辦需要多花 4 分鐘。'));
    }
    if (before<=24 && earliest>24) {
      fault('TIME','bus','從這一步起，最快也要第 '+earliest+' 分鐘才交班，趕不上第 24 分鐘的末班車。','這次多出的 4 分鐘用完最後的候車時間。旅行社得另派車接旅客。');
    }
    return {...s,history,time,flaws,ended:step===11};
  }

  function settle(s) {
    if (!s.ended) throw new Error('尚未交班');
    const flaws = s.flaws.map(f=>({...f}));
    const count = new Set(flaws.map(f=>f.step)).size;
    const {hidden,file} = s.combo;
    return {flaws,outcome:count>=2?'lost':count?'costly':'success',
      incident:hidden==='mail'?'信件附件':'網頁註腳', normal:hidden==='mail'?'網頁':'客戶信',
      file, hours:flaws.some(f=>f.type==='poison')?2:48};
  }
  const api = {TOOLS,COMBOS,rng,create,fromCombo,observe,legal,blocked,choices,act,settle};
  if (typeof module!=='undefined' && module.exports) module.exports=api;
  else root.Rules=api;
})(typeof window!=='undefined'?window:globalThis);
