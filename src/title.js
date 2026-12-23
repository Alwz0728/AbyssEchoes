'use strict';

// 先画一层固定的山谷和城堡。只有火焰、星光和浮尘随时间更新。
(()=>{
  const screen=document.getElementById('kingdom'),base=document.createElement('canvas');
  base.width=480;base.height=270;
  let c=base.getContext('2d');
  c.imageSmoothingEnabled=false;
  const rand=Dungeon.random(314159);
  const rect=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(Math.round(x),Math.round(y),w,h);};
  function glow(x,y,r,color){
    const g=c.createRadialGradient(x,y,1,x,y,r);
    g.addColorStop(0,color);g.addColorStop(1,color.slice(0,7)+'00');
    rect(x-r,y-r,2*r,2*r,g);
  }
  function disc(x,y,r,color){
    for(let i=-r;i<=r;i++){
      const w=Math.round(Math.sqrt(r*r-i*i));
      rect(x-w,y+i,2*w+1,1,color);
    }
  }
  const sky=c.createLinearGradient(0,0,0,215);
  ['#100e26','#282453','#6352a3','#c583b1','#ffb384'].forEach((color,i)=>sky.addColorStop(i/4,color));
  rect(0,0,480,270,sky);
  for(let i=0;i<520;i++)rect(rand(0,480),rand(0,135),1,1,rand(0,3)?'#d2cbff77':'#fff5d1');
  glow(343,79,118,'#96acffbd');
  glow(343,79,67,'#ffdeeba8');
  disc(343,79,38,'#ffe5d5');disc(343,78,37,'#fff4df');
  for(let i=0;i<42;i++){
    const x=rand(-30,30),y=rand(-30,30);
    if(x*x+y*y<950)disc(343+x,79+y,rand(1,5),'#ffd1ca50');
  }
  for(let i=0;i<62;i++){
    const x=rand(125,478),y=rand(50,166);
    for(let k=0;k<6;k++)rect(x+rand(-32,18),y+rand(0,5),rand(8,44),rand(1,3),y<107?'#c2acff31':'#ffd1ce43');
  }
  function ridge(y,amplitude,color){
    let h=0;
    for(let x=0;x<480;x++){
      h=Math.max(-7,Math.min(7,h+rand(-2,2)));
      const top=y+amplitude*(Math.sin(x*.041+y)+Math.sin(x*.093+y)*.45)+h;
      rect(x,top,1,160,color);
    }
  }
  ridge(144,14,'#8162a3');ridge(167,18,'#524680');
  function tower(x,y,w,h,roof){
    const l=x-w/2;
    rect(l,y,w,h,'#26234d');rect(l,y,3,h,'#43386e');
    rect(l+w-4,y,4,h,'#161933');
    for(let i=4;i<h-3;i+=9)for(let j=3;j<w-2;j+=4)if(rand(0,3)){
      rect(l+j,y+i,1,3,rand(0,1)?'#ffb073':'#967499');
    }
    for(let j=0;j<3;j++)rect(l-1,y+j*2,w+2,1,j?'#332855':'#bb87a1');
    if(roof){
      for(let i=0;i<roof;i++){
        const half=Math.round((w/2+3)*Math.pow(i/roof,1.5));
        rect(x-half,y-roof+i,2*half+1,1,'#1c1c41');
        rect(x-half,y-roof+i,Math.floor(half*.65)+1,1,'#51407a');
      }
      rect(x,y-roof-7,1,9,'#31214c');
      rect(x+1,y-roof-6,6,3,'#982854');rect(x+6,y-roof-5,5,2,'#c54868');
    }else for(let i=0;i<w;i+=4)rect(l+i,y-3,2,3,'#26234d');
  }
  // 穿过山谷的拱桥
  for(let x=220;x<455;x++){
    const h=Math.floor(Math.sqrt(144-((x%24)-12)**2));
    rect(x,151,1,19-h,'#312952');
    if(x%24<2)rect(x,152,3,61,'#312952');
    if(x%4===1)rect(x,149,2,2,'#312952');
  }
  tower(309,114,14,42,20);tower(330,97,18,67,38);tower(364,104,14,58,22);
  tower(346,78,14,85,31);tower(377,123,12,37,19);
  tower(345,116,32,49,0);tower(323,130,12,34,15);tower(362,128,12,35,18);
  rect(340,138,10,21,'#10142c');rect(342,135,6,5,'#10142c');
  glow(345,146,14,'#ff7d4866');rect(344,142,2,10,'#ffce88');
  for(let x=278;x<414;x++){
    const y=153+Math.abs(x-346)*.61+rand(-3,3);
    rect(x,y,1,116,'#211e44');
    if(rand(0,2))rect(x,y,1,rand(2,30),'#38315d');
  }
  for(let i=0;i<70;i++)rect(rand(159,460),rand(175,205),rand(15,70),rand(1,5),'#bd9de31e');
  ridge(211,12,'#17172f');
  function pine(x,y,h){
    rect(x,y-h,2,h,'#0d1126');
    for(let i=2;i<h-3;i++){
      const w=Math.floor(i*.22*(1+(i%9)*.1));
      rect(x-w,y-h+i,2*w,1,'#0d1126');
    }
  }
  for(let i=0;i<60;i++){const x=rand(0,480);pine(x,233,rand(20,52)+(x>410?25:0));}
  // 前景破墙与落石
  for(const [start,w,y] of [[0,190,0],[187,14,38],[200,9,70],[205,7,126],[455,25,0],[440,17,55],[432,8,134]]){
    for(let i=y;i<236;i+=8) {
      rect(start,i,w+rand(0,3),8,'#101023');
      rect(start+1,i,w-1,7,rand(0,1)?'#24213c':'#1c1b33');
      rect(start,i,2,7,'#453761');
      rect(start+w,i,1,7,'#493451');
    }
  }
  for(let x=0;x<480;x+=8){
    const h=rand(7,24)+Math.floor(Math.max(0,1-Math.abs(x-312)/86)*25);
    rect(x,270-h,8,h,'#101023');rect(x,270-h,8,2,'#4c3c60');
  }
  for(let i=0;i<6;i++){
    const l=262-i*12,w=75+i*17,y=216+i*8;
    rect(l,y,w,12,'#121023');rect(l,y,w,2,'#685479');
    for(let j=1;j<w-15;j+=16)rect(l+j,y+2,15,5,rand(0,1)?'#322846':'#221e39');
  }
  for(let i=0;i<19;i++)Art.draw(c,'crystal',rand(367,423),rand(237,258),rand(6,19)/10);
  for(const x of [213,433]){
    rect(x-2,153,4,27,'#372036');rect(x-6,151,12,4,'#9c543d');rect(x-4,155,8,3,'#ce7337');
  }
  Art.draw(c,'knight',298,216,2);
  const shade=c.createLinearGradient(60,0,292,0);
  shade.addColorStop(0,'#0b0a1cee');shade.addColorStop(.7,'#0b091d99');shade.addColorStop(1,'#0b091d00');
  rect(0,0,480,270,shade);
  c=screen.getContext('2d');c.imageSmoothingEnabled=false;
  const reduced=matchMedia('(prefers-reduced-motion:reduce)');
  const ashes=Array.from({length:80},()=>[rand(0,480),rand(0,270),rand(5,21)]);
  let prev=-100;
  function paint(t){
    requestAnimationFrame(paint);
    if(!document.body.classList.contains('atTitle')||t-prev<60)return;
    prev=t;
    if(reduced.matches)t=0;
    c.drawImage(base,0,0);
    for(const x of [213,433]){
      glow(x,145,40+Math.sin(t*.007)*3,'#ff6f2277');
      Art.draw(c,'fire',x,152,1.6+Math.sin(t*.016+x)*.16);
      for(let i=0;i<6;i++)rect(x+Math.sin(t*.004+i)*4,143-(t*.018+i*7)%29,1,2,'#ffb261');
    }
    for(const [x,y,v] of ashes)rect(x+Math.sin(t*.001+v)*6,270-((y+t*v/1000)%270),1,1,v>12?'#ffc583':'#ccbafa99');
  }
  requestAnimationFrame(paint);
})();
