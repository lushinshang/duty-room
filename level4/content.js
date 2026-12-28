// 《網站保衛戰》情境、證據與題目均為自編。首頁載入時不需要規則或 DOM。
(function () {
  'use strict';
  const sheet = (name, slug) => ({ name:'OWASP ' + name,
    url:'https://cheatsheetseries.owasp.org/cheatsheets/' + slug + '_Cheat_Sheet.html' });
  const SRC = {
    object:sheet('IDOR Prevention','Insecure_Direct_Object_Reference_Prevention'),
    sql:sheet('SQL Injection Prevention','SQL_Injection_Prevention'),
    xss:sheet('XSS Prevention','Cross_Site_Scripting_Prevention'),
    ssrf:sheet('SSRF Prevention','Server_Side_Request_Forgery_Prevention'),
    waf:sheet('Virtual Patching','Virtual_Patching'),
    tests:{name:'OWASP Developer Guide · Static Application Security Testing',
      url:'https://devguide.owasp.org/en/05-implementation/05-static-analysis/'},
    risk:{name:'OWASP Risk Rating Methodology',url:'https://community.owasp.org/OWASP_Risk_Rating_Methodology'},
    verify:sheet('Vulnerability Disclosure','Vulnerability_Disclosure'),
  };
  const notes = n => {
    const topic = {5:'網路與通訊安全',6:'威脅、攻擊與防禦',8:'系統、資料庫與安全開發'}[n];
    return {name:'iPAS 筆記 · 主題 ' + n + ' ' + topic,
      url:'https://ipas.hiiii-lin.workers.dev/notes#主題-' + n + '：' + topic};
  };
  const KNOWLEDGE = {
    K1:{
      title:'每次讀寫都要查這筆資料的權限', topic:'物件層級授權',
      why:'登入能確認身分。伺服器還要逐筆檢查，這個人能否對這張訂單做這個動作。只靠前端隱藏按鈕，會留下越權存取的漏洞（IDOR）。',
      myth:'訂單編號很難猜，畫面也只列自己的票，這樣就夠了。',
      simplified:'本局只有本人能讀票。實務上還可能有代理人和客服等角色。',
      source:SRC.object, where:'Verifying access controls、Mitigation', study:notes(6),
    },
    K2:{
      title:'把查詢結構和輸入值分開', topic:'SQL 注入',
      why:'SQL 是資料庫查詢語言。把輸入直接拼進指令，可能讓輸入改變查詢邏輯，稱為 SQL 注入（SQLi）。參數化查詢先固定語法，再把值交給資料庫。',
      myth:'前端先刪除特殊符號，伺服器就能直接拼接字串。',
      simplified:'本局只查資料值。若要選欄位或排序方向，要從程式預定的選項對應。',
      source:SRC.sql, where:'Primary Defenses → Parameterized Queries', study:notes(6),
    },
    K3:{
      title:'把不可信文字放回正確的位置', topic:'儲存型跨站指令碼',
      why:'儲存型跨站指令碼（XSS）會讓存下來的文字被瀏覽器當成程式。網頁本文和屬性的編碼規則不同。內容安全政策（CSP）能限制程式執行，適合再加一層保護。',
      myth:'寫入資料庫時統一做一次編碼，所有畫面就都安全。',
      simplified:'本局只顯示純文字和加引號的普通屬性。允許使用者編排網頁時還要做內容淨化。',
      source:SRC.xss, where:'Output Encoding、Sole Reliance on Content-Security-Policy (CSP) Headers', study:notes(6),
    },
    K4:{
      title:'限制伺服器可以連到哪裡', topic:'伺服器端請求偽造',
      why:'伺服器端請求偽造（SSRF）會使主機代人連到非預期位置。只需連固定圖庫時，列出允許的目的地，查實際連線位址，限制轉址，再從網路阻斷內網與雲端中繼資料服務。',
      myth:'只要網址格式正確，連線目的地就可信。',
      simplified:'圖庫只有一家。雲端中繼資料服務提供主機設定，有時也提供身分憑證。',
      source:SRC.ssrf, where:'Case 1 → Available protections、IMDSv2 in AWS、Deny-list (Last Resort)', study:notes(6),
    },
    K5:{
      title:'防火牆能換時間，還要排定修補', topic:'虛擬修補',
      why:'網站應用程式防火牆（WAF）可先過濾請求，稱為虛擬修補。只認已知樣本會漏掉變形請求，規則太廣也會擋到正常交易。要測試兩者，追蹤到程式更新。',
      myth:'攔下一次，就可以結案。規則越嚴越好。',
      simplified:'試售只遇到已知樣本。正式開賣會出現變形。防火牆通常難以判斷誰有權看哪張票，本局能攔下試售樣本是簡化設定。限欄方案另有伺服器端限制、監看和更新期限。',
      source:SRC.waf, where:'Definition、Beware of Exploit-Specific Virtual Patches、Testing Steps、Recovery/Follow-Up Phase', study:notes(5),
    },
    K6:{
      title:'每種檢測能回答的問題不同', topic:'安全檢測',
      why:'源碼檢測（SAST）讀程式，動態檢測（DAST）觀察執行中的網站。元件盤點（SCA）比對相依套件和已知弱點。人工滲透測試可用不同角色驗證業務規則。',
      myth:'同一套工具多跑幾次，就能補齊其他測試的範圍。',
      simplified:'遊戲固定每個小組的分工。現實中方法會重疊，也可能都漏掉同一個問題。',
      source:SRC.tests, where:'How SAST works、Limitations、Complementary security testing', study:notes(8),
    },
    K7:{
      title:'把暴露時間、可利用性和損害一起看', topic:'弱點風險排序',
      why:'共通弱點評分系統（CVSS）的基本分數描述技術嚴重度。排修時還要看誰能碰到、是否能重現、何時開放，以及資料外洩或服務中斷的代價。',
      myth:'照基本分數從高到低排，一定最能降低損失。',
      simplified:'分數是情境假設。試售會接觸真實資料，隔離舊版則已另排維護。延期只多出元件更新的時間。',
      source:SRC.risk, where:'Step 2 Factors for Estimating Likelihood、Step 3 Factors for Estimating Impact。基本分數見 NIST NVD 的 Vulnerability Metrics → CVSS', study:notes(6),
    },
    K8:{
      title:'先確認告警，修完再複測', topic:'驗證與複測',
      why:'工具報出的問題可能是誤報。先核對實際版本和資料流，確認能否重現。修後用相同條件重測，逐台確認新版本生效。首頁正常只代表首頁能用。',
      myth:'掃描報告就是事實，交付修改就代表修好了。',
      simplified:'一次驗證只涵蓋手上的報告。複測含補發漏掉的版本，無法代替前面的調查，也不會重寫程式。',
      source:SRC.verify, where:'Ongoing Communication（修後複測）。誤報見 OWASP Developer Guide 的 SAST → Limitations', study:notes(8),
    },
  };
  const ROUTES = {
    K1:{name:'取票', label:'訂單授權', detail:'只有本人能看票。頁面會隱藏別人的訂單。',
      proof:'測試帳號讀到別人的票，伺服器只檢查登入狀態。', clear:'伺服器另有逐筆授權，測試帳號只讀到自己的票。',
      root:'伺服器逐筆核對取票人與訂單權限', partial:'瀏覽器核對取票人，隱藏其他訂單',
      harm:'有人讀到別人的電子票，客服得換發票券。'},
    K2:{name:'查票', label:'資料庫查詢', detail:'輸入場次名稱，向資料庫查詢座位。',
      proof:'輸入值直接拼入查詢，測試時查詢範圍跟著改變。', clear:'記錄畫面把值和語法印在一起，實際送出時分開綁定。',
      root:'固定查詢語法，把場次當參數傳入', partial:'在網頁先濾掉符號，再拼入查詢',
      harm:'查詢傳回超出範圍的購票資料，團隊得清查外洩範圍。'},
    K3:{name:'留言', label:'留言顯示', detail:'暱稱會存檔，再放進網頁本文和有引號的提示屬性。',
      proof:'存下的暱稱在客服頁改變了網頁結構。', clear:'範本在兩個位置都做了相符的編碼，瀏覽器只顯示文字。',
      root:'按本文和屬性分別編碼，再加內容安全政策', partial:'存檔時統一用本文編碼，再加內容安全政策',
      harm:'客服重開留言時，存下的內容改寫了頁面，客服得逐筆清理。'},
    K4:{name:'海報', label:'代抓圖片', detail:'伺服器代抓圖片。業務只用簽約圖庫，主機也連得到內網。',
      proof:'代抓服務接受圖庫以外的位置，測試時連到了內部服務。', clear:'實際連線由出口代理限制，只有簽約圖庫可達。',
      root:'限圖庫白名單，禁轉址，封內網與雲端中繼資料', partial:'先確認網址格式，再拒絕已知的內網主機名',
      harm:'代抓服務碰到內網，內部設定隨著回應外流。'},
  };
  const STATUS = {alert:'待驗證',trial:'試售開放',public:'正式開賣才開放',isolated:'隔離舊版',false:'確認誤報',
    confirmed:'正式版可重現，批次未明',unmatched:'正式版未重現，版本待比對'};
  const MODES = {
    bridge:'出票必經此元件。有問題的欄位只在進階模式使用。伺服器限制為固定欄位時，標準票全數通過，且不會呼叫受影響的功能。',
    optional:'只有紀念票框用到此元件，普通票走另一條路。票框會讀取自訂檔，限用固定欄位仍會呼叫受影響的功能。停用票框後仍能出票。',
    core:'每張票都靠此元件簽發。固定欄位也會觸發問題。關掉元件就無法出票。現有版本沒有其他簽發路徑。',
  };
  const TOOLS = {
    source:['源碼檢測（SAST）','讀程式，追查資料庫查詢和伺服器對外連線。'],
    live:['動態檢測（DAST）','讓網站跑起來，觀察儲存後再顯示的留言。'],
    sca:['元件盤點（SCA）','比對外部套件版本和公告，取得上線批次清單。'],
    manual:['人工滲透測試','用授權的測試帳號，核對不同人的取票權限。'],
  };
  const ACTION = {
    verify:['驗證現有報告','逐項重現，核對版本。有元件清單時一併比對上線批次。'],
    wait:['保留人力待命','這個時段不派工。'],
    defer:['本次不改版','保留現況，這個時段不派工。'],
    bridge:['限欄位，排定明天更新','伺服器只收固定欄位。防火牆同步限制，專人監看，明早更新複測。'],
    off:['停用元件','計畫停用，更新複測後再恢復。停用期間無法使用相關功能，無須付誤擋重驗費。'],
    shield:['套用樣本規則後結案','只攔截符合已知樣本的請求，留下攔截紀錄。'],
    strict:['防火牆全面封鎖','封鎖所有出票請求，包含標準票和紀念票。'],
    keep:['維持現版，等更新檔','今天不動設定。明早更新檔才到。'],
    retest:['逐台複測與核版','重跑售票流程和原案例。版本不一致就補發再測。'],
    smoke:['抽查首頁','確認首頁可載入，整理交班文件。'],
    open:['今晚照常開賣','照目前設定接受訂單。'],
    delay:['延到明晚開賣','付一天改期費，明早換新元件並只複測元件，撤掉暫時措施。程式不再改版。'],
    cancel:['取消本次售票','退還訂金，放棄這一檔。'],
  };
  function actionName(a) {
    const [kind,k] = a.split(':');
    if (kind === 'scan') return TOOLS[k][0];
    if (kind === 'filter') return ROUTES[k].name + ' · 防火牆攔截已知樣本';
    return k ? ROUTES[k].name + ' · ' + ROUTES[k][kind] : ACTION[a][0];
  }
  const componentText = {
    limited:'固定欄位可出票，待明早更新。', offline:'票框停用，標準票可出票。',
    blocked:'正常出票流程中斷。', variant:'原樣本被攔下，變形樣本仍會觸發問題。',
    exposed:'元件仍會處理受影響的內容。', updated:'改期一天，元件已更新並複測。', cancel:'已取消本檔售票。',
  };
  function narrate(h) {
    const [kind,k] = h.action.split(':');
    if (kind === 'scan') return TOOLS[k][1] + '報告已送達。';
    if (kind === 'verify') {
      const r = JSON.parse(h.result);
      return Object.keys(r.findings).map(id => ROUTES[id].name + ' · ' + STATUS[r.findings[id]] + '。').join('') +
        (r.mode ? MODES[r.mode] : '');
    }
    if (kind === 'retest') {
      const r = JSON.parse(h.result);
      return (r.synced ? '備援機漏裝，已補發並重測。' : '各機版本一致。') +
        r.repaired.map(id => ROUTES[id].name + '已修正。').join('') +
        r.residual.map(id => r.discovered.includes(id) ? '複測發現' + ROUTES[id].name + '有弱點。' :
          ROUTES[id].name + '的原案例仍能重現。').join('') + componentText[r.component];
    }
    if (kind === 'smoke') return '首頁正常載入。';
    if (h.result === 'kept-filter') return '保留先前的防火牆過濾規則，仍只攔截已知樣本。';
    if (h.result === 'kept-root') return '保留先前已完成的程式修正。';
    return k ? '已套用本次變更，保留先前措施。' : ACTION[kind][1];
  }
  function consequence(f,end) {
    const route = ROUTES[f.issue];
    const later = end.ended === 'delay';
    const [initial,final] = end.changes;
    const target = final === 'root:' + end.first ? end.first : final === 'root:' + end.second ? end.second : null;
    const recovered = target && (initial === 'partial:' + target || initial === 'filter:' + target);
    const effects = f.effects.map(id => {
      if (id === 'wasted') return '這次改版耗掉了四小時。';
      if (id === 'withdrawn') return '複測證實弱點仍在，只能撤檔，本檔收入歸零。';
      if (id === 'trial') return '試售時，' + ROUTES[end.first].harm;
      if (f.effects.includes('trial') && id === end.first) return '開賣時，這個弱點仍在。';
      if (id === 'blocked') return '開賣後，出票流程中斷，已付款的客人拿不到票。';
      if (id === 'exposed') return '開賣後，出票元件仍會處理有問題的票檔，必須緊急換版。';
      if (id === 'variant') return '開賣後，變形請求通過防火牆，觸發出票元件的弱點。';
      const note = recovered ? '第四天回頭處理' + ROUTES[target].name + '，完成根修後已來不及改' + ROUTES[id].name + '。' : '';
      return note + '開賣時，' + ROUTES[id].harm;
    }).join('');
    switch (f.type) {
      case 'partial': return '這項改法沒有修到' + route.name + '的根本問題。' + effects;
      case 'ignored': return '這班沒有處理已驗證、待修的弱點。' + effects;
      case 'repeat': return '再次把改版時段用在同一功能，沒有進一步消除弱點。' + effects;
      case 'order': return '提早處理了尚未開放的功能。' + effects;
      case 'decoy': return '這次排修的功能在售票版沒有這項弱點。' + effects;
      case 'variant':
        if (route && recovered) return '先只過濾了' + route.name + '的已知樣本。' + effects;
        if (route) return (end.ended === 'cancel' ? '封版時仍只攔截已知樣本，沒有根修程式。' :
          '只攔已知樣本的規則漏掉了開賣時的變形請求。') + effects;
        return '只憑樣本攔截就結案，缺少變形測試紀錄，須付費重驗。' +
          (end.ended === 'open' && !end.flaws.some(x => x.effects.includes(end.component)) ? '開賣後，防火牆漏掉變形請求。' : '');
      case 'strict': return '全面封鎖在演練中誤擋標準票，須付費重驗。' +
        (end.ended === 'open' && !end.flaws.some(x => x.effects.includes(end.component)) ? '開賣後，已付款的客人拿不到票。' : '');
      case 'missed': return '少了' + TOOLS[f.issue][0] + '報告，主辦方另收補測費。' +
        (f.issue === 'sca' ? '排程時也沒有元件用途和批次資料。' : TOOLS[f.issue][1]) + effects;
      case 'unverified': return '有報告沒趕上驗證，必須付費補驗。改版時缺了判讀依據。' + effects;
      case 'stale': return '備援機仍是舊版售票程式，未同步。開賣分流後，原本修好的問題再次出現。';
      case 'core': return '每張票都需要尚未更新的元件。今晚就開賣，沒有安全可用的出票方式。';
      case 'exposed': return later ? '原措施沒隔開有問題的功能，只能多花一天等更新。' : '有問題的元件仍在處理票檔，開賣後必須緊急換版。';
      case 'blocked': return later ? '原措施讓標準票無法送出，只能多花一天等更新。' : '出票必要的功能被關掉，已付款的客人拿不到票。';
      case 'delay': return '已有可行的售票路徑，仍多付了一天改期費。';
      case 'cancel': return '本檔收入歸零，還得退訂金。';
      default: throw Error(f.type);
    }
  }
  function reason(f,end) {
    if (f.type === 'core' || (f.issue === 'package' && f.k === 'K7')) return MODES[end.mode];
    if (f.type === 'delay') return MODES[end.mode];
    if (f.type === 'cancel') {
      if (end.residual.length) return '只抽查首頁，沒有複測證據就放棄整檔售票。應先複測再決定是否撤檔。';
      return {
        core:'明早就有更新檔，只要付一天改期費，換版並複測通過後就能開賣。',
        bridge:'伺服器只接受固定欄位並安排專人監看，標準票就能安全出票。',
        optional:'停用紀念票框後，仍能出標準票，不必放棄整檔售票。',
      }[end.mode];
    }
    return KNOWLEDGE[f.k].why;
  }
  const GLOSSARY = [
    ['前端與伺服器','前端在使用者的瀏覽器執行。伺服器收到請求後，負責查資料和執行交易。'],
    ['WAF','網站應用程式防火牆，依規則過濾進站請求。'],
    ['告警與誤報','工具標記的可疑現象叫告警。查證後確定問題不存在，就是誤報。'],
    ['編碼','依顯示位置轉換特殊字元，讓瀏覽器把資料當文字讀。'],
    ['內容安全政策（CSP）','網站告知瀏覽器哪些程式或資源可以載入與執行。'],
    ['白名單與轉址','白名單列出允許的對象。轉址會請連線端改連另一個位置。'],
    ['雲端中繼資料','雲端提供給主機的設定與身分資訊。'],
    ['備援機','分擔流量或在主機故障時接手的機器。'],
    ...Object.values(TOOLS),
  ];
  const QUIZ_TYPES = [
    {id:'evidence',name:'證據判讀'}, {id:'reverse',name:'反向題'},
    {id:'multi',name:'複選題'}, {id:'figure',name:'看圖題'},
  ];
  // 一列一項事件。圖中的流程順序、條件和結果也寫進替代文字。
  function flow(label, rows) {
    return '<svg viewBox="0 0 320 174" role="img" aria-label="' + label + '">' +
      '<path d="M24 24V148" stroke="#1b7a8c" stroke-width="3"/>' +
      rows.map(([left,right],i) => '<g transform="translate(0 ' + (i*60+3) + ')">' +
        '<rect x="42" width="276" height="48" rx="5" fill="#e3eeee"/>' +
        '<circle cx="24" cy="24" r="14" fill="#14303b"/><text x="24" y="30" fill="white" text-anchor="middle">' + (i+1) + '</text>' +
        '<text x="53" y="30" font-weight="600">' + left + '</text><text x="136" y="30">' + right + '</text>' +
        (i<2 ? '<path d="M17 50l7 7 7-7" stroke="#1b7a8c" stroke-width="3" fill="none"/>' : '') + '</g>').join('') + '</svg>';
  }
  function q(id,k,text,options,answer,explain,extra={}) {
    const {source,where} = KNOWLEDGE[k];
    return { id,type:({E:'evidence',R:'reverse',M:'multi',V:'figure'})[id[0]],k:[k],
      text,options,answer,explain,source,where,...extra };
  }
  const QUIZ = [
    q('E1','K1','社團規定只有本人能看繳費單。甲、乙都已登入，且沒有人有代理權。依驗收紀錄，哪一項最能解釋異常？',
      ['登入服務把甲錯認為乙','伺服器漏查單據歸屬','瀏覽器沿用了乙的頁面快取','清單把所有會員的資料都列給甲'],
      [1],'伺服器認出甲，卻回傳乙的單據。清單只列甲的資料，仍不能代替讀單時的權限檢查。伺服器有回應紀錄，也排除了只讀到本機舊頁面的解釋。',
      {evidence:'甲的清單　只有甲的單據\n讀單服務　辨識身分為甲\n歸屬紀錄　該單屬於乙\n回應紀錄　傳回乙的金額與地址'}),
    q('E2','K2','場館改寫查詢功能。需求是保留姓名裡的標點，且輸入值不能改變資料庫查詢結構。依審查紀錄，哪個版本符合？',
      ['甲版，先在網頁排除特殊字元','乙版，把處理移到資料庫裡面','丙版，把完整查詢送入預存程序（Stored Procedure）','丁版，分開傳送語法和值'],
      [3],'丁版先固定結構，再綁定資料值。丙版雖然用了預存程序（Stored Procedure），送進去之前就已經拼好字串，仍讓資料混入語法。',
      {evidence:'甲　頁面刪掉標點，後端拼接\n乙　資料庫內的程序直接拼接\n丙　拼接完成後才交給預存程序（Stored Procedure）\n丁　固定查詢範本，姓名另綁參數'}),
    q('E3','K6','一套報名系統的四份報告沒有共用資料。要先列出「間接引用、版本落在公告影響範圍」的套件，哪份報告能直接回答？',
      ['丙的元件盤點','甲的源碼檢測與資料流分析','丁的跨角色人工測試','乙的動態檢測與回應紀錄'],
      [0],'丙記錄了相依關係和實際版本。甲能追查輸入流向，這份報告卻沒有套件版本。版本符合後還要查實際使用條件。',
      {evidence:'甲　輸入值到查詢函式的路徑\n乙　執行中網頁的回應差異\n丙　相依樹、安裝版本、公告比對\n丁　權限矩陣與操作結果'}),
    q('E4','K7','只夠在午休前改一項。主管要求優先避免「今天外部使用者可重現、會洩漏真實個資」的事件。基本分數越高表示技術嚴重度越高。該先處理哪項？',
      ['甲的舊站匯出','乙的內部查詢','丙的報名查詢','丁的公開場次目錄'],
      [2],'丙同時具備外部可達、已證實和真實個資三個條件。甲的分數雖最高，今天連不到，也只有模擬資料。',
      {evidence:'甲 9.8　離線舊站／模擬資料／已重現\n乙 8.6　限內網／真實個資／已重現\n丙 6.5　對外／真實個資／已重現\n丁 7.5　對外／公開資料／已重現'}),
    q('R1','K3','校刊把讀者暱稱存下來，日後分別顯示在網頁本文和有引號的一般提示屬性。暱稱只允許當純文字。哪一條開發準則最不適當？',
      ['本文輸出採用範本的文字編碼功能','提示屬性加引號並用屬性編碼','用內容安全政策再限制程式來源','兩處共用存檔時的本文編碼'],
      [3],'本文的處理可能沒保護屬性的引號。應在輸出時按位置處理。限制程式來源能多一層保護，仍要正確編碼。'),
    q('R2','K4','出版社的封面服務只需連一家固定圖庫。希望避免伺服器被引導去讀內網。哪一個設計會破壞這項限制？',
      ['起始站通過檢查後就自動跟隨所有轉址','只接受系統預先登記的圖庫代碼','從網路出口封鎖內網與雲端中繼資料服務','確認實際連線目的地符合核准清單'],
      [0],'第一站可以把請求轉到另一站。要停用自動轉址，或逐次重驗目的地。出口限制也能防止應用程式漏查時直接連入內網。'),
    q('R3','K5','主機還沒換版。網站應用程式防火牆已能擋下廠商提供的請求樣本。哪一項驗收結論超出了現有證據？',
      ['目前規則能辨認已測的樣本','還要確認一般交易能否完成','應用程式內的缺陷已消除','變形請求仍需要另做驗證'],
      [2],'防火牆在請求進入程式前攔截，程式仍是舊版。測試正常交易是在找誤擋，無法用來證明原始缺陷已消失。'),
    q('R4','K8','修正單涵蓋三台主機的會員匯出功能。驗收要證明每台都套用修正，原本的越權情況也消失了。哪項做法最不適合用來結案？',
      ['逐台核對版本並重新執行原本的權限案例','看部署工單完成，抽測入口頁面','保留每台更新前後的測試帳號與結果','讓有權和無權的帳號分別驗證每台主機'],
      [1],'部署工單和入口頁無法證明匯出功能已修好。逐台用兩種帳號測試，還能分辨是權限正確，還是整個功能被關掉。'),
    q('M1','K2','書店允許顧客輸入書名，並從選單選擇排序欄位。資料庫的參數只能代表資料值。哪些做法能分別保護這兩種輸入？（複選）',
      ['把書名當查詢參數綁定','把排序欄位名稱當資料值綁定','直接拼入瀏覽器選單傳回的欄位名稱','由伺服器把選項對應到預定欄位'],
      [0,3],'書名是資料值。排序欄名屬於查詢結構，要由程式從允許的欄位中選。把欄名當值綁定，不能讓它變成欄名。'),
    q('M2','K4','代抓服務只需讀取固定合作站，沒有轉址需求。主機也能連到提供主機身分資料的雲端中繼資料服務。哪些措施能直接限制代抓連線的目的地？（複選）',
      ['驗證圖片檔案大小與副檔名','停用自動跟隨轉址','核對實際目的位址是否在合作站白名單','在出口阻擋內網與中繼資料服務'],
      [1,2,3],'核對目的地、限制轉址、設定網路邊界能分層限縮連線。檔案大小和副檔名只描述檔案，不能證明連到哪裡。'),
    q('M3','K5','球隊要在修正版送達前短期使用網站應用程式防火牆。驗收要同時找出漏擋和誤擋。哪些測試能直接提供所需的證據？（複選）',
      ['在授權環境比對已知樣本與變形案例的處理結果','檢查值班人員是否簽收新規則','重跑正常購票和退票流程，核對回應','確認網站主機仍使用原先的程式版本'],
      [0,2],'變形案例能查漏擋，正常交易能查誤擋。主機版本只能說明部署狀態，無法判定防火牆實際放行了哪些流量。'),
    q('M4','K6','一份源碼檢測報告只追蹤輸入值流向。團隊還要查執行中的網頁、外部套件版本與客服跨角色權限。哪些安排能直接補足這些範圍？（複選）',
      ['用動態檢測觀察執行中網站的回應','用元件盤點比對套件版本與公告','請授權測試人員以不同角色核對可讀資料','同一份原始碼用相同設定再掃一次'],
      [0,1,2],'三種安排各自取得原報告沒有的證據。重跑相同設定可檢查結果是否穩定，無法憑空取得執行畫面與角色規則。'),
    q('M5','K8','掃描器認為舊版下載功能仍在正式環境。團隊懷疑是誤報。若告警屬實就會改版。哪些動作能直接支持判定或驗收？（複選）',
      ['以這次告警的分數推定功能仍可用','核對正式環境實際部署的模組與設定','更新後只看總告警數是否變少','在各主機用原條件比對修補前後結果'],
      [1,3],'分數描述嚴重程度，不能證明模組存在。應比對部署資料，再對同一問題複測。總數下降也可能是其他告警消失。',
      {source:SRC.tests,where:'Limitations、Complementary security testing。複測見 OWASP Vulnerability Disclosure 的 Ongoing Communication'}),
    q('V1','K1','圖中三站都使用同一個已登入的帳號。只能由本人修改收件地址。哪一項變更能讓伺服器直接落實這條規則？',
      ['第一站把地址欄設為唯讀','第一站改用較難猜的訂單編號','第二站檢查本人對該訂單的修改權','第三站寫入後才寄通知給持有人'],
      [2],'伺服器知道登入者和目標訂單，應在寫入前檢查兩者關係。唯讀欄位只控制畫面，寄通知則已晚於寫入。',
      {figure:flow('第一站瀏覽器只列本人的訂單。第二站伺服器僅查登入狀態。第三站資料庫依單號改地址。',
        [['瀏覽器','只列本人訂單'],['伺服器','只查登入狀態'],['資料庫','依單號改地址']])}),
    q('V2','K3','同一個暱稱在圖中最後一站分成兩種用途。它必須保留原來的標點，且只能顯示成純文字。哪個方案直接處理了兩種輸出位置的差異？',
      ['輸出時，本文與屬性分別編碼','寫入時把兩份資料都做網址編碼','顯示前統一套用一次本文編碼','加上限制程式來源的內容安全政策'],
      [0],'最後一站才知道輸出位置。一般屬性還要保護引號。統一做本文編碼可能漏掉引號，內容安全政策也不會轉換字元。',
      {figure:flow('第一站讀者輸入含標點的暱稱。第二站資料庫保留原文。第三站範本輸出至網頁本文及有引號的一般屬性。',
        [['讀者','暱稱含標點'],['資料庫','保留原文'],['範本','本文和引號內屬性']])}),
    q('V3','K7','三個功能的弱點都已重現，每次改版只能修一個。圖中依開放時間排序。現在是週一上午，下一次改版在週二上午。目標是防止下一次改版前，外部人員接觸正式個資。這次應先修哪一個？',
      ['週三開放的薪資明細','週一開放的會員資料','週二開放的客服紀錄','先等週二備齊三份評分再排'],
      [1],'會員資料是下次改版前唯一對外開放的功能。薪資資料很敏感，但還有週二的改版窗口。等到週二則已錯過第一次暴露。',
      {figure:flow('週一中午會員資料對外開放。週二下午客服紀錄對外開放。週三上午薪資明細對外開放。三者均含正式個資。',
        [['週一中午','會員資料對外開放'],['週二下午','客服紀錄對外開放'],['週三上午','薪資明細對外開放']])}),
  ];
  const api = { KNOWLEDGE, QUIZ_TYPES, QUIZ, GLOSSARY, ROUTES, STATUS, MODES, TOOLS, ACTION,
    actionName, narrate, componentText, consequence, reason,
    SOURCE_NOTE:'題目皆為自編。工時、費用、樣本、評分和開賣條件是本關設定。',
    NEXT:'下局換一份夜班報告。試著說出試售前哪筆資料先暴露，以及元件能否暫停。' };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else (window.Levels = window.Levels || {})[4] = api;
})();
