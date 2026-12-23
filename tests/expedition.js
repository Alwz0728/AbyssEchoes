'use strict';

// 测试代理知道完整地形。只通过正常移动、整备和商店接口改变游戏。
const A=require('../src/game'),D=require('../src/dungeon'),F=require('../src/depths');
const X=require('../src/awakening'),G=require('../src/progression'),S=require('../src/saves');
function command(g){
  const h=g.hero;
  if(g.pending){
    if(g.pending==='trophy')return {choice:h.potions<=1?'supply':h.hp<h.max/2?'heartseal':'blade'};
    if(g.pending==='relic')return {choice:['blood','phoenix','hourglass','crown','ice','rage','dice','greed'].find(id=>X.offer(g).includes(id))};
    return {choice:'leave'};
  }
  if(G.mutable(g)){
    if(G.points(g)){
      const id=['guard','edge','thorns','ignite','finish'].find(id=>!g.skills.has(id));
      if(id)return {op:'learn',id};
    }
    if(g.status==='camp'){
      for(const id of ['plate','mail','twins','sword','fang','amber']){
        if(!g.equip[G.items.get(id).slot]&&!G.unavailable(g,id))return {op:'buy',id};
      }
      if(h.max-h.hp>=10&&!G.unavailable(g,'heal'))return {op:'buy',id:'heal'};
      if(h.potions<4&&!G.unavailable(g,'potion'))return {op:'buy',id:'potion'};
    }
    for(const id of ['plate','mail','twins','sword','fang','amber']){
      if(g.bag.has(id)&&!g.equip[G.items.get(id).slot])return {op:'wear',id};
    }
  }
  if(g.status==='camp')return {action:'depart'};
  const danger=F.danger(g);
  if(danger.includes(h.p)){
    const safe=[1,-1,D.W,-D.W].filter(d=>g.map[h.p+d]&&!danger.includes(h.p+d)&&!g.enemies.some(e=>e.p===h.p+d));
    safe.sort((a,b)=>g.terrain[h.p+a]-g.terrain[h.p+b]);
    if(safe.length)return {action:safe[0]};
  }
  if(h.hp<=Math.max(18,h.max*.48)&&h.potions&&h.hp<h.max)return {action:'drink'};
  let target=g.unlocked?g.exit:F.boss(g).p;
  if(!g.opened)target=[...g.items].find(([p,k])=>k==='chest'&&g.home.tiles.includes(p))?.[0]??target;
  const adjacent=g.enemies.find(e=>D.distance(e.p,h.p)===1);
  if(adjacent)target=adjacent.p;
  else{
    // 根据已发现药剂的实际路径代价选目标。绕墙时曼哈顿距离可能反而增大。
    if(h.potions<4){
      let best=8;
      for(const [p,k] of g.items){
        if(k!=='potion'||!g.seen.has(p)||D.distance(p,h.p)>=best)continue;
        const {cost}=D.search(g.map,h.p,p,'A*',new Set(),false,g.terrain);
        if(cost<best){target=p;best=cost;}
      }
    }
  }
  const route=D.search(g.map,h.p,target,'A*',new Set(),false,g.terrain);
  return {action:route.path[1]-h.p};
}
function apply(g,t){
  return t.choice?A.decide(g,t.choice):t.op?G[t.op](g,t.id):A.act(g,t.action);
}
function play(seed,role,check=false){
  let g=A.campaign(seed,role);
  const trace=[];
  while(['playing','camp'].includes(g.status)&&trace.length<900){
    const t=command(g);
    if(!apply(g,t))throw Error('非法操作 '+JSON.stringify(t)+' / '+g.turn);
    trace.push(t);
    if(check)g=S.decode(S.pack(g)).g;
  }
  return {g,trace};
}
if(require.main===module){
  for(const role of Object.keys(X.roles)){
    const totals={won:0,lost:0,timeout:0};
    for(let seed=0;seed<100;seed++){
      const {g}=play(seed,role);
      if(seed===1)console.log(role,seed,g.status,g.floor,g.turn,g.hero.hp,g.kills);
      totals[['won','lost'].includes(g.status)?g.status:'timeout']++;
    }
    console.log(role,totals);
  }
}
module.exports={play,command,apply};
