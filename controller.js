// Original battle.training controller. It plays the arena as a checkpoint
// collection game using just the published map and our own token positions.
const tileSize = 65536;
let map, floor, points, distances, assignments;

function position(x, y) {
  const col = Math.floor(x / tileSize), row = Math.floor(y / tileSize);
  if (col < 0 || col >= map.width || row < 0 || row >= map.height) return -1;
  return row * map.width + col;
}

function neighbours(cell) {
  const col = cell % map.width;
  return [
    col > 0 ? cell - 1 : -1,
    col + 1 < map.width ? cell + 1 : -1,
    cell - map.width,
    cell + map.width
  ];
}

function checkpointDistances(point) {
  const total = map.width * map.height;
  const distance = new Int16Array(total);
  distance.fill(-1);
  const queue = new Int32Array(total);
  let head = 0, end = 0;
  // Seed walkable cells inside the circle. A blocked centre is still a
  // reachable checkpoint if some of the surrounding tiles can score.
  const radius = Math.max(0.9, point.radius / tileSize * 0.65);
  const px = point.x / tileSize, py = point.y / tileSize;
  for (let y = Math.max(0, Math.floor(py-radius)); y <= Math.min(map.height-1, Math.ceil(py+radius)); y++) {
    for (let x = Math.max(0, Math.floor(px-radius)); x <= Math.min(map.width-1, Math.ceil(px+radius)); x++) {
      const cell = y * map.width + x;
      if (floor[cell] && Math.hypot(x + .5 - px, y + .5 - py) <= radius) {
        queue[end++] = cell;
        distance[cell] = 0;
      }
    }
  }
  while (head < end) {
    const cell = queue[head++];
    for (const next of neighbours(cell)) {
      if (next < 0 || next >= total || !floor[next] || distance[next] >= 0) continue;
      distance[next] = distance[cell] + 1;
      queue[end++] = next;
    }
  }
  return distance;
}

function assign(units) {
  assignments = new Map();
  const count = points.map(() => 0);
  const live = units.filter(u => u.alive !== false);
  // Allocate one token at a time. A second token can back up a valuable
  // checkpoint, but has diminishing priority versus an uncovered one.
  for (let round = 0; round < live.length; round++) {
    let best = -Infinity, bestUnit, bestPoint;
    for (const unit of live) {
      if (assignments.has(unit.id)) continue;
      const cell = position(unit.x, unit.y);
      for (let i = 0; i < points.length; i++) {
        const steps = distances[i][cell];
        if (steps === undefined || steps < 0) continue;
        const score = (1 + points[i].weight) / ((15 + steps) * (1 + count[i] * 3));
        if (score > best) { best = score; bestUnit = unit.id; bestPoint = i; }
      }
    }
    if (bestUnit === undefined) break;
    assignments.set(bestUnit, bestPoint);
    count[bestPoint]++;
  }
}

function move(unit, index, tick) {
  const cell = position(unit.x, unit.y), field = distances[index];
  if (!field || !(field[cell] > 0)) return {id:unit.id};
  const delta = field[cell];
  const choices = neighbours(cell).filter(n => n >= 0 && field[n] === delta - 1);
  if (!choices.length) return {id:unit.id};
  // Prefer continuing straight when shortest routes tie. If two tokens
  // share a cell, their distinct IDs break ties independently.
  const heading = unit.heading * 2 * Math.PI / 4096;
  const score = target => {
    const dx = target % map.width + .5 - unit.x / tileSize;
    const dy = Math.floor(target / map.width) + .5 - unit.y / tileSize;
    return (dx * Math.cos(heading) + dy * Math.sin(heading)) / Math.max(.01, Math.hypot(dx, dy));
  };
  choices.sort((a,b) => score(b)-score(a) || ((a+unit.id)%7)-((b+unit.id)%7));
  let target = choices[unit.blocked && choices.length > 1 ? Math.floor(tick / 13) % choices.length : 0];
  const direction = target - cell;
  // Look ahead only along the same corridor. No diagonal corner cutting.
  for (let i = 0; i < 2; i++) {
    const next = target + direction;
    if ((Math.abs(direction) === 1 && Math.floor(next / map.width) !== Math.floor(target / map.width))
      || field[target] < 1 || field[next] !== field[target] - 1) break;
    target = next;
  }
  const dx = target % map.width + .5 - unit.x / tileSize;
  const dy = Math.floor(target / map.width) + .5 - unit.y / tileSize;
  const turn = Math.atan2(Math.sin(Math.atan2(dy, dx) - heading), Math.cos(Math.atan2(dy, dx) - heading));
  const throttle = Math.max(0, Math.cos(turn)) ** 3;
  return {
    id: unit.id,
    steer: Math.round(Math.max(-1, Math.min(1, turn * 2)) * tileSize),
    throttle: Math.round(throttle * tileSize)
  };
}

globalThis.controller = {
  draft() { return ["apc", "apc", "apc", "scout"]; },
  hello(h) {
    map = h.map; points = h.objectives;
    floor = Uint8Array.from(map.terrain, terrain => Number(h.rules.terrainSpeed[terrain] > 0));
    distances = points.map(checkpointDistances);
    assign(h.units);
  },
  tick(o) {
    if (!o.canMove) return {units:[]};
    if (o.tick % 150 === 0) assign(o.units);
    return {units:o.units.filter(u => u.alive !== false).map(u => move(u, assignments.get(u.id), o.tick))};
  }
};
