'use strict';

// 每种随机奖励用独立的种子，预览或读档均不会改变下一次抽取。
const Awakening=(()=>{
  const D=typeof module==='undefined'?Dungeon:require('./dungeon.js');
  const G=typeof module==='undefined'?Growth:require('./progression.js');
  const roles={
    knight:{name:'守夜骑士',hp:40,power:6,color:'#ffd08b',talent:'铁壁',desc:'护甲结算后再减伤 15%，零头累积到下次受击。'},
    rogue:{name:'暗影刺客',hp:29,power:8,color:'#ff8eaa',talent:'追命',desc:'连续普攻同一目标，第二击起伤害 +3，可叠加双刀。'},
    mage:{name:'秘火法师',hp:27,power:5,color:'#c694ff',talent:'余焰',desc:'主动技能间隔 −1，最短 2 回合。技能伤害 +2。'},
    ranger:{name:'荒野游侠',hp:32,power:6,color:'#71efc1',talent:'鹰眼',desc:'按 R 或点射击，直线攻击 3 格内首个敌人，无冷却。'}
  };
  const relics={
    blood:['鲜血獠牙','稀有','击败敌人时恢复 3 点生命。','blood'],
    greed:['贪婪金币','普通','击杀与宝箱基础金币 +30%，零头累积。','coin'],
    phoenix:['凤凰羽毛','传说','首次倒下时恢复一半生命，每局一次。','feather'],
    ice:['冰霜之心','史诗','受伤时有 35% 概率冰冻攻击者一轮，首领免疫。','ice'],
    hourglass:['时间沙漏','传说','持有后每第 5 个地牢回合，敌人暂停行动。','hourglass'],
    rage:['狂战士之魂','史诗','生命低于 30% 时，攻击提高 50%（向下取整）。','rage'],
    crown:['荆棘王冠','稀有','受伤后反弹一半伤害，向上取整，可叠加反刺。','crown'],
    dice:['幸运骰子','稀有','开箱时有 40% 概率额外获得一件未拥有的装备。','dice']
  };
  const events={
    shrine:['被遗忘的神像','神像睁开了金色的眼睛。「旅人，你愿用什么换取力量？」','idol'],
    well:['星光许愿井','水底映着另一片夜空。捞起星光，或投下一枚刻着愿望的金币。','well'],
    pilgrim:['负伤的守灯人','一名守灯人靠在石墙边。他紧握着一张破旧的地图，向你求救。','trader'],
    curse:['低语的宝匣','锁孔里传来细碎的笑声。匣盖上刻着一行字，血与黄金，等价交换。','curse']
  };
  function init(g,role='classic'){
    Object.assign(g,{role,relics:[],pending:null,reborn:false,clock:0,ward:0,change:0});
    if(role==='classic')return;
    if(!Object.hasOwn(roles,role))throw Error('未知职业');
    const {hp,power}=roles[role];
    Object.assign(g.hero,{hp,max:hp,power});
  }
  const name=g=>roles[g.role]?.name||'守夜骑士';
  const sprite=g=>g.role==='classic'?'knight':g.role;
  const random=(g,salt)=>D.random(g.seed^Math.imul(g.floor,7919)^Math.imul(g.turn,2654435761)^salt);
  function eventId(g){
    const ids=Object.keys(events);
    const offset=D.random(Math.imul(g.seed,15485863))(0,ids.length-1);
    return ids[(offset+g.floor)%ids.length];
  }
  function place(g,used){
    if(g.role==='classic')return;
    const tiles=g.home.tiles.filter(p=>!used.has(p)&&D.distance(p,g.start)>=2&&D.distance(p,g.start)<=4);
    const p=tiles[D.random(g.seed+g.floor*457)(0,tiles.length-1)];
    g.items.set(p,'event');
  }
  function offer(g){
    const pool=Object.keys(relics).filter(id=>!g.relics.includes(id));
    const rand=random(g,g.hero.p+457);
    const ids=[];
    while(ids.length<3 && pool.length)ids.push(pool.splice(rand(0,pool.length-1),1)[0]);
    return ids;
  }
  function bonus(g,base){
    if(!g.relics.includes('greed'))return 0;
    const tenths=g.change+base*3;
    g.change=tenths%10;
    const n=Math.floor(tenths/10);
    g.gold+=n;g.earned+=n;
    return n;
  }
  function extraGear(g,rare=false){
    const pool=G.gear.filter(i=>!g.bag.has(i.id)&&(!rare||i.price===24));
    if(!pool.length)return null;
    const item=pool[random(g,137)(0,pool.length-1)];
    g.bag.add(item.id);
    return item.name;
  }
  function challengeTile(g){
    return [1,-1,D.W,-D.W].map(d=>g.hero.p+d).find(p=>g.map[p]&&p!==g.exit&&!g.enemies.some(e=>e.p===p));
  }
  // 使用同一份选项决定界面可用性与实际结算，防止跳过支付或重复领取。
  function choices(g){
    const h=g.hero;
    const gold=n=>g.gold<n?'还差 '+(n-g.gold)+' 金':'';
    const health=n=>h.hp<=n?'生命不足':'';
    const fight=['fight','唤醒石卫','击败后获得高级装备，集齐后改得 24 金',challengeTile(g)==null?'周围没有空地':''];
    const limit=g.raid&&g.relics.length>=g.floor+Number(g.opened>0);
    const buy=['wish','献上 30 金','获得一次遗物三选一',limit?'本层已达上限':gold(30)];
    const rows={
      shrine:[['blood','献祭 15 生命','本局基础攻击 +2',health(15)],buy,fight],
      well:[['heal','饮下星光','恢复最多 14 点生命',h.hp===h.max?'生命已满':''],['bless','投入 12 金','生命上限与当前生命 +5',gold(12)],buy],
      pilgrim:[['aid','赠送 1 瓶药剂','得到 18 金和本层地图',h.potions?'':'没有药剂'],['scout','询问方向',g.raid?'标记首领出生点与传送门':'标记古钥或祭坛与传送门']],
      curse:[['open','付出 9 生命','得到 25 金和 1 瓶药剂',health(9)],fight,buy]
    };
    return [...(rows[g.pending]||[]),['leave','悄然离开','放弃这次机遇']];
  }
  function resolve(g,id,spawn){
    if(!g.pending||g.status!=='playing')return false;
    if(g.pending==='relic'){
      if(!offer(g).includes(id))return false;
      g.relics.push(id);g.pending=null;
      return '获得遗物 · '+relics[id][0];
    }
    const row=choices(g).find(r=>r[0]===id);
    if(!row||row[3])return false;
    const h=g.hero;
    g.pending=null;
    switch(id){
      case 'blood':h.hp-=15;h.power+=2;break;
      case 'wish':g.gold-=30;g.spent+=30;g.pending='relic';break;
      case 'fight':spawn('warden',challengeTile(g));break;
      case 'heal':h.hp=Math.min(h.max,h.hp+14);break;
      case 'bless':g.gold-=12;g.spent+=12;h.hp+=5;h.max+=5;break;
      case 'aid':h.potions--;g.gold+=18;g.earned+=18;g.map.forEach((v,p)=>{if(v)g.seen.add(p);});break;
      case 'scout':g.seen.add(g.key);g.seen.add(g.exit);break;
      case 'open':h.hp-=9;g.gold+=25;g.earned+=25;h.potions++;break;
    }
    return row[1]+' · '+row[2];
  }
  return {roles,relics,events,init,name,sprite,place,offer,eventId,bonus,random,extraGear,choices,resolve};
})();
if(typeof module!=='undefined') module.exports=Awakening;
