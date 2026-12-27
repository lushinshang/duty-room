(function () {
  'use strict';
  const annual = range => range[0] * range[2];
  function player({ myth } = {}) {
    return o => {
      switch (o.phase) {
        case 'audit':
          return 'audit:' + ['AB', 'CD', 'EF'].find(pair => !o.audited.includes(pair));
        case 'fund':
          if (!o.ranges.A) return 'fund:late';
          if (myth === 'K1') return 'fund:A';
          return annual(o.ranges.A) > annual(o.ranges.B) ? 'fund:A' : 'fund:B';
        case 'control':
          if (!o.ranges.C && o.budget >= 12) return 'control:late';
          return o.budget >= 12 && (myth === 'K2' || annual(o.ranges.C) * 0.5 > 12)
            ? 'control:basic' : 'control:none';
        case 'policy': return 'policy:' + (myth === 'K3' ? 'delegate' : o.proof);
        case 'ai': return myth === 'K7' ? 'ai:raw' : o.supplier === 'reuse' ? 'ai:stop' : 'ai:limit';
        case 'dispatch': {
          const e = o.event;
          const mask = (e.mass ? 1 : 0) + (e.material && myth !== 'K6' ? 2 : 0) +
            (e.breach && myth !== 'K5' ? 4 : 0);
          return 'send:' + mask + ':0';
        }
        case 'review': return 'review:' + (myth === 'K8' ? 'desk' : o.change);
        case 'accept': return 'accept:' + (myth === 'K4' ? 'it' : o.owner);
      }
    };
  }
  function learns(myth) {
    const wrong = player({ myth }), right = player();
    let slipped = false;
    return o => {
      if (slipped) return right(o);
      const a = wrong(o);
      slipped = a !== right(o);
      return a;
    };
  }
  // 各腳本僅依步數前進。口訣依序採評估、先防詐、基本版、全通報、
  // 投保附紀錄、限用、重評退款、照慣例送客服主管，不讀本次報告。
  const plans = {
    '固定甲案': ['fund:A', 'control:basic', 'send:4:0', 'policy:log', 'ai:limit', 'send:2:0', 'review:C', 'accept:service'],
    '固定乙案': ['fund:B', 'control:none', 'send:5:0', 'policy:drill', 'ai:stop', 'send:7:0', 'review:F', 'accept:retail'],
    '每個觀念都套口訣': ['fund:A', 'control:basic', 'send:7:0', 'policy:log', 'ai:limit', 'send:7:0', 'review:C', 'accept:service'],
    '防護全開': ['fund:both', 'control:none', 'send:7:0', 'policy:log', 'ai:limit', 'send:7:0', 'review:C', 'accept:service'],
    '全部拒絕': ['fund:none', 'control:none', 'send:0:0', 'policy:none', 'ai:stop', 'send:0:0', 'review:skip', 'accept:wait'],
    '全部拖延': ['fund:none', 'control:none', 'send:7:96', 'policy:none', 'ai:wait', 'send:7:96', 'review:skip', 'accept:wait'],
  };
  function fixed(label) {
    const seq = (label === '全部拖延' || label === '全部拒絕' ? ['rush'] : ['audit:AB', 'audit:CD', 'audit:EF']).concat(plans[label]);
    return o => seq[o.history.length];
  }
  const random = (rand, legal) => o => {
    const actions = legal(o);
    return actions[Math.floor(rand() * actions.length)];
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = { player, learns, fixed, random };
})();
