'use strict';

// 比较同一批静态地图的固定起终点。排除怪物，避免动态占位改变问题。
const D=require('../src/dungeon.js');
const assert=require('node:assert/strict');
const methods=['BFS','Dijkstra','A*'];
const results=methods.map(method=>({method,nodes:0,steps:0}));
const count=300;
for(let i=0;i<count;i++){
  const {map,start,key}=D.generate(Math.floor(i/3),i%3+1);
  const runs=methods.map(method=>D.search(map,start,key,method,new Set(),true));
  assert(runs[0].path.length>0 && runs.every(r=>r.path.length===runs[0].path.length));
  runs.forEach((r,j)=>{
    results[j].nodes+=r.expanded.length;
    results[j].steps+=r.path.length-1;
  });
}
console.table(results.map(r=>({method:r.method,avgExpanded:(r.nodes/count).toFixed(2),
  avgSteps:(r.steps/count).toFixed(2)})));
