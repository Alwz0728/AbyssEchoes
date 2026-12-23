'use strict';

const Archive=(()=>{
  const $=id=>document.getElementById(id);
  const panel=$('archives'),confirm=$('saveConfirm');
  const phases={playing:'探索中',camp:'营地',won:'已通关',lost:'已战败'};
  const names=['自动存档','手动档 1','手动档 2','手动档 3'];
  let previous, warning='', current, resume;

  function status(error=''){
    warning=error;
    for(const id of ['archive','campSave']){
      $(id).classList.toggle('unsaved',!!error);
      $(id).title=error||'冒险存档 · 已自动保存 (L)';
    }
  }
  function auto(g,force=false) {
    if(warning&&!force)return;
    const result=Saves.write(0,g,previous);
    if(result.error)status(result.error);
    else {previous=result.raw;status();}
  }
  function initial(seed){
    const slot=Saves.read(0);
    previous=slot.raw;
    if(slot.error)status('自动存档不可用。'+slot.error);
    else if(slot.g && seed!==null && seed!==slot.g.seed)status('种子与自动档不同，已暂停自动保存');
    else if(slot.g)return slot.g;
    return null;
  }
  function summary(g) {
    return Awakening.name(g)+' · '+g.floor+'/'+g.depth+' 层 · '+(g.pending?'待选择':phases[g.status])+' · 回合 '+g.turn;
  }
  function ask(title,text,label,fn){
    $('saveTitle').textContent=title;
    $('saveDetails').textContent=text;
    $('saveAccept').textContent=label;
    $('saveAccept').onclick=()=>{confirm.close();fn();};
    confirm.showModal();
  }
  function restore(g) {
    const original=Saves.read(0);
    ask('继续这段冒险？',summary(g)+'。读取会替换当前进度和自动档，手动档保持不变。','确认读取',()=>{
      if(Saves.read(0).raw!==original.raw)return draw('自动档已变化，请重新选择。');
      previous=original.raw;
      auto(g,true);
      panel.close();
      resume(g);
    });
  }
  function action(row,name,run,primary=false) {
    const button=document.createElement('button');
    button.textContent=name;
    button.classList.toggle('primary',primary);
    button.onclick=run;
    row.append(button);
  }
  function draw(message=''){
    const hint=$('archiveHint');
    hint.textContent=message||warning||'回合结束、调整装备和营地交易后自动保存。手动档可随时回到指定进度。';
    hint.classList.toggle('bad',!!warning);
    $('slots').replaceChildren();
    names.forEach((label,index)=>{
      const slot=Saves.read(index);
      const row=document.createElement('section');
      row.className='saveRow';
      const sprite=document.createElement('canvas');
      const g=slot.g;
      Art.icon(sprite,g?({camp:'trader',lost:'skull',won:'star',playing:Awakening.sprite(g)})[g.status]:'disk');
      const details=document.createElement('div');
      const title=document.createElement('strong'),desc=document.createElement('span'),meta=document.createElement('small');
      title.textContent=label;
      if(g) {
        title.textContent+='　'+new Date(slot.saved).toLocaleString('zh-CN',{month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'});
        desc.textContent=summary(g);
        meta.textContent='Lv. '+g.hero.level+'　生命 '+g.hero.hp+'/'+g.hero.max+'　'+g.gold+' 金　种子 '+g.seed;
      } else {
        desc.textContent=slot.error||'空存档';
        row.classList.add('blank');
      }
      details.append(title,desc,meta);
      const actions=document.createElement('div');
      actions.className='slotActions';
      row.append(sprite,details,actions);
      $('slots').append(row);
      if(g)action(actions,'读取',()=>restore(g),true);
      if(index===0 && !warning)return;
      if(!current||slot.raw===undefined)return;
      function save(){
        const result=Saves.write(index,current,slot.raw);
        if(result.error)return draw(result.error);
        if(index===0){previous=result.raw;status();}
        draw(label+'已保存 · 回合 '+current.turn);
      }
      action(actions,index===0?'恢复自动保存':slot.raw===null?'保存':'覆盖',()=>{
        if(slot.raw===null)return save();
        ask('覆盖'+label+'？','当前进度将写入此位置。原记录为'+(g?summary(g):'无法识别的存档')+'。','确认覆盖',save);
      });
    });
  }
  function open(game,load) {
    current=game;resume=load;
    $('exportSave').disabled=!current;
    draw();panel.showModal();
  }
  $('exportSave').onclick=()=>{
    const url=URL.createObjectURL(new Blob([Saves.pack(current)],{type:'application/json'}));
    const link=document.createElement('a');
    link.href=url;
    link.download='AbyssEchoes-'+current.seed+'-F'+current.floor+'-T'+current.turn+'.json';
    link.click();
    setTimeout(()=>URL.revokeObjectURL(url),30000);
  };
  $('importSave').onclick=()=>$('saveFile').click();
  $('saveFile').onchange=async e=>{
    const file=e.target.files[0];
    e.target.value='';
    if(!file)return;
    try {
      if(file.size>Saves.limit)throw Error('存档文件超过 128 KB');
      const {g}=Saves.decode(await file.text());
      if(panel.open&&!confirm.open)restore(g);
    } catch(err) {draw('无法导入，原进度未变。'+err.message);}
  };
  return {initial,auto,open,get warning(){return warning;}};
})();
