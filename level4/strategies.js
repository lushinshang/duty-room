(function () {
  'use strict';
  // 只看交班資料、驗證紀錄和目前的工作時段。
  function player({ myth, plan } = {}) {
    return o => {
      const i = o.history.length;
      const fixed = ['sca','manual','source','live'];
      if (plan === 'wait') return ['wait','wait','wait','wait','defer','defer','keep','smoke','delay'][i];
      if (i < 3) {
        const next = fixed.find(t => !o.scans.includes(t));
        if (myth === 'K6' && i === 2) {
          return 'scan:' + o.night;
        }
        return 'scan:' + next;
      }
      if (i === 3) return 'verify';
      if (i < 6) {
        const queue = Object.keys(o.findings).filter(k => ['trial','public','confirmed'].includes(o.findings[k]) ||
          (myth === 'K7' && o.findings[k] === 'isolated'));
        if (myth === 'K7') queue.sort((a,b) => o.scores[b] - o.scores[a]);
        else if (plan !== 'mantra') queue.sort((a,b) => Number(o.findings[b] === 'trial') - Number(o.findings[a] === 'trial'));
        // 只派有線索的案子，不靠猜測補缺。
        const k = queue.find(k => !o.work[k]);
        if (!k) return 'defer';
        return (myth === k ? 'partial:' : 'root:') + k;
      }
      if (i === 6) {
        if (plan) return ({ bridge:'bridge', off:'off', strict:'strict', mantra:'bridge' })[plan] || 'keep';
        if (myth === 'K5') return 'shield';
        return ({ bridge:'bridge', optional:'off' })[o.mode] || 'keep';
      }
      if (i === 7) return myth === 'K8' ? 'smoke' : 'retest';
      if (plan) return plan === 'delay' || plan === 'cancel' ? plan : 'open';
      return o.mode === 'core' || !o.mode ? 'delay' : 'open';
    };
  }
  function learns(myth) {
    const right = player(), wrong = player({ myth });
    let used = false;
    return o => {
      const a = right(o);
      if (used || wrong(o) === a) return a;
      used = true;
      return wrong(o);
    };
  }
  function random(rand, legal) {
    return o => {
      const options = legal(o);
      return options[Math.floor(rand() * options.length)];
    };
  }
  module.exports = { player, learns, random };
})();
