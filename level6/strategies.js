(function () {
  'use strict';
  const errors = {
    safe: ['K1', 'safe:run'], trace: ['K2', 'trace:scan'], relay: ['K3', 'relay:direct'],
    guard: ['K4', 'guard:log'], vendor: ['K5', 'vendor:direct'], cut: ['K6', 'cut:bus'],
    hold: ['K7', 'hold:none'], file: ['K8', 'file:name'],
  };
  function player({ myth } = {}) {
    return o => {
      const task = o.phase === 'jobs' ? ['relay', 'guard', 'vendor', 'file'].find(k => !o.done.includes(k)) : o.phase;
      if (myth && errors[task]?.[0] === myth) return errors[task][1];
      switch (task) {
        case 'check': return 'check:radio';
        case 'safe': return o.lines[1].status === '護罩開啟' ? 'safe:B' : 'safe:run';
        case 'trace': return 'trace:tap';
        case 'hold': return 'hold:' + o.log.find(x => x.seen !== x.permit).line;
        case 'call': return 'call:now';
        case 'cut': return 'cut:' + (o.sources.length === 1 ? 'station' : o.target);
        case 'crew': return 'crew:' + o.lines.find(l => l.cool === '待接手').line;
        case 'relay': return o.flow === '領取工單' ? 'relay:pull' : 'relay:push';
        case 'guard': return o.measure === '溫度' ? 'guard:heat' : 'guard:mass';
        case 'vendor': return o.service === '原廠遠端' ? 'vendor:jump' : 'vendor:local';
        case 'file': return 'file:' + Object.keys(o.digests).find(k => o.digests[k] === o.reference);
        case 'slot': return o.time > o.window + 3 ? 'slot:defer' : 'slot:' + o.window;
      }
    };
  }
  function learns(myth) {
    const right = player();
    const wrong = player({ myth });
    let tried = false;
    return o => {
      const a = right(o);
      if (tried || a === wrong(o)) return a;
      tried = true;
      return wrong(o);
    };
  }
  const random = (rand, legal) => o => {
    const a = legal(o);
    return a[Math.floor(rand() * a.length)];
  };
  // 全部使用固定動作，連產線、放行服務與窗口都不讀。
  const fixed = {
    口訣套到底: 'check:radio safe:B trace:tap hold:A call:now cut:station crew:A relay:push guard:heat vendor:jump file:blue slot:24',
    固定保住B線: 'check:radio safe:run trace:tap hold:B call:now cut:B crew:B relay:pull guard:mass vendor:local file:gray slot:36',
    固定處理C線: 'check:radio safe:B trace:tap hold:C call:now cut:C crew:C relay:pull guard:heat vendor:jump file:gray slot:24',
    防護全開: 'check:radio safe:all trace:tap hold:all call:now cut:bus crew:all relay:block guard:block vendor:jump file:blue slot:36',
    全部拒絕: 'check:recipe safe:all trace:tap hold:all call:skip cut:bus crew:auto relay:block guard:block vendor:deny file:defer slot:defer',
    全部拖延: 'check:later safe:wait trace:wait hold:none call:wait cut:defer crew:auto relay:block guard:log vendor:deny file:defer slot:defer',
  };
  for (const key in fixed) fixed[key] = fixed[key].split(' ');
  if (typeof module !== 'undefined' && module.exports) module.exports = { player, learns, random, fixed };
})();
