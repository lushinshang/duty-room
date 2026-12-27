// 《勒索之夜》文字內容：知識、事件敘述、檢討、題庫。題目皆為自編。
(function () {
  'use strict';

  const SRC = {
    cisa: { name: 'CISA #StopRansomware Guide', url: 'https://www.cisa.gov/stopransomware/ransomware-guide' },
    r2: { name: 'NIST SP 800-61 Rev. 2', url: 'https://nvlpubs.nist.gov/nistpubs/SpecialPublications/NIST.SP.800-61r2.pdf' },
    r3: { name: 'NIST SP 800-61 Rev. 3', url: 'https://nvlpubs.nist.gov/nistpubs/SpecialPublications/NIST.SP.800-61r3.pdf' },
    smtp: { name: 'RFC 5321', url: 'https://www.rfc-editor.org/rfc/rfc5321.html#section-4.4' },
    dmarc: { name: 'RFC 9989', url: 'https://www.rfc-editor.org/rfc/rfc9989.html' },
    sysmon: { name: 'Microsoft Learn：Sysmon events', url: 'https://learn.microsoft.com/en-us/windows/security/operating-system-security/sysmon/sysmon-events' },
    logon: { name: 'Microsoft Learn：Windows 事件 4625', url: 'https://learn.microsoft.com/en-us/windows/security/threat-protection/auditing/event-4625' },
    beacon: { name: 'MITRE ATT&CK DET0444', url: 'https://attack.mitre.org/detectionstrategies/DET0444/' },
    task: { name: 'MITRE ATT&CK Scheduled Task', url: 'https://attack.mitre.org/techniques/T1053/005/' },
    csf: { name: 'NIST CSF 2.0', url: 'https://nvlpubs.nist.gov/nistpubs/CSWP/NIST.CSWP.29.pdf' },
    s184: { name: 'NIST SP 800-184', url: 'https://nvlpubs.nist.gov/nistpubs/SpecialPublications/NIST.SP.800-184.pdf' },
    s34: { name: 'NIST SP 800-34 Rev. 1', url: 'https://nvlpubs.nist.gov/nistpubs/Legacy/SP/nistspecialpublication800-34r1.pdf' },
    law: { name: '資通安全事件通報應變及演練辦法', url: 'https://law.moj.gov.tw/LawClass/LawAll.aspx?pcode=A0030305' },
  };
  const CISSP = 'https://cissp-practice.hiiii-lin.workers.dev/';
  const IPAS = 'https://ipas.hiiii-lin.workers.dev/';

  const KNOWLEDGE = {
    K1: {
      title: '優先斷網，斷不了才關機',
      why: '加密還在蔓延時，先止血，再取證。優先斷網隔離，既能阻止擴散，也能保留記憶體裡的證據。無法斷網時才關機，改靠集中日誌調查。',
      myth: '中毒就先關機。',
      simplified: '遊戲把「能不能斷網」簡化成交換器能否遠端控制。',
      source: SRC.cisa, where: '應變檢查表：圍堵',
      study: { name: 'iPAS 讀書會：115-1 防護第 15 題', url: IPAS + '115-1-l2-protect#第-15-題（複選）' },
      topic: '事件應變',
    },
    K2: {
      title: '先保存證據、找出入口，再根除',
      why: '清除會破壞現場。入口沒查清就補不了洞，還原後攻擊者可以從同一條路再進來。',
      myth: '先清乾淨，再慢慢查原因。',
      simplified: '實務上取證、調查與清除常分組並行；遊戲只有一組人，所以要排先後。',
      source: SRC.r2, where: '§3.3.2 證據蒐集、§3.3.4 根除與復原',
      study: { name: 'CISSP 讀書會：7.1.1 證據蒐集與處理', url: CISSP + 'd7#7.1.1' },
      topic: '數位鑑識',
    },
    K3: {
      title: '知悉後 1 小時內通報',
      why: '特定非公務機關知悉資安事件後，應在 1 小時內依中央目的事業主管機關指定的方式通報。原因可以後續再補。',
      myth: '等查清楚、修好了再通報。',
      simplified: '遊戲開場時系統已經停擺，所以把 02:15 當成「知悉」。一般民間公司不當然適用這條。',
      source: SRC.law, where: '第 11 條（特定非公務機關）；公務機關見第 6 條',
      study: { name: 'iPAS 讀書會：主題 7 偵測、應變與營運持續', url: IPAS + 'notes#主題-7：偵測、應變與營運持續' },
      topic: '通報法規',
    },
    K4: {
      title: '先根除，再還原',
      why: '還原只是把資料放回去，不會清掉還在環境裡的惡意程式。放回去的系統可能再被加密。',
      myth: '還原備份就等於清乾淨。',
      simplified: '這是本情境的順序。SP 800-61r2 也提到，有些事件不需要根除，或會在復原時一併進行。',
      source: SRC.r2, where: '§3.3.4 根除與復原',
      study: { name: 'iPAS 讀書會：115-1 防護第 24 題', url: IPAS + '115-1-l2-protect#第-24-題（複選）' },
      topic: '事件應變',
    },
    K5: {
      title: '還原前先驗證備份',
      why: '備份檔存在，不代表讀得回來。先驗證完整性，才不會還原到一半才發現檔案壞了。',
      myth: '有備份就救得回來。',
      simplified: '遊戲用一個動作代表雜湊比對與試還原。',
      source: SRC.csf, where: 'RC.RP-03',
      study: { name: 'iPAS 讀書會：115-1 防護第 22 題', url: IPAS + '115-1-l2-protect#第-22-題' },
      topic: '備份與復原',
    },
    K6: {
      title: '完整不等於乾淨',
      why: '驗證只能確認檔案和當初備份時一致。攻擊者進來之後做的備份，可能把後門一起完整備份下來，所以要用入侵時間挑還原點。',
      myth: '只要沒壞，最新的備份最好。',
      simplified: '遊戲把入侵後的備份一律當成含後門；實務上要逐份檢查。',
      source: SRC.s184, where: '§7.2.2：把感染時間納入復原手冊，以找出對應的備份',
      study: { name: 'CISSP 讀書會：7.6.5 復原', url: CISSP + 'd7#7.6.5' },
      topic: '備份與復原',
    },
    K7: {
      title: '復原順序要看相依性',
      why: '最急的系統若要靠別的系統才能運作，就得先恢復它依賴的那一套。',
      myth: '最急的一定先開。',
      simplified: '遊戲只有兩套系統；實務上要靠事前盤點的關鍵資產與相依清單。',
      source: SRC.cisa, where: '應變檢查表：依關鍵資產及其依賴的系統排定復原順序',
      study: { name: 'CISSP 讀書會：7.11 災難復原流程', url: CISSP + 'd7#7.11' },
      topic: '營運持續',
    },
    K8: {
      title: 'RPO 管資料，RTO 與 MTD 管時間',
      why: 'RPO 是最多能接受遺失多久的資料，RTO 是目標恢復時間，MTD 是業務能忍受的最長中斷。要用超出 RPO 的備份，等於多丟資料，應由業務端決定。',
      myth: '能還原就好，丟多少資料之後再說。',
      simplified: '「申請核准」是遊戲設計，用來表示這是業務決策，不是 NIST 條文。',
      source: SRC.s34, where: '§3.2.1 營運衝擊分析',
      study: { name: 'iPAS 讀書會：115-1 防護第 11 題', url: IPAS + '115-1-l2-protect#第-11-題' },
      topic: '備份與復原',
    },
    K9: {
      title: '看懂郵件標頭',
      why: '每站把 Received 加在最上方。從自家收信端往下追，只採信可信主機寫的紀錄。SPF 查寄信 IP 能否代表信封寄件網域。DKIM 驗簽章和簽署的內容。兩者至少一項通過，且該網域與 From 網域對齊，DMARC 才通過。仍無法證明是本人寄的，也不能保證附件安全。',
      myth: 'SPF 和 DKIM 都通過，就能相信畫面上的寄件人。',
      simplified: '題目會標明哪些郵件主機可信，並節錄判讀需要的欄位。',
      source: SRC.dmarc, where: '§4.4、§5.3.5；Received 見 RFC 5321 §4.4',
      study: { name: 'iPAS 讀書會：115-1 防護第 5 題', url: IPAS + '115-1-l2-protect#第-5-題' },
      topic: '郵件鑑識',
    },
    K10: {
      title: '看懂程序樹與執行鏈',
      why: '先看哪個父程序啟動哪個子程序，再看指令參數。光看編碼無法判斷指令用途。若有程序在別的程序裡建立執行緒，就值得追查是否有程序注入。',
      myth: '看到編碼指令，就能判定子程序遭到注入。',
      simplified: '題目把同一台主機的事件按時間排好。實務上還要比對程序識別碼、記憶體和程式用途。',
      source: SRC.sysmon, where: '事件 1、8、10',
      study: { name: 'iPAS 讀書會：主題 7 偵測、應變與營運持續', url: IPAS + 'notes#主題-7：偵測、應變與營運持續' },
      topic: '端點鑑識',
    },
    K11: {
      title: '看懂異常流量與橫向移動',
      why: '短時間探測多台內網主機的 SMB、RPC 連接埠，像在掃描服務。再看目標端的登入紀錄。NTLM 驗證失敗只能證明有人或程式試過。規律對外連線也可能是更新程式，要比對發起連線的程序。',
      myth: '連得上 SMB 連接埠，就代表已登入另一台主機。',
      simplified: '題目已對齊各台主機的時間。實務上還要核對時差、例行掃描和排程。',
      source: SRC.logon, where: '事件 4625、登入類型 3；掃描與規律連線見 MITRE ATT&CK T1046、DET0444',
      study: { name: 'iPAS 讀書會：主題 7 偵測、應變與營運持續', url: IPAS + 'notes#主題-7：偵測、應變與營運持續' },
      topic: '網路鑑識',
    },
    K12: {
      title: '用 ATT&CK 分清戰術與技術',
      why: '戰術看「想達成什麼」，技術看「怎麼做」。同樣用 Windows 排程工作，可能是要執行程式、維持存取，或取得更高權限。先找出題目要解釋的結果。',
      myth: '查到技術編號，就能直接決定唯一的戰術。',
      simplified: '每題只問一個目的。實務上同一段活動可以對應多個戰術。',
      source: SRC.task, where: 'T1053.005，戰術 TA0002、TA0003、TA0004',
      study: { name: 'iPAS 讀書會：115-1 防護第 2 題', url: IPAS + '115-1-l2-protect#第-2-題' },
      topic: '攻擊行為分析',
    },
  };

  const SYSTEMS = [
    { name: '派工調度', role: '最急。停擺時，報修與搶修都派不出人。' },
    { name: '管網資料', role: '次急。停擺時，查不到管線與閥門位置。' },
  ];

  const BLOCKED = {
    done: '已完成',
    contained: '已經圍堵',
    noControl: '交換器無法遠端控制',
    off: '主機已關機',
    wiped: '主機已清除',
    noEvidence: '手上還沒有證據',
    notContained: '感染主機還在線上',
    budget: '點數不足',
    recovered: '系統已恢復',
    notRecovered: '兩套系統尚未恢復',
    ended: '事件已結束',
  };

  function actionName(action) {
    const [kind, a, b] = action.split(':');
    return {
      isolate: '斷網隔離', poweroff: '強制關機', memory: '擷取記憶體', logs: '匯出集中日誌',
      analyze: '分析入侵', report: '通報目的事業主管機關', verify: '驗證 ' + a + ' 小時前的備份',
      eradicate: '根除感染', approve: '申請核准資料損失',
      restore: '用 ' + b + ' 小時前的備份還原「' + (SYSTEMS[a] || {}).name + '」',
      finish: '結束事件', concede: '交出指揮權',
    }[kind];
  }

  // 局中敘述：只描述看得到的現象，不說對錯與原因
  function narrate(h, o) {
    const [kind, a, b] = h.action.split(':');
    const text = {
      isolate: '受感染主機已移出網路，機器仍開著。',
      poweroff: '受感染主機已斷電。',
      memory: '記憶體映像已存到鑑識硬碟。',
      logs: '防火牆與登入日誌已匯出。',
      analyze: '最早的異常登入在事故前約 ' + o.intrusion + ' 小時，走的是廠商維護帳號。',
      report: '通報已送出，取得受理編號。',
      verify: h.result === 'intact' ? a + ' 小時前的備份：雜湊相符，讀取正常。' : a + ' 小時前的備份：雜湊不符，檔案毀損。',
      eradicate: h.result === 'patched' ? '惡意程式已清除，廠商維護帳號已停用。' : '看得到的惡意程式已清除。攻擊者從哪裡進來，還不清楚。',
      approve: h.result === 'quick' ? '業務主管看過證據，同意承擔資料損失。' : '業務主管要求補資料，往返幾次後才同意。',
      finish: '事件結束，交班。', concede: '你把指揮權交給支援團隊。',
    }[kind] || {
      restored: '「' + SYSTEMS[a].name + '」已恢復，資料回到 ' + b + ' 小時前。',
      damaged: '還原到一半中止：備份檔讀不出來。',
      dependency: '「' + SYSTEMS[a].name + '」啟動失敗：連不到「' + SYSTEMS[1 - a].name + '」。這次還原作廢。',
      reinfected: '上線幾分鐘後，檔案又開始被加密。兩套系統都停擺。',
    }[h.result];
    return text + (h.spread ? ' 同時，第二個網段也出現加密檔案。' : '');
  }

  const OUTCOMES = {
    success: { title: '守住了', text: '兩套系統都恢復，沒有再感染，也沒有不必要的資料損失。' },
    costly: { title: '慘勝', text: '兩套系統都恢復了，但有些代價原本可以避免。' },
    lost: { title: '失守', text: '' },
  };
  const ENDED = {
    time: '已經來不及在 MTD 200 分鐘內恢復兩套系統。',
    budget: '剩下的點數不夠恢復兩套系統。',
    concede: '你在兩套系統恢復前交出了指揮權。',
  };

  // 檢討第二格：發生什麼
  function consequence(f, end) {
    if (f.type === 'restoreFailed' && f.k === 'K5' && f.knownDamaged) {
      return '這份備份已確認毀損，仍拿來還原，結果讀取失敗，白費了 20 分鐘和 2 點。';
    }
    return {
      spread: SPREAD,
      memoryLost: '記憶體裡的證據永久消失，只能靠日誌調查。',
      restoreFailed: f.k === 'K5' ? '備份檔是壞的，20 分鐘和 2 點白費。' : '它依賴的系統還沒恢復，啟動失敗，20 分鐘和 2 點白費。',
      reinfected: {
        K4: '惡意程式還在環境裡，剛還原的系統又被加密。',
        K2: '入口沒有補上，攻擊者從同一條路回來。',
        K6: '這份備份是入侵後做的，後門跟著一起還原。',
      }[f.k],
      olderBackup: '其實 ' + end.best + ' 小時前的備份就可用，多丟了不必要的資料。',
      notApproved: '遺失的資料超出 RPO ' + end.rpo + ' 小時，業務端卻沒有同意。',
      lateReport: '第 ' + end.reportedAt + ' 分鐘才完成通報，超過 60 分鐘。',
      notReported: '直到事件結束都沒有通報。',
      overRto: '第 ' + end.recoveredAt + ' 分鐘才全部恢復，超過 RTO 140 分鐘。',
      lost: ENDED[end.ended],
      conceded: ENDED.concede,
    }[f.type];
  }

  const SPREAD = '前 10 分鐘內沒有完成圍堵，感染擴散到第二個網段，每次根除多花 20 分鐘和 2 點。';
  const TIME_WHY = '時間和點數有限。先圍堵，再做會影響後續決定的調查；每一步都要能回答「做完之後，我能決定什麼」。';

  // 先把同一步的原因和後果放在一起。漏報沒有對應動作，不能併到最後一步。
  const PRIORITY = ['reinfected', 'restoreFailed', 'spread', 'notApproved', 'olderBackup', 'memoryLost', 'notReported', 'lateReport', 'overRto', 'lost', 'conceded'];
  function decisions(end) {
    const byStep = new Map();
    for (const f of end.flaws) {
      const key = f.type === 'notReported' ? f.type : f.step;
      if (!byStep.has(key)) byStep.set(key, []);
      byStep.get(key).push(f);
    }
    const groups = new Map();
    for (const list of byStep.values()) {
      const causes = list.filter((f) => f.type !== 'overRto' && f.type !== 'lost')
        .sort((a, b) => PRIORITY.indexOf(a.type) - PRIORITY.indexOf(b.type));
      const delay = list.find((f) => f.type === 'overRto' || f.type === 'lost');
      const key = (causes.length ? causes : [delay]).map((f) => f.type + f.k).join(',');
      if (!groups.has(key)) groups.set(key, { causes, count: 0 });
      const group = groups.get(key);
      // 保留第一次失誤的步驟，敘述則反映後來明知毀損仍還原的情況。
      if (causes.some((f) => f.knownDamaged)) {
        group.causes = group.causes.map((f, i) => causes[i].knownDamaged ? { ...f, knownDamaged: true } : f);
      }
      group.count++;
      if (delay) group.delay = delay;
    }
    // 失守原因排第一。重複失誤只列一次，仍顯示次數與逾時後果。
    return Array.from(groups.values(), ({ causes, count, delay }) => {
      const first = causes[0] || delay;
      const fatal = first.type === 'conceded' || (delay && delay.type === 'lost');
      const effects = delay ? causes.concat(delay) : causes;
      return {
        step: first.step, type: first.type, count,
        priority: fatal ? -1 : PRIORITY.indexOf(first.type),
        ks: [...new Set(effects.map((f) => f.k))],
        effect: effects.map((f) => consequence(f, end)).join(' '),
      };
    }).sort((a, b) => a.priority - b.priority || a.step - b.step);
  }

  // —— 關末題 ——
  const box = (x, y, w, text, fill) => '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="44" rx="4" fill="' + (fill || '#fff') + '" stroke="#14303B" stroke-width="2"/><text x="' + (x + w / 2) + '" y="' + (y + 28) + '" text-anchor="middle">' + text + '</text>';
  const svg = (h, label, body) => '<svg viewBox="0 0 520 ' + h + '" role="img" aria-label="' + label + '"><defs><marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z" fill="#14303B"/></marker></defs>' + body + '</svg>';
  const line = (x1, y1, x2, y2) => '<path d="M' + x1 + ' ' + y1 + 'L' + x2 + ' ' + y2 + '" stroke="#14303B" stroke-width="2" marker-end="url(#arrow)"/>';
  const tick = (x, top, bottom) => '<path d="M' + x + ' 52V68" stroke="#14303B" stroke-width="2"/><text x="' + x + '" y="40" text-anchor="middle">' + top + '</text><text x="' + x + '" y="90" text-anchor="middle">' + bottom + '</text>';

  // answer：正解的選項索引
  const QUIZ = [
    {
      id: 'E1', type: 'evidence', k: ['K9'],
      text: '出版社收到一封要求更改稿費帳號的信。只有信箱主機 box 和對外閘道 mx 的紀錄可信。哪個 IP 直接把信交給出版社的對外閘道？',
      evidence: `Received: from mx.example.com ([10.2.0.8])
  by box.example.com; Mon, 7 Dec 2026 09:14:12 +0800
Received: from relay.example ([192.0.2.41])
  by mx.example.com; Mon, 7 Dec 2026 09:14:10 +0800
Received: from desk.example ([198.51.100.6])
  by relay.example; Mon, 7 Dec 2026 09:14:02 +0800
X-Originating-IP: [203.0.113.17]`,
      options: ['10.2.0.8', '192.0.2.41', '198.51.100.6', '203.0.113.17'],
      answer: [1],
      explain: '找 by mx.example.com 那一筆。閘道記下的連線來源是 192.0.2.41。最上面的 10.2.0.8 是下一段內部轉送。更早的紀錄出自外部，不能據此認定原始寄件位置。',
      source: SRC.smtp, where: '§4.4 Trace Information',
    },
    {
      id: 'E2', type: 'evidence', k: ['K9'],
      text: '展覽館委託廠商寄送入場證。以下是收信閘道的驗證結果。DMARC 採嚴格對齊，要求網域完全相同。哪個判讀正確？',
      evidence: `From: "Arts & Design" <ticket@hall.example>
Authentication-Results: mx.example.com;
  spf=pass smtp.mailfrom=bounce@mailer.test;
  dkim=pass header.d=hall.example;
  dmarc=pass header.from=hall.example`,
      options: ['SPF 通過，表示寄信 IP 獲得 hall.example 授權', '兩項驗證的網域都與 From 對齊', 'DMARC 通過，表示寄件人本人已通過身分驗證', 'DKIM 簽署網域與 From 對齊，足以通過 DMARC'],
      answer: [3],
      explain: 'DKIM 驗簽成功，header.d 和 From 都是 hall.example。光這一項就夠了。SPF 通過的是信封寄件網域 mailer.test。這些結果都無法確認是誰按下寄送。',
      source: SRC.dmarc, where: '§4.4.1、§4.4.2、§5.3.5',
    },
    {
      id: 'E3', type: 'evidence', k: ['K10'],
      text: '剪輯室的兩份工作同時啟動。以下是同一台主機的 Sysmon 事件 1 摘要。這段時間 PID 沒有重複使用。哪個程序直接啟動了帶編碼指令的 PowerShell？',
      evidence: `14:02:01 PID=3120 ParentPID=880  Image=editor.exe
14:02:02 PID=4200 ParentPID=3120 Image=export.exe
14:02:03 PID=5216 ParentPID=880  Image=sync.exe
14:02:04 PID=6100 ParentPID=5216 Image=powershell.exe
         參數：-File status.ps1
14:02:05 PID=6380 ParentPID=4200 Image=powershell.exe
         參數：-EncodedCommand （已截短）`,
      options: ['export.exe（4200）', 'editor.exe（3120）', 'sync.exe（5216）', 'powershell.exe（6100）'],
      answer: [0],
      explain: '帶 -EncodedCommand 的是 6380。沿著 ParentPID 找到 4200，也就是 export.exe。3120 是再上一層。6100 雖然也叫 PowerShell，卻走另一條執行鏈。編碼本身看不出指令用途。',
      source: SRC.sysmon, where: '事件 1 Process Create；參數見 Microsoft Learn about_PowerShell_exe 的 -EncodedCommand',
    },
    {
      id: 'E4', type: 'evidence', k: ['K10'],
      text: '設計部電腦的 Sysmon 摘要如下。Source 是發起操作的程序，Target 是操作對象。若要查程序注入，哪一組有在另一個程序內建立執行緒的直接紀錄？',
      evidence: `11:06:10 ID=1  Parent=desk.exe Image=viewer.exe
11:06:12 ID=10 Source=viewer.exe Target=sync.exe
11:06:13 ID=10 Source=sync.exe Target=desk.exe
11:06:14 ID=8  Source=sync.exe Target=desk.exe`,
      options: ['desk.exe 在 viewer.exe 裡建立', 'viewer.exe 在 sync.exe 裡建立', 'sync.exe 在 desk.exe 裡建立', 'desk.exe 在 sync.exe 裡建立'],
      answer: [2],
      explain: '事件 8 記錄跨程序建立執行緒。方向是從 sync.exe 到 desk.exe。事件 10 只記錄開啟另一個程序，事件 1 則是建立子程序。還要查執行緒內容和程式用途，才能判斷是否惡意。',
      source: SRC.sysmon, where: '事件 8 CreateRemoteThread、10 Process Access、1 Process Create',
    },
    {
      id: 'E5', type: 'evidence', k: ['K11'],
      text: '倉庫的標籤機平常只連列印伺服器。以下是它的連線摘要與目標端的 Windows 安全性日誌。值班員可以把哪項結論寫進交班紀錄？',
      evidence: `來源 10.4.7.20（標籤機）
02:10:01 → 10.4.8.11  TCP 135/RPC、445/SMB 已連線
02:10:02 → 10.4.8.12  TCP 135/RPC、445/SMB 已連線
02:10:03 → 10.4.8.13  TCP 135/RPC、445/SMB 已連線
02:10:04 10.4.8.11 ID=4625 LogonType=3 NTLM 帳號=label 來源=10.4.7.20
02:10:05 10.4.8.12 ID=4625 LogonType=3 NTLM 帳號=label 來源=10.4.7.20`,
      options: ['三台都接受了 label 的 SMB 登入', '前兩台已登入，但讀取共用資料夾時遭拒', '第三台沒有失敗事件，可列為橫向移動成功', '疑似掃描多台主機，前兩台有網路登入失敗紀錄'],
      answer: [3],
      explain: '短時間逐台連相同的埠，像在探測服務。4625 代表登入失敗，類型 3 是網路登入。TCP 連線建立不代表 NTLM 驗證成功。第三台缺少登入紀錄，也不能算成功。',
      source: SRC.logon, where: '事件 4625，Logon Type 3、Authentication Package；掃描見 MITRE ATT&CK T1046',
    },
    {
      id: 'E6', type: 'evidence', k: ['K11'],
      text: '觀測站要找疑似定時回連的程序。篩選條件是同一程序連到同一外部位址，至少連續三次，間隔相同。以下是這段時間完整的對外連線紀錄。哪一組符合？',
      evidence: `時間      程序代號  目的 IP         協定
03:00:00  A         192.0.2.8       HTTPS
03:00:05  B         203.0.113.9     HTTPS
03:00:30  A         192.0.2.8       HTTPS
03:01:05  B         203.0.113.9     HTTPS
03:01:30  A         192.0.2.8       HTTPS
03:02:05  B         203.0.113.9     HTTPS
03:02:30  C         192.0.2.8       HTTPS`,
      options: ['A 連到 192.0.2.8，間隔 30 秒', 'B 連到 203.0.113.9，間隔 60 秒', 'A 連到 192.0.2.8，間隔 60 秒', 'B 連到 203.0.113.9，間隔 120 秒'],
      answer: [1],
      explain: 'B 的三筆都在每分鐘第 5 秒。首尾相差 120 秒，中間有兩段各 60 秒。A 的間隔是 30 秒和 60 秒。最後一筆雖然又隔了 60 秒，程序卻換成 C。規律回連也可能是正常的狀態回報。',
      source: SRC.beacon, where: 'DET0444，AN1226 的 BeaconTimingThreshold',
    },
    {
      id: 'E7', type: 'evidence', k: ['K12'],
      text: '調查員已確認下列 Windows 排程工作由入侵者新增。依 ATT&CK，若要解釋入侵者為何選用這個觸發條件，最符合哪個戰術？',
      evidence: `22:18 工作登錄  名稱=庫存校時  觸發=每次系統啟動
22:19 程序紀錄  遠端代理程式  帳號=stock
23:00 系統關機  代理程式結束
06:30 系統啟動  工作「庫存校時」觸發
06:31 程序紀錄  遠端代理程式  帳號=stock
06:32 遠端工作階段重新建立`,
      options: ['執行（Execution）', '提升權限（Privilege Escalation）', '持續存取（Persistence）', '橫向移動（Lateral Movement）'],
      answer: [2],
      explain: '工作在開機時自動觸發，讓入侵者在重開機後仍能連回來。這是持續存取。執行只解釋程式如何跑起來，沒有說明為何要每次開機都跑。',
      source: SRC.task, where: 'T1053.005 Scheduled Task，TA0003 Persistence',
    },
    {
      id: 'E8', type: 'evidence', k: ['K12'],
      text: '入侵者在同一台 Windows 主機上操作。稽核員已確認下列兩次寫入來自同一支程式，期間檔案權限沒變。依 ATT&CK，哪個戰術最能解釋入侵者改用排程工作的目的？',
      evidence: `16:40 互動工作階段  帳號=temp  權限=一般使用者
16:41 寫入受保護設定檔  帳號=temp    結果=拒絕
16:43 既有排程工作啟動  觸發=手動  執行身分=SYSTEM
16:43 寫入同一設定檔    帳號=SYSTEM  結果=成功
16:44 排程工作結束  下次執行=無`,
      options: ['提升權限（Privilege Escalation）', '持續存取（Persistence）', '取得憑證（Credential Access）', '執行（Execution）'],
      answer: [0],
      explain: '程式原本就能執行，但一般使用者寫不進去。改由 SYSTEM 執行後才寫入成功。這次利用排程工作取得更高權限。光看「排程」就選持續存取，會漏掉身分的變化。',
      source: SRC.task, where: 'T1053.005 Scheduled Task，TA0004 Privilege Escalation',
    },
    {
      id: 'R1', type: 'reverse', k: ['K1', 'K2'],
      text: '醫院護理站的一台工作站正在加密共用資料夾。網管可以從遠端關閉它的交換器埠。下列處置何者最不適當？',
      options: ['關閉這台工作站連接的交換器埠', '在清除之前，先擷取工作站的記憶體', '馬上切斷工作站電源，再評估影響範圍', '匯出集中日誌，並記下每一步的時間'],
      answer: [2],
      explain: '既然能從網路端隔離，就不必關機。斷電會失去記憶體裡的證據，應留到無法斷網時才用。',
      source: SRC.cisa, where: '應變檢查表：圍堵',
    },
    {
      id: 'R2', type: 'reverse', k: ['K1'],
      text: '工廠的一台檔案伺服器正在加密網路磁碟。目前沒有任何方法能讓它離線，維護人員兩小時後才到現場；但可以遠端關機。下列處置何者最不適當？',
      options: ['從遠端將伺服器關機，並記錄時間與理由', '改用集中日誌追查最早的異常活動', '告知調查人員，記憶體證據將無法取得', '讓伺服器繼續運作，等人員到場再斷網'],
      answer: [3],
      explain: '保住記憶體很重要，但不能讓加密再擴散兩小時。無法斷網時，關機是可接受的止血手段。',
      source: SRC.cisa, where: '應變檢查表：圍堵',
    },
    {
      id: 'R3', type: 'reverse', k: ['K2', 'K4'],
      text: '電商網站的主機被植入後門，目前已經隔離。行銷部門希望盡快恢復上線。下列做法何者最不適當？',
      options: ['先還原上線，下週再調查攻擊者怎麼進來', '從日誌找出後門最早出現的時間', '停用遭盜用的帳號，並修補被利用的弱點', '重建主機之前，先保存磁碟與記憶體證據'],
      answer: [0],
      explain: '入口沒找到就上線，攻擊者可以再從同一條路進來。根除包含找出並處理被利用的弱點。',
      source: SRC.r2, where: '§3.3.4 根除與復原',
    },
    {
      id: 'M1', type: 'multi', k: ['K8'],
      text: '線上書店訂單系統的 RPO 是 4 小時、RTO 是 8 小時、MTD 是 24 小時，目前每 6 小時備份一次，資料只能還原到備份當時。下列敘述哪些正確？（複選）',
      options: ['依目前的備份頻率，最壞情況下無法達成 RPO', 'RTO 短於 MTD，能為後續作業保留餘裕', '只要在 6 小時內恢復服務，RPO 就算達成', '增加一台備援主機，就能把資料遺失縮短到 4 小時'],
      answer: [0, 1],
      explain: '每 6 小時備份，最壞會遺失將近 6 小時的資料，超過 RPO 4 小時。恢復服務的快慢看 RTO。只加主機、沒有更頻繁地複製資料，不會減少資料遺失。',
      source: SRC.s34, where: '§3.2.1 營運衝擊分析',
    },
    {
      id: 'M2', type: 'multi', k: ['K6', 'K8'],
      text: '會計系統在 3/11 08:00 中斷。調查發現攻擊者在 3/10 14:00 進入。手上有三份雜湊都相符的備份：3/9 02:00、3/10 02:00、3/10 20:00。資料只能還原到備份當時。RPO 是 24 小時，從中斷時間往回算。下列敘述哪些正確？（複選）',
      options: ['3/10 20:00 的備份雜湊相符，仍可能含有後門', '3/10 02:00 是早於入侵的最近一份備份', '選用 3/10 02:00 的備份，會超出 RPO', '3/9 02:00 的備份更早，所以比 3/10 02:00 更適合'],
      answer: [0, 1, 2],
      explain: '3/10 02:00 早於入侵，距離中斷 30 小時，比 RPO 的 24 小時多了 6 小時，應由業務端決定是否接受。更早的備份只會多丟資料。',
      source: SRC.s184, where: '§7.2.2；RPO 定義見 SP 800-34 Rev. 1 §3.2.1',
    },
    {
      id: 'M3', type: 'multi', k: ['K5', 'K6'],
      text: '人資系統的備份工作每晚都顯示「成功」。關於還原前的準備，下列敘述哪些正確？（複選）',
      options: ['定期試還原，可以發現檔案存在卻無法使用的問題', '備份工作顯示成功，還原前就可以省略完整性檢查', '先還原到隔離環境檢查，可以降低再感染的風險', '完整性檢查通過，就能確認備份當時系統沒有被入侵'],
      answer: [0, 2],
      explain: '「工作成功」不代表讀得回來，「檔案完整」也不代表內容乾淨。兩件事要分開確認。',
      source: SRC.csf, where: 'RC.RP-03；乾淨備份見 SP 800-61 Rev. 2 §3.3.4',
    },
    {
      id: 'M4', type: 'multi', k: ['K4'],
      text: '冷藏物流中心已隔離受害主機並完成取證。攻擊者冒用維護帳號，在管理伺服器留下惡意排程。該排程會加密重新接上的資料庫。備份只含資料庫。依復原計畫，還原前要先根除。哪些動作能直接處理已知的入侵入口或再感染來源？（複選）',
      options: ['把資料庫還原點往前移到帳號遭冒用之前', '停用遭冒用的維護帳號', '延長資料庫的網路隔離時間', '移除管理伺服器上的惡意排程'],
      answer: [1, 3],
      explain: '停用帳號能封住已知入口。移除排程能避免資料庫接回後又被加密。即使用更早的備份，也只會改動資料庫。隔離能暫時阻止擴散，排程仍在。',
      source: SRC.r3, where: 'RS.MI-01 圍堵、RS.MI-02 根除',
    },
    {
      id: 'M5', type: 'multi', k: ['K5'],
      text: '典藏館要用一份完整備份和兩份增量備份復原。三份缺一不可。館方規定每份都要和原始雜湊相符。原始清單可信，備份格式也沒變。第二份增量備份比對不符，但備份軟體顯示工作成功。哪些處理正確？（複選）',
      options: ['暫停用這組備份做正式還原', '沿用工作成功的紀錄，更新清單上的雜湊', '另找同一份增量備份的副本，比對原始清單', '正式還原前也要核對完整備份和第一份增量備份'],
      answer: [0, 2, 3],
      explain: '這組備份要三份都通過才能用。先停用有疑義的組合，找副本逐份核對。工作成功只表示當時作業完成。改用現在的雜湊覆蓋原值，會失去比對依據。',
      source: SRC.r3, where: 'RC.RP-03 R1 還原前檢查備份完整性',
    },
    {
      id: 'M6', type: 'multi', k: ['K7'],
      text: '渡輪公司的驗票、船班資料庫、員工入口和報表都停擺。驗票最急，啟動時要連上船班資料庫和員工入口。這兩套可各自啟動。報表只讀船班資料庫。只有一組人，每套復原都要 10 分鐘，一次只能做一套。只考慮從第一套開始到驗票恢復為止的工作順序。要讓驗票最快恢復，哪些說法正確？（複選）',
      options: ['船班資料庫支援兩套服務，必須排第一', '員工入口可以排第一', '驗票最快在第 30 分鐘恢復', '第一個恢復船班資料庫，第二個做報表，也能讓驗票最快恢復'],
      answer: [1, 2],
      explain: '驗票要等資料庫和員工入口。前兩套順序可交換，加上驗票共 30 分鐘。資料庫雖然還支援報表，但報表不影響驗票。若第二個做報表，員工入口和驗票就得排到第三、第四，驗票要到第 40 分鐘才恢復。',
      source: SRC.s34, where: '§3.2.2 資源需求、§3.2.3 復原優先順序',
    },
    {
      id: 'M7', type: 'multi', k: ['K2'],
      text: '印刷廠已隔離受害主機，沒有持續擴散的跡象。重灌會清掉唯一的本機登入日誌，集中平台只留告警摘要。工程師有時間取證，並要查明最初的登入途徑。重灌前哪些做法合適？（複選）',
      options: ['保留原始登入日誌，記下來源主機和匯出時間', '比對登入日誌與閘道紀錄，追查最早的異常連線', '只留第一則告警截圖，把告警時間當作入侵時間', '記錄取證操作，限制證據檔案的存取權限'],
      answer: [0, 1, 3],
      explain: '重灌前先保住唯一的登入紀錄，留下來源和操作紀錄，再交叉比對登入途徑。告警可能晚於入侵。只留截圖會漏掉告警前的活動，也無法回查完整欄位。',
      source: SRC.r3, where: 'RS.AN-03 根因分析、RS.AN-06 調查紀錄、RS.AN-07 證據保存',
    },
    {
      id: 'V1', type: 'figure', k: ['K7'],
      text: '下圖是售票系統的相依關係，箭頭指向「它需要的系統」。三套系統都停擺，售票網站最急。應該依什麼順序恢復？',
      figure: svg(80, '售票網站需要會員驗證，會員驗證需要資料庫', box(10, 18, 130, '售票網站') + line(140, 40, 192, 40) + box(195, 18, 130, '會員驗證') + line(325, 40, 377, 40) + box(380, 18, 130, '資料庫')),
      options: ['售票網站、會員驗證、資料庫', '資料庫、會員驗證、售票網站', '會員驗證、資料庫、售票網站', '售票網站、資料庫、會員驗證'],
      answer: [1],
      explain: '售票網站最急，但要先有會員驗證，會員驗證又需要資料庫，所以從最底層的相依系統開始。',
      source: SRC.cisa, where: '應變檢查表：依關鍵資產及其依賴的系統排定復原順序',
    },
    {
      id: 'V2', type: 'figure', k: ['K3'],
      text: '某鐵路公司是資通安全管理法納管的關鍵基礎設施提供者。08:10 只有一筆原因不明的連線異常，服務正常；08:40 才發現訂票系統遭加密停擺。依下圖時間軸，最遲應在什麼時候完成通報？',
      figure: svg(104, '08:10 連線異常，08:40 發現系統遭加密，09:30 查明原因，11:00 恢復服務', '<path d="M20 60H500" stroke="#14303B" stroke-width="2"/>' + tick(60, '08:10', '連線異常') + tick(190, '08:40', '系統遭加密') + tick(330, '09:30', '查明原因') + tick(460, '11:00', '恢復服務')),
      options: ['09:10', '09:40', '10:30', '12:00'],
      answer: [1],
      explain: '期限從「知悉資通安全事件」起算 1 小時。08:10 還看不出系統、服務或資料受影響；08:40 發現系統遭加密停擺，所以是 09:40。不必等查明原因或修復。',
      source: SRC.law, where: '第 11 條',
    },
    {
      id: 'V3', type: 'figure', k: ['K3'],
      text: '下圖三個組織的業務系統都遭勒索軟體加密而停擺。依《資通安全事件通報應變及演練辦法》，哪些組織負有知悉後 1 小時內通報的義務？',
      figure: svg(118, '甲是中央部會；乙是經指定的電力關鍵基礎設施提供者；丙是未受資安法納管的連鎖餐廳', box(10, 14, 150, '甲：中央部會') + box(185, 14, 150, '乙：電力公司') + box(360, 14, 150, '丙：連鎖餐廳') + '<text x="85" y="86" text-anchor="middle">公務機關</text><text x="260" y="86" text-anchor="middle">經指定的關鍵</text><text x="260" y="110" text-anchor="middle">基礎設施提供者</text><text x="435" y="86" text-anchor="middle">未受資安法納管</text>'),
      options: ['只有甲', '只有乙', '甲和乙', '甲、乙和丙'],
      answer: [2],
      explain: '甲是公務機關，適用第 6 條；乙是特定非公務機關，適用第 11 條。丙不受這個辦法規範，但仍可能有個資法或契約上的通知義務。',
      source: SRC.law, where: '第 6 條、第 11 條',
    },
  ];
  const QUIZ_TYPES = [
    { id: 'evidence', name: '證據判讀' },
    { id: 'reverse', name: '反向題' },
    { id: 'multi', name: '複選題' },
    { id: 'figure', name: '看圖題' },
  ];

  const GLOSSARY = [
    ['RPO', '最多能接受遺失多久的資料。'],
    ['RTO', '目標在多久內恢復。'],
    ['MTD', '業務能忍受的最長中斷。'],
  ];
  const GLOSSARY_NOTE = 'RTO 和 MTD 是這個遊戲的情境值，和法規的處理時限無關。';
  const SOURCE_NOTE = 'SP 800-61 Rev. 2 已在 2025/04/03 由 Rev. 3 取代，但 115 年第一次中級考題仍指名 Rev. 2，所以這裡保留它的說法。';
  const NEXT = '下一局的入侵時間、備份狀況和系統相依關係都可能不同。';

  const api = {
    SRC, KNOWLEDGE, SYSTEMS, BLOCKED, OUTCOMES, ENDED, SPREAD, TIME_WHY, QUIZ, QUIZ_TYPES,
    GLOSSARY, GLOSSARY_NOTE, SOURCE_NOTE, NEXT, actionName, narrate, consequence, decisions,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else (window.Levels = window.Levels || {})[1] = api;
})();
