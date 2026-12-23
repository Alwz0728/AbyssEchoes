'use strict';

const Lab = (() => {
  const $=id=>document.getElementById(id);
  const D=Dungeon, c=$('graph').getContext('2d');
  const slider=$('slider');
  let game, mode, method, subject, runs, timer;
  function tile(p,color,margin=1) {
    c.fillStyle=color;
    c.fillRect(D.xOf(p)*15+margin,D.yOf(p)*15+margin,15-2*margin,15-2*margin);
  }
  function draw() {
    c.fillStyle='#0c0b16';
    c.fillRect(0,0,c.canvas.width,c.canvas.height);
    const n=Number(slider.value);
    $('position').textContent=n+' / '+slider.max;
    if(mode==='paths') {
      const run=runs[method];
      game.map.forEach((walk,p)=>{ if(walk) tile(p,game.terrain?.[p]>1?Depths.ground[game.terrain[p]][1]:'#38364d'); });
      for(const [p,step] of run.added) if(step<=n) tile(p,'#dbac51',3);
      for(const p of run.expanded.slice(0,n)) tile(p,'#536ebe',3);
      for(const e of game.enemies) if(e!==subject) tile(e.p,'#a1729f',3);
      if(n===run.expanded.length) {
        for(const p of run.path) tile(p,'#6ee4bf',4);
      }
      tile(subject.p,'#ff6172',2);
      tile(game.hero.p,'#fffbc7',1);
    } else {
      const rooms=game.rooms.length;
      game.rooms.slice(0,n).forEach((room,i)=>{
        for(const p of room.tiles) tile(p,i===n-1?'#746398':'#484461');
        tile(room.center,'#ffdb6e',3);
      });
      for(const link of game.links.slice(0,Math.max(0,n-rooms))) {
        for(const p of link.tiles) tile(p,link.extra?'#e49561':'#77cab3',4);
      }
      $('legend').textContent=n<=rooms?'紫色为 BSP 叶区生成的房间，金色为中心。':
        '绿色为 Kruskal 选中的通道，橙色为额外连接。';
    }
  }
  function stop() {
    clearInterval(timer);
    timer=null;
    $('play').textContent='播放';
  }
  function choose(name) {
    stop();
    method=name;
    for(const b of $('compare').children) b.classList.toggle('primary',b.dataset.name===name);
    slider.max=mode==='paths'?runs[name].expanded.length:game.rooms.length+game.links.length;
    slider.value=slider.max;
    draw();
  }
  function switchTo(next) {
    mode=next;
    $('paths').classList.toggle('primary',mode==='paths');
    $('layout').classList.toggle('primary',mode==='layout');
    $('compare').replaceChildren();
    if(mode==='paths') {
      const blocked=new Set(game.enemies.filter(e=>e!==subject).map(e=>e.p));
      runs={};
      for(const name of ['A*','BFS','Dijkstra']) {
        const start=performance.now();
        const run=D.search(game.map,subject.p,game.hero.p,name,blocked,true,Depths.weights(game,subject));
        const ms=performance.now()-start;
        runs[name]=run;
        const button=document.createElement('button');
        button.dataset.name=name;
        button.textContent=name+' · '+(run.path.length?run.path.length-1+' 步':'无路');
        if(game.raid&&run.path.length){
          const label=document.createElement('b');
          label.textContent='总代价 '+run.cost;button.append(label);
        }
        const small=document.createElement('small');
        small.textContent=run.expanded.length+' 节点 / '+(ms===0?'<0.1':ms.toFixed(2))+' ms';
        button.append(small);
        button.onclick=()=>choose(name);
        $('compare').append(button);
      }
      $('labCaption').textContent='模拟'+subject.name+'追击'+Awakening.name(game)+'，点选红色或紫色单位可切换起点。';
      $('legend').textContent='蓝色已展开 · 黄色待展开 · 青绿路径 · 米白玩家 · 紫色其他敌人';
      if(game.raid){
        $('labCaption').textContent+=subject.type==='bat'?' 蝙蝠飞越地形。':subject.type==='lord'&&game.floor===4?' 巨兽无视熔岩。':' BFS 最少步数，A* 和 Dijkstra 最低代价。';
        const row=document.createElement('div');
        row.className='costKey';
        for(const [v,[name,color]] of Object.entries(Depths.ground)){
          const label=document.createElement('span');
          label.style.setProperty('--tile',color);
          label.textContent=name+' '+v;row.append(label);
        }
        $('legend').append(row);
      }
    } else {
      $('labCaption').textContent=game.rooms.length+' 个房间 · '+(game.links.length-1)+' 条生成树边 · 1 条备用通道';
    }
    choose('A*');
  }
  function open(g) {
    game=g;
    subject=g.enemies.slice().sort((a,b)=>D.distance(a.p,g.hero.p)-D.distance(b.p,g.hero.p))[0];
    $('paths').disabled=!subject;
    switchTo(subject?'paths':'layout');
    $('lab').showModal();
  }
  $('graph').onclick=e=>{
    if(mode!=='paths') return;
    const b=$('graph').getBoundingClientRect(), t=Math.min(b.width/D.W,b.height/D.H);
    const x=Math.floor((e.clientX-b.left-(b.width-t*D.W)/2)/t);
    const y=Math.floor((e.clientY-b.top-(b.height-t*D.H)/2)/t);
    const target=game.enemies.find(a=>D.xOf(a.p)===x && D.yOf(a.p)===y);
    if(target) { subject=target; switchTo('paths'); }
  };
  $('layout').onclick=()=>switchTo('layout');
  $('paths').onclick=()=>switchTo('paths');
  $('lab').onclose=stop;
  slider.oninput=()=>{ stop(); draw(); };
  function tick(count) {
    slider.value=Number(slider.value)+count;
    draw();
    if(slider.value===slider.max) stop();
  }
  $('play').onclick=()=>{
    if(timer) return stop();
    if(slider.value===slider.max) slider.value=0;
    draw();
    $('play').textContent='暂停';
    timer=setInterval(()=>tick(mode==='paths'?Math.ceil(slider.max/100):1),mode==='paths'?65:330);
  };
  $('step').onclick=()=>{
    stop();
    if(slider.value===slider.max) slider.value=0;
    tick(1);
  };
  return {open};
})();
