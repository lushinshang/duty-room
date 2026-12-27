(function () {
  'use strict';
  // 只讀工單、部署對照、公告與驗證結果。不能假設三箱的種類分布。
  function player({ myth, script } = {}) {
    return o => {
      const ch = o.choices;
      switch (o.phase) {
        case 'contract': return myth === 'K8' ? 'basic' : 'terms';
        case 'setup':
          if (!ch.cloud) return myth === 'K5' ? 'delegate' : 'fix:' + o.door;
          if (!ch.build) return myth === 'K6' ? 'shared' : 'clean';
          return myth === 'K7' ? 'open' : 'allow:' + o.peer;
        case 'search': return myth === 'K1' ? 'walk' : 'map';
        case 'stop': return 'stop:' + o.located;
        case 'recover': return myth === 'K4' ? 'remove' : 'renew';
        case 'lot': {
          const r = o.report;
          if (!r) return 'verify';
          if (script) return script[o.lot];
          if (myth === 'K3' && r.signed && r.bulletin === 'urgent') return 'fast';
          if (!r.signed || r.builder !== 'A2' || r.sample !== 'quiet') return 'pin';
          if (r.bulletin === 'urgent' && myth !== 'K2') return 'fast';
          return 'watch';
        }
      }
    };
  }
  function bulletinOnly() {
    const other = player();
    return o => o.phase === 'lot' && o.report
      ? (o.report.bulletin === 'urgent' ? 'fast' : 'watch') : other(o);
  }
  function learns(myth) {
    const right = player(), wrong = player({ myth });
    let used = false;
    return o => {
      const a = right(o);
      if (used || a === wrong(o)) return a;
      used = true;
      return wrong(o);
    };
  }
  // 固定腳本連工單也不看。口訣版有查驗、釘選、觀察與快線，批次順序固定。
  function fixed(mode) {
    const hard = mode === '防護全開';
    const prefix = ['terms', hard ? 'overhaul' : 'fix:bucket', 'clean', hard ? 'seal' : 'allow:east',
      'map', hard ? 'both' : 'stop:pay', 'renew'];
    const lane = { 全放行:'fast', 全拒絕:'pin', 全拖延:'watch', 防護全開:'watch' };
    const orders = mode === '背口訣' ? ['fast','pin','watch'] : Array(3).fill(lane[mode]);
    const actions = prefix.concat(orders.flatMap(a => ['verify', a]));
    return o => actions[o.history.length];
  }
  const random = (rand, legal) => o => {
    const list = legal(o);
    return list[Math.floor(rand() * list.length)];
  };
  const api = { player, learns, fixed, random, bulletinOnly };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else window.Strategies = api;
})();
