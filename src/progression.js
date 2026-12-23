'use strict';

const Growth = (() => {
  const D = typeof module === 'undefined' ? Dungeon : require('./dungeon.js');
  const slots = ['武器','护甲','饰品'];
  const items = new Map();
  function item(id,name,slot,price,desc,icon=id) {
    items.set(id,{id,name,slot,price,desc,icon,sell:price/3});
  }
  item('sword','守夜长剑',0,12,'普通攻击伤害 +2。');
  item('twins','追猎双刀',0,24,'连续普攻同一敌人，第二击起每击 +4。');
  item('staff','灰烬短杖',0,24,'主动技能对每个直接目标伤害 +3。');
  item('mail','铁环锁甲',1,12,'护甲 +1。');
  item('plate','黑钢重甲',1,24,'护甲 +2，面板攻击 −1。');
  item('robe','余烬法袍',1,24,'施法后抵挡本轮敌人共 3 点伤害。');
  item('amber','琥珀吊坠',2,12,'每瓶药额外恢复 6 点生命。');
  item('fang','赤牙坠饰',2,24,'击杀恢复 2 点生命，每回合最多一次。');
  item('watch','星砂怀表',2,24,'主动技能冷却间隔 −1，最短 2 回合。');
  item('potion','生命药剂',null,6,'放入药袋，按 Q 饮用。');
  item('heal','篝火疗愈',null,9,'立即恢复最多 15 点生命。','heart');
  item('reset','遗忘之泉',null,12,'重置所有技能，返还已投入的点数。','crystal');
  const gear = [...items.values()].filter(i=>i.slot!==null);

  const skills = new Map();
  function skill(id,name,icon,desc,parent=null,interval=0) {
    skills.set(id,{id,name,icon,desc,parent,interval});
  }
  skill('edge','磨砺','sword','面板攻击 +1，普攻与技能均受益。');
  skill('sweep','横扫','sweep','攻击四周相邻敌人，造成攻击 +2 的伤害。','edge',4);
  skill('finish','斩决','twins','普攻半血及以下的敌人时，伤害 +3。','edge');
  skill('guard','坚守','shield','护甲 +1，减少每次受击的伤害。');
  skill('bash','盾击','bash','近身造成攻击 + 护甲的伤害。小怪停一回合，首领本轮攻击 −3。','guard',5);
  skill('thorns','反刺','thorns','近战实际扣血后，反弹 2 点伤害。','guard');
  skill('ignite','引火','fire','普攻或技能命中满血敌人，伤害 +2。');
  skill('bolt','火矢','bolt','直线 4 格，命中首个敌人，伤害为攻击 −1。墙壁会阻挡。','ignite',3);
  skill('spread','燎原','spread','引火对目标相邻的其他敌人溅射 3 点伤害，不会连锁。','ignite');
  const checked=new Set(), visiting=new Set();
  function validate(id) {
    if (checked.has(id)) return;
    if (!skills.has(id) || visiting.has(id)) throw Error('技能树前置异常 '+id);
    visiting.add(id);
    const parent=skills.get(id).parent;
    if(parent) validate(parent);
    visiting.delete(id);
    checked.add(id);
  }
  for(const id of skills.keys()) validate(id);

  function init(g) {
    Object.assign(g,{bag:new Set(),equip:[null,null,null],skills:new Set(),
      earned:0,spent:0,stock:null,ready:new Map()});
  }
  const mutable=g=>!g.pending&&(g.status==='camp'||(g.status==='playing'&&!g.enemies.some(e=>e.alert && e.hp>0)));
  const points=g=>Math.min(5,g.hero.level)-g.skills.size;
  const active=g=>[...g.skills].filter(id=>skills.get(id).interval);
  const remaining=(g,id)=>Math.max(0,(g.ready.get(id)||0)-g.turn);
  const cooldown=(g,id)=>Math.max(2,skills.get(id).interval-Number(g.equip[2]==='watch')-Number(g.role==='mage'));
  function stats(g,equip=g.equip) {
    const [weapon,armor,charm]=equip;
    let power=g.hero.power+Number(g.skills.has('edge'))-Number(armor==='plate');
    if(g.relics.includes('rage')&&g.hero.hp*10<g.hero.max*3)power=Math.floor(power*1.5);
    return {power,armor:g.hero.armor+Number(g.skills.has('guard'))+Number(armor==='mail')+2*Number(armor==='plate'),
      basic:power+(weapon==='sword'?2:0),magic:power+(weapon==='staff'?3:0)+(g.role==='mage'?2:0),potion:charm==='amber'?24:18};
  }
  function wear(g,id) {
    const i=items.get(id);
    if (!i || i.slot===null || !g.bag.has(id) || !mutable(g)) return false;
    g.equip[i.slot]=g.equip[i.slot]===id?null:id;
    return true;
  }
  function learn(g,id) {
    const s=skills.get(id);
    if(!s || !mutable(g) || points(g)<=0 || g.skills.has(id) || (s.parent&&!g.skills.has(s.parent))) return false;
    g.skills.add(id);
    return true;
  }

  // 与地图随机序列隔离。首箱按实际开启顺序判定。
  function chest(g) {
    const rand=D.random(g.seed ^ Math.imul(g.hero.p+g.floor*4099,0x45d9f3b));
    const pool=g.opened++ ? gear : gear.filter(i=>i.slot===(g.floor-1)%3);
    const i=pool[rand(0,pool.length-1)];
    const extra=g.bag.has(i.id)?i.sell:0;
    g.bag.add(i.id);
    g.gold+=15+extra;
    g.earned+=15;
    return {item:i,extra};
  }
  function shop(g) {
    const rand=D.random(g.seed ^ Math.imul(g.floor,0x6c8e9cf5));
    const stock=new Map();
    const pools=slots.map((_,k)=>gear.filter(i=>i.slot===k&&!g.bag.has(i.id)));
    const price=g.floor===1?12:24;
    const priority=pools.map((pool,k)=>pool.some(i=>i.price===price)?k:-1).filter(k=>k>=0);
    const forced=new Set();
    while(priority.length && forced.size<g.floor) {
      const k=priority[rand(0,priority.length-1)];
      forced.add(k);
      priority.splice(priority.indexOf(k),1);
    }
    pools.forEach((pool,k)=>{
      const candidates=forced.has(k)?pool.filter(i=>i.price===price):pool;
      if(candidates.length) stock.set(candidates[rand(0,candidates.length-1)].id,1);
    });
    stock.set('potion',2);
    stock.set('heal',1);
    if(g.floor===2) stock.set('reset',1);
    return stock;
  }
  function unavailable(g,id) {
    if(g.status!=='camp'||!g.stock?.get(id)) return '已售罄';
    if(g.bag.has(id)) return '已拥有';
    if(id==='heal' && g.hero.hp>=g.hero.max) return '生命已满';
    if(id==='reset' && !g.skills.size) return '尚未加点';
    if(g.gold<items.get(id).price) return '差 '+(items.get(id).price-g.gold)+' 金';
    return '';
  }
  function buy(g,id) {
    if(unavailable(g,id)) return false;
    const i=items.get(id);
    g.stock.set(id,g.stock.get(id)-1);
    g.gold-=i.price;
    g.spent+=i.price;
    if(i.slot!==null) g.bag.add(id);
    if(id==='potion') g.hero.potions++;
    if(id==='heal') g.hero.hp=Math.min(g.hero.max,g.hero.hp+15);
    if(id==='reset') { g.skills=new Set();g.ready=new Map(); }
    return true;
  }
  function sell(g,id) {
    if(g.status!=='camp'||!g.bag.has(id)||g.equip.includes(id)) return false;
    g.bag.delete(id);
    g.gold+=items.get(id).sell;
    return true;
  }
  return {items,skills,gear,slots,init,mutable,points,active,remaining,cooldown,stats,wear,learn,chest,shop,unavailable,buy,sell};
})();
if(typeof module!=='undefined') module.exports=Growth;
