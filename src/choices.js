'use strict';

const Choices=(()=>{
  const $=id=>document.getElementById(id);
  const X=Awakening;
  const palette={普通:'#c4bece',稀有:'#71d7ff',史诗:'#cb90ff',传说:'#ffcb72'};
  function icon(name){
    const canvas=document.createElement('canvas');
    Art.icon(canvas,name);return canvas;
  }
  function create(tag,text,cls=''){
    const el=document.createElement(tag);
    el.textContent=text;el.className=cls;return el;
  }
  function select(seed,g,launch){
    const panel=$('selectRole'),input=$('roleSeed');
    let chosen;
    const pick=id=>{
      chosen=id;
      for(const b of $('roles').children)b.setAttribute('aria-pressed',b.dataset.role===id);
      $('enter').textContent=X.roles[id].name+' · 出发 →';
    };
    input.value=seed;
    $('shuffle').onclick=()=>{input.value=Math.floor(Math.random()*1000000);};
    $('roles').replaceChildren();
    for(const [id,r] of Object.entries(X.roles)){
      const card=create('button','','roleCard');
      card.dataset.role=id;card.style.setProperty('--accent',r.color);
      card.append(icon(id),create('strong',r.name),create('small','生命 '+r.hp+'　攻击 '+r.power),create('b',r.talent),create('span',r.desc));
      card.onclick=()=>pick(id);
      $('roles').append(card);
    }
    pick(X.roles[g?.role]?g.role:'knight');
    $('roleNote').textContent=g?'出发将替换自动档，三个手动档不受影响。':'种子范围 0 至 999999。相同种子生成相同的地牢。';
    $('enter').onclick=()=>{
      if(!input.reportValidity())return;
      panel.close();launch(Number(input.value),chosen);
    };
    panel.showModal();
  }
  function relicCard(id,choose,g){
    const [name,grade,desc,art]=X.relics[id];
    const card=create(choose?'button':'article','','relicCard');
    card.style.setProperty('--accent',palette[grade]);
    const detail=id==='phoenix'&&g.reborn?' · 已消耗':id==='hourglass'&&!choose?' · '+g.clock+'/5':'';
    card.append(create('small',grade+detail),icon(art),create('strong',name),create('span',desc));
    if(choose){
      card.append(create('b','选择此遗物'));card.onclick=()=>choose(id);
    }
    return card;
  }
  function show(g,decide){
    const panel=$('choice'),body=$('choiceBody'),pending=g.pending;
    panel.querySelector('.close').hidden=!!pending;
    panel.oncancel=e=>{if(pending)e.preventDefault();};
    const pick=id=>{panel.close();decide(id);};
    $('choiceStats').textContent='生命 '+g.hero.hp+' / '+g.hero.max+'　·　'+g.gold+' 金　·　药剂 '+g.hero.potions;
    $('choiceSub').textContent='第 '+g.floor+' 层　/　'+(pending==='relic'?'遗物回响':pending?'地牢奇遇':'守夜者档案');
    body.replaceChildren();
    if(pending==='trophy'){
      $('choiceSub').textContent=Adventure.region(g)+'　/　首领战利品';
      $('choiceTitle').textContent=Depths.info(g)[1]+'已被击败';
      const row=create('div','','relicGrid');
      for(const [id,[name,grade,desc,art]] of Object.entries(Depths.gifts)){
        const card=create('button','','relicCard');
        card.dataset.gift=id;
        card.style.setProperty('--accent',({blade:'#ffd581',heartseal:'#ff92a8',supply:'#7df0cd'})[id]);
        card.append(create('small',grade),icon(art),create('strong',name),create('span',desc),create('b','领取奖励'));
        card.onclick=()=>pick(id);row.append(card);
      }
      body.append(row,create('p','选择一项奖励，然后前往蓝色传送门。'));
    }else if(pending==='relic'){
      $('choiceTitle').textContent='选择一件遗物';
      const row=create('div','','relicGrid');
      for(const id of X.offer(g))row.append(relicCard(id,pick,g));
      body.append(row,create('p','选定后立即生效，持续到这次冒险结束。'));
    }else if(pending){
      const [name,desc,art]=X.events[pending];
      $('choiceTitle').textContent=name;
      const cover=create('div','','eventArt');
      cover.append(icon(art),create('p',desc));body.append(cover);
      for(const [id,label,detail,reason] of X.choices(g)){
        const b=create('button','','eventOption');
        b.dataset.option=id;b.disabled=!!reason;
        b.append(create('strong',label),create('span',detail),create('b',reason||'→'));
        b.onclick=()=>pick(id);body.append(b);
      }
    }else{
      const r=X.roles[g.role];
      $('choiceTitle').textContent=X.name(g)+' · '+(r?.talent||'经典模式');
      body.append(create('p',r?r.desc:'这段旧版冒险沿用原有规则。开始新冒险即可选择职业和遗物。'));
      if(r&&!g.relics.length)body.append(create('p','每层首次开箱可从三件遗物中选择一件。走上紫色问号，探索本层奇遇。'));
      const row=create('div','','relicGrid');
      for(const id of g.relics)row.append(relicCard(id,null,g));
      body.append(row);
    }
    panel.showModal();
    $('choiceTitle').tabIndex=-1;
    $('choiceTitle').focus({preventScroll:true});
    panel.scrollTop=0;
  }
  function profile(g){
    Art.icon(document.querySelector('.profile canvas'),X.sprite(g));
    $('roleName').textContent=X.name(g);
    $('shoot').hidden=g.role!=='ranger';
    const book=$('relicBook');
    book.replaceChildren(create('span',g.role==='classic'?'经典模式':'遗物 '+g.relics.length));
    for(const id of g.relics)book.append(icon(X.relics[id][3]));
    book.title='职业天赋与遗物 · T';
  }
  return {select,show,profile};
})();
