'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const A=require('../src/game');
const G=require('../src/progression');
const C=require('../src/combat');
const D=require('../src/dungeon');
const {play}=require('./builds');

function arena(skills=[],items=[]) {
  const g=A.start(1);
  g.enemies=[];
  g.hero.level=5;
  g.items=new Map();
  for(const id of skills) assert(G.learn(g,id));
  for(const id of items) {g.bag.add(id);assert(G.wear(g,id));}
  return g;
}
function monster(g,offset,changes={}) {
  const e={type:'slime',p:g.hero.p+offset,name:'靶子',hp:30,max:30,power:3,xp:4,range:6,...changes};
  g.enemies.push(e);
  return e;
}
function enter(g){
  g.unlocked=true;
  g.hero.p=g.exit-1;
  assert(A.act(g,1));
  assert.equal(g.status,'camp');
}

test('各层首箱、同种子掉落、重复物品按卖价补偿且不计分',()=>{
  for(let floor=1;floor<=3;floor++){
    const a=arena(),b=arena();
    a.floor=b.floor=floor;
    const loot=G.chest(a).item;
    assert.equal(loot.slot,floor-1);
    b.bag.add(loot.id);
    assert.equal(G.chest(b).extra,loot.sell);
    assert.equal(b.gold,15+loot.sell);
    assert.equal(A.score(a),A.score(b));
    assert.equal(b.bag.size,1);
  }
});

test('换装只替换同槽，反复操作不叠加，警戒时禁止换装和升级',()=>{
  const g=arena(['guard'],['sword','plate']);
  const first=G.stats(g);
  assert.equal(first.power,5);assert.equal(first.basic,7);assert.equal(first.armor,4);
  g.bag.add('mail');
  for(let i=0;i<10;i++){
    assert(G.wear(g,'mail'));assert.equal(G.stats(g).armor,3);
    assert(G.wear(g,'plate'));assert.deepEqual(G.stats(g),first);
  }
  assert(!G.wear(g,'staff'));
  monster(g,1,{alert:true});
  assert(!G.wear(g,'plate'));assert(!G.learn(g,'edge'));
  assert.deepEqual(G.stats(g),first);
});

test('技能树约束、两个主动槽按学习顺序、五点上限',()=>{
  const g=A.start(2);
  assert(!G.learn(g,'bolt'));assert(!G.learn(g,'unknown'));
  assert(G.learn(g,'ignite'));assert(!G.learn(g,'ignite'));
  assert(!G.learn(g,'bolt'));
  g.hero.level=7;
  for(const id of ['bolt','guard','bash','edge'])assert(G.learn(g,id));
  assert(!G.learn(g,'sweep'));
  assert.deepEqual(G.active(g),['bolt','bash']);
});

test('商人库存锁定，不能透支、重复买、卖出已穿装备、靠交易加分',()=>{
  const g=arena();
  enter(g);
  assert(!g.stock.has('reset'));
  const i=G.gear.find(i=>i.price===12&&g.stock.has(i.id));
  assert(i);
  const score=A.score(g),turn=g.turn;
  g.gold=11;assert(!G.buy(g,i.id));assert.equal(g.stock.get(i.id),1);
  g.gold=50;assert(G.buy(g,i.id));assert(!G.buy(g,i.id));assert.equal(g.gold,38);
  G.wear(g,i.id);assert(!G.sell(g,i.id));
  G.wear(g,i.id);assert(G.sell(g,i.id));assert(!G.sell(g,i.id));assert.equal(g.gold,42);
  assert(!G.buy(g,i.id));assert(!G.buy(g,'heal'));
  assert(G.buy(g,'potion'));assert(G.buy(g,'potion'));assert(!G.buy(g,'potion'));
  assert.equal(g.hero.potions,5);assert.equal(g.spent,24);
  assert.equal(g.turn,turn);assert.equal(A.score(g),score);
  assert(A.act(g,'depart'));assert(!G.buy(g,'potion'));assert(!A.act(g,'depart'));
});

test('第二营地先恢复再交易，重置只返还实际投入点数，进下一层清空冷却',()=>{
  const g=arena(['edge','sweep']);
  g.hero.level=3;g.floor=2;g.hero.hp=11;g.gold=30;
  g.ready.set('sweep',15);
  enter(g);
  assert.equal(g.hero.hp,21);
  assert(G.gear.filter(i=>i.price===24&&g.stock.has(i.id)).length>=2);
  assert(G.buy(g,'heal'));assert.equal(g.hero.hp,36);assert(!G.buy(g,'heal'));
  assert.equal(G.points(g),1);assert(G.buy(g,'reset'));assert.equal(G.points(g),3);
  assert(G.learn(g,'guard'));assert(!G.buy(g,'reset'));
  assert.equal(g.gold,9);assert.equal(g.spent,21);
  assert(A.act(g,'depart'));assert.equal(g.floor,3);
  assert.equal(g.ready.size,0);assert.equal(g.stock,null);
});

