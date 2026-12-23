'use strict';

const View = (() => {
  const D = Dungeon, {xOf,yOf,at,W,H} = D;
  const canvas = document.getElementById('scene'), c = canvas.getContext('2d');
  const map = document.getElementById('map'), m = map.getContext('2d');
  const T = 24, cx = 7, cy = 5;
  canvas.width = (2*cx+1)*T;
  canvas.height = (2*cy+1)*T;
  c.imageSmoothingEnabled = false;
  map.width = W*4;
  map.height = H*4;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let g, offsetX, offsetY, hover = null, effects = [], motion, scenery;
  let aiming=null;
  const base = document.createElement('canvas');
  base.width = canvas.width;
  base.height = canvas.height;
  const bg = base.getContext('2d');
  function rect(ctx,x,y,w,h,color) {
    ctx.fillStyle = color;
    ctx.fillRect(x,y,w,h);
  }
  function glow(ctx,x,y,r,color) {
    const light = ctx.createRadialGradient(x,y,0,x,y,r);
    light.addColorStop(0,color);
    light.addColorStop(1,'transparent');
    ctx.globalCompositeOperation = 'lighter';
    rect(ctx,x-r,y-r,2*r,2*r,light);
    ctx.globalCompositeOperation = 'source-over';
  }
  const world = (x,y) => x>=0 && x<W && y>=0 && y<H ? at(x,y) : -1;
  const pos = p => [(xOf(p)-offsetX)*T,(yOf(p)-offsetY)*T];
  function floorTile(x,y,rand) {
    const stone = ['#393854','#353650','#3c3b59','#3c3a54','#40405a'][rand(0,4)];
    rect(bg,x,y,24,24,'#24243b');
    rect(bg,x+1,y+1,23,22,stone);
    rect(bg,x+1,y+1,22,1,'#52506a');
    rect(bg,x+1,y+2,1,20,'#484965');
    rect(bg,x+1,y+22,22,1,'#313149');
    for (let i=0;i<8;i++) {
      rect(bg,x+rand(2,19),y+rand(3,19),rand(1,4),rand(1,2),i%2?'#25243655':'#7973a32e');
    }
    if (rand(0,4)===0) {
      const k = rand(3,15);
      for (let i=0;i<4;i++) rect(bg,x+k+i*2,y+i*2,3,2,'#292a43');
      rect(bg,x+k+4,y+7,2,4,'#292a43');
    }
    if (rand(0,6)===0) {
      for (let i=0;i<3;i++) {
        const a=x+rand(3,16), b=y+rand(4,20);
        rect(bg,a,b,4,2,'#202038');
        rect(bg,a,b-1,3,2,'#646183');
      }
    }
  }
  function wall(x,y,rand,face) {
    rect(bg,x,y,24,24,'#121121');
    for (let j=0;j<3;j++) {
      const w = j===1?rand(6,17):rand(14,22);
      for (const [start,width] of [[0,w],[w,24-w]]) {
        const xx=x+start+1, yy=y+j*8+1;
        rect(bg,xx,yy,width-1,7,face?['#343249','#494360','#3c3b5b'][rand(0,2)]:'#26263d');
        rect(bg,xx,yy,width-1,1,face?'#68617e':'#38394f');
        rect(bg,xx,yy+6,width-1,1,'#201e34');
        rect(bg,xx,yy+1,1,4,'#ffffff0d');
      }
    }
    if (face) {
      rect(bg,x,y,24,4,'#5f5b77');
      rect(bg,x,y,24,1,'#918aa0');
      rect(bg,x,y+4,24,2,'#252237');
      rect(bg,x,y+20,24,4,'#222135');
      rect(bg,x,y+20,24,1,'#524f6c');
      rect(bg,x,y+24,24,5,'#0f0a204d');
    }
  }
  function banner(x,y) {
    rect(bg,x-9,y,18,2,'#d89d50');
    rect(bg,x-7,y+2,14,20,'#681d43');
    rect(bg,x-6,y+2,11,18,'#aa3054');
    rect(bg,x+2,y+2,2,19,'#87234e');
    for (let i=-6;i<7;i++) {
      rect(bg,x+i,y+19,1,8-Math.abs(i),'#8a2346');
      rect(bg,x+i,y+25-Math.abs(i),1,1,'#f5ae60');
    }
    Art.draw(bg,'star',x,y+17);
  }
  function rune(x,y) {
    bg.strokeStyle='#9c8bbb55';
    bg.lineWidth=1.3;
    for (const radius of [17,21]) {
      bg.beginPath();
      bg.arc(x,y,radius,0,Math.PI*2);
      bg.stroke();
    }
    for(let i=0;i<8;i++) {
      const ang = i*Math.PI/4;
      rect(bg,Math.round(x+Math.cos(ang)*19)-1,Math.round(y+Math.sin(ang)*19)-1,3,3,'#b6a9df88');
    }
  }
  function build() {
    scenery=[];
    rect(bg,0,0,base.width,base.height,'#0e0d1b');
    // 固定种子的地表细节，移动和动画时不会闪烁。
    for (let j=cy*2;j>=0;j--) for (let i=0;i<=cx*2;i++) {
      const a=offsetX+i, b=offsetY+j, p=world(a,b);
      const x=i*T, y=j*T, rand=D.random(Math.imul(p+77,13907)+g.seed);
      if (p<0) continue;
      if (g.map[p]) floorTile(x,y,rand);
      else {
        const face = !!g.map[p+W];
        wall(x,y,rand,face);
        if (face && g.seen.has(p+W) && (a%4===1 || (!g.map[p+W-1] && a%4!==0) || (!g.map[p+W+1] && a%4!==2))) {
          scenery.push({kind:'torch',x:x+12,y:y+14,p:p+W});
        } else if (face && a%4===3 && g.seen.has(p+W)) banner(x+12,y+3);
        else if (g.map[p-W]) {
          rect(bg,x,y,24,4,'#595572');
          rect(bg,x,y,24,1,'#9491aa');
          rect(bg,x,y+4,24,3,'#18172b');
        }
      }
    }
    const [sx,sy]=pos(g.start);
    if (g.seen.has(g.start)) rune(sx+12,sy+13);
    if (g.floor>1) {
      bg.globalCompositeOperation='source-atop';
      rect(bg,0,0,360,264,[null,'#094a6359','#73133255','#b3351555','#441e9a61'][g.floor-1]);
      bg.globalCompositeOperation='source-over';
    }
    for (let j=0;j<=cy*2;j++) for(let i=0;i<=cx*2;i++) {
      const p=world(offsetX+i,offsetY+j), x=i*T,y=j*T;
      if (p<0) continue;
      if (g.map[p]) {
        if (!g.map[p-1]) rect(bg,x,y,5,24,'#090a1d40');
        if (!g.map[p+1]) rect(bg,x+20,y,4,24,'#090a1d40');
        if (!g.map[p+W]) rect(bg,x,y+20,24,4,'#090a1d33');
        const corner = (!g.map[p-1] || !g.map[p+1]) && !g.map[p+W];
        if (corner && g.seen.has(p)) {
          const xx=x+(!g.map[p-1]?3:21);
          Art.draw(bg,'crystal',xx,y+21,1.4);
          Art.draw(bg,'crystal',xx+6,y+21);
          Art.draw(bg,'crystal',xx-5,y+21,.8);
          if (g.visible.has(p)) glow(bg,xx,y+17,38,'#12bada67');
        }
      }
      if (!g.visible.has(p)) {
        const near = g.visible.has(p+W) || g.visible.has(p-W) || g.visible.has(p-1) || g.visible.has(p+1);
        rect(bg,x,y,T,T,!g.seen.has(p)?'#080719e8':near?'#0c0b2144':'#090920a8');
      }
    }
    const vignette = bg.createRadialGradient(180,132,60,180,132,210);
    vignette.addColorStop(0,'#30276900');
    vignette.addColorStop(1,'#050518ac');
    rect(bg,0,0,360,264,vignette);
  }

  function terrain(p,x,y,t){
    const v=g.terrain[p],phase=Math.floor(t/340+p)%3;
    if(v<=1)return;
    const color=Depths.ground[v][1];
    rect(c,x+1,y+1,22,22,color+'66');
    if(v===4){
      rect(c,x+3,y+16,18,3,'#39283b');
      for(let i=0;i<3;i++)for(let j=0;j<10;j++){
        const w=Math.floor(j/4);
        rect(c,x+6+i*6-w,y+6+j,2*w+1,1,'#fff4da');
        rect(c,x+7+i*6,y+6+j,w,1,'#9084a1');
      }
    }else{
      rect(c,x+2,y+3,20,18,v===10?'#8c2927':v===3?'#204652':'#37481e');
      for(let j=0;j<3;j++){
        const u=x+3+(j*5+p)%10,h=y+6+j*5;
        rect(c,u,h,7,2,color);rect(c,u+5,h-1,4,1,color);
      }
      if(v===5||v===10){
        rect(c,x+5,y+11-phase,3,3,v===10?'#ffda58':'#c8ff7c');
        rect(c,x+16,y+9+phase,2,2,'#ffeeab');
        glow(c,x+12,y+12,25,v===10?'#ff54195e':'#8cc62832');
      }else for(let i=0;i<3;i++)rect(c,x+4+i*3,y+13-i,1,7,'#78ada1');
    }
  }
  function torch(s,t) {
    const {x,y,p}=s;
    if (!g.visible.has(p)) return;
    rect(c,x-3,y,6,9,'#191224');
    rect(c,x-1,y,2,7,'#b77539');
    rect(c,x-4,y,8,2,'#ffbc63');
    const wave = Math.sin(t*.008 + p);
    const tint=['#ff6c18','#19c2ef','#ff244c','#ff6612','#b262ff'][g.floor-1];
    glow(c,x,y,55+wave*3,tint+'4f');
    glow(c,x,y-3,24,tint+'a6');
    Art.draw(c,'fire',x,y+1,1+wave*.07);
    for(let i=0;i<3;i++) {
      const drift = (t*.019+p*5+i*8)%23;
      rect(c,x+Math.round(Math.sin(drift+i)*4),y-6-Math.floor(drift),1,2,'#ffc764');
    }
  }
  function gateway(x,y,t) {
    const open=g.unlocked;
    const color=open?'#62fcff':'#bd75ff';
    glow(c,x,y,35,open?'#11abf861':'#8919ef65');
    rect(c,x-10,y-4,20,14,'#17102d');
    rect(c,x-8,y-9,16,16,'#17102d');
    for(let i=-1;i<=1;i+=2) for(let j=0;j<4;j++) {
      rect(c,x+i*9-2,y-j*5+5,5,4,'#8c82a5');
      rect(c,x+i*9-2,y-j*5+5,5,1,color);
    }
    rect(c,x-8,y-11,17,3,color);
    rect(c,x-11,y+10,23,2,color);
    for(let i=0;i<6;i++) rect(c,x-5+(i*7)%12,y+7-(Math.floor(t/135)+i*3)%15,1,2,color);
    if(!open) Art.draw(c,'key',x,y+6,.7);
  }

  function update(game, before) {
    g=game;
    offsetX=xOf(g.hero.p)-cx;
    offsetY=yOf(g.hero.p)-cy;
    hover=null;
    const now=performance.now();
    motion = before && before.floor===g.floor && !reduced.matches ? {...before,now} : null;
    if (!before || before.floor!==g.floor) effects=[];
    for (const [i,e] of g.events.entries()) {
      effects.push({...e, start:now, line:i});
    }
    build();
    mini();
    draw(now);
  }

  function mini() {
    rect(m,0,0,map.width,map.height,'#0c0c19');
    for (const p of g.seen) {
      const color=g.terrain?.[p]>1?Depths.ground[g.terrain[p]][1]:g.map[p]?(g.visible.has(p)?'#847795':'#504b65'):'#30283e';
      rect(m,xOf(p)*4,yOf(p)*4,4,4,color);
    }
    function dot(p,color,r=5) {
      rect(m,xOf(p)*4+2-r/2|0,yOf(p)*4+2-r/2|0,r,r,color);
    }
    for(const [p,kind] of g.items) if(g.seen.has(p)) dot(p,kind==='event'?'#dc88ff':kind==='potion'?'#e885ba':'#ffba50');
    if(g.seen.has(g.exit)) dot(g.exit,'#65ddff',6);
    if(g.raid&&!g.unlocked&&g.seen.has(g.key))dot(g.key,'#ff79cf',7);
    for(const e of g.enemies) if(g.visible.has(e.p)) dot(e.p,'#ff5858');
    dot(g.hero.p,'#fff6c9',7);
  }

  function draw(time) {
    if(!g) return;
    const t=reduced.matches?0:time;
    c.drawImage(base,0,0);
    if(g.raid){
      for(const p of g.seen){
        if(g.terrain[p]<=1)continue;
        const [x,y]=pos(p);
        if(x<0||y<0||x>=360||y>=264)continue;
        c.globalAlpha=g.visible.has(p)?1:.42;
        terrain(p,x,y,t);c.globalAlpha=1;
      }
    }
    for (const s of scenery) torch(s,t);
    if(g.seen.has(g.exit)) {
      const [x,y]=pos(g.exit);
      gateway(x+12,y+11,t);
    }
    for(const [p,type] of g.items) {
      if(!g.seen.has(p)) continue;
      const [x,y]=pos(p);
      c.globalAlpha=g.visible.has(p)?1:.5;
      glow(c,x+12,y+12,21,type==='event'?'#bc57ff99':type==='potion'?'#eb1c4444':'#ffad1e55');
      rect(c,x+4,y+17,16,3,'#0c0818a6');
      Art.draw(c,type,x+12,y+18+(type==='chest'?0:Math.round(Math.sin(t*.004))));
      if(type!=='potion'&&type!=='event') {
        const dy=Math.floor((t/160)%9);
        rect(c,x+19,y+8-dy,1,3,'#fff2a0');
        rect(c,x+18,y+9-dy,3,1,'#fff2a0');
      }
      c.globalAlpha=1;
    }
    if(aiming) {
      for(const p of aiming.tiles) {
        const [x,y]=pos(p);
        const hit=aiming.options.some(o=>o.target.p===p);
        rect(c,x+1,y+1,22,22,hit?'#ff604077':'#8ac8ff42');
        c.strokeStyle=hit?'#ffb267':'#95c8fa';
        c.lineWidth=1;
        c.strokeRect(x+1.5,y+1.5,21,21);
      }
    } else if(hover) {
      for (const p of hover.slice(1)) {
        const [x,y]=pos(p);
        rect(c,x+11,y+11,3,3,'#fed47c');
      }
      const [x,y]=pos(hover.at(-1));
      c.strokeStyle='#f9d695';
      c.strokeRect(x+1.5,y+1.5,21,21);
    }
    const danger=Depths.danger(g);
    for(const p of danger)if(g.visible.has(p)){
      const [x,y]=pos(p);
      rect(c,x,y,24,24,'#ff172780');
      rect(c,x+2,y+2,20,20,'#ef112b57');
      c.strokeStyle='#ffb47b';c.lineWidth=1;c.strokeRect(x+1.5,y+1.5,21,21);
      for(let j=0;j<4;j++)rect(c,x+2+j*5,y+20,3,2,'#ffe19b');
    }
    function character(p,type,prior,enemy) {
      let [x,y]=pos(p);
      const a=motion?Math.max(0,1-(time-motion.now)/110):0;
      if(prior!==undefined && a>0) {
        x+=Math.round((xOf(prior)-xOf(p))*T*a);
        y+=Math.round((yOf(prior)-yOf(p))*T*a-3*Math.sin(a*Math.PI));
      }
      rect(c,x+4,y+18,17,4,'#100c23b3');
      const bob=Math.round(Math.sin(t*.004+p)*(type==='bat'?2:.7));
      if(!enemy) {
        glow(c,x+12,y+12,49,'#ffb95229');
        rect(c,x+9,y-11,7,2,'#ffdd7c');
        rect(c,x+10,y-9,5,2,'#ffcf57');
        rect(c,x+12,y-7,1,1,'#ffcf57');
      }
      const chief=g.raid&&type==='lord';
      if(chief)glow(c,x+12,y+9,38,g.raid.phase>1?'#ff3f37ac':'#bf69ff80');
      Art.draw(c,chief?Depths.info(g)[2]:type,x+12,y+21+bob-(type==='bat'?6:0),type==='lord'?1.4:1);
      if(enemy && type!=='lord') {
        const barY=y-5;
        rect(c,x+3,barY,19,4,'#191024');
        rect(c,x+4,barY+1,Math.ceil(17*enemy.hp/enemy.max),2,'#ff5367');
        if(enemy.alert) {
          rect(c,x+22,barY-3,2,4,'#ff945b');
          rect(c,x+22,barY+2,2,1,'#ff945b');
        }
      }
    }
    for(const enemy of g.enemies) if(g.visible.has(enemy.p)) {
      character(enemy.p,enemy.type,motion?.monsters.get(enemy),enemy);
    }
    character(g.hero.p,Awakening.sprite(g),motion?.p);
    if(aiming) {
      for(const {target,damage} of aiming.options) {
        const [x,y]=pos(target.p);
        c.font='bold 10px Consolas,monospace';
        c.textAlign='center';
        c.lineWidth=2;c.strokeStyle='#1c1019';c.fillStyle='#ffea91';
        const text='−'+damage.get(target);
        c.strokeText(text,x+12,y+4);c.fillText(text,x+12,y+4);
      }
    }
    effects=effects.filter(e => time-e.start<650);
    for (const e of effects) {
      const [x,y]=pos(e.p), k=(time-e.start)/650;
      if(k<.52 && !reduced.matches && ['bolt','sweep','bash','shot'].includes(e.source)) {
        const sx=cx*T+12,sy=cy*T+12;
        const color={bolt:'#ec95ff',sweep:'#ffcf70',bash:'#61ffdf'}[e.source];
        const u=Math.min(1,k*3);
        if(e.source==='shot'){
          const x1=sx+(x+12-sx)*u,y1=sy+(y+12-sy)*u;
          c.beginPath();c.moveTo(x1,y1);c.lineTo(x1-Math.sign(x1-sx)*10,y1-Math.sign(y1-sy)*10);
          c.strokeStyle='#8dffcb';c.lineWidth=2;c.stroke();
        }else if(e.source==='bolt') {
          const px=sx+(x+12-sx)*u,py=sy+(y+12-sy)*u;
          glow(c,px,py,14,'#ba47ff99');
          rect(c,Math.round(px)-2,Math.round(py)-2,5,5,color);
        }else{
          c.strokeStyle=color;c.lineWidth=2;
          c.beginPath();
          if(e.source==='sweep') c.arc(sx,sy,10+u*16,u*4,u*4+4);
          else c.arc(x+12,y+12,4+u*10,0,Math.PI*2);
          c.stroke();
        }
      }
      if(k<.22) glow(c,x+12,y+12,18,e.kind==='hurt'?'#fc3645':'#ffdc91');
      c.font='bold 10px Microsoft YaHei, sans-serif';
      c.textAlign='center';
      c.lineWidth=2;
      c.strokeStyle='#110919';
      c.fillStyle=({hurt:'#ff7581',heal:'#7dffc0',strike:'#ffedc4',loot:'#ffd668'})[e.kind];
      const top=y-3-Math.round(k*18)-e.line*9;
      c.strokeText(e.text,x+12,top);
      c.fillText(e.text,x+12,top);
    }
  }

  function pick(event) {
    const bounds=canvas.getBoundingClientRect();
    const x=Math.floor((event.clientX-bounds.left)*15/bounds.width)+offsetX;
    const y=Math.floor((event.clientY-bounds.top)*11/bounds.height)+offsetY;
    return world(x,y);
  }
  function select(event) {
    const dest=pick(event);
    canvas.title='';
    if(!g.seen.has(dest) || !g.map[dest]) return null;
    const explored=g.map.map((walk,p)=>walk && g.seen.has(p)?1:0);
    const path=D.search(explored,g.hero.p,dest,'A*',new Set(),false,g.terrain).path;
    canvas.title=g.raid?Depths.ground[g.terrain[dest]][0]+' · '+Depths.ground[g.terrain[dest]][2]:'';
    return path.length>1?path:null;
  }
  canvas.onpointermove=e=>{if(g)hover=select(e);};
  canvas.onpointerleave=()=>{hover=null;};
  let last=0;
  function loop(time) {
    if (time-last>32 && !document.querySelector('dialog[open]')) {
      draw(time);
      last=time;
    }
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
  return {update,select,pick,aim:value=>{aiming=value;hover=null;}};
})();
