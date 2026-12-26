'use strict';

(() => {
  const $=id=>document.getElementById(id);
  const D=Dungeon;
  const newSeed=()=>Math.floor(Math.random()*1000000);
  const params=new URLSearchParams(location.search);
  let g, audio, muted=false, walkTimer, toastTimer;
  let aim=null;
  const G=Growth;
  for(const canvas of document.querySelectorAll('[data-art]')) Art.icon(canvas,canvas.dataset.art);
  for(const dialog of document.querySelectorAll('dialog')) {
    dialog.querySelector('.close').onclick=()=>dialog.close();
  }
  function tone(notes) {
    if(muted || !window.AudioContext) return;
    try {
      audio??=new AudioContext();
      if(audio.state==='suspended') audio.resume().catch(()=>{});
      notes.forEach((hz,i)=>{
        const t=audio.currentTime+i*.085;
        const oscillator=audio.createOscillator(), gain=audio.createGain();
        oscillator.type='triangle';
        oscillator.frequency.setValueAtTime(hz,t);
        oscillator.frequency.exponentialRampToValueAtTime(hz*.85,t+.1);
        gain.gain.setValueAtTime(.08,t);
        gain.gain.exponentialRampToValueAtTime(.001,t+.16);
        oscillator.connect(gain).connect(audio.destination);
        oscillator.start(t);oscillator.stop(t+.17);
      });
    } catch { muted=true; }
  }
  function toast(message) {
    clearTimeout(toastTimer);
    $('toast').textContent=message;
    toastTimer=setTimeout(()=>{$('toast').textContent='';},1600);
  }
  function render(before) {
    const h=g.hero;
    Choices.profile(g);
    const stats=G.stats(g);
    const explored=g.map.reduce((n,walk,i)=>n+Number(walk && g.seen.has(i)),0);
    const total=g.map.reduce((a,b)=>a+b,0);
    const fields={
      floor:'第 '+g.floor+' 层',region:Adventure.region(g),turn:'回合 '+g.turn,
      level:'Lv. '+h.level, gold:g.gold, hpText:h.hp+' / '+h.max,xpText:h.xp+' / '+h.need+' XP',
      power:stats.power,armor:stats.armor,potions:h.potions,progress:Math.floor(explored/total*100)+'%',
      objective:g.unlocked?'进入传送门':g.raid?'击败'+Depths.info(g)[1]:g.floor===3?'击败深渊守卫':'寻找古钥',
      kills:'击败 '+g.kills,seed:'SEED  '+String(g.seed).padStart(6,'0')
    };
    for(const [id,value] of Object.entries(fields)) $(id).textContent=value;
    $('hp').style.width=h.hp/h.max*100+'%';
    $('xp').style.width=h.xp/h.need*100+'%';
    $('drink').title='饮用药剂，恢复 '+stats.potion+' 生命，消耗 1 回合';
    $('power').parentElement.title='常规普攻伤害 '+stats.basic;
    $('available').textContent=G.points(g);
    $('available').hidden=!G.points(g);
    bar();
    const guardian=g.enemies.find(e=>e.type==='lord' && (g.visible.has(e.p)||g.raid&&e.alert));
    $('terrainGuide').hidden=!g.raid;
    const warning=g.raid?.mark!=null?Depths.skill(g)+' · 下次敌方行动命中红格':'';
    $('warning').hidden=!warning;
    $('warning').textContent=warning;
    if(g.raid?.poison)$('turn').textContent+=' · 中毒 '+g.raid.poison;
    $('boss').classList.toggle('charged',!!warning);
    $('boss').classList.toggle('enraged',g.raid?.phase>1);
    $('boss').hidden=!guardian;
    if (guardian) {
      $('bossHp').style.width=guardian.hp/guardian.max*100+'%';
      $('bossName').textContent=guardian.name+(g.raid?' · '+['','Ⅰ','Ⅱ','Ⅲ'][g.raid.phase]:'')+'　'+guardian.hp+' / '+guardian.max;
    }
    Art.icon($('objectiveIcon'),g.unlocked?'crystal':g.raid?Depths.info(g)[2]:g.floor===3?'lord':'key');
    $('log').replaceChildren(...g.log.map(entry=>{
      const row=document.createElement('div');
      row.textContent=entry.text;
      row.className=entry.kind;
      return row;
    }));
    $('log').scrollTop=0;
    if(before!==false)View.update(g,before);
  }
  function bar() {
    if(!g)return;
    const skills=G.active(g);
    $('hotbar').replaceChildren(...[0,1].map(k=>{
      const id=skills[k],b=document.createElement('button');
      const cd=id?G.remaining(g,id):0;
      b.className=!id?'vacant':aim?.id===id?'primary':'';
      b.innerHTML='<kbd>'+(k+1)+'</kbd>'+(id?'<canvas></canvas>'+(cd?'冷却 '+cd:G.skills.get(id).name):'未学习');
      if(id)Art.icon(b.querySelector('canvas'),G.skills.get(id).icon);
      b.title=id?G.skills.get(id).desc:'打开技能树';
      b.disabled=cd>0;
      b.onclick=()=>target(k);
      return b;
    }));
  }
  function cancelAim() {
    aim=null;View.aim(null);
    $('aimHint').hidden=true;
    bar();
  }
  function target(k) {
    stopWalk();
    if(g.status!=='playing')return;
    const id=k==='shot'?'shot':G.active(g)[k];
    if(!id)return inventory(1);
    if(aim?.id===id) {
      if(id==='sweep')cast(aim.options[0]);
      else cancelAim();
      return;
    }
    cancelAim();
    if(G.remaining(g,id))return toast('还需等待 '+G.remaining(g,id)+' 回合');
    const preview=Combat.aim(g,id);
    if(!preview.options.length)return toast('范围内没有可攻击的敌人');
    aim=preview;
    View.aim(aim);
    $('toast').textContent='';
    $('aimHint').textContent=(id==='shot'?'射击':G.skills.get(id).name)+' · '+(id==='sweep'?'再次按 '+(k+1)+' 或点目标':'方向键或点目标')+' · 点击此处取消';
    $('aimHint').hidden=false;
    bar();
  }
  function cast(option) {
    if(!option) return;
    const skill=aim.id;
    cancelAim();
    act({skill,dir:option.dir});
  }
  $('aimHint').onclick=cancelAim;
  function inventory(page) {
    stopWalk();
    cancelAim();
    if(g.status!=='camp' && g.status!=='playing')return recap();
    $('bag').querySelector('i').hidden=true;
    $('toast').textContent='';
    Camp.open(g,page,text=>{
      Adventure.log(g,text,'gold');
      Archive.auto(g);
      render(false);
      tone([524,784]);
    },()=>act('depart'));
  }
  $('tree').onclick=()=>inventory(1);
  $('bag').onclick=()=>inventory(0);
  function stopWalk() { clearTimeout(walkTimer); }
  function begin(seed,role,depth=5) {
    const next=depth===5?Adventure.campaign(seed,role):Adventure.start(seed,role);
    tone([330,494,660]);
    Archive.auto(next);
    showGame(next,false);
  }
  function showGame(game,restored) {
    document.body.classList.remove('atTitle');
    stopWalk();
    for(const dialog of [$('camp'),$('modal'),$('choice')]) if(dialog.open) dialog.close();
    g=game;
    $('bag').querySelector('i').hidden=true;
    cancelAim();
    $('toast').textContent='';
    render();
    if(g.pending) Choices.show(g,decide);
    else if(g.status==='camp') inventory(2);
    else if(g.status!=='playing') recap();
    else if(Archive.warning) toast('自动存档暂停，请打开存档面板');
    else if(restored) toast('已续玩 · 第 '+g.floor+' 层 · 回合 '+g.turn);
  }
  function archive() {
    stopWalk();
    cancelAim();
    Archive.open(g,game=>showGame(game,true));
  }
  $('archive').onclick=archive;
  $('campSave').onclick=archive;
  $('choiceSave').onclick=archive;
  function decide(id){
    if(!Adventure.decide(g,id))return Choices.show(g,decide);
    Archive.auto(g);render();tone([494,660,988]);
    if(g.pending)Choices.show(g,decide);
    else toast(g.log[0].text);
  }
  // 连按 Esc 时浏览器会跳过 cancel 拦截直接关闭对话框。奖励未选、营地未离开时重新打开。
  $('choice').addEventListener('close',()=>{
    if(g?.pending&&!$('choice').open)Choices.show(g,decide);
  });
  $('camp').addEventListener('close',()=>{
    if(g?.status==='camp'&&!$('camp').open&&!document.body.classList.contains('atTitle'))inventory(2);
  });
  $('relicBook').onclick=()=>{stopWalk();cancelAim();Choices.show(g,decide);};
  $('shoot').onclick=()=>target('shot');
  function title(game){
    stopWalk();
    g=game;
    document.body.classList.add('atTitle');
    const resume=$('resumeRun');
    resume.hidden=!g;
    resume.classList.toggle('featured',!!g);
    $('newRun').classList.toggle('featured',!g);
    $('newRun').lastChild.textContent=g?'新的冒险':'开始冒险';
    if(g){
      Art.icon(resume.querySelector('canvas'),Awakening.sprite(g));
      resume.querySelector('span').firstChild.textContent=['won','lost'].includes(g.status)?'查看结算':'继续冒险';
      resume.querySelector('small').textContent=Awakening.name(g)+' · '+g.floor+'/'+g.depth+' 层 · 回合 '+g.turn;
    }
  }
  $('resumeRun').onclick=()=>showGame(g,true);
  $('newRun').onclick=()=>Choices.select(newSeed(),g,begin);
  $('loadRun').onclick=archive;
  $('guide').onclick=()=>$('help').click();
  $('soundSwitch').onclick=()=>$('audio').click();
  function popup(title,lines) {
    stopWalk();
    cancelAim();
    $('heading').textContent=title;
    $('body').replaceChildren();
    for(const text of lines) {
      const p=document.createElement('p');
      p.textContent=text;
      $('body').append(p);
    }
    $('modal').showModal();
  }
  function button(text,fn,primary=false) {
    const b=document.createElement('button');
    b.textContent=text;
    b.classList.toggle('primary',primary);
    b.onclick=()=>{
      if (fn()!==false) $('modal').close();
    };
    $('body').append(b);
  }
  function recap() {
    if(g.status==='camp')return inventory(2);
    const won=g.status==='won';
    popup(won?'逃离深渊':'倒在了第 '+g.floor+' 层',[
      won?'传送门在你身后合拢。'+Awakening.name(g)+'带着宝藏重见天光。':'火光渐暗。可以换一条路线，或提前饮用药剂。',
      Awakening.name(g)+' · 遗物 '+(g.relics.map(id=>Awakening.relics[id][0]).join('、')||'无'),
      g.turn+' 回合 · 击败 '+g.kills+' 只敌人 · 金币 '+g.gold,
      '冒险所得 '+g.earned+' 金 · 消费 '+g.spent+' 金',
      '装备 · '+(g.equip.filter(Boolean).map(id=>G.items.get(id).name).join('、')||'无'),
      '技能 · '+([...g.skills].map(id=>G.skills.get(id).name).join('、')||'无'),
      '得分 '+Adventure.score(g)+' · 地图种子 '+g.seed
    ]);
    button('再玩同一局',()=>begin(g.seed,g.role,g.depth),true);
    button('新地图',()=>Choices.select(newSeed(),g,begin));
    button('主菜单',()=>title(g));
    button('存档',()=>{archive();return false;});
  }
  function act(action) {
    if(document.querySelector('dialog[open]')) return false;
    if(g.status!=='playing' && !(g.status==='camp'&&action==='depart')) {recap();return false;}
    const before={floor:g.floor,p:g.hero.p,monsters:new Map(g.enemies.map(e=>[e,e.p]))};
    if(!Adventure.act(g,action)) {
      if(action==='drink') toast(!g.hero.potions?'没有药剂了':'生命已满');
      return false;
    }
    Archive.auto(g);
    render(before);
    if(g.pending){
      stopWalk();tone([392,523,784]);Choices.show(g,decide);return false;
    }
    if(g.status==='camp'){
      tone([330,494,660]);
      inventory(2);
      return false;
    }
    if(g.status!=='playing') {
      tone(g.status==='won'?[440,554,659,880]:[240,180,110]);
      recap();return false;
    }
    if(g.floor!==before.floor) {
      toast('第 '+g.floor+' 层 · '+Adventure.region(g));
      tone([330,494,660]);return false;
    }
    if(g.turn>0 && $('toast').textContent.startsWith('第 ')) $('toast').textContent='';
    const loot=g.events.find(e=>e.gear);
    if(loot){
      $('bag').querySelector('i').hidden=!!loot.extra;
      toast(G.items.get(loot.gear).name+(loot.extra?' · 重复折价 +'+loot.extra+' 金':' · 已入包，按 B 查看'));
    }
    if(g.events.some(e=>e.kind==='loot'||e.kind==='heal')) tone([660,880]);
    else if(g.events.length) tone([155,84]);
    if(g.hero.p===g.exit && !g.unlocked) toast(g.raid?'先击败'+Depths.info(g)[1]:g.floor===3?'先击败深渊守卫':'传送门需要古钥');
    if(g.raid?.mark!=null){tone([246,185]);return false;}
    return g.events.length===0&&!(g.terrain?.[g.hero.p]>1);
  }
  function manual(action) {
    stopWalk();
    if(aim) {
      cast(aim.options.find(o=>o.dir===action));
      return;
    }
    act(action);
  }
  $('scene').onclick=e=>{
    stopWalk();
    if(aim)return cast(aim.options.find(o=>o.target.p===View.pick(e)));
    if(g.status!=='playing') return recap();
    const path=View.select(e);
    if(!path) return;
    let i=1;
    function walk() {
      if(!act(path[i]-g.hero.p)) return;
      i++;
      if(i<path.length && !g.enemies.some(e=>e.alert && g.visible.has(e.p))) walkTimer=setTimeout(walk,145);
    }
    walk();
  };
  $('terrainGuide').onclick=()=>{
    popup('地形与路径代价',Object.entries(Depths.ground).map(([cost,[name,,effect]])=>name+' · 代价 '+cost+'　'+effect).concat('代价表示通行风险。每移动一格消耗一回合。点击已探索区域会优先选择总代价较低的路线。蝙蝠飞越地形，熔岩巨兽无视熔岩。'));
    button('返回地牢',()=>{},true);
  };
  $('help').onclick=()=>{
    popup('冒险手册',[
      '方向键或 WASD 移动，朝相邻敌人移动即可攻击。点击已探索地面可自动行走，遇敌会停步。每次行动后敌人行动一次。',
      '踩上宝箱获得装备，B 穿戴。Q 喝药，空格等待。K 学习技能，出生和升级各得 1 点，最多 5 点。敌人警戒时不能换装加点。',
      '按 1、2 瞄准主动技。方向键或点选敌人施放，横扫可再次按快捷键确认。Esc 取消。第二座营地可洗点。',
      '每层首次开箱选择遗物。走到紫色问号触发奇遇。T 查看天赋和遗物，游侠可按 R 射击。旧档沿用经典规则。',
      '按 L 打开存档。每回合和整备操作后自动保存，重新打开后选择继续冒险。重开或读档前可先写入三个手动档之一。',
      '新冒险有五层。每层击败首领，选择奖励后进蓝色传送门。首领蓄力时移出红格。旧三层冒险先找古钥，第三层击败深渊守卫。',
      '青色沼泽让追兵靠近，银尖刺扣 3 血，绿色毒池持续两轮，橙色熔岩扣 6 血。点击地图自动绕险，点「地形图例」查看详情。',
      'F1 查看完整地图的寻路对比与生成回放，不消耗回合。右上角重开按钮可输入种子重玩指定地图。'
    ]);
    button(document.body.classList.contains('atTitle')?'返回主菜单':'继续冒险',()=>{},true);
  };
  $('reset').onclick=()=>{
    popup('重新冒险',['新冒险会替换自动存档，已有手动档保留。可沿用本局种子，或输入 0 到 999999 之间的整数。']);
    const input=document.createElement('input');
    input.type='number';input.min='0';input.max='999999';input.required=true;input.value=g.seed;
    input.setAttribute('aria-label','地图种子');
    $('body').append(input);
    button('按种子开始',()=>{
      if(!input.reportValidity()) return false;
      Choices.select(Number(input.value),g,begin);
    },true);
    button('随机新地图',()=>Choices.select(newSeed(),g,begin));
    button('返回主菜单',()=>title(g));
  };
  $('debug').onclick=()=>{stopWalk();cancelAim();Lab.open(g);};
  $('audio').onclick=()=>{
    muted=!muted;
    $('soundSwitch').textContent='音效 · '+(muted?'关':'开');
    $('audio').setAttribute('aria-pressed',!muted);
    tone([440,660]);
  };
  $('drink').onclick=()=>manual('drink');
  for(const b of document.querySelectorAll('[data-action]')) {
    b.onclick=()=>manual(Number(b.dataset.action)||b.dataset.action);
  }
  const keys={KeyW:-D.W,ArrowUp:-D.W,KeyS:D.W,ArrowDown:D.W,KeyA:-1,ArrowLeft:-1,
    KeyD:1,ArrowRight:1,Space:'wait',KeyQ:'drink'};
  let last=0;
  window.addEventListener('keydown',e=>{
    if($('selectRole').open||$('choice').open||document.body.classList.contains('atTitle')){
      if(e.code==='F1')e.preventDefault();
      if(e.code==='KeyL'&&!e.repeat&&!e.altKey&&!e.metaKey&&!e.ctrlKey&&!$('archives').open&&!$('modal').open&&!$('selectRole').open)archive();
      return;
    }
    if($('archives').open) {
      if(e.code==='F1')e.preventDefault();
      return;
    }
    if(e.code==='KeyL'&&!e.repeat&&!e.altKey&&!e.ctrlKey&&!e.metaKey&&!$('confirmAction').open&&!$('modal').open&&!$('lab').open){
      e.preventDefault();
      archive();
      return;
    }
    if(e.code==='F1') {
      e.preventDefault();
      if(e.repeat || $('modal').open || $('camp').open) return;
      if($('lab').open) $('lab').close();
      else $('debug').click();
      return;
    }
    if(document.querySelector('dialog[open]') || e.altKey || e.ctrlKey || e.metaKey) return;
    if(e.code==='Escape') {stopWalk();cancelAim();return;}
    if(e.code==='KeyT'&&!e.repeat)return $('relicBook').click();
    if(e.code==='KeyR'&&!e.repeat&&g.role==='ranger')return target('shot');
    if(['KeyB','KeyK','Digit1','Digit2','Numpad1','Numpad2'].includes(e.code)) {
      if(e.repeat)return;
      if(e.code.startsWith('Key')) inventory(e.code==='KeyB'?0:1);
      else target(Number(e.code.at(-1))-1);
      return;
    }
    if(!Object.hasOwn(keys,e.code)) return;
    e.preventDefault();
    if(e.repeat && (performance.now()-last<125 || e.code==='KeyQ')) return;
    last=performance.now();
    manual(keys[e.code]);
  });
  window.addEventListener('blur',stopWalk);
  const requested=/^\d{1,6}$/.test(params.get('seed'))?Number(params.get('seed')):null;
  const saved=Archive.initial(requested);
  if(requested===null)title(saved);
  else if(saved)showGame(saved,true);
  else begin(requested,'knight');
})();
