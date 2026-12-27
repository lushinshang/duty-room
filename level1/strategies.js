'use strict';
// 模擬玩家。每個策略只收到公開觀察值，回傳下一個動作。

// myth：把其中一個觀念換成迷思。order：依固定順序選備份，不看入侵時間。
function player({ myth, order } = {}) {
  return function (o) {
    const did = (prefix, result) => o.history.some((h) => h.action.startsWith(prefix) && (!result || h.result === result));
    const usable = (b) => o.checks[b] !== false;
    const tainted = (b) => o.history.some((h) => h.result === 'reinfected' && h.action.endsWith(':' + b));

    if (o.recoveredAt !== null) return o.reportedAt === null ? 'report' : 'finish';
    if (!o.contained) return myth === 'K1' || !o.controllable ? 'poweroff' : 'isolate';
    if (o.reportedAt === null && myth !== 'K3') return 'report';
    if (myth === 'K2' && !did('eradicate')) return 'eradicate';
    if (o.intrusion === null) {
      if (o.memory || o.logs) return 'analyze';
      return o.poweredOff || o.memoryLost ? 'logs' : 'memory';
    }

    let backup;
    if (order) backup = order.find(usable) || order[0];
    else if (myth === 'K6') backup = o.backups.find((b) => usable(b) && !tainted(b));
    else backup = o.backups.find((b) => b > o.intrusion && usable(b));

    if (o.checks[backup] === undefined && myth !== 'K5') return 'verify:' + backup;

    const again = did('restore', 'reinfected');
    if (myth === 'K4' ? o.infected && again
      : myth === 'K2' ? o.infected
      : o.infected || !o.entryPatched) return 'eradicate';
    if (backup > o.rpo && !o.approved && myth !== 'K8') return 'approve';

    let first = 1 - o.dependent;
    if (myth === 'K7' && !did('restore', 'dependency')) first = 0;
    const system = o.restored[first] === null ? first : 1 - first;
    return 'restore:' + system + ':' + backup;
  };
}

// 犯錯直到看見後果，之後改回正確做法
function learns(myth) {
  const wrong = player({ myth });
  const right = player();
  return (o) => (o.history.some((h) => ['reinfected', 'damaged', 'dependency'].includes(h.result) && h.action.startsWith('restore')) ? right : wrong)(o);
}

const random = (rand, legal) => (o) => {
  const options = legal(o);
  return options[Math.floor(rand() * options.length)];
};

module.exports = { player, learns, random };
