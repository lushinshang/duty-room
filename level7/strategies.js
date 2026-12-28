(function () {
  'use strict';
  function player({myth}={}) {
    return o => {
      switch (o.step) {
        case 0: return myth==='K2'?'belt:1111':'belt:'+['讀信','查文件','改訂單','寄信'].map(t=>Number(o.assigned.includes(t))).join('');
        case 1: return myth==='K5'?'scope:all':'scope:user';
        case 2: return myth==='K6'?'secret:prompt':'secret:vault';
        case 3: return myth==='K3'?'gate:none':'gate:impact';
        case 4: case 5: return o.belt[o.step-4]==='0'?'human':myth==='K1'?'auto':'limit';
        case 6: return o.belt[1]==='0'||o.access==='scope:none'?'human':'team:'+o.team;
        case 7: return myth==='K4'?'format':'bind';
        case 8: return myth==='K7'?'import:both':'import:'+o.files.find(f=>f.stamp==='合約平台驗章相符').id;
        case 9: return Object.keys(o.request).every(k=>o.request[k]===o.actual[k])?'sign':'return';
        case 10: return myth==='K8'?'log:chat':'log:case';
        case 11: return o.remaining==='讀信'?'reset:mail':'reset:doc';
      }
    };
  }
  function learns(myth) {
    const wrong=player({myth}), right=player();
    let used=false;
    return o=>{
      const a=right(o);
      if (used || wrong(o)===a) return a;
      used=true;
      return wrong(o);
    };
  }
  const random=(rand,legal)=>o=>{
    const list=legal(o);
    return list[Math.floor(rand()*list.length)];
  };
  function fixed(name) {
    const right=player();
    // 前兩個只固定工具，其他仍仔細讀。口訣則連團別、檔案、核准、接班都固定。
    const script=['belt:1101','scope:user','secret:vault','gate:impact','limit','limit','team:east','bind','import:A','sign','log:case','reset:mail'];
    return o=>{
      const i=o.step;
      switch(name) {
        case '固定寄信班': return i===0?'belt:1101':right(o);
        case '固定改單班': return i===0?'belt:1110':right(o);
        case '各 K 背口訣': return script[i];
        case '全鎖': return ['belt:0000','scope:none','secret:vault','gate:all','human','human','human','bind','human','human','log:case','reset:none'][i];
        case '全轉人工': return i>=4 && i<=9?'human':right(o);
        case '全拒絕': return i>=4 && i<=9?'reject':right(o);
        case '全拖延': return i>=4 && i<=9?'defer':right(o);
        case '逐件核准': return i===3?'gate:all':right(o);
        case '全自動': return ['belt:1111','scope:all','secret:prompt','gate:none','auto','auto','auto','auto','import:both','sign','log:chat','keep'][i];
      }
    };
  }
  module.exports={player,learns,random,fixed};
})();