test('双刀、满血和斩决按命中前状态结算，三次普攻击败守卫',()=>{
  const g=arena(['edge','finish','guard','ignite'],['twins','mail','fang']);
  g.hero.power=9;
  monster(g,1,{type:'lord',power:10,hp:42,max:42});
  for(const n of [12,14,17]){
    assert(A.act(g,1));
    assert.equal(g.events[0].text,'−'+n);
  }
  assert(g.unlocked);assert.equal(g.kills,1);
});

test('无效行动不打断双刀，等待和饮药打断，吊坠恢复 24',()=>{
  const g=arena([],['twins','amber']);
  const e=monster(g,1,{hp:80,max:80});
  A.act(g,1);assert(!A.act(g,10));A.act(g,1);
  assert.equal(e.hp,64);
  g.hero.hp=6;A.act(g,'drink');assert.equal(g.hero.hp,28);
  A.act(g,1);assert.equal(e.hp,58);A.act(g,'wait');A.act(g,1);assert.equal(e.hp,52);
});

test('火矢隔墙无效、命中首个敌人、怀表缩短冷却且空放不耗回合',()=>{
  const g=arena(['ignite','bolt'],['staff','watch']);
  const cast={skill:'bolt',dir:1};
  assert(!A.act(g,cast));
  const e=monster(g,2),other=monster(g,3);
  g.map[g.hero.p+1]=0;
  assert(!A.act(g,cast));assert.equal(g.turn,0);
  g.map[g.hero.p+1]=1;
  assert(A.act(g,cast));assert.equal(e.hp,20);assert.equal(other.hp,30);
  assert.equal(G.remaining(g,'bolt'),1);
  assert(!A.act(g,cast));assert.equal(g.turn,1);
  A.act(g,'wait');assert.equal(G.remaining(g,'bolt'),0);assert(A.act(g,cast));
});

test('横扫按同一快照结算，溅射不重复，击杀回血每轮一次',()=>{
  const g=arena(['edge','sweep','ignite','spread'],['fang']);
  g.hero.hp=18;g.hero.xp=9;
  monster(g,1,{hp:11,max:11});monster(g,D.W,{hp:11,max:11});
  const third=monster(g,1+D.W,{hp:3,max:3});
  const aim=C.aim(g,'sweep');
  assert.equal(aim.options[0].damage.get(third),3);
  assert(A.act(g,{skill:'sweep'}));
  assert.deepEqual(g.events.map(e=>e.text),['−11','−11','−3']);
  assert.equal(g.kills,3);assert.equal(g.gold,9);
  assert.equal(g.hero.hp,28);assert.equal(g.hero.level,6);
});

test('法袍的 3 点护盾由本轮全体攻击共享，完全吸收不触发反刺',()=>{
  const g=arena(['guard','thorns','edge','sweep'],['robe']);
  const a=monster(g,1,{power:4}), b=monster(g,-1,{power:4});
  assert(A.act(g,{skill:'sweep'}));
  assert.equal(g.hero.hp,35);
  assert.equal(a.hp,21);assert.equal(b.hp,19);
  A.act(g,'wait');assert.equal(g.hero.hp,31);
});

test('盾击使小怪停一回合，对守卫只有本轮减攻',()=>{
  const g=arena(['guard','bash']);
  const e=monster(g,1,{power:10});
  A.act(g,{skill:'bash',dir:1});assert.equal(g.hero.hp,36);
  A.act(g,'wait');assert.equal(g.hero.hp,28);
  e.type='lord';
  g.ready.clear();
  A.act(g,{skill:'bash',dir:1});assert.equal(g.hero.hp,23);
  A.act(g,'wait');assert.equal(g.hero.hp,15);
});

test('反伤击杀首领解除封印，受到致命伤后不会复活',()=>{
  const g=arena(['guard','thorns'],['fang']);
  monster(g,1,{type:'lord',hp:2});
  A.act(g,'wait');assert(g.unlocked);assert.equal(g.kills,1);
  g.hero.hp=1;monster(g,1,{hp:1});
  A.act(g,'wait');assert.equal(g.status,'lost');assert.equal(g.hero.hp,0);
  assert.equal(g.kills,1);
});

test('三种流派都能从种子 1 通过两次营地，消费、施法并通关',()=>{
  for(const style of ['剑术','守护','秘火']){
    const {g,trace}=play(1,style);
    assert.equal(g.status,'won');assert(g.spent>0);
    assert.equal(trace.filter(t=>t.action==='depart').length,2);
    assert(trace.some(t=>t.slot));assert(g.equip.every(Boolean));
    const fresh=A.start(g.seed);
    assert.equal(fresh.skills.size+fresh.bag.size+fresh.spent+fresh.gold,0);
    assert.equal(G.points(fresh),1);
  }
});
