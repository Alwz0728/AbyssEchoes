'use strict';

const Adventure = (() => {
  const D = typeof module === 'undefined' ? Dungeon : require('./dungeon.js');
  const G = typeof module === 'undefined' ? Growth : require('./progression.js');
  const C = typeof module === 'undefined' ? Combat : require('./combat.js');
  const X = typeof module === 'undefined' ? Awakening : require('./awakening.js');
  const F = typeof module === 'undefined' ? Depths : require('./depths.js');
  const {W,H,at,xOf,yOf,distance} = D;
  const names = ['遗忘地窖','幽光矿井','深渊祭坛'];
  const region=(g,n=g.floor)=>g.depth===5?F.floors[n-1][0]:names[n-1];
  const beasts = {
    slime: {name:'苔藓史莱姆',hp:9,power:3,range:4,xp:4},
    bat: {name:'暮翼蝠',hp:7,power:4,range:6,xp:4},
    skull: {name:'骷髅卫兵',hp:14,power:5,range:6,xp:6},
    warden: {name:'诅咒石卫',hp:24,power:6,range:7,xp:8},
    lord: {name:'深渊守卫',hp:42,power:8,range:8,xp:12}
  };
  function log(g, text, kind = '') {
    g.log.unshift({text,kind});
    g.log.length = Math.min(g.log.length, 20);
  }
  function sight(g) {
    const {p} = g.hero;
    g.visible = new Set();
    for (let y=Math.max(0,yOf(p)-7);y<=Math.min(H-1,yOf(p)+7);y++) {
      for (let x=Math.max(0,xOf(p)-7);x<=Math.min(W-1,xOf(p)+7);x++) {
        const v = at(x,y);
        if (Math.hypot(x-xOf(p),y-yOf(p))<=7.2 && D.clearLine(g.map,p,v)) {
          g.visible.add(v);
          g.seen.add(v);
        }
      }
    }
  }

  function descend(g) {
    g.floor++;
    Object.assign(g,{status:'playing',stock:null,opened:0,lastHit:null,ready:new Map(),events:[]});
    Object.assign(g, D.generate(g.seed,g.floor));
    g.seen = new Set();
    g.hero.p = g.start;
    g.unlocked = false;
    g.items = new Map();
    g.enemies = [];
    const used = new Set([g.start,g.exit,g.key]);
    const rand = D.random(g.seed + g.floor*5381);
    const tile = (room, preferred) => {
      const free = room.tiles.filter(p => !used.has(p));
      const p = free.includes(preferred) ? preferred : free[rand(0,free.length-1)];
      used.add(p);
      return p;
    };
    function spawn(type,p) {
      const base = beasts[type];
      const hp = base.hp + (type==='lord' ? 0 : (g.floor-1)*2);
      g.enemies.push({...base, type,p,hp,max:hp,power:base.power+g.floor-1, alert:false});
    }
    if(g.depth===5)g.enemies.push({...F.stats(g),type:'lord',p:g.key,alert:false});
    else if (g.floor === 3) spawn('lord',g.key);
    else g.items.set(g.key,'key');
    for (const room of g.rooms) {
      if (room === g.home) {
        g.items.set(tile(room,g.start-3-W),'chest');
        spawn('slime',tile(room,g.start+3+2*W));
        if (g.floor > 1) spawn('bat',tile(room,g.start-3+2*W));
      } else {
        const types = g.floor===1 ? ['slime','bat'] : ['slime','bat','skull','skull'];
        spawn(types[rand(0,types.length-1)],tile(room));
        if (rand(0,3)<g.floor-1) spawn('bat',tile(room));
        g.items.set(tile(room),rand(0,2) ? 'potion' : 'chest');
      }
    }
    X.place(g,used);
    if(g.depth===5)F.setup(g);
    log(g,'进入' + region(g) + '。','gold');
    sight(g);
  }

  function camp(g) {
      g.status='camp';
      g.stock=G.shop(g);
      const amount=heal(g,10);
      if (amount) log(g,'抵达营地，生命 +'+amount+'。','good');
  }

  function start(seed,role='classic',depth=3) {
    const g = {seed:seed>>>0,depth,floor:0,turn:0,kills:0,gold:0,log:[],events:[],status:'playing',
      hero:{max:36,hp:36,power:6,armor:1,potions:3,level:1,xp:0,need:10}};
    G.init(g);
    X.init(g,role);
    descend(g);
    if(role!=='classic')log(g,'紫色问号是本层机遇，走上去做出选择。','gold');
    log(g,'走到宝箱上领取物资。');
    return g;
  }

  function summon(g,type,p){
    const b=beasts[type],hp=b.hp+(g.floor-1)*2;
    g.enemies.push({...b,type,p,hp,max:hp,power:b.power+g.floor-1,alert:true});
  }
  function survive(g){
    const h=g.hero;
    if(h.hp>0)return true;
    if(g.relics.includes('phoenix')&&!g.reborn){
      g.reborn=true;heal(g,Math.ceil(h.max/2));
      log(g,'凤凰羽毛燃尽，你重返战场。','gold');
      return true;
    }
    g.pending=null;
    if(g.raid)g.raid.bounty=false;
    g.status='lost';
    return false;
  }
  function hazards(g,moved){
    const r=g.raid,h=g.hero;
    const hurt=(n,label)=>{
      h.hp=Math.max(0,h.hp-n);
      g.events.push({p:h.p,kind:'hurt',text:'−'+n});
      log(g,label+'，生命 −'+n,'bad');
      return survive(g);
    };
    if(r.poison){r.poison--;if(!hurt(2,'中毒'))return;}
    if(!moved)return;
    const tile=g.terrain[h.p];
    if(tile===3){
      log(g,'陷入沼泽，追兵额外靠近一步。','bad');
      const blocked=new Set(g.enemies.map(e=>e.p));
      for(const e of g.enemies){
        if(!e.alert||e.frozen||e.type==='lord'||distance(e.p,h.p)<=1)continue;
        blocked.delete(e.p);
        const {path}=D.search(g.map,e.p,h.p,'A*',blocked,false,F.weights(g,e));
        if(path[1]!=null)e.p=path[1];
        blocked.add(e.p);
      }
    }
    if(tile===4){g.terrain[h.p]=1;hurt(3,'触发尖刺');}
    if(tile===5){r.poison=2;log(g,'进入毒池，接下来两回合各扣 2 生命。','bad');}
    if(tile===10)hurt(6,'踏入熔岩');
  }

  function heal(g, amount) {
    const h = g.hero, before = h.hp;
    h.hp = Math.min(h.max,h.hp+amount);
    return h.hp-before;
  }

  function collect(g) {
    const h = g.hero, item = g.items.get(h.p);
    if (!item) return;
    g.items.delete(h.p);
    if (item==='event') {
      g.pending=X.eventId(g);
      return;
    } else if (item==='key') {
      g.unlocked = true;
      log(g,'取得古钥，前往蓝色传送门。','gold');
    } else if (item==='potion') {
      h.potions++;
      log(g,'拾取生命药剂 ×1。','good');
    } else {
      const {item:gear,extra}=G.chest(g);
      const coins=15+extra+X.bonus(g,15);
      const text=gear.name+(extra?'已折价':'入包')+'，金币 +'+coins;
      g.events.push({p:h.p,kind:'loot',text:'+'+coins+' 金币',gear:gear.id,extra});
      if(g.relics.includes('dice')&&X.random(g,h.p)(1,100)<=40){
        const gift=X.extraGear(g);
        if(gift)log(g,'幸运骰子 · 额外获得'+gift,'gold');
      }
      if(g.role!=='classic'&&g.opened===1)g.pending='relic';
      log(g,text,'gold');
      return;
    }
    g.events.push({p:h.p,kind:'loot',text:item==='key'?'古钥':item==='potion'?'+1 药剂':'+15 金币'});
  }

  function strike(g,e,amount,source) {
    const h = g.hero;
    const threshold=g.raid&&e.type==='lord'?F.threshold(g,e):0;
    if(threshold)amount=Math.min(amount,e.hp-threshold);
    e.hp -= amount;
    e.alert = true;
    g.events.push({p:e.p,kind:'strike',text:'−'+amount,source});
    if(threshold&&e.hp===threshold)F.transition(g,e,(type,p)=>summon(g,type,p),log);
    if (e.hp>0) {
      log(g,(G.skills.get(source)?.name||(source==='shot'?'射击':'普攻'))+'命中'+e.name+'，伤害 '+amount+'。');
      return;
    }
    g.enemies = g.enemies.filter(other => other!==e);
    g.kills++;
    g.gold+=3;
    g.earned+=3;
    X.bonus(g,3);
    if(e.type==='warden'){
      const gear=X.extraGear(g,true);
      if(!gear){g.gold+=24;g.earned+=24;}
      log(g,'石卫掉落 · '+(gear||'24 金'),'gold');
    }
    if(g.relics.includes('blood')){
      const amount=heal(g,3);
      if(amount)log(g,'鲜血獠牙 · 生命 +'+amount,'good');
    }
    if(g.equip[2]==='fang'&&!g.fangUsed) {
      g.fangUsed=true;
      const restored=heal(g,2);
      if(restored) log(g,'赤牙坠饰，生命 +'+restored+'。','good');
    }
    h.xp+=e.xp;
    log(g,'击败'+e.name+'，经验 +'+e.xp+'。','good');
    if (e.type==='lord') {
      g.unlocked = true;
      if(g.raid){g.raid.mark=null;g.raid.bounty=true;}
      log(g,g.floor===g.depth?'封印解除，踏入传送门逃离深渊！':'封印解除，进入传送门前往营地。','gold');
    }
    while (h.xp>=h.need) {
      h.xp-=h.need;
      h.need+=6;
      h.level++;
      h.power++;
      h.max+=4;
      heal(g,8);
      log(g,'升至 '+h.level+' 级，攻击 +1，生命上限 +4。','gold');
      if(h.level<=5) log(g,'获得 1 点技能点，按 K 学习技能。','good');
    }
  }

  function hunt(g,shield,stunned) {
    const h = g.hero;
    const {armor}=G.stats(g);
    const occupied = new Set(g.enemies.map(e => e.p));
    for (const e of [...g.enemies]) {
      const d = distance(e.p,h.p);
      if (!e.alert && d<=e.range && D.clearLine(g.map,e.p,h.p)) e.alert = true;
      if (!e.alert) continue;
      if(e.frozen){e.frozen=false;log(g,e.name+'被冰封。','good');continue;}
      if(e===stunned && e.type!=='lord') {
        log(g,e.name+'被盾击震晕。','good');
        continue;
      }
      const special=g.raid&&e.type==='lord'?F.cast(g,e,log):null;
      if(special===0)continue;
      if (d===1||special!==null) {
        const incoming=Math.max(1,(special??e.power)-armor-(e===stunned?3:0));
        let damage=Math.max(0,incoming-shield);
        shield=Math.max(0,shield-incoming);
        if(g.role==='knight'&&damage){
          g.ward+=damage*15;
          damage-=Math.floor(g.ward/100);
          g.ward%=100;
          if(!damage){log(g,'铁壁抵挡了攻击。','good');continue;}
        }
        if(!damage) {
          log(g,'余烬护盾抵挡了攻击。','good');
          continue;
        }
        h.hp = Math.max(0,h.hp-damage);
        g.events.push({p:h.p,kind:'hurt',text:'−'+damage});
        log(g,e.name+'攻击了你，生命 −'+damage+'。','bad');
        if(!survive(g))break;
        if(g.relics.includes('ice')&&e.type!=='lord'&&X.random(g,e.p)(1,100)<=35){
          e.frozen=true;log(g,'冰霜之心冻结了'+e.name,'good');
        }
        const reflect=(d===1&&g.skills.has('thorns')?2:0)+(g.relics.includes('crown')?Math.ceil(damage/2):0);
        if(reflect){
          strike(g,e,reflect,'thorns');
          if(e.type==='lord')for(const unit of g.enemies)occupied.add(unit.p);
          if(e.hp<=0) occupied.delete(e.p);
        }
      } else {
        occupied.delete(e.p);
        const {path} = D.search(g.map,e.p,h.p,'A*',occupied,false,F.weights(g,e));
        if (path.length>1) e.p = path[1];
        occupied.add(e.p);
      }
    }
  }

  // 仅合法行动消耗回合。攻击、饮药、等待后都要结算敌方行动。
  function act(g,action) {
    if(g.pending)return false;
    if(g.status==='camp' && action==='depart') {
      descend(g);
      return true;
    }
    if (g.status!=='playing') return false;
    const h = g.hero;
    const origin=h.p;
    let nextHit=null, shield=0, stunned=null;
    g.fangUsed=false;
    g.events = [];
    if(action?.skill) {
      const choice=C.plan(g,action);
      if(!choice) return false;
      const id=action.skill;
      if(id!=='shot')g.ready.set(id,g.turn+G.cooldown(g,id));
      else nextHit=choice.target;
      if(id==='bash') stunned=choice.target;
      if(id!=='shot'&&g.equip[1]==='robe') shield=3;
      for(const [e,amount] of choice.damage) strike(g,e,amount,id);
    } else if (action==='drink') {
      if (h.hp===h.max || !h.potions) return false;
      h.potions--;
      const amount = heal(g,G.stats(g).potion);
      log(g,'饮下药剂，生命 +'+amount+'。','good');
      g.events.push({p:h.p,kind:'heal',text:'+'+amount});
    } else if (action!=='wait') {
      if (![1,-1,W,-W].includes(action) || !g.map[h.p+action]) return false;
      const dest = h.p+action;
      const enemy = g.enemies.find(e => e.p===dest);
      if (enemy) {
        for(const [e,amount] of C.basic(g,enemy)) strike(g,e,amount,'basic');
        if(enemy.hp>0) nextHit=enemy;
      }
      else {
        h.p = dest;
        collect(g);
        if (h.p===g.exit) {
          if (g.unlocked) {
            g.turn++;
            if (g.floor===g.depth) g.status='won';
            else camp(g);
            sight(g);
            return true;
          }
          log(g, g.raid||g.floor===3?'传送门封印中，先击败首领。':'传送门封印中，需要古钥。','gold');
        }
      }
    }
    g.turn++;
    g.lastHit=nextHit?.hp>0?nextHit:null;
    if(g.raid)hazards(g,h.p!==origin);
    if(g.status==='lost'){sight(g);return true;}
    if(g.relics.includes('hourglass')&&++g.clock===5){
      g.clock=0;log(g,'时间沙漏 · 敌人暂停行动。','gold');
    }else hunt(g,shield,stunned);
    if(g.raid?.bounty&&!g.pending)g.pending='trophy';
    sight(g);
    return true;
  }

  function score(g) {
    return (g.floor-1)*100 + g.kills*20 + g.earned + (g.status==='won' ? 300 : 0);
  }
  function decide(g,id){
    const result=g.pending==='trophy'?F.reward(g,id):X.resolve(g,id,(type,p)=>summon(g,type,p));
    if(!result)return false;
    if(g.raid?.bounty&&!g.pending)g.pending='trophy';
    g.events=[];
    log(g,result,'gold');
    return true;
  }
  const campaign=(seed,role='knight')=>start(seed,role,5);
  return {names,region,start,campaign,act,score,log,sight,beasts,decide};
})();

if (typeof module !== 'undefined') module.exports = Adventure;
