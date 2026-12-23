'use strict';

const A=require('../src/game.js');
const G=require('../src/progression.js');
const C=require('../src/combat.js');
const {choose}=require('./simulate.js');

// 只使用正常行动、技能点和商店余额。路线代理知道完整地图及目标坐标。
const builds={
  剑术:{skills:['edge','sweep','finish','guard','ignite'],gear:['twins','mail','fang']},
  守护:{skills:['guard','bash','thorns','edge','finish'],gear:['sword','plate','amber']},
  秘火:{skills:['ignite','bolt','edge','sweep','spread'],gear:['staff','robe','watch']}
};
function play(seed,style,shopping=true){
  const g=A.start(seed), build=builds[style],trace=[];
  let encounter=null;
  function change(op,id) {
    if(G[op](g,id)) trace.push({op,id});
  }
  while(['playing','camp'].includes(g.status)&&g.turn<500){
    if(!encounter && g.enemies.some(e=>e.type==='lord'&&g.visible.has(e.p))) encounter=g.hero.level;
    if(G.mutable(g)) {
      for (const id of build.skills) if(!g.skills.has(id) && G.points(g)) change('learn',id);
      if(g.status==='camp' && shopping) {
        for (const id of build.gear) change('buy',id);
        for (const id of g.stock.keys()) {
          const item=G.items.get(id);
          if(item.slot!==null&&!g.equip[item.slot]&&![...g.bag].some(b=>G.items.get(b).slot===item.slot))change('buy',id);
        }
        if(g.hero.hp<=g.hero.max-10)change('buy','heal');
        if(g.hero.potions<3)change('buy','potion');
      }
      for(let slot=0;slot<3;slot++){
        const best=build.gear[slot];
        const id=g.bag.has(best)?best:[...g.bag].find(b=>G.items.get(b).slot===slot);
        if(id&&g.equip[slot]!==id)change('wear',id);
      }
    }
    let action=choose(g,2);
    if(action!=='drink' && g.status==='playing'){
      for(const skill of G.active(g)){
        const target=C.aim(g,skill)?.options[0];
        if(target) { action={skill,dir:target.dir};break; }
      }
    }
    trace.push({action,slot:typeof action==='object'?G.active(g).indexOf(action.skill)+1:undefined});
    if(!A.act(g,action)) throw Error('无效行动 '+JSON.stringify(action));
  }
  return {g,trace,encounter};
}
if(require.main===module){
  for(const style of Object.keys(builds)) for(const shop of [false,true]){
    const totals={won:0,lost:0,timeout:0,deathByFloor:[0,0,0],spent:0,potions:0,turns:0};
    const levels=[];
    for(let i=0;i<100;i++){
      const {g,encounter}=play(i,style,shop);
      if(encounter)levels.push(encounter);
      if(g.status==='won')totals.won++;
      else if(g.status==='lost'){totals.lost++;totals.deathByFloor[g.floor-1]++;}
      else totals.timeout++;
      totals.spent+=g.spent;totals.potions+=g.hero.potions;totals.turns+=g.turn;
    }
    console.log(style,shop?'购物':'不消费',JSON.stringify(totals),'遇首领局数',levels.length,'平均等级',
      (levels.reduce((a,b)=>a+b,0)/levels.length).toFixed(2));
  }
}
module.exports={play};
