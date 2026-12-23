'use strict';

const Combat=(()=>{
  const D=typeof module==='undefined'?Dungeon:require('./dungeon.js');
  const G=typeof module==='undefined'?Growth:require('./progression.js');
  const F=typeof module==='undefined'?Depths:require('./depths.js');
  const directions=[1,D.W,-1,-D.W];

  // 瞄准、伤害提示和实际出手都走同一份计算。快照完成前不修改生命和等级。
  function hits(g,targets,skill,index) {
    const {basic,magic,armor}=G.stats(g), damage=new Map(), splash=new Set();
    for (const e of targets) {
      let n=basic;
      if(skill&&skill!=='shot') n=magic+({sweep:2,bash:armor,bolt:-1})[skill];
      else {
        if(g.role==='rogue'&&g.lastHit===e)n+=3;
        if(g.equip[0]==='twins' && g.lastHit===e) n+=4;
        if(g.skills.has('finish') && e.hp*2<=e.max) n+=3;
      }
      if(e.hp===e.max && g.skills.has('ignite')) {
        n+=2;
        if(g.skills.has('spread')) for(const d of directions) {
          const other=index.get(e.p+d);
          if(other) splash.add(other);
        }
      }
      damage.set(e,n);
    }
    for(const e of splash) damage.set(e,(damage.get(e)||0)+3);
    if(g.raid){
      const chief=F.boss(g);
      if(chief&&damage.has(chief))damage.set(chief,Math.min(damage.get(chief),chief.hp-F.threshold(g,chief)));
    }
    return damage;
  }
  const indexOf=g=>new Map(g.enemies.map(e=>[e.p,e]));
  function aim(g,id) {
    if(g.pending||g.status!=='playing'||(id==='shot'?g.role!=='ranger':!G.active(g).includes(id))||G.remaining(g,id)) return null;
    const index=indexOf(g),tiles=[],options=[];
    for(const d of directions) {
      for(let i=1;i<=(id==='bolt'?4:id==='shot'?3:1);i++) {
        const p=g.hero.p+i*d;
        if(!g.map[p]||!g.visible.has(p)) break;
        tiles.push(p);
        const target=index.get(p);
        if(target) {
          options.push({dir:d,target,damage:hits(g,[target],id,index)});
          break;
        }
      }
    }
    if(id==='sweep' && options.length) {
      const damage=hits(g,options.map(o=>o.target),id,index);
      for(const o of options) o.damage=damage;
    }
    return {id,tiles,options};
  }
  function plan(g,action) {
    const a=aim(g,action.skill);
    if(!a) return null;
    const choice=action.skill==='sweep'?a.options[0]:a.options.find(o=>o.dir===action.dir);
    return choice||null;
  }
  return {aim,plan,basic:(g,e)=>hits(g,[e],null,indexOf(g))};
})();
if(typeof module!=='undefined') module.exports=Combat;
