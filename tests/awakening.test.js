'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const A=require('../src/game');
const X=require('../src/awakening');
const S=require('../src/saves');
const G=require('../src/progression');
const C=require('../src/combat');
const {choose}=require('./simulate');
const reload=g=>S.decode(S.pack(g)).g;
function arena(role='knight',type='skull'){
  const g=A.start(1,role),b=A.beasts[type];
  g.enemies=[{...b,type,max:b.hp,p:g.hero.p+1,alert:true}];
  return g;
}
function move(g,...directions){
  for(const d of directions)assert(A.act(g,d));
}

test('四职业从第一层直至通关，每次行动和选择后读档继续',()=>{
  for(const role of Object.keys(X.roles)){
    let g=A.start(1,role);
    let steps=0;
    while(['playing','camp'].includes(g.status)&&steps++<550){
      if(g.pending)assert(A.decide(g,g.pending==='relic'?X.offer(g)[0]:'leave'));
      else assert(A.act(g,choose(g,2)));
      g=reload(g);
      assert.equal(g.role,role);
    }
    assert.equal(g.status,'won');
    assert.equal(g.relics.length,3);
  }
});

test('同种子地形和原有掉落不变，事件位于出生房间空格',()=>{
  const types=new Set();
  for(let seed=0;seed<200;seed++){
    const g=A.start(seed,'rogue'),classic=A.start(seed);
    const events=[...g.items].filter(([,v])=>v==='event');
    assert.equal(events.length,1);
    const p=events[0][0];
    assert(g.home.tiles.includes(p)&&g.visible.has(p)&&p!==g.start);
    assert(!g.enemies.some(e=>e.p===p));
    assert.deepEqual(g.map,classic.map);
    assert.deepEqual([...g.items].slice(0,-1),[...classic.items]);
    types.add(X.eventId(g));
  }
  assert.equal(types.size,4);
});

test('首箱三选一不可绕过、刷卡或重复领取，二次开箱正常掉落',()=>{
  const g=A.start(1,'ranger');
  move(g,-1,-1,-1,-42);
  assert.equal(g.pending,'relic');
  const ids=X.offer(g);
  assert.equal(new Set(ids).size,3);
  assert.deepEqual(X.offer(reload(g)),ids);
  assert(!A.act(g,'wait'));assert(!G.learn(g,'edge'));assert(!A.decide(g,'leave'));
  assert(A.decide(g,ids[0]));assert(!A.decide(g,ids[1]));
  assert(!X.offer(g).includes(ids[0]));
  g.items.set(g.hero.p+1,'chest');move(g,1);
  assert.equal(g.pending,null);assert.equal(g.opened,2);
});

test('骑士累积减伤，刺客双刀连击，法师冷却和伤害',()=>{
  const k=arena();move(k,'wait','wait');
  assert.equal(k.hero.hp,33);assert.equal(reload(k).ward,20);
  const r=arena('rogue','warden');r.equip[0]='twins';r.bag.add('twins');
  move(r,1);
  const g=reload(r);
  assert.equal(C.basic(g,g.enemies[0]).get(g.enemies[0]),15);
  move(g,'wait');assert.equal(C.basic(g,g.enemies[0]).get(g.enemies[0]),8);
  const m=arena('mage');m.skills=new Set(['ignite','bolt']);
  assert.equal(G.cooldown(m,'bolt'),2);assert.equal(G.cooldown(m,'bash'),4);
  m.equip[2]='watch';assert.equal(G.cooldown(m,'bolt'),2);
  assert.equal(G.stats(m).magic,7);assert.equal(G.stats(m).basic,5);
});

test('游侠射击只命中三格内的首个敌人，受墙体阻挡，不触发法袍或冷却',()=>{
  const g=arena('ranger'),e=g.enemies[0];
  const shot={skill:'shot',dir:1};
  e.p=g.start+4;assert(!A.act(g,shot));
  e.p--;g.map[g.start+1]=0;assert(!A.act(g,shot));g.map[g.start+1]=1;
  g.enemies.push({...e,p:g.start+1});g.equip[1]='robe';
  move(g,shot);assert.equal(e.hp,14);assert.equal(g.enemies[1].hp,8);
  assert.equal(g.hero.hp,28);assert.equal(g.ready.size,0);
  assert(!A.act(arena('mage'),shot));
});

