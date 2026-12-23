'use strict';

const Dungeon = (() => {
  const W = 42, H = 30, SIZE = W * H;
  const at = (x, y) => x + W * y;
  const xOf = p => p % W, yOf = p => Math.floor(p / W);
  const distance = (a, b) => Math.abs(xOf(a) - xOf(b)) + Math.abs(yOf(a) - yOf(b));

  function random(seed) {
    let s = seed >>> 0;
    return (min, max) => {
      s = (Math.imul(1664525, s) + 1013904223) >>> 0;
      return min + Math.floor(s / 4294967296 * (max - min + 1));
    };
  }

  // 依次按估计总代价、剩余距离、插入顺序排序，等长路径也能复现。
  const less = (a, b) => a.f !== b.f ? a.f < b.f : a.h !== b.h ? a.h < b.h : a.order < b.order;
  class Heap {
    data = [];
    push(item) {
      const a = this.data;
      let i = a.length;
      while (i > 0) {
        const parent = (i - 1) >> 1;
        if (!less(item, a[parent])) break;
        a[i] = a[parent];
        i = parent;
      }
      a[i] = item;
    }
    pop() {
      const a = this.data;
      const first = a[0], last = a.pop();
      if (a.length) {
        let i = 0;
        while (2*i+1 < a.length) {
          let child = i*2+1;
          if (child+1 < a.length && less(a[child+1], a[child])) child++;
          if (!less(a[child], last)) break;
          a[i] = a[child];
          i = child;
        }
        a[i] = last;
      }
      return first;
    }
  }

  // 地图边界始终是墙。BFS 用队列，Dijkstra 和 A* 用最小堆。
  function search(map, from, to, method = 'A*', blocked = new Set(), record = false, weights = null) {
    const path = [], expanded = [], added = [];
    if (!map[from] || !map[to] || blocked.has(to)) return {path, expanded, added, cost:Infinity};
    const cost = new Int32Array(SIZE).fill(-1);
    const parent = new Int32Array(SIZE).fill(-1);
    const heap = new Heap(), queue = [];
    let head = 0, order = 0;
    function enter(p, g, prev) {
      cost[p] = g;
      parent[p] = prev;
      const h = method === 'A*' ? distance(p, to) : 0;
      const node = {p, g, h, f: g + h, order: order++};
      if (method === 'BFS') queue.push(node);
      else heap.push(node);
      if (record) added.push([p, expanded.length]);
    }
    enter(from, 0, -1);
    while (head < queue.length || heap.data.length) {
      const {p, g} = method === 'BFS' ? queue[head++] : heap.pop();
      if (g !== cost[p]) continue;
      if (record) expanded.push(p);
      if (p === to) {
        for (let step = p; step !== -1; step = parent[step]) path.push(step);
        path.reverse();
        break;
      }
      for (const v of [p+1, p+W, p-1, p-W]) {
        const next=g+(method==='BFS'?1:(weights?.[v]||1));
        if (!map[v] || blocked.has(v) || (cost[v] !== -1 && cost[v] <= next)) continue;
        enter(v, next, p);
      }
    }
    // BFS 仍按步数搜索。最终统一按进入各格的代价统计，起点不收费。
    return {path, expanded, added, cost:path.length?path.slice(1).reduce((s,p)=>s+(weights?.[p]||1),0):Infinity};
  }

  function generate(seed, floor) {
    const rand = random(seed ^ Math.imul(floor, 0x9e3779b9));
    const rooms = [], links = [], map = new Uint8Array(SIZE);
    // 递归二分，叶子区域各生成一个留有墙体间距的矩形房间。
    function divide(x,y,w,h) {
      const vertical = w >= 24 && (h < 20 || w/h > 1.22);
      if (vertical || h >= 20) {
        if (vertical) {
          const n = rand(12, w-12);
          divide(x,y,n,h);
          divide(x+n,y,w-n,h);
        } else {
          const n = rand(10,h-10);
          divide(x,y,w,n);
          divide(x,y+n,w,h-n);
        }
        return;
      }
      const width = rand(8, Math.min(12,w-2));
      const height = rand(6, Math.min(9,h-2));
      const left = x + rand(1,w-width-1), top = y + rand(1,h-height-1);
      const center = at(left + (width >> 1), top + (height >> 1));
      const tiles = [];
      for (let i = left; i < left+width; i++) {
        for (let j = top; j < top+height; j++) {
          map[at(i,j)] = 1;
          tiles.push(at(i,j));
        }
      }
      rooms.push({left, top, width, height, center, tiles});
    }
    divide(0,0,W,H);

    // Kruskal 在房间中心的完全图上选边。权重是两中心的曼哈顿距离。
    const edges = [], parents = rooms.map((_,i) => i);
    const root = i => parents[i] === i ? i : (parents[i] = root(parents[i]));
    rooms.forEach((a,i) => {
      for (let j=0; j<i; j++) edges.push({i,j,d:distance(a.center, rooms[j].center)});
    });
    edges.sort((a,b) => a.d - b.d);
    function connect({i,j}, extra) {
      let p = rooms[i].center;
      const end = rooms[j].center, tiles = [p];
      const horizontal = rand(0,1);
      while (p !== end) {
        if (xOf(p) !== xOf(end) && (horizontal || yOf(p) === yOf(end))) {
          p += Math.sign(xOf(end)-xOf(p));
        } else p += W*Math.sign(yOf(end)-yOf(p));
        map[p] = 1;
        tiles.push(p);
      }
      links.push({i,j,tiles,extra});
    }
    const rest = [];
    for (const edge of edges) {
      const a = root(edge.i), b = root(edge.j);
      if (a !== b) {
        parents[a] = b;
        connect(edge, false);
      } else rest.push(edge);
    }
    // 增加一条备用通道，让追击有绕行空间。
    if (rest.length) connect(rest[rand(0,Math.min(2,rest.length-1))], true);

    const ordered = rooms.slice().sort((a,b) =>
      Math.abs(a.width-10)+Math.abs(a.height-7) - Math.abs(b.width-10)-Math.abs(b.height-7));
    const home = ordered[0], start = home.center;
    const far = ordered.slice(1).sort((a,b) => distance(start,b.center)-distance(start,a.center));
    const exit = far[0].center;
    const key = far.slice(1).sort((a,b) =>
      distance(b.center,start)+distance(b.center,exit)-distance(a.center,start)-distance(a.center,exit))[0].center;
    return {map, rooms, links, home, start, exit, key};
  }

  // 整数直线与墙体相交时停止，墙本身仍然可见。
  function clearLine(map, from, to) {
    const dx = xOf(to)-xOf(from), dy = yOf(to)-yOf(from);
    const n = Math.max(Math.abs(dx),Math.abs(dy));
    for (let i=1; i<n; i++) {
      if (!map[at(xOf(from)+Math.round(dx*i/n),yOf(from)+Math.round(dy*i/n))]) return false;
    }
    return true;
  }

  return {W,H,SIZE,at,xOf,yOf,distance,random,search,generate,clearLine};
})();

if (typeof module !== 'undefined') module.exports = Dungeon;
