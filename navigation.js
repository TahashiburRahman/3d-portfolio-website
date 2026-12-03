/** Village navigation: the same graph draws paths, animates journeys and powers the map. */
export const NAV_NODES = {
  square: [-1, 2], west: [-5, 2], workshop: [-10, 1], workshopTurn: [-10, 2],
  northWest: [-5, -4.4], lab: [-10, -4.4], projects: [-2, -4.4],
  experience: [4, -4.4], eastSquare: [4, 1.5], bridgeWest: [5.3, 1.5],
  bridgeEast: [9.1, 1.5], east: [11, 1.5], libraryTurn: [11, -2.4],
  garden: [-3.3, 2], gardenSouth: [-3.3, 8], about: [-7, 8],
  southWest: [-3.3, 10], contact: [1, 10], southEast: [4, 10],
  marketTurn: [14, 8], services: [11, 8], eastBank: [14, 1.5],
  workshopDoor: [-10.92, 0.35], labDoor: [-10, -5.35], galleryDoor: [-2, -5.4],
  towerDoor: [3.35, -5.6], libraryDoor: [11, -3.5], postDoor: [1.2, 9.4],
};
export const NAV_EDGES = [
  ['square', 'west'], ['west', 'workshopTurn'], ['workshopTurn', 'workshop'],
  ['west', 'northWest'], ['northWest', 'lab'], ['northWest', 'projects'],
  ['projects', 'experience'], ['experience', 'eastSquare'], ['square', 'eastSquare'],
  ['eastSquare', 'bridgeWest'], ['bridgeWest', 'bridgeEast'], ['bridgeEast', 'east'],
  ['east', 'libraryTurn'], ['square', 'garden'], ['garden', 'gardenSouth'],
  ['gardenSouth', 'about'], ['gardenSouth', 'southWest'], ['southWest', 'contact'],
  ['contact', 'southEast'], ['southEast', 'eastSquare'], ['east', 'eastBank'],
  ['eastBank', 'marketTurn'], ['marketTurn', 'services'],
  ['workshop', 'workshopDoor'], ['lab', 'labDoor'], ['projects', 'galleryDoor'],
  ['experience', 'towerDoor'], ['libraryTurn', 'libraryDoor'], ['contact', 'postDoor'],
];
export const DESTINATIONS = {
  about: 'about', skills: 'workshopDoor', projects: 'galleryDoor', experience: 'towerDoor',
  education: 'libraryDoor', lab: 'labDoor', services: 'services', contact: 'postDoor',
};
export const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/** Dijkstra is intentionally tiny and dependency-free; all edge weights are real distances. */
export function findPath(start, goal) {
  if (!NAV_NODES[start] || !NAV_NODES[goal]) return [];
  const costs = new Map([[start, 0]]), previous = new Map(), pending = new Set(Object.keys(NAV_NODES));
  while (pending.size) {
    let current, best = Infinity;
    for (const key of pending) if ((costs.get(key) ?? Infinity) < best) { current = key; best = costs.get(key); }
    if (!current) return [];
    if (current === goal) {
      const result = [goal];
      while (previous.has(result[0])) result.unshift(previous.get(result[0]));
      return result;
    }
    pending.delete(current);
    for (const [a, b] of NAV_EDGES) {
      const next = a === current ? b : b === current ? a : null;
      if (!next || !pending.has(next)) continue;
      const cost = best + distance(NAV_NODES[current], NAV_NODES[next]);
      if (cost < (costs.get(next) ?? Infinity)) { costs.set(next, cost); previous.set(next, current); }
    }
  }
  return [];
}

/** Insert a moving character into its nearest graph edge, retaining valid paths on reroute. */
export function routeFromPosition(position, destination) {
  const goal = DESTINATIONS[destination];
  if (!goal) return [];
  const p = [position.x, position.z];
  let closest = null;
  for (const [a, b] of NAV_EDGES) {
    const pa = NAV_NODES[a], pb = NAV_NODES[b], dx = pb[0] - pa[0], dz = pb[1] - pa[1];
    const t = Math.max(0, Math.min(1, ((p[0] - pa[0]) * dx + (p[1] - pa[1]) * dz) / (dx * dx + dz * dz)));
    const point = [pa[0] + dx * t, pa[1] + dz * t], gap = distance(p, point);
    if (!closest || gap < closest.gap) closest = { a, b, point, gap };
  }
  let best;
  for (const endpoint of [closest.a, closest.b]) {
    const keys = findPath(endpoint, goal);
    if (!keys.length) continue;
    const points = [closest.point, ...keys.map(key => NAV_NODES[key])];
    let cost = 0;
    for (let i = 1; i < points.length; i++) cost += distance(points[i - 1], points[i]);
    if (!best || cost < best.cost) best = { points, cost };
  }
  return (best?.points ?? []).filter((point, i, all) => !i || distance(point, all[i - 1]) > 0.001).map(([x, z]) => ({ x, z }));
}
