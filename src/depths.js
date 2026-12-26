'use strict';

// 五层冒险的地形、首领和战利品。旧版三层冒险没有 raid 状态。
const Depths=(()=>{
  const D=typeof module==='undefined'?Dungeon:require('./dungeon.js');
  const {W,distance,xOf,yOf}=D;
  const floors=[
    ['遗忘地窖','巨型史莱姆','ooze',32,5,'酸液喷吐','分裂毒潮'],
    ['岩晶矿坑','岩石巨像','golem',52,7,'震地重锤','碎岩坠落'],
    ['亡灵墓穴','骸骨领主','lich',69,8,'骨刺穿刺','亡者号令'],
    ['熔火深渊','熔岩巨兽','inferno',88,10,'熔岩喷发','焦土裂隙'],
    ['永夜王座','深渊之王','lord',126,12,'暗影枪阵','星陨','永夜裁决']
  ];
  const ground={
    1:['石板','#847795','安全通行'],
    3:['沼泽','#44969c','敌人额外追近一步'],
    4:['尖刺','#be9e84','踏入扣 3 生命，随后解除'],
    5:['毒池','#96cc45','接下来两回合各扣 2 生命'],
    10:['熔岩','#ff6731','每次踏入扣 6 生命']
  };
  const gifts={
    blade:['刃之印','剑印','本局攻击 +1。','sword'],
    heartseal:['命之印','血印','生命上限 +5，立即恢复 15 点生命。','heart'],
    supply:['远征补给','补给','获得两瓶药剂和 18 金币。','potion']
  };
  const info=g=>floors[g.floor-1];
  const boss=g=>g.enemies.find(e=>e.type==='lord');
  const stages=g=>g.floor===5?3:2;
  const skill=g=>info(g)[4+g.raid.phase];
  function stats(g){
    const [,name,,hp,power]=info(g);
    return {name,hp,max:hp,power,range:7,xp:10+g.floor*2};
  }

  function setup(g){
    g.raid={phase:1,delay:0,mark:null,poison:0,bounty:false};
    const rand=D.random(g.seed^Math.imul(g.floor,0x236af951));
    g.terrain=new Uint8Array(g.map);
    const pool=[[5,3,4,3],[4,4,3,5],[5,5,4,3],[10,10,4,3],[10,5,4,3]][g.floor-1];
    const occupied=new Set([g.start,g.exit,g.key,...g.items.keys(),...g.enemies.map(e=>e.p)]);
    for(const room of g.rooms){
      // 初始房间保留一条通往宝箱的安全路线，东侧演示绕行。
      if(room===g.home){
        for(const p of [g.start+2+2*W,g.start+2+W,g.start+2]){
          if(room.tiles.includes(p)&&!occupied.has(p))g.terrain[p]=pool[0];
        }
        continue;
      }
      for(let i=0;i<Math.floor(room.tiles.length/9);i++){
        const p=room.tiles[rand(0,room.tiles.length-1)],kind=pool[rand(0,pool.length-1)];
        for(const v of [p,p+(i%2?W:1)])if(room.tiles.includes(v)&&!occupied.has(v))g.terrain[v]=kind;
      }
    }
  }
  function weights(g,e){
    if(!g.raid||e?.type==='bat')return null;
    if(e?.type==='lord'&&g.floor===4)return g.terrain.map(v=>v===10?1:v);
    return g.terrain;
  }
  // 根据预警落点重建命中区。玩家移动时落点保持原位。
  function danger(g){
    const r=g.raid;
    if(r?.mark==null)return [];
    const cells=[],center=r.mark;
    g.map.forEach((open,p)=>{
      if(!open)return;
      const x=Math.abs(xOf(p)-xOf(center)),y=Math.abs(yOf(p)-yOf(center));
      let hit=x+y===0;
      if(g.floor===1)hit ||= r.phase===2&&x===1&&y===1;
      if(g.floor===2)hit ||= y===0&&x<=2 || r.phase===2&&y===2&&x<=1;
      if(g.floor===3)hit ||= x===0&&y<=3 || r.phase===2&&x===2&&y<=1;
      if(g.floor===4)hit ||= x===y&&x<=r.phase;
      if(g.floor===5)hit ||= r.phase===1?y===0&&x<5:r.phase===2?x===y&&x<=4:(x+y)%2===0;
      if(hit)cells.push(p);
    });
    // 在狭窄通道至少留一个相邻的非墙安全格。首领蓄力期间不移动，它脚下的格子不能算。
    const chief=boss(g)?.p;
    const adj=[1,-1,W,-W].map(d=>center+d).filter(p=>g.map[p]&&p!==chief);
    if(adj.length&&adj.every(p=>cells.includes(p)))return cells.filter(p=>p!==adj[0]);
    return cells;
  }
  function threshold(g,e){
    const r=g.raid;
    return r.phase===stages(g)?0:Math.ceil(e.max*(stages(g)-r.phase)/stages(g));
  }
  function transition(g,e,spawn,log){
    const r=g.raid;
    r.phase++;r.delay=0;r.mark=null;
    log(g,e.name+' · 第 '+r.phase+' 阶段！','gold');
    if(g.floor===1||g.floor===3){
      const near=g.map.reduce((a,v,p)=>{
        if(v&&p!==g.hero.p&&p!==g.exit&&!g.enemies.some(other=>other.p===p)&&distance(e.p,p)<=3)a.push(p);
        return a;
      },[]);
      near.sort((a,b)=>distance(e.p,a)-distance(e.p,b));
      for(const p of near.slice(0,2))spawn(g.floor===1?'slime':'skull',p);
      log(g,g.floor===1?'巨型史莱姆分裂出幼体！':'骸骨领主召唤卫兵！','bad');
    }
  }
  // 返回 null 时改用普通近战或追击。蓄力和施放各占一个敌方行动。
  function cast(g,e,log){
    const r=g.raid;
    if(r.mark!==null){
      const cells=danger(g),hit=cells.includes(g.hero.p);
      if(g.floor===4){
        for(const p of cells)if(p!==g.exit&&p!==g.start&&!g.items.has(p))g.terrain[p]=10;
      }
      r.mark=null;
      r.delay=r.phase===1?2:1;
      log(g,skill(g)+(hit?'命中！':'已躲开。'),hit?'bad':'good');
      return hit?e.power+2*r.phase+1:0;
    }
    if(r.delay>0){r.delay--;return null;}
    if(distance(e.p,g.hero.p)>5||!D.clearLine(g.map,e.p,g.hero.p))return null;
    r.mark=g.hero.p;
    log(g,skill(g)+'蓄力，下次敌方行动命中红格。','bad');
    return 0;
  }
  function reward(g,id){
    if(!Object.hasOwn(gifts,id))return false;
    const h=g.hero;
    if(id==='blade')h.power++;
    if(id==='heartseal'){h.max+=5;h.hp=Math.min(h.max,h.hp+15);}
    if(id==='supply'){h.potions+=2;g.gold+=18;g.earned+=18;}
    g.pending=null;g.raid.bounty=false;
    return '获得'+gifts[id][0]+' · '+gifts[id][2];
  }
  return {floors,info,boss,stages,skill,ground,gifts,stats,setup,weights,danger,threshold,transition,cast,reward};
})();
if(typeof module!=='undefined')module.exports=Depths;
