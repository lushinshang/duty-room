// 策略只讀公開值。工單判斷和事件處理各自依證據選擇。
(function () {
  'use strict';
  function player({ myth, fixed } = {}) {
    return o => {
      if (o.phase === 'request') {
        const t = o.request;
        if (t.allowed !== t.role && myth !== 'K2') return 'deny';
        if (t.signed === t.who && myth !== 'K4') return t.slack ? 'return' : 'deny';
        if (t.device.includes('未納管') && myth !== 'K7') return t.slack ? 'return' : 'deny';
        return t.term === '常設' || myth === 'K1' ? 'permanent' : 'timed';
      }
      switch (o.round) {
        case 1: return 'logs';
        case 2: {
          if (fixed) return fixed;
          if (!o.trace) return 'logs';
          return {
            relay: myth === 'K3' ? 'otp' : 'fido',
            secret: myth === 'K6' ? 'fido' : 'rotate',
            left: myth === 'K6' ? 'watch' : 'depart',
            tunnel: myth === 'K6' ? 'watch' : 'vendor',
          }[o.trace.kind];
        }
        case 3: return myth === 'K5' ? 'flat' : o.job === '校時' ? 'clock' : 'inventory';
        case 4: return myth === 'K8' ? 'local' : 'vault';
        case 5: return myth === 'K6' ? 'keep' : o.shift === 'erp' ? 'dropLab' : 'dropERP';
        case 6: return myth === 'K3' ? 'push' : 'passkey';
        case 7: return myth === 'K7' ? 'intranet' : o.site === '廠內' ? 'inside' : 'field';
      }
    };
  }
  function learns(myth) {
    const good = player(), bad = player({ myth });
    let changed = false;
    return o => {
      const a = good(o);
      if (changed || a === bad(o)) return a;
      changed = true;
      return bad(o);
    };
  }
  function shortcut(name) {
    // 固定甲、乙各自完整背下一條可通關的操作序列。
    const first = ['return', 'deny', 'permanent', 'timed', 'permanent', 'deny', 'deny'];
    const second = ['timed', 'return', 'return', 'permanent', 'deny', 'permanent', 'deny'];
    const A = ['logs', 'fido', 'clock', 'vault', 'dropLab', 'passkey', 'inside'];
    const B = ['logs', 'rotate', 'inventory', 'vault', 'dropERP', 'passkey', 'field'];
    const strict = ['logs', 'freeze', 'seal', 'vault', 'dropBoth', 'close', 'offline'];
    const good = player();
    return o => {
      const i = o.round - 1, ticket = o.phase === 'request';
      if (name === '固定甲') return ticket ? first[i] : A[i];
      if (name === '固定乙') return ticket ? second[i] : B[i];
      if (name === '防護全開') return ticket ? good(o) : strict[i];
      if (name === '全部拒絕') return ticket ? 'deny' : good(o);
      if (name === '全部拖延') return ticket ? 'return' : good(o);
      // 只認工單種類，試產一律限時、主管一律拒絕、廠商一律補簽。
      // 每次都查、用通行金鑰、分段、使用獨立金鑰庫、撤舊職、限內勤，不讀紀錄和作業條件。
      if (!ticket) return A[i];
      return { 服務帳號: 'permanent', 主管要求: 'deny', 調職交接: 'deny', 廠商維護: 'return', 外勤叫料: 'return' }[o.request.work] || 'timed';
    };
  }
  const random = (rand, legal) => o => {
    const actions = legal(o);
    return actions[Math.floor(rand() * actions.length)];
  };
  module.exports = { player, learns, shortcut, random };
})();
