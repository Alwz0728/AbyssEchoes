'use strict';
const D = require('../src/dungeon.js');
const Adventure = require('../src/game.js');

// 对比三种简单策略。测试代理知道目标位置，普通玩家需要自己探索。
function choose(g,mode) {
  if (g.status==='camp') return 'depart';
  const hero = g.hero;
  if (hero.hp <= 18 && hero.potions > 0) return 'drink';
  let target = g.unlocked ? g.exit : g.floor===3 ? g.enemies.find(e=>e.type==='lord').p : g.key;
  if (mode === 2) {
    const items = [...g.items.keys()].filter(p=>g.visible.has(p));
    items.sort((a,b)=>D.distance(a,hero.p)-D.distance(b,hero.p));
    if (items.length) target=items[0];
  }
  if (mode >= 1) {
    const enemy=g.enemies.find(e=>D.distance(e.p,hero.p)===1);
    if (enemy) target=enemy.p;
  }
  const {path}=D.search(g.map,hero.p,target);
  return path[1]-hero.p;
}

function simulate(seed,mode) {
  const game=Adventure.start(seed);
  while (game.turn<500 && ['playing','camp'].includes(game.status)) {
    if (!Adventure.act(game,choose(game,mode))) throw Error('无效行动，种子 '+seed);
  }
  return game;
}

if (require.main===module) {
  for (let mode=0;mode<3;mode++) {
    const result={won:0,lost:0,playing:0};
    for (let seed=0;seed<100;seed++) result[simulate(seed,mode).status]++;
    console.log(['直奔目标','优先近战','近战并收集'][mode],result);
  }
}
module.exports={simulate,choose};
