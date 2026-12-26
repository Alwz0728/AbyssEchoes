'use strict';

// 独立运行，不给核心逻辑测试引入浏览器依赖。
const assert=require('node:assert/strict');
const test=require('node:test');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const A=require('../src/game');
const {W}=require('../src/dungeon');
const S=require('../src/saves');
const agent=require('./expedition');

const url=pathToFileURL(path.resolve(process.argv[2]||path.join(__dirname,'../index.html'))).href;
const slot='abyssEchoes.save.0';

// 通过实际操作生成可读档的状态，避免直接改写 UI 内部变量。
function checkpoints(){
  const g=A.campaign(1,'knight'),saves={};
  for(let i=0;i<900&&g.status!=='camp';i++){
    if(g.pending) saves[g.pending]??=S.pack(g);
    assert(agent.apply(g,agent.command(g)));
  }
  assert.equal(g.status,'camp');
  saves.camp=S.pack(g);
  const event=A.campaign(1,'knight');
  for(const step of [W,W,W,-1])A.act(event,step);
  assert.equal(event.pending,'shrine');
  saves.shrine=S.pack(event);
  return saves;
}

// dialog.close() 的 close 事件异步派发，等下一次绘制后再检查。
async function settle(page){
  await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))));
}
async function exercise(page,kind,raw){
  const camp=kind==='camp',panel=camp?'#camp':'#choice';
  const read=()=>page.evaluate(key=>localStorage.getItem(key),slot);
  const opened=()=>page.locator('dialog[open]').evaluateAll(ds=>ds.map(d=>'#'+d.id));
  await page.goto(url);
  await page.evaluate(([key,data])=>localStorage.setItem(key,data),[slot,raw]);
  await page.reload();
  await page.locator('#resumeRun').click();
  assert.deepEqual(await opened(),[panel]);
  for(let i=0;i<5;i++)await page.keyboard.press('Escape');
  await settle(page);
  assert.deepEqual(await opened(),[panel],'连续 Esc 后必选窗口应保持打开');

  // 有些浏览器始终拦截 Esc。主动触发一次绕过 cancel 的关闭，覆盖兜底逻辑。
  await page.locator(panel).evaluate(d=>d.close());
  await settle(page);
  assert.deepEqual(await opened(),[panel],'意外关闭后应恢复必选窗口');
  if(camp){
    // 在 close 回调之前收到方向键时，不应出现死亡结算。
    await page.locator(panel).evaluate(d=>{
      d.close();
      window.dispatchEvent(new KeyboardEvent('keydown',{code:'ArrowUp'}));
    });
    await settle(page);
    assert.deepEqual(await opened(),[panel]);
  }
  assert.equal(await read(),raw,'关闭窗口不应改写存档');
  if(camp){
    await page.locator('#leave').click();
    await page.locator('#accept').click();
  }else{
    const option=kind==='shrine'?'[data-option="leave"]':'button.relicCard';
    await page.locator('#choice '+option).first().click();
  }
  await settle(page);
  assert.deepEqual(await opened(),[],'完成选择或离开营地后不应重开');
  const restored=S.decode(await read()).g;
  assert.equal(restored.pending,null);
  assert.equal(restored.status,'playing');
  assert.equal(restored.floor,camp?2:1);
  // 普通背包与遗物图鉴分别复用营地和选择窗口，仍须允许取消。
  for(const [key,id] of [['b','#camp'],['t','#choice']]){
    await page.keyboard.press(key);
    assert.deepEqual(await opened(),[id]);
    await page.keyboard.press('Escape');
    await settle(page);
    assert.deepEqual(await opened(),[]);
  }
}

test('读档后连续 Esc 与意外关闭',async t=>{
  const saves=checkpoints();
  const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'msedge'});
  t.after(()=>browser.close());
  t.diagnostic(browser.version());
  for(const kind of ['relic','trophy','shrine','camp']){
    await t.test(kind,async sub=>{
      const page=await browser.newPage();
      sub.after(()=>page.close());
      page.setDefaultTimeout(5000);
      const errors=[];
      page.on('pageerror',err=>errors.push(err.message));
      await exercise(page,kind,saves[kind]);
      assert.deepEqual(errors,[]);
    });
  }
});
