// 《勒索之夜》文字內容：知識、事件敘述、檢討、題庫。題目皆為自編。
(function (root) {
  'use strict';

  const SRC = {
    cisa: { name: 'CISA #StopRansomware Guide', url: 'https://www.cisa.gov/stopransomware/ransomware-guide' },
    r2: { name: 'NIST SP 800-61 Rev. 2', url: 'https://nvlpubs.nist.gov/nistpubs/SpecialPublications/NIST.SP.800-61r2.pdf' },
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
      why: '斷網能止住擴散，又保住記憶體裡的證據。關機也能止血，但記憶體內容會消失，所以留給無法斷網的時候。',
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
    return {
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

  // —— 關末題 ——
  const box = (x, y, w, text, fill) => '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="44" rx="4" fill="' + (fill || '#fff') + '" stroke="#14303B" stroke-width="2"/><text x="' + (x + w / 2) + '" y="' + (y + 28) + '" text-anchor="middle">' + text + '</text>';
  const svg = (h, label, body) => '<svg viewBox="0 0 520 ' + h + '" role="img" aria-label="' + label + '"><defs><marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z" fill="#14303B"/></marker></defs>' + body + '</svg>';
  const line = (x1, y1, x2, y2) => '<path d="M' + x1 + ' ' + y1 + 'L' + x2 + ' ' + y2 + '" stroke="#14303B" stroke-width="2" marker-end="url(#arrow)"/>';
  const tick = (x, top, bottom) => '<path d="M' + x + ' 52V68" stroke="#14303B" stroke-width="2"/><text x="' + x + '" y="40" text-anchor="middle">' + top + '</text><text x="' + x + '" y="90" text-anchor="middle">' + bottom + '</text>';

  // answer：正解的選項索引
  const QUIZ = [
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
    { id: 'reverse', name: '反向題' },
    { id: 'multi', name: '複選題' },
    { id: 'figure', name: '看圖題' },
  ];

  // 每種題型抽 1 題，避開上一局出現過的
  function pickQuiz(rand, lastIds) {
    return QUIZ_TYPES.map((t) => {
      const pool = QUIZ.filter((q) => q.type === t.id && !lastIds.includes(q.id));
      return pool[Math.floor(rand() * pool.length)];
    });
  }
  // 少選或多選都不算對
  function grade(q, chosen) {
    return chosen.length === q.answer.length && q.answer.every((i) => chosen.includes(i));
  }

  const api = { SRC, KNOWLEDGE, SYSTEMS, BLOCKED, OUTCOMES, ENDED, SPREAD, TIME_WHY, QUIZ, QUIZ_TYPES, actionName, narrate, consequence, pickQuiz, grade };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Content = api;
})(typeof window !== 'undefined' ? window : globalThis);