test('事件不能透支生命与金币，付费后刷新不重复扣费，挑战可获得高级装备',()=>{
  const g=A.start(1,'ranger');move(g,42,42,42,-1);
  assert.equal(g.pending,'shrine');g.hero.hp=15;
  assert(!A.decide(g,'blood'));assert(!A.decide(g,'wish'));
  const f=reload(g);
  g.gold=30;assert(A.decide(g,'wish'));assert.equal(g.spent,30);
  const back=reload(g);assert.equal(back.pending,'relic');assert.equal(back.gold,0);
  assert(!A.decide(back,'wish'));assert(A.decide(back,X.offer(back)[0]));
  f.hero.hp=32;f.hero.power=30;
  assert(A.decide(f,'fight'));assert(!A.decide(f,'fight'));
  const w=reload(f),e=w.enemies.find(e=>e.type==='warden');
  move(w,e.p-w.hero.p);
  assert([...w.bag].some(id=>G.items.get(id).price===24));
});

test('许愿井、守灯人、宝匣和献祭分支实际结算',()=>{
  const g=A.start(1,'mage');
  g.pending='well';g.gold=12;
  assert(!A.decide(g,'heal'));assert(A.decide(g,'bless'));assert.equal(g.hero.max,32);
  g.pending='pilgrim';assert(A.decide(g,'aid'));assert.equal(g.hero.potions,2);assert(g.seen.has(g.key));
  g.pending='curse';assert(A.decide(g,'open'));assert.equal(g.gold,43);assert.equal(g.hero.hp,23);
  g.pending='shrine';assert(A.decide(g,'blood'));assert.equal(g.hero.hp,8);assert.equal(g.hero.power,7);
});

test('凤凰羽毛只触发一次，沙漏计数跨读档，低血量触发狂战士',()=>{
  let g=arena('ranger');g.hero.hp=1;g.relics=['phoenix','hourglass'];
  g.clock=4;g=reload(g);move(g,'wait');assert.equal(g.hero.hp,1);
  move(g,'wait');assert.equal(g.hero.hp,16);g=reload(g);
  g.hero.hp=1;assert(g.reborn);move(g,'wait');assert.equal(g.status,'lost');
  g=arena('mage');g.relics=['rage'];g.hero.hp=8;assert.equal(G.stats(g).power,7);
  g.hero.hp=9;assert.equal(G.stats(g).power,5);
});

test('击杀回血、金币余数、反弹和冰冻生效',()=>{
  const g=arena('rogue','slime');g.relics=['blood','greed'];g.hero.hp=10;
  g.enemies[0].hp=1;move(g,1);assert.equal(g.hero.hp,13);assert.equal(g.change,9);
  assert.equal(X.bonus(reload(g),15),5);
  const r=arena('ranger');r.relics=['crown','ice'];
  while(X.random({...r,turn:r.turn+1},r.enemies[0].p)(1,100)>35)r.turn++;
  move(r,'wait');assert.equal(r.enemies[0].hp,12);
  const ice=reload(r);assert(ice.enemies[0].frozen);move(ice,'wait');assert.equal(ice.hero.hp,28);
});

test('幸运骰子在可复现的开箱条件下额外掉落未持有装备',()=>{
  const g=A.start(1,'knight');g.relics=['dice'];g.opened=1;
  g.items.set(g.start-1,'chest');
  while(X.random(g,g.start-1)(1,100)>40)g.turn++;
  move(g,-1);assert.equal(g.bag.size,2);
});

test('旧格式使用经典模式，新格式拒绝异常天赋、遗物和事件',()=>{
  const old=JSON.parse(S.pack(A.start(1)));
  old.version=1;
  assert.equal(S.decode(JSON.stringify(old)).g.role,'classic');
  const g=A.start(1,'mage');
  for(const bad of [{role:'missing'},{relics:['ice','ice']},{relics:['unknown']},{pending:'well'},{clock:5},{reborn:true}]){
    assert.throws(()=>S.decode(JSON.stringify({...JSON.parse(S.pack(g)),...bad})));
  }
});
