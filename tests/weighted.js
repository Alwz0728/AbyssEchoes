'use strict';

// 固定起终点和地形，忽略敌人占位。模拟玩家从出生格到首领出生格，不测墙钟时间。
const D=require('../src/dungeon'), A=require('../src/game'), assert=require('node:assert/strict');
const methods=['BFS','Dijkstra','A*'];
const stats=methods.map(method=>({method,steps:0,cost:0,expanded:0}));
let total=0, cheaper=0, longer=0, fewer=0;
for(let seed=0;seed<100;seed++){
  const game=A.campaign(seed,'knight');
  for(let n=1;n<=5;n++){
    // 只测楼层生成后的初始布局，跳过战斗与物品收集。
    if(n>1){game.status='camp';assert(A.act(game,'depart'));}
    const {map,start,key,terrain}=game;
    const runs=methods.map(method=>D.search(map,start,key,method,new Set(),true,terrain));
    const [bfs,dijkstra,astar]=runs;
    assert(runs.every(r=>r.path.length&&r.path[0]===start&&r.path.at(-1)===key));
    assert.equal(dijkstra.cost,astar.cost);
    assert(bfs.cost>=astar.cost&&bfs.path.length<=astar.path.length);
    if(bfs.cost>astar.cost)cheaper++;
    if(bfs.path.length<astar.path.length)longer++;
    if(astar.expanded.length<dijkstra.expanded.length)fewer++;
    runs.forEach((r,i)=>{
      stats[i].steps+=r.path.length-1;
      stats[i].cost+=r.cost;
      stats[i].expanded+=r.expanded.length;
    });
    total++;
  }
}
console.table(stats.map(s=>({method:s.method,steps:(s.steps/total).toFixed(2),
  cost:(s.cost/total).toFixed(2),expanded:(s.expanded/total).toFixed(2)})));
console.log({total,cheaper,longer,fewer});
