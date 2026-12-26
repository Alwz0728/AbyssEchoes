'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const A=require('../src/game'),D=require('../src/dungeon'),S=require('../src/saves');
const F=require('../src/depths'),C=require('../src/combat'),P=require('./expedition');
const reload=g=>S.decode(S.pack(g)).g;

// 独立对照：反复扫描所有有向边直到距离不再变小，不使用被测的堆或启发函数。
function reference(map,source,goal,weights,blocked){
  const best=new Float64Array(map.length).fill(Infinity);
  best[source]=0;
  for(let n=0;n<map.length;n++){
    let changed=false;
    for(let p=0;p<map.length;p++){
      if(!Number.isFinite(best[p]))continue;
      for(const q of [p-D.W,p-1,p+D.W,p+1]){
        if(!map[q]||blocked.has(q))continue;
        const next=best[p]+weights[q];
        if(next<best[q]){best[q]=next;changed=true;}
      }
    }
    if(!changed)return best[goal];
  }
  throw Error('参考算法未收敛');
}
function floor(seed,n){
  const g=A.campaign(seed);
  if(n>1){g.floor=n-1;g.status='camp';assert(A.act(g,'depart'));}
  return g;
}
test('100 张带权地图的最低代价与独立松弛法一致，重建路径合法',()=>{
  for(let i=0;i<100;i++){
    const g=floor(Math.floor(i/5),i%5+1);
    const blocked=new Set(g.enemies.filter(e=>e.type!=='lord').map(e=>e.p));
    const expected=reference(g.map,g.start,g.key,g.terrain,blocked);
    for(const method of ['Dijkstra','A*']){
      const {cost,path}=D.search(g.map,g.start,g.key,method,blocked,true,g.terrain);
      assert.equal(cost,expected);
      if(cost===Infinity){assert.equal(path.length,0);continue;}
      assert.equal(path[0],g.start);assert.equal(path.at(-1),g.key);
      assert.equal(path.slice(1).reduce((s,p,k)=>{
        assert.equal(D.distance(path[k],p),1);assert(!blocked.has(p)&&g.map[p]);
        return s+g.terrain[p];
      },0),expected);
    }
    for(const p of [g.start,g.exit,g.key,...g.items.keys()])assert.equal(g.terrain[p],1);
  }
});
test('种子 1 的步数与代价分离，飞行和熔岩免疫分别生效',()=>{
  const g=A.campaign(1);
  for(const [method,steps,cost] of [['BFS',5,9],['A*',7,7],['Dijkstra',7,7]]){
    const r=D.search(g.map,g.enemies[1].p,g.start,method,new Set(),true,g.terrain);
    assert.equal(r.path.length-1,steps);assert.equal(r.cost,cost);
  }
  assert.equal(F.weights(g,{type:'bat'}),null);
  const lava=floor(1,4),p=lava.terrain.indexOf(10);
  assert(p>=0);assert.equal(F.weights(lava,F.boss(lava))[p],1);assert.equal(lava.terrain[p],10);
});
test('四种地形、持续伤害、一次性陷阱、环境死亡与复活',()=>{
  const g=A.campaign(1,'ranger');
  g.terrain[g.start-1]=4;g.terrain[g.start-2]=5;g.terrain[g.start-3]=10;
  assert(A.act(g,-1));assert.equal(g.hero.hp,29);assert.equal(reload(g).terrain[g.start-1],1);
  A.act(g,-1);const back=reload(g);assert.equal(back.raid.poison,2);
  A.act(back,'wait');assert.equal(back.hero.hp,27);A.act(back,-1);assert.equal(back.hero.hp,19);
  back.hero.hp=1;back.relics=['phoenix'];back.terrain[back.hero.p+1]=4;
  A.act(back,1);assert(back.reborn);assert.equal(back.hero.hp,16);
  back.hero.hp=1;A.act(back,-1);assert.equal(reload(back).status,'lost');
  const swamp=A.campaign(1),enemy=swamp.enemies[1];
  enemy.alert=true;enemy.p=swamp.start+3;swamp.terrain[swamp.start+2]=1;swamp.terrain[swamp.start-1]=3;
  A.act(swamp,-1);assert.equal(enemy.p,swamp.start+1);
});
test('蓄力后躲开与原地承受攻击的结果不同，熔岩落点在读档后保留',()=>{
  const g=floor(1,4);g.enemies=[F.boss(g)];g.enemies[0].p=g.start+1;
  A.act(g,-1);assert.equal(g.raid.mark,g.start-1);
  const dodge=reload(g);assert.deepEqual(F.danger(g),F.danger(dodge));
  A.act(g,'wait');A.act(dodge,-1);assert(g.hero.hp<dodge.hero.hp);
  assert.equal(reload(dodge).terrain[g.start-1],10);
  assert.equal(dodge.terrain[g.start],1);
  assert.equal(dodge.raid.mark,null);
});
test('横向走廊里首领贴身蓄力，留出的安全格不在首领脚下',()=>{
  for(const side of [1,-1]){
    const g=floor(1,2),b=F.boss(g);
    const p=g.map.findIndex((v,i)=>v&&g.map[i-2]&&g.map[i-1]&&g.map[i+1]&&g.map[i+2]&&
      !g.map[i-D.W]&&!g.map[i+D.W]&&!g.map[i-D.W-side]&&!g.map[i+D.W-side]);
    assert(p>0);
    g.enemies=[b];g.hero.p=p;b.p=p+side;b.alert=true;
    g.terrain[p-side]=1;
    A.act(g,'wait');assert.equal(g.raid.mark,p);
    assert(F.danger(g).includes(p));assert(!F.danger(g).includes(p-side));
    const hp=g.hero.hp;
    A.act(g,-side);assert.equal(g.hero.hp,hp);
  }
});
test('五个首领的阶段门槛生效，分裂、召唤和战利品可恢复且不能重复领取',()=>{
  for(let n=1;n<=5;n++){
    let g=floor(1,n);
    g.enemies=[F.boss(g)];g.enemies[0].p=g.start+1;
    g.hero.power=999;g.hero.hp=g.hero.max=999;
    for(let phase=1;phase<F.stages(g);phase++){
      const b=F.boss(g),threshold=F.threshold(g,b);
      assert.equal(C.basic(g,b).get(b),b.hp-threshold);
      assert(A.act(g,1));g=reload(g);
      assert.equal(g.raid.phase,phase+1);assert.equal(F.boss(g).hp,threshold);
      if(n===1||n===3)assert.equal(g.enemies.length,3);
    }
    assert(A.act(g,1));g=reload(g);assert(g.unlocked);assert.equal(g.pending,'trophy');
    assert(!A.act(g,'wait'));assert(!A.decide(g,'unknown'));assert(A.decide(g,'blade'));
    assert.equal(g.hero.power,1000+g.hero.level-1);assert(!A.decide(g,'blade'));
  }
});
test('拒绝非法地形、失配的阶段、伪造的奖励和越界落点',()=>{
  const g=A.campaign(1);
  for(const change of [x=>x.terrain[g.start]=0,x=>x.terrain[0]=1,x=>x.raid.phase=2,
    x=>x.raid.mark=9999,x=>x.pending='trophy',x=>x.raid.bounty=true,x=>x.floor=6]){
    const raw=JSON.parse(S.pack(g));change(raw);assert.throws(()=>S.decode(JSON.stringify(raw)));
  }
});
test('四职业完整五层逐步读档，包含四次营地与五次首领奖励',()=>{
  for(const role of ['knight','rogue','mage','ranger']){
    const {g,trace}=P.play(1,role,true);
    assert.equal(g.status,'won');assert.equal(g.floor,5);
    assert.equal(trace.filter(t=>t.action==='depart').length,4);
    assert.equal(trace.filter(t=>Object.hasOwn(F.gifts,t.choice)).length,5);
    const fresh=A.campaign(1,role);
    for(const t of trace)assert(P.apply(fresh,t));
    const state=h=>({...JSON.parse(S.pack(h)),saved:0});
    assert.deepEqual(state(fresh),state(g));
  }
});
