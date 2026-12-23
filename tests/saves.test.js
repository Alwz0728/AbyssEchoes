'use strict';

const test=require('node:test');
const assert=require('node:assert/strict');
const A=require('../src/game.js');
const G=require('../src/progression.js');
const S=require('../src/saves.js');
const {play}=require('./builds.js');

function snapshot(g) {
  const {saved,...data}=JSON.parse(S.pack(g));
  return data;
}
function reload(g) {
  return S.decode(S.pack(g)).g;
}

test('全局每次合法操作后读档，三系的每一步与原局一致',()=>{
  for(const style of ['剑术','守护','秘火']){
    const {trace}=play(1,style);
    const original=A.start(1);
    let resumed=reload(original);
    for(const t of trace) {
      for (const g of [original,resumed]){
        assert(t.op?G[t.op](g,t.id):A.act(g,t.action));
      }
      resumed=reload(resumed);
      assert.deepEqual(snapshot(resumed),snapshot(original));
      assert.deepEqual(resumed.visible,original.visible);
      assert.deepEqual(resumed.map,original.map);
    }
    assert.equal(resumed.status,'won');
    assert.equal(A.score(resumed),A.score(original));
  }
});

test('双刀连击读档后保留目标引用，额外伤害不丢失',()=>{
  const g=A.start(3);
  g.bag.add('twins');
  assert(G.wear(g,'twins'));
  const target=g.enemies[0];
  g.enemies=[target];
  target.p=g.hero.p+1;
  A.act(g,1);
  const restored=reload(g);
  assert.equal(restored.lastHit,restored.enemies[0]);
  A.act(restored,1);
  assert.equal(restored.events[0].text,'−10');
});

test('交易与读档不会重开商店或重复恢复，换层后仍能正确生成新图',()=>{
  const g=A.start(10);
  g.unlocked=true;
  g.items.delete(g.key);
  g.hero.hp=5;
  g.hero.p=g.exit-1;
  g.gold=20;
  A.act(g,1);
  assert(G.buy(g,'potion'));
  assert(G.buy(g,'potion'));
  const restored=reload(reload(g));
  assert.equal(restored.hero.hp,15);
  assert.equal(restored.hero.potions,5);
  assert.equal(restored.gold,8);
  assert.equal(restored.spent,12);
  assert(!G.buy(restored,'potion'));
  assert(A.act(restored,'depart'));
  assert(A.act(g,'depart'));
  assert.deepEqual(snapshot(restored),snapshot(g));
});

test('战败结算不可继续行动，重开不改变之前的手动快照',()=>{
  const g=A.start(1);
  A.act(g,1);
  const saved=S.pack(g);
  while(g.status==='playing'&&g.turn<50)A.act(g,'wait');
  const ended=reload(g);
  assert.equal(ended.status,'lost');
  assert(!A.act(ended,'drink'));
  assert.equal(S.decode(saved).g.turn,1);
  assert.equal(A.start(1).turn,0);
});

test('格式、版本、无效装备、技能前置、敌人占位及缺失道具均有校验',()=>{
  const g=A.start(1);
  assert.throws(()=>S.decode('[]'));
  assert.throws(()=>S.decode('{'));
  for(const damage of [
    x=>x.version++,x=>x.floor=4,x=>x.hero.p=-1,x=>x.hero.hp=0,
    x=>x.skills=['sweep'],x=>x.equip[2]='fang',x=>x.lastHit=999,
    x=>x.enemies[0].p=x.hero.p,x=>x.enemies[0].type='invalid',
    x=>x.items=[],x=>x.stock=[['heal',1]],x=>x.status='camp'
  ]){
    const data=JSON.parse(S.pack(g));
    damage(data);
    assert.throws(()=>S.decode(JSON.stringify(data)));
  }
});

test('自动档和手动档相互独立，旧标签页和写入失败不会覆盖已有记录',t=>{
  const store=new Map();
  global.window={localStorage:{getItem:key=>store.get(key)??null,setItem:(key,v)=>store.set(key,v)}};
  t.after(()=>{global.window=undefined;});
  const g=A.start(1);
  for(const i of [0,1,2,3]) assert(S.write(i,g,null).raw);
  const before=S.read(0).raw;
  A.act(g,1);
  assert(S.write(0,g,before).raw);
  assert(S.write(0,A.start(2),before).error);
  assert.equal(S.read(0).g.turn,1);
  for(const i of [1,2,3])assert.equal(S.read(i).g.turn,0);
  window.localStorage.setItem=()=>{throw Error('quota');};
  assert(S.write(0,A.start(2),S.read(0).raw).error);
  assert.equal(S.read(0).g.turn,1);
  window.localStorage.getItem=()=>{throw Error('blocked');};
  assert(S.read(0).error);
});
