// 《有毒的更新》可單獨載入，題目與工單皆為自編。
(function () {
  'use strict';
  const chapters = {
    2: '治理、風險與法遵', 5: '網路與通訊安全', 6: '威脅、攻擊與防禦',
    7: '偵測、應變與營運持續', 8: '系統、資料庫與安全開發', 9: '新興科技資安',
  };
  function concept(title, why, myth, simplified, topic, name, url, where, n) {
    const study = { name: 'iPAS 讀書會／主題 ' + n + ' ' + chapters[n],
      url: 'https://ipas.hiiii-lin.workers.dev/notes#主題-' + n + '：' + chapters[n] };
    return { title, why, myth, simplified, topic, source: { name, url }, where, study };
  }
  const KNOWLEDGE = {
    K1: concept('從元件追到服務',
      '軟體物料清單（SBOM）列出軟體用了哪些元件和版本。把清單對到實際部署的映像檔，才能找到哪個服務正在用。映像檔是打包好的程式和執行環境。',
      '只看元件名稱就能決定要停哪些服務。', '本局清單已核對版本和部署位置。逐台查也查得到，多花 10 分。', '資產盤點',
      'CISA 等／SBOM 使用建議', 'https://www.cisa.gov/sites/default/files/2024-08/SECURING_THE_SOFTWARE_SUPPLY_CHAIN_RECOMMENDED_PRACTICES_FOR_SOFTWARE_BILL_OF_MATERIALS_CONSUMPTION-508.pdf',
      '§3.1.3 Mapping & Asset Management', 6),
    K2: concept('替急件保留快線',
      '例行改版先在隔離環境試跑，找出相容性問題。漏洞已有人利用時，縮短測試與部署時間，保留必要查驗。拖延也有風險。',
      '把所有新版都擱著最安全。', '本局快線含基本測試。只有完整試跑會轉換舊單號。10 分期限由本公司設定。', '修補管理',
      'NIST SP 800-40 Rev. 4', 'https://nvlpubs.nist.gov/nistpubs/SpecialPublications/NIST.SP.800-40r4.pdf',
      '§3.5.1 例行修補、§3.5.2 緊急修補', 6),
    K3: concept('簽章有效，程式仍可能有毒',
      '驗簽核對簽署身分和內容完整性。來源證明（provenance）記錄由誰、在哪裡、如何建置。建置站若在簽署前就被入侵，連合法簽章也會跟著有毒的檔案走。還要比對核准清單與行為。',
      '簽章和建置站都對，程式一定無害。', '本局用一段獨立的實機紀錄比對。短時間沒看到異常，仍可能漏掉延後發作的程式。', '軟體供應鏈',
      'GitHub Docs／Artifact attestations', 'https://docs.github.com/en/actions/concepts/security/artifact-attestations',
      'Overview、Verifying artifact attestations', 6),
    K4: concept('撤銷舊金鑰，從乾淨來源重建',
      '攻擊者可能已複製金鑰，還在套件外留下能再次啟動的程式。撤銷舊憑證，從確認乾淨的來源重建，再發新憑證，兩條路都要處理。',
      '刪掉套件，先前讀走的金鑰就會失效。', '本局已保存證據。有一把可撤銷的服務金鑰，還有一份遭改寫的啟動檔。', '事件應變',
      'NIST SP 800-61 Rev. 3', 'https://nvlpubs.nist.gov/nistpubs/SpecialPublications/NIST.SP.800-61r3.pdf',
      'RS.MI-02 N1、RC（Recover）N2', 7),
    K5: concept('查清楚誰能改雲端設定',
      '雲端責任分擔要看服務和合約。供應商維護底層設備。客戶仍要管理自己設定的資料權限和虛擬主機防火牆。供應商的證書有適用範圍。',
      '供應商通過稽核，我開的公開權限也在保障內。', '本局我方管理兩項設定。全面重設也能關閉入口，但會占用查案工時。', '雲端安全',
      'AWS 共用責任模型', 'https://aws.amazon.com/compliance/shared-responsibility-model/',
      'Customer responsibility “Security in the Cloud”', 9),
    K6: concept('每次建置只給當次所需的權限',
      '建置就是把程式和套件打包。使用一次性的隔離環境，避免前一份工作的檔案污染下一份。只給當次所需的最小權限，縮小工作執行中能造成的損害。',
      '工作結束會銷毀主機，執行時給管理員權限也沒關係。', '本局建置只要讀原始碼和寫入候選區。正式上線另有帳號。', '安全開發',
      'OWASP 軟體供應鏈安全指引', 'https://cheatsheetseries.owasp.org/cheatsheets/Software_Supply_Chain_Security_Cheat_Sheet.html',
      'Build Threats／Ephemeral, Isolated Builds。權限另見 OWASP CI/CD Security／Least Privilege', 8),
    K7: concept('限制外連，保留必要交易',
      '預設拒絕對外連線，只開必要目的地。這能限制資料外傳與指揮控制（C2，攻擊者遠端下令的通道）。仍擋不住本機破壞，也管不到獲准連線裡的每個操作。',
      '只要預設拒絕外連，惡意套件就無法作惡。', '本局只看服務主動發起的交易與陌生外連。銀行路徑還需要身分和交易內容檢查。', '網路存取控制',
      'AWS VPC／Security group rules', 'https://docs.aws.amazon.com/vpc/latest/userguide/security-group-rules.html',
      'Security group rule basics、Components of a security group rule。外連限制見 MITRE ATT&CK M1037、T1567', 5),
    K8: concept('把通報、處理和查核寫入合約',
      '約定從何時起算、多久通知、弱點由誰修與何時回報。保留稽核權，才能依約查驗處理紀錄。',
      '有通知窗口，就能及時得知事故並取得修補證據。', '借用運輸業的合約範例。分鐘數是本局的服務約定，沒有套用法定時限。', '供應商管理',
      'NIST IR 8576 運輸業資安框架', 'https://nvlpubs.nist.gov/nistpubs/ir/2026/NIST.IR.8576.pdf',
      '供應商契約要求。GV.SC-05 源自 NIST CSF 2.0。', 2),
  };
  const GLOSSARY = [
    ['套件', '可直接給其他程式用的一組功能。提供它的團隊稱為上游。'],
    ['建置與映像檔', '把程式和套件打包，產生可部署的執行環境，這份成品叫映像檔。'],
    ['簽章與來源證明', '前者用來核對誰簽了哪份檔案。後者記錄在哪裡、用什麼流程建置。'],
    ['釘選', '鎖定指定版本，不讓這批更新取代它。'],
    ['金鑰輪替', '撤銷舊金鑰，改發新金鑰。這裡指服務用來證明身分的秘密。'],
    ['隔離觀察', '在與正式服務分開的環境試跑，記錄行為。'],
  ];
  const HOST = { pay:'付款', bill:'對帳' };
  const BANK = { east:'東岸銀行', west:'西港銀行' };
  const ACTION = {
    terms:'約定通報時限、弱點處理及稽核權', basic:'沿用客服條款', notice:'只加通報時限',
    'fix:bucket':'取消儲存桶公開讀取', 'fix:port':'管理埠限內網', delegate:'認定雲端商的稽核證書涵蓋我方設定，交由雲端商處理', overhaul:'重設兩處並重測全部規則',
    clean:'每次另開隔離機，限建置權限', shared:'沿用共用機，限建置權限', admin:'每次另開隔離機，給管理員權限',
    'allow:east':'只准連東岸銀行', 'allow:west':'只准連西港銀行', open:'外連全開', seal:'外連全關',
    map:'查 SBOM 和部署對照表', walk:'逐台登入核對',
    'stop:pay':'只停付款', 'stop:bill':'只停對帳', both:'兩個服務都停', online:'兩個都維持上線',
    renew:'撤銷舊金鑰、乾淨重建後換新', rotate:'只撤銷並換發金鑰', rebuild:'只從乾淨來源重建', remove:'只刪除套件',
    verify:'查公告、簽章、來源與行為', fast:'快線放行', watch:'隔離觀察後自動處置', pin:'釘選現用版，退回這箱',
  };
  const FORMAT = '例行改版。今晚銀行停收舊格式。直接沿用舊單號會撞號，須先轉換。';
  function reportLines(r) {
    return [
      ['公告', r.bulletin === 'format' ? FORMAT : '清算急件。漏洞已遭利用。'],
      ['簽章', r.signed ? '上游發行組，驗簽通過' : '無法核對'],
      ['來源證明', '發行組在 ' + r.builder + ' 站建置'],
      ['實機樣本', r.sample === 'erase' ? '啟動後刪除本機帳本' : '啟動後只讀設定檔'],
    ];
  }
  function consequence(f, end) {
    const lot = end.lots[f.lot];
    const incident = lot ? '第 ' + (f.lot + 1) + ' 箱' : '';
    const effects = {
      window: ({ K8:'第 35 分才收到受害版本通報。', TIME:'全面重設讓查案晚了 10 分。', K1:'逐台核對多花 10 分。' })[f.k] +
        '第 25 分還沒定位，已趕不上第 30 分的停機期限。',
      extraSearch:'收到受害版本通報後，逐台核對又多花了 10 分。這段時間原本夠做一次完整復原。',
      shutdown:'受害服務停了，另一個服務也跟著中斷。它沒有安裝這個版本。',
      miss:HOST[end.host] + '在復原前仍接單，受污染的交易要逐筆複核。',
      audit:'通知到了，廠商卻拒絕交付處理紀錄。團隊還得另外談修補與查核條件。',
      bucket:'外部讀取測試拿到了儲存桶裡的對帳檔。', port:'外部測試直接連上了主機管理埠。',
      shared:'前一個工作留下的檔案被打包，整批候選映像檔得重做。',
      admin:'工作執行時就能改正式環境。團隊得暫停發布，查核管理員帳號的操作。',
      outbound:'受害服務送往陌生站台的測試資料離開了公司網路。',
      bank:'交易測試連不到本班指定銀行，清算單卡在佇列。',
      rotate:'舊金鑰失效了，但啟動檔裡的程式還在。重啟後它又讀到新金鑰。',
      rebuild:'程式已換乾淨。被複製的舊金鑰還能通過身分驗證。',
      remove:'套件刪了，啟動檔仍會載入惡意程式。已外流的金鑰也還能用。',
      exploit:incident + '的修補趕不上第 ' + (lot && lot.due) + ' 分的期限。先前的積壓讓漏洞有機會被利用。',
      unpatched:incident + '是真修補。現用版漏洞沒補，遭人利用。',
      queue:incident + '還在觀察，現用版的漏洞就遭人利用。',
      format:incident + '被退回。舊格式在晚間結算時遭銀行退件。',
      duplicate:incident + '跳過單號轉換，兩筆交易用了同一個編號。',
      silent:incident + '在隔離區沒有發作，自動上線後刪了本機帳本。',
      poison:(lot && !lot.checked ? '這箱未查驗就走快線放行。' : '') + incident + (end.breach === 'builder' ? '上線後刪了本機帳本。限制外連也攔不住。' : '來自未核准的建置站。上線後在本機留下未授權程式。'),
    };
    return effects[f.type];
  }

  function stopText(end) {
    const host = HOST[end.host];
    if (end.stop) return '只停了' + host + '，停機時間是第 ' + end.stoppedAt + ' 分。';
    if (end.stoppedAt !== null) return '第 ' + end.stoppedAt + ' 分兩個服務全停，連未受影響的服務也中斷了。';
    return '停機指令沒有涵蓋' + host + '。';
  }
  function truth(l, end) {
    if (l.kind === 'N') return '例行改版。舊格式會退件，快線又不轉單號。隔離試跑會完成轉換。';
    if (l.kind === 'P') return '真正的緊急修補。核准站、簽章與實機樣本相符。第 ' + l.due + ' 分前要完成，含當分。';
    if (end.breach === 'mirror') return '鏡像站（分送副本的站台）送來 B9 的植入版。簽章有效，但站點不在核准清單。釘選可擋下，隔離觀察也會攔到這次延後出現的陌生外連。這次攔得到，仍不能把觀察當成來源核准。';
    return 'A2 建置站遭入侵，植入後才簽章。實機會刪帳本，隔離區卻不會觸發。這批要釘選。';
  }
  const privilege = { name:'OWASP CI/CD Security', url:'https://cheatsheetseries.owasp.org/cheatsheets/CI_CD_Security_Cheat_Sheet.html#least-privilege' };
  const egress = { name:'MITRE ATT&CK M1037', url:'https://attack.mitre.org/mitigations/M1037/' };
  const abuse = { name:'MITRE ATT&CK T1567', url:'https://attack.mitre.org/techniques/T1567/' };
  const QUIZ_TYPES = [
    { id:'evidence', name:'證據判讀' }, { id:'reverse', name:'反向題' },
    { id:'multi', name:'複選題' }, { id:'figure', name:'看圖題' },
  ];
  function q(id, key, text, options, answer, explain, data) {
    const type = { E:'evidence', R:'reverse', M:'multi', V:'figure' }[id[0]];
    const { source, where } = KNOWLEDGE[key];
    const item = { id, type, k:[key], text, options, answer, explain, source, where };
    if (id === 'R3') Object.assign(item, { source:privilege, where:'Least Privilege' });
    if (data) item[type === 'figure' ? 'figure' : 'evidence'] = data;
    return item;
  }
  // 左欄對右欄，或依時間由上往下。窄螢幕仍保留全形字寬。
  function diagram(label, rows) {
    const svg = rows.map(([a,b],i) => {
      const y = i * 50 + 2;
      return '<g transform="translate(0 ' + y + ')"><rect x="1" y="1" width="119" height="39" rx="5" fill="#d3e8eb"/>' +
        '<path d="M124 20H158 M150 14L158 20L150 26" fill="none" stroke="#1b7a8c" stroke-width="2"/>' +
        '<rect x="162" y="1" width="137" height="39" rx="5" fill="#fff0cd"/>' +
        '<text x="60" y="26">' + a + '</text><text x="231" y="26">' + b + '</text></g>';
    }).join('');
    return '<svg role="img" aria-label="' + label + '" viewBox="0 0 300 ' + rows.length*50 +
      '" style="max-width:420px;font-size:16px;text-anchor:middle">' + svg + '</svg>';
  }
  const QUIZ = [
    q('E1','K1','影城只需找出正在正式環境執行、含票券元件 3.1 的服務。以下為最新且完整的軟體物料清單（SBOM）和部署表。要查哪一項？',
      ['正式售票','正式核銷','測試售票和正式核銷','所有使用票券元件的服務'],[1],
      '先從 3.1 找到映像檔甲，再找正式環境的甲。測試售票也用甲，但不在這次範圍內。',
      '甲內含票券 3.1　乙內含票券 3.2\n正式售票 → 乙　正式核銷 → 甲\n測試售票 → 甲'),
    q('E2','K3','藥局核准由發行組在甲站建置。來源證明已核對到同一份檔案。哪個結論符合全部證據？',
      ['檔案在簽署後才被改寫','可排除建置站受入侵的可能','來源符合，行為仍待查','刪檔證明是其他團隊冒簽'],[2],
      '簽章和來源都符合，仍要調查超出用途的刪檔行為。建置站若在簽署前被入侵，事後驗簽也可能通過。',
      '簽章　發行組，驗證通過\n建置站　甲\n核准用途　唯讀查價\n實機紀錄　程式刪除價目檔'),
    q('E3','K5','倉儲公司依下列分工租用雲端主機。要讓外部無法連到管理埠，同時保留內網維護，先改哪裡？',
      ['客戶的防火牆來源規則','供應商的機房門禁名單','客戶的備份檔讀取權限','供應商的實體交換器韌體'],[0],
      '管理埠由客戶設定，將來源縮到維護內網即可。供應商維護底層設備，更新韌體不會改掉客戶的放行規則。',
      '供應商　機房、實體網路\n客戶　虛擬主機防火牆\n唯一入口　管理埠允許任意來源'),
    q('E4','K8','依這份合約，供應商最晚何時要完成首次通報？所有時間都在同一天，時區相同。',
      ['09:15','09:40','10:10','09:25'],[3],
      '合約從確認受影響起算。08:55 加 30 分是 09:25。09:15 是從初次告警算，09:40 才查到根因也不能延後起算。',
      '初報　確認產品受影響後 30 分內\n08:45　收到告警\n08:55　確認產品受影響\n09:40　查明根因'),
    q('R1','K2','車隊的定位服務正遭人利用漏洞。已取得來源可信的修補，能先做小規模測試，也能退回原版。沒有其他緩解措施。哪項最不適當？',
      ['小批部署後監看定位品質','先驗證套件與修補版本','等到下季例行停機再補','事先訂出回復原版的條件'],[2],
      '已有實際攻擊，等到下季會延長暴露時間。驗證版本和小批測試仍可納入緊急流程。'),
    q('R2','K4','試算服務遭入侵。證據已保存，服務已隔離。調查確認服務金鑰被複製，還有一個未授權的啟動程式。金鑰在服務外管理。下列哪個判斷錯誤？',
      ['重建會讓舊金鑰失效','原機的啟動程式有機會再讀取新金鑰','應檢查重建來源是否早已受到污染','要另查舊金鑰先前曾被用在哪裡'],[0],
      '服務外的驗證系統仍承認舊金鑰。重建不會撤銷它。若先在受害主機發新金鑰，殘留程式又可能讀走。'),
    q('R3','K6','每份報表都在新開的建置機打包，結束即銷毀。工作只需讀程式與寫入測試區。哪項設計最不適當？',
      ['把不同客戶的工作目錄隔開','依工作期限發短效憑證','限制程式碼的讀取範圍','授予正式區管理權'],[3],
      '短命主機在執行期間仍能使用管理權。短效憑證會縮短可用時間，權限範圍也要另外限制。'),
    q('R4','K7','檔案服務只能主動連線到指定備份站。防火牆只比對目的位址和連接埠。下列哪一項推論錯誤？',
      ['送往其他位址的新連線會被拒絕','能阻止本機檔案遭刪除','核准的連線仍可能被用來傳出資料','備份站仍須核對上傳者的權限'],[1],
      '刪本機檔案不必發起連線。即使只開備份站，連線內容和使用者權限仍要另外檢查。'),
    q('M1','K8','博物館要確保廠商及時通報、處理弱點，並可由館方查驗執行情形。哪些條款直接支援這三項目標中的至少一項？（複選）',
      ['確認受影響後兩小時內通知館方','約定每月最低服務可用率','明定修補期限和逾期處理方式','館方得依約稽核事件處理紀錄'],[0,2,3],
      '通報有起算點和期限，修補有時程，稽核權讓館方能查證。可用率再高也不能取代其中一項。'),
    q('M2','K4','電子看板已隔離並完成取證。攻擊者複製了發布金鑰，另在套件外改寫開機檔。哪些措施能各自直接消除一條已知的再入侵途徑？（複選）',
      ['刪除下載區的安裝包','撤銷遭複製的發布金鑰','以可信映像檔覆寫整台受害主機','另發新金鑰，舊金鑰保留可用'],[1,2],
      '撤銷能阻止舊金鑰再被接受。完整覆寫能移除被改過的開機檔。刪下載檔不會還原開機檔，只發新金鑰也沒停用舊的。'),
    q('M3','K6','兩組互不信任的開發團隊共用建置平台。每項工作只需讀取自己的程式和寫入自己的候選區。哪些措施能限制跨工作污染或越權？（複選）',
      ['每項工作使用獨立的暫存目錄','所有工作都能覆寫共用工具檔','每項工作結束後銷毀其隔離環境','將寫入權限縮到該工作的候選區'],[0,2,3],
      '分開目錄、銷毀環境和限制寫入各自縮小影響。若共用工具可被任意覆寫，下個工作仍可能讀到被改過的版本。'),
    q('M4','K5','一家公司自管雲端虛擬主機。依約供應商負責實體設備與虛擬化層，公司管理主機內的系統和雲端存取規則。哪些工作由公司負責？（複選）',
      ['更新主機內的作業系統','修補供應商的虛擬化平台','更換機房內故障的實體網卡','撤回誤開的公開讀取權限'],[0,3],
      '主機內的更新和資料權限由客戶處理。虛擬化平台雖也在跑軟體，合約把它交給供應商維護。'),
    q('M5','K3','錄音室取得與檔案相符、經可信服務驗證的來源證明。證明列有建置站、原始碼版本與工作流程，沒有安全測試資料。依這份證明可核對哪些項目？（複選）',
      ['執行期間會不會外傳錄音','用了哪一版原始碼','是否由指定建置站產生','建置時主機是否完全未遭入侵'],[1,2],
      '來源證明列出版本和建置站。它沒記錄完整主機狀態或未來行為，不能據此排除入侵或外傳。'),
    q('V1','K1','圖中左欄是映像檔內的元件，右欄是該映像檔目前的正式部署位置。只有字型 2.0 受影響。應先查哪些服務？',
      ['排版與預覽','預覽與寄送','排版與寄送','三個正式服務'],[2],
      '排版與寄送使用不同映像檔，卻都含字型 2.0。預覽用 2.1，不能只比對元件名稱。',
      diagram('甲含字型 2.0，部署在排版。乙含字型 2.1，部署在預覽。丙含字型 2.0，部署在寄送。', [['甲／字型 2.0','排版'],['乙／字型 2.1','預覽'],['丙／字型 2.0','寄送']])),
    q('V2','K2','展館須在 10:15 前完成急修，含當分。從 10:00 開始，查驗必做，之後二選一。兩條路都含部署和基本測試，工時不可重疊。哪個排程符合要求？',
      ['查驗後走快線','查驗後走完整試跑','直接走完整試跑','先走快線再補查驗'],[0],
      '查驗加快線共 13 分。查驗加完整試跑要 20 分。直接試跑雖能壓線，卻跳過必要查驗。',
      diagram('先查驗 5 分，再選快線 8 分或完整試跑 15 分。', [['先查驗','5 分'],['後選快線','8 分'],['或完整試跑','15 分']])),
    q('V3','K7','圖中是對外連線的全部放行規則，其餘預設拒絕。規則只看目的站和埠號。報表服務需要上傳到甲站。哪個動作仍可能通過這層管制？',
      ['連甲站的 22 埠維護','經甲站 443 埠傳出其他檔案','改連乙站 443 埠上傳報表','連乙站的 22 埠傳送維護資料'],[1],
      '甲站 443 埠在放行範圍。規則沒有檢查檔案內容。乙站即使用相同埠號，也不在名單裡。',
      diagram('只放行報表服務到甲站 443 埠。其餘目的站和埠號全部拒絕。', [['報表服務','甲站 443 放行'],['其餘外連','拒絕']])),
  ];
  const api = { privilege, egress, abuse, KNOWLEDGE, GLOSSARY, HOST, BANK, ACTION, reportLines, consequence, truth, stopText,
    QUIZ_TYPES, QUIZ, NEXT:'下一局換了建置站或實機行為，公告可能還是一樣。' };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else (window.Levels = window.Levels || {})[5] = api;
})();
