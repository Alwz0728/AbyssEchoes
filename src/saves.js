'use strict';

// 只存回合边界上的数据。静态地形按种子和楼层还原，视野从骑士位置重算。
const Saves=(()=>{
  const D=typeof module==='undefined'?Dungeon:require('./dungeon.js');
  const A=typeof module==='undefined'?Adventure:require('./game.js');
  const G=typeof module==='undefined'?Growth:require('./progression.js');
  const X=typeof module==='undefined'?Awakening:require('./awakening.js');
  const F=typeof module==='undefined'?Depths:require('./depths.js');
  const version=3, limit=128*1024;
  const key=slot=>'abyssEchoes.save.'+slot;
  const fields=['seed','floor','turn','kills','gold','earned','spent','opened'];
  const attributes=['p','max','hp','power','armor','potions','level','xp','need'];
  function pack(g) {
    const data={game:'AbyssEchoes',version,saved:Date.now(),status:g.status,hero:g.hero,
      role:g.role,relics:g.relics,pending:g.pending,reborn:g.reborn,clock:g.clock,ward:g.ward,change:g.change,
      unlocked:g.unlocked,enemies:g.enemies.map(({type,p,hp,alert,frozen})=>({type,p,hp,alert,frozen:!!frozen})),
      lastHit:g.enemies.indexOf(g.lastHit),items:[...g.items],seen:[...g.seen],
      equip:g.equip,bag:[...g.bag],skills:[...g.skills],ready:[...g.ready],
      stock:g.stock?[...g.stock]:null,log:g.log};
    data.depth=g.depth;
    if(g.raid){
      data.raid=g.raid;
      data.terrain=Array.from(g.terrain);
    }
    for(const field of fields)data[field]=g[field];
    return JSON.stringify(data);
  }
  function check(valid) {
    if(!valid) throw Error('存档内容不完整或格式有误');
  }
  function integer(n,min=0,max=Number.MAX_SAFE_INTEGER){
    check(Number.isSafeInteger(n)&&n>=min&&n<=max);
    return n;
  }
  function list(a,max) {
    check(Array.isArray(a)&&a.length<=max);
    return a;
  }
  function pairs(a,max) {
    const map=new Map();
    for(const pair of list(a,max)) {
      check(Array.isArray(pair)&&pair.length===2&&!map.has(pair[0]));
      map.set(pair[0],pair[1]);
    }
    return map;
  }
  function decode(text) {
    check(typeof text==='string' && text.length<=limit);
    let data;
    try { data=JSON.parse(text); } catch { throw Error('无法解析存档文件'); }
    check(data?.game==='AbyssEchoes');
    if(![1,2,version].includes(data.version)) throw Error('存档版本不兼容');
    const saved=integer(data.saved,1,8640000000000000);
    const g={status:data.status,events:[],hero:{},unlocked:data.unlocked,stock:null};
    X.init(g);
    g.depth=data.version===version?data.depth:3;
    check(g.depth===3||g.depth===5);
    if(data.version>=2){
      check(typeof data.role==='string'&&(data.role==='classic'||Object.hasOwn(X.roles,data.role)));
      g.role=data.role;
      g.relics=list(data.relics,6);
      check(new Set(g.relics).size===g.relics.length&&g.relics.every(id=>typeof id==='string'&&Object.hasOwn(X.relics,id)));
      check(typeof data.reborn==='boolean'&&(!data.reborn||g.relics.includes('phoenix')));
      g.reborn=data.reborn;g.clock=integer(data.clock,0,4);g.ward=integer(data.ward,0,99);g.change=integer(data.change,0,9);
      g.pending=data.pending;
      check(g.role!=='classic'||(!g.relics.length&&g.pending===null));
    }
    for(const field of fields)g[field]=integer(data[field]);
    integer(g.floor,1,g.depth); integer(g.seed,0,999999);
    check(['playing','camp','won','lost'].includes(g.status)&&typeof g.unlocked==='boolean');
    Object.assign(g,D.generate(g.seed,g.floor));
    const walk=p=>g.map[integer(p,0,D.SIZE-1)]===1;
    if(g.depth===5){
      const r=data.raid;
      check(g.role!=='classic'&&typeof r?.bounty==='boolean'&&(!r.bounty||g.unlocked&&g.status==='playing'&&g.pending));
      check(r.mark===null||(!g.unlocked&&walk(r.mark)));
      g.raid={phase:integer(r.phase,1,F.stages(g)),delay:integer(r.delay,0,2),mark:r.mark,
        poison:integer(r.poison,0,2),bounty:r.bounty};
      check(list(data.terrain,D.SIZE).length===D.SIZE);
      g.terrain=g.map.map((v,p)=>{const n=data.terrain[p];check(v?[1,3,4,5,10].includes(n):n===0);return n;});
    }
    const h=g.hero;
    for(const field of attributes)h[field]=integer(data.hero?.[field]);
    check(walk(h.p)&&h.max>0&&h.hp<=h.max&&h.level>0&&h.xp<h.need);
    check((h.hp===0)===(g.status==='lost'));
    if(g.status==='camp'||g.status==='won') {
      check(g.unlocked&&h.p===g.exit&&(g.floor===g.depth)===(g.status==='won'));
    }

    const taken=new Set([h.p]);
    g.enemies=list(data.enemies,D.SIZE).map(e=>{
      check(e && typeof e.type==='string' && Object.hasOwn(A.beasts,e.type));
      check(walk(e.p)&&!taken.has(e.p)&&typeof e.alert==='boolean');
      taken.add(e.p);
      if(g.raid&&e.type==='lord'){
        const base=F.stats(g),hp=integer(e.hp,F.threshold(g,base)+1,Math.ceil(base.hp*(F.stages(g)+1-g.raid.phase)/F.stages(g)));
        check(e.frozen===false&&(g.raid.mark===null||e.alert));
        return {...base,type:e.type,p:e.p,alert:e.alert,hp,frozen:false};
      }
      const b=A.beasts[e.type],max=b.hp+(e.type==='lord'?0:(g.floor-1)*2);
      check(data.version===1||typeof e.frozen==='boolean');
      return {...b,type:e.type,p:e.p,alert:e.alert,frozen:!!e.frozen,max,hp:integer(e.hp,1,max),power:b.power+g.floor-1};
    });
    // 双刀比较的是敌人对象的身份，读档时必须指回同一个对象。
    g.lastHit=g.enemies[integer(data.lastHit,-1,g.enemies.length-1)]??null;
    g.items=pairs(data.items,D.SIZE);
    for(const [p,kind] of g.items) check(walk(p)&&(['chest','key','potion'].includes(kind)||(kind==='event'&&g.role!=='classic')));
    const events=[...g.items.values()].filter(k=>k==='event').length;
    check(events<=1&&g.relics.length<=g.floor*2);
    if(g.pending!==null){
      check(g.status==='playing'&&g.role!=='classic');
      if(g.pending==='trophy')check(g.raid?.bounty);
      else check(g.pending==='relic'?g.relics.length<g.floor*2&&X.offer(g).length===3:g.pending===X.eventId(g)&&!events);
    }
    const keys=[...g.items].filter(([,kind])=>kind==='key');
    const bosses=g.enemies.filter(e=>e.type==='lord');
    check(keys.length===Number(!g.raid&&g.floor<3&&!g.unlocked)&&keys.every(([p])=>p===g.key));
    check(bosses.length===Number((!!g.raid||g.floor===3)&&!g.unlocked));
    g.seen=new Set(list(data.seen,D.SIZE));
    for(const p of g.seen)integer(p,0,D.SIZE-1);
    A.sight(g);

    g.bag=new Set(list(data.bag,G.gear.length));
    for(const id of g.bag)check(G.items.get(id)?.slot!=null);
    g.equip=list(data.equip,3);
    check(g.equip.length===3&&g.equip.every((id,k)=>id===null||(g.bag.has(id)&&G.items.get(id).slot===k)));
    g.skills=new Set();
    for(const id of list(data.skills,Math.min(h.level,5))) {
      const skill=G.skills.get(id);
      check(skill&&!g.skills.has(id)&&(!skill.parent||g.skills.has(skill.parent)));
      g.skills.add(id);
    }
    g.ready=pairs(data.ready,2);
    for(const [id,t] of g.ready) {
      check(G.active(g).includes(id));
      integer(t,0,g.turn+5);
    }
    if(g.status==='camp') {
      g.stock=pairs(data.stock,6);
      for(const [id,n] of g.stock) {
        check(G.items.has(id)&&(id!=='reset'||g.floor===2));
        integer(n,0,id==='potion'?2:1);
      }
      check(g.stock.has('potion')&&g.stock.has('heal')&&g.stock.has('reset')===(g.floor===2));
    } else check(data.stock===null);
    g.log=list(data.log,20).map(row=>{
      check(typeof row?.text==='string'&&row.text.length<256&&['','good','bad','gold'].includes(row.kind));
      return {text:row.text,kind:row.kind};
    });
    return {g,saved};
  }

  // 读取坏档不会写回。写入前再次核对上次读到的内容，避免不同标签页静默覆盖。
  function read(slot) {
    let raw;
    try { raw=window.localStorage.getItem(key(slot)); }
    catch { return {error:'浏览器不允许本地存储'}; }
    if(raw===null)return {raw};
    try {return {raw,...decode(raw)};}
    catch(err) {return {raw,error:err.message};}
  }
  function write(slot,g,expected) {
    const raw=pack(g);
    try {
      const store=window.localStorage;
      if(store.getItem(key(slot))!==expected) return {error:'存档已变化，请重新打开存档面板再操作'};
      store.setItem(key(slot),raw);
      return {raw};
    } catch {return {error:'浏览器存储不可用或空间不足，请导出当前进度'};}
  }
  return {pack,decode,read,write,limit};
})();
if(typeof module!=='undefined') module.exports=Saves;
