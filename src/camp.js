'use strict';

const Camp=(()=>{
  const $=id=>document.getElementById(id), G=Growth;
  const panel=$('camp'), confirm=$('confirmAction');
  const rootNames=['剑术','守护','秘火'];
  const tabs=['装备背包','技能树','灰灯行商'];
  const icon=id=>'<canvas data-glyph="'+id+'" aria-hidden="true"></canvas>';
  const button=(op,id,text,disabled=false,cls='')=>'<button data-op="'+op+'" data-id="'+id+'" class="'+cls+'" '+(disabled?'disabled':'')+'>'+text+'</button>';
  let g,tab,notify,depart,selling=false;
  const resting=()=>g.status==='camp';

  // 低分辨率分层绘制营地夜景。随机序列只用于装饰。
  function landscape() {
    const ctx=$('landscape').getContext('2d'),rand=Dungeon.random(1986);
    ctx.imageSmoothingEnabled=false;
    const box=(x,y,w,h,color)=>{ctx.fillStyle=color;ctx.fillRect(x,y,w,h);};
    const sky=ctx.createLinearGradient(0,0,0,58);
    ['#12112e','#563674','#ce6d78','#f7af65'].forEach((v,i)=>sky.addColorStop(i/3,v));
    box(0,0,480,62,sky);
    for(let i=0;i<155;i++) box(rand(0,480),rand(1,34),1,1,'#f1e6daaa');
    for(let i=-9;i<=9;i++){
      const half=Math.round(Math.sqrt(85-i*i));
      box(277-half,17+i,half*2,1,'#ffe4a0');
    }
    for(const [height,tint,freq] of [[32,'#795186',17],[40,'#493761',31],[52,'#282441',13]]) {
      let drift=0;
      for(let x=0;x<480;x++){
        drift=Math.min(6,Math.max(-6,drift+rand(-1,1)));
        const y=Math.round(height+drift+Math.sin(x/freq)*6+Math.sin(x/9)*4);
        box(x,y,1,64,tint);
      }
    }
    function pine(x,h,y) {
      const color='#151529';
      box(x-1,y-h,2,h,color);
      for(let j=0;j<4;j++)for(let k=0;k<h/5;k++){
        const w=Math.floor(k*.8+j*.65);
        box(x-w,y-h+Math.round(j*h*.21)+k,w*2+1,1,color);
      }
    }
    for(let x=0;x<480;x+=rand(4,12)){
      if(x<230 || x>433)pine(x,rand(21,60),62);
      else if(x<308||x>391)pine(x,rand(10,28),56);
    }
    for(let x=0;x<480;x++) box(x,55+rand(-1,1),1,10,'#141426');
    // 帐篷、吊灯、行商和篝火
    for(let i=0;i<26;i++){
      box(333-i,28+i,2*i+31,1,i<3?'#ffcd75':'#883545');
      box(333-i,28+i,2*i+1,1,'#e3874c');
      box(333+i,28+i,2,1,'#ffd18d');
      box(333+12+i,28+i,1,1,'#bc5250');
      box(333+27+i,28+i,2,1,'#ed9257');
      const w=Math.floor(i*.53);
      box(333-w,28+i,2*w+1,1,'#421e32');
    }
    box(332,20,2,12,'#ebaa5d');box(334,20,10,5,'#e04e45');
    box(381,29,2,26,'#48262e');box(379,30,12,2,'#332031');
    box(387,31,1,7,'#2b1d22');box(384,37,7,9,'#633930');box(385,38,5,6,'#ffdb6e');
    Art.draw(ctx,'chest',355,56,.9);
    Art.draw(ctx,'trader',372,56,1.4);
    Art.draw(ctx,'fire',404,56,1.8);
    for(const [x,y] of [[404,50],[387,40],[333,49]]){
      const glow=ctx.createRadialGradient(x,y,0,x,y,19);
      glow.addColorStop(0,'#ff8d3199');glow.addColorStop(1,'#ff8d3100');
      ctx.globalCompositeOperation='lighter';box(x-20,y-20,40,40,glow);ctx.globalCompositeOperation='source-over';
    }
  }
  function profile(){
    const h=g.hero,st=G.stats(g);
    $('loadout').innerHTML='<div class="portrait">'+icon(Awakening.sprite(g))+'<div><h2>'+Awakening.name(g)+'</h2><b>Lv. '+h.level+'</b></div></div>'+
      '<div class="vital"><div style="width:'+h.hp/h.max*100+'%"></div><b>'+h.hp+' / '+h.max+'</b></div>'+
      '<div class="numbers"><span>攻击 <b>'+st.power+'</b></span><span>护甲 <b>'+st.armor+'</b></span>'+
      '<span>普攻 <b>'+st.basic+'</b></span><span>药剂 <b>'+h.potions+'</b></span></div>'+
      '<div class="kit">'+G.slots.map((name,k)=>{
        const item=G.items.get(g.equip[k]);
        return '<div>'+icon(item?.icon||['sword','shield','watch'][k])+'<div><small>'+name+'</small><b>'+(item?.name||'未穿戴')+'</b></div></div>';
      }).join('')+'</div>';
  }
  function gearRow(i,mode) {
    const equipped=g.equip.includes(i.id);
    const attr=i.slot!==null;
    let act,tag='',detail='';
    if(mode==='buy') {
      const reason=G.unavailable(g,i.id);
      act=button('buy',i.id,reason||'购买',!!reason,'primary');
      tag=i.price+' 金 · 余 '+g.stock.get(i.id);
    } else if(mode==='sell'){
      act=button('sell',i.id,'出售');
      tag=i.sell+' 金';
    } else {
      act=button('wear',i.id,equipped?'卸下':'穿戴',!G.mutable(g),equipped?'':'primary');
      tag=(equipped?'已穿戴 · ':'')+'售价 '+i.sell+' 金';
    }
    if(attr && !equipped && mode!=='sell'){
      const current=G.items.get(g.equip[i.slot]), alt=g.equip.slice();
      alt[i.slot]=i.id;
      const a=G.stats(g),b=G.stats(g,alt);
      const diff=[['basic','普攻'],['armor','护甲'],['magic','技能基础伤害'],['potion','药效']]
        .filter(([k])=>a[k]!==b[k]).map(([k,name])=>name+' '+a[k]+' → '+b[k]);
      detail='<small>当前'+G.slots[i.slot]+' · '+(current?.name||'空槽')+(diff.length?'　'+diff.join('　'):'')+'</small>';
    }
    return '<div class="merch '+(equipped?'worn':'')+'">'+icon(i.icon)+'<div class="desc"><b class="'+(i.price===24?'rare':'')+'">'+i.name+'</b><em>'+tag+'</em><p>'+i.desc+'</p>'+detail+'</div>'+act+'</div>';
  }
  function bag(){
    let html='<div class="line"><b>装备收藏　'+g.bag.size+' / 9</b><small>同槽替换后，旧装备留在背包</small></div>';
    for(const [slot,title] of G.slots.entries()){
      const pool=G.gear.filter(i=>i.slot===slot && g.bag.has(i.id));
      html+='<h3>'+title+'</h3>'+(pool.length?pool.map(i=>gearRow(i,'bag')).join(''):
        '<div class="empty">'+icon(['sword','shield','watch'][slot])+'第'+['一','二','三'][slot]+'层的首个宝箱必出'+title+'</div>');
    }
    return html;
  }
  function tree(){
    const node=s=>{
      const known=g.skills.has(s.id);
      const need=s.parent&&!g.skills.has(s.parent);
      const text=known?'已学习':need?'需'+G.skills.get(s.parent).name:!G.points(g)?'点数不足':'学习 · 1 点';
      const key=G.active(g).indexOf(s.id);
      return button('learn',s.id,icon(s.icon)+'<span>'+s.name+'<small>'+(s.interval?'主动'+(key>=0?' ['+(key+1)+']':'')+' · 间隔 '+G.cooldown(g,s.id):'被动')+'</small></span>'+
        '<span class="effect">'+s.desc+'</span><em>'+text+'</em>',known||need||!G.points(g)||!G.mutable(g),'node '+(known?'known':''));
    };
    const all=[...G.skills.values()];
    return '<div class="talents">'+all.filter(s=>!s.parent).map((root,k)=>
      '<section><h3>'+rootNames[k]+'</h3>'+node(root)+'<div class="branches">'+
      all.filter(s=>s.parent===root.id).map(node).join('')+'</div></section>').join('')+'</div>';
  }
  function store(){
    let html='<div class="line"><b>灰灯行商</b><div>'+button('shop','buy','买入',false,selling?'':'primary')+button('shop','sell','出售',false,selling?'primary':'')+'</div></div>';
    if(selling){
      const spare=G.gear.filter(i=>g.bag.has(i.id)&&!g.equip.includes(i.id));
      return html+(spare.map(i=>gearRow(i,'sell')).join('')||'<div class="empty">没有闲置装备。可先去背包卸下装备。</div>');
    }
    for(const [k,slot] of G.slots.entries()){
      const offer=G.gear.find(i=>i.slot===k&&g.stock.has(i.id));
      html+=offer?gearRow(offer,'buy'):'<div class="empty">'+slot+'已集齐</div>';
    }
    html+='<h3>补给与服务</h3><div class="services">';
    for(const id of g.stock.keys()) if(G.items.get(id).slot===null)html+=gearRow(G.items.get(id),'buy');
    return html+'</div>';
  }
  function render(message=''){
    profile();
    $('campNav').innerHTML='<div>'+tabs.slice(0,resting()?3:2).map((name,k)=>button('tab',k,name,false,k===tab?'primary':'')).join('')+
      '</div><div class="funds">'+icon('coin')+'<b>'+g.gold+' 金</b>'+icon('rune')+'<b>'+G.points(g)+' 技能点</b></div>';
    $('campPanel').innerHTML=[bag,tree,store][tab]();
    $('feedback').textContent=message||(!G.mutable(g)?'敌人正在追击，脱战后可调整装备和技能。':
      ['开箱自动入包。穿戴不消耗回合。','先学根节点，再任选分支。每级获得 1 点，最多 5 点。',
      selling?'仅可出售未穿戴装备，卖出后不支持回购。':'购入后请在背包穿戴。离营后无法返回。'][tab]);
    $('leave').textContent=resting()?'前往'+Adventure.region(g,g.floor+1)+'  →':'返回地牢';
    panel.querySelectorAll('[data-glyph]').forEach(c=>Art.icon(c,c.dataset.glyph));
  }
  function ask(title,info,ok,label) {
    $('confirmTitle').textContent=title;
    $('confirmInfo').textContent=info;
    $('accept').textContent=label;
    $('accept').onclick=()=>{confirm.close();ok();};
    confirm.showModal();
  }
  function open(game,page,update,onDepart) {
    g=game;tab=page;notify=update;depart=onDepart;selling=false;
    $('campTitle').textContent=resting()?'守夜营地':'行前整备';
    $('campSub').textContent=resting()?'第 '+g.floor+' 座营地　/　下一层 · '+Adventure.region(g,g.floor+1):'第 '+g.floor+' 层　/　'+Adventure.region(g);
    panel.querySelector('.close').hidden=resting();
    landscape();
    render();
    panel.showModal();
    panel.querySelector('#campNav .primary').focus({preventScroll:true});
    $('campPanel').scrollTop=0;
    panel.scrollTop=0;
  }
  function change(op,id,notice) {
    if(!G[op](g,id)) return;
    render(notice);
    notify(notice);
  }
  panel.addEventListener('click',e=>{
    const b=e.target.closest('button[data-op]');
    if(!b||b.disabled||confirm.open)return;
    const {op,id}=b.dataset;
    const item=G.items.get(id),skill=G.skills.get(id);
    if(op==='tab'||op==='shop'){
      if(op==='tab')tab=Number(id);
      selling=op==='shop'&&id==='sell';
      render();$('campPanel').scrollTop=0;
    }else if(op==='wear') change(op,id,(g.equip.includes(id)?'卸下':'穿戴')+item.name+'。');
    else if(op==='learn') ask('学习「'+skill.name+'」',skill.desc+' 将花费 1 点技能点。',()=>change(op,id,'已学习'+skill.name+'。'),'确认学习');
    else if(op==='sell') ask('出售「'+item.name+'」','获得 '+item.sell+' 金币。卖出后无法回购。',()=>change(op,id,'已出售'+item.name+'。'),'确认出售');
    else if(op==='buy'){
      const purchase=()=>change(op,id,'已购买'+item.name+'。'+(item.slot!==null?'请到背包穿戴。':''));
      if(id==='reset')ask('重置技能','消耗 12 金币，退还 '+g.skills.size+' 点技能点。本局只能重置一次。',purchase,'确认重置');
      else purchase();
    }
  });
  panel.oncancel=e=>{if(resting())e.preventDefault();};
  panel.onkeydown=e=>{
    if(!confirm.open && ['KeyB','KeyK'].includes(e.code)){
      e.preventDefault();
      if(!e.repeat) panel.querySelector('[data-op="tab"][data-id="'+(e.code==='KeyB'?0:1)+'"]').click();
    }
  };
  $('leave').onclick=()=>{
    if(!resting())return panel.close();
    ask('离开守夜营地','下一层 · '+Adventure.region(g,g.floor+1)+'。'+(G.points(g)?'还有 '+G.points(g)+' 点技能点可分配。':'')+'出发后商店关闭。',()=>{
      panel.close();depart();
    },'出发');
  };
  return {open};
})();
