'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const D = require('../src/dungeon.js');
const A = require('../src/game.js');
const {simulate,choose} = require('./simulate.js');

test('种子确定出生点、房间、怪物和物品',()=>{
  assert.deepEqual(A.start(7),A.start(7));
  assert.notDeepEqual(A.start(7).map,A.start(8).map);
});

test('3000 张地图，外墙完整、目标分离、生成树边数正确、地面连通',()=>{
  for(let seed=0;seed<1000;seed++) for(let floor=1;floor<=3;floor++) {
    const {map,rooms,links,start,key,exit}=D.generate(seed,floor);
    assert.equal(new Set([start,key,exit]).size,3);
    assert.equal(links.filter(l=>!l.extra).length,rooms.length-1);
    assert.equal(links.filter(l=>l.extra).length,1);
    // 用独立栈遍历验证连通性，不调用游戏的搜索函数。
    const seen=new Set([start]), stack=[start];
    while (stack.length) {
      const p=stack.pop();
      assert(D.xOf(p)>0 && D.xOf(p)<D.W-1 && D.yOf(p)>0 && D.yOf(p)<D.H-1);
      for (const v of [p-1,p+1,p-D.W,p+D.W]) {
        if (map[v] && !seen.has(v)) { seen.add(v); stack.push(v); }
      }
    }
    assert(seen.has(exit) && seen.has(key));
    assert.equal(seen.size,map.reduce((a,b)=>a+b,0));
  }
});

test('三种搜索在 300 张地图含动态障碍时的距离一致，路径不穿墙',()=>{
  for(let seed=0;seed<300;seed++) {
    const g=A.start(seed);
    const blocked=new Set(g.enemies.map(e=>e.p));
    const lengths=['BFS','A*','Dijkstra'].map(method=>{
      const {path,expanded}=D.search(g.map,g.start,g.key,method,blocked,true);
      assert.equal(expanded.length,new Set(expanded).size);
      if(path.length) {
        assert.equal(path[0],g.start);
        assert.equal(path.at(-1),g.key);
      }
      path.forEach((p,i)=>{
        assert(g.map[p] && !blocked.has(p));
        if(i) assert.equal(D.distance(p,path[i-1]),1);
      });
      return path.length;
    });
    assert.equal(new Set(lengths).size,1);
  }
});

test('起终点相同、走廊断开、目标为墙以及遮挡视线',()=>{
  const map = new Uint8Array(D.SIZE);
  const p = D.at(7,8);
  map.fill(1,p,p+4);
  assert(D.clearLine(map,p,p+3));
  for(const method of ['BFS','Dijkstra','A*']) {
    assert.deepEqual(D.search(map,p,p,method).path,[p]);
    assert.equal(D.search(map,p,p+3,method).path.length,4);
    assert.deepEqual(D.search(map,p,p+3,method,new Set([p+1])).path,[]);
    assert.deepEqual(D.search(map,p,p+4,method).path,[]);
  }
  map[p+2]=0;
  assert(!D.clearLine(map,p,p+3));
});

test('撞墙、满血饮药和无药不耗回合，治疗不溢出',()=>{
  const g=A.start(8);
  g.hero.p=g.map.findIndex((v,i)=>v && !g.map[i-1]);
  assert.equal(A.act(g,-1),false);
  assert.equal(A.act(g,'drink'),false);
  g.hero.hp-=1;
  g.hero.potions=0;
  assert.equal(A.act(g,'drink'),false);
  assert.equal(g.turn,0);
  g.hero.potions=1;
  g.enemies=[];
  assert(A.act(g,'drink'));
  assert.equal(g.hero.hp,g.hero.max);
  assert.equal(g.hero.potions,0);
  assert.equal(g.turn,1);
});

test('未取得古钥不能换层，开门后消耗钥匙状态，宝箱不能重复拾取',()=>{
  const g=A.start(1);
  g.enemies=[];
  const chest=[...g.items].find(([,kind])=>kind==='chest')[0];
  g.hero.p=chest-1;
  A.act(g,1);A.act(g,-1);A.act(g,1);
  assert.equal(g.gold,15);
  g.hero.p=g.exit-1;
  A.act(g,1);
  assert.equal(g.floor,1);
  g.hero.p=g.key-1;
  A.act(g,1);
  assert(g.unlocked);
  g.hero.p=g.exit-1;
  A.act(g,1);
  assert.equal(g.status,'camp');
  assert(!A.act(g,'wait'));
  assert(A.act(g,'depart'));
  assert.equal(g.floor,2);
  assert(!g.unlocked);
  assert.equal(g.hero.p,g.start);
});

test('相邻敌人阻挡移动，战败后不能再行动',()=>{
  const g=A.start(1);
  const e=g.enemies.find(m=>m.type==='slime');
  g.enemies=[e];e.p=g.start+1;
  A.act(g,1);
  assert.equal(g.hero.p,g.start);
  assert.equal(e.hp,3);
  assert.equal(g.hero.hp,34);
  g.hero.hp=1;
  A.act(g,'wait');
  assert.equal(g.status,'lost');
  assert.equal(A.act(g,'drink'),false);
});

test('种子 1 完整实走三层，击败首领，回合中敌人不重叠',()=>{
  const g=A.start(1);
  while(['playing','camp'].includes(g.status) && g.turn<500) {
    assert(A.act(g,choose(g,2)));
    const positions=[g.hero.p,...g.enemies.map(e=>e.p)];
    assert.equal(positions.length,new Set(positions).size);
    assert(positions.every(p=>g.map[p]));
  }
  assert.equal(g.status,'won');
  assert.equal(g.floor,3);
  assert.equal(g.turn,340);
  assert.equal(g.kills,20);
  assert.equal(A.score(g),1095);
  assert.equal(A.act(g,'wait'),false);
  assert.equal(simulate(1,0).status,'lost');
});
