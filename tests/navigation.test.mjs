import test from 'node:test';
import assert from 'node:assert/strict';
import { NAV_NODES, NAV_EDGES, DESTINATIONS, findPath, routeFromPosition, distance } from '../navigation.js';

const edgeKey = (a, b) => [a, b].sort().join('|');
const edges = new Set(NAV_EDGES.map(([a, b]) => edgeKey(a, b)));
const close = (a, b, tolerance = 1e-7) => Math.abs(a - b) < tolerance;
const routeCost = path => path.slice(1).reduce((sum, key, index) => sum + distance(NAV_NODES[path[index]], NAV_NODES[key]), 0);
function liesOnEdge(point) {
  return NAV_EDGES.some(([a, b]) => {
    const start = NAV_NODES[a], end = NAV_NODES[b], p = [point.x, point.z];
    return close(distance(start, p) + distance(p, end), distance(start, end));
  });
}

test('Every destination has a valid reachable entrance and every returned step is a real path edge', () => {
  assert.equal(Object.keys(DESTINATIONS).length, 8);
  for (const entrance of Object.values(DESTINATIONS)) {
    assert.ok(NAV_NODES[entrance]);
    const path = findPath('square', entrance);
    assert.equal(path[0], 'square');
    assert.equal(path.at(-1), entrance);
    assert.equal(new Set(path).size, path.length, 'Path contains a loop');
    path.slice(1).forEach((key, index) => assert.ok(edges.has(edgeKey(path[index], key))));
  }
});

test('Shortest-route results agree with an independent all-pairs relaxation oracle', () => {
  const keys = Object.keys(NAV_NODES);
  const costs = Object.fromEntries(keys.map(a => [a, Object.fromEntries(keys.map(b => [b, a === b ? 0 : Infinity]))]));
  for (const [a, b] of NAV_EDGES) costs[a][b] = costs[b][a] = distance(NAV_NODES[a], NAV_NODES[b]);
  for (const through of keys) for (const a of keys) for (const b of keys) costs[a][b] = Math.min(costs[a][b], costs[a][through] + costs[through][b]);
  for (const a of keys) for (const b of keys) {
    const path = findPath(a, b);
    assert.ok(path.length > 0, `${a} and ${b} disconnected`);
    assert.ok(close(routeCost(path), costs[a][b]), `${a} → ${b} is not shortest`);
  }
});

test('Rerouting from moving positions preserves position and remains on the walkable graph', () => {
  for (const [a, b] of NAV_EDGES) for (const fraction of [0.17, 0.53, 0.89]) {
    const start = NAV_NODES[a], end = NAV_NODES[b];
    const position = { x: start[0] + fraction * (end[0] - start[0]), z: start[1] + fraction * (end[1] - start[1]) };
    for (const [destination, entrance] of Object.entries(DESTINATIONS)) {
      const route = routeFromPosition(position, destination);
      assert.ok(route.length > 0);
      assert.ok(close(route[0].x, position.x) && close(route[0].z, position.z), `${a} → ${b}: position changed`);
      assert.deepEqual(route.at(-1), { x: NAV_NODES[entrance][0], z: NAV_NODES[entrance][1] });
      for (let index = 1; index < route.length; index++) {
        const p = route[index - 1], q = route[index];
        for (const t of [0.25, 0.5, 0.75]) assert.ok(liesOnEdge({ x: p.x + t * (q.x - p.x), z: p.z + t * (q.z - p.z) }), 'Route leaves the graph');
      }
    }
  }
});

test('The river is crossed on the bridge rather than along a hidden shortcut', () => {
  const riverCenter = z => 7.15 + Math.sin(z * 0.28) * 0.55;
  for (const [a, b] of NAV_EDGES) {
    const start = NAV_NODES[a], end = NAV_NODES[b];
    for (let i = 0; i <= 30; i++) {
      const t = i / 30, x = start[0] + t * (end[0] - start[0]), z = start[1] + t * (end[1] - start[1]);
      if (Math.abs(x - riverCenter(z)) < 1.26) assert.ok(Math.abs(z - 1.5) < 0.01 && x >= 5.1 && x <= 9.4, `Unsafe river path ${a} → ${b}`);
    }
  }
});

test('Invalid destinations fail safely and zero-length journeys remain valid', () => {
  assert.deepEqual(findPath('missing', 'square'), []);
  assert.deepEqual(findPath('square', 'missing'), []);
  assert.deepEqual(findPath('square', 'square'), ['square']);
  assert.deepEqual(routeFromPosition({ x: 0, z: 0 }, 'missing'), []);
  for (const [id, entrance] of Object.entries(DESTINATIONS)) {
    const [x, z] = NAV_NODES[entrance];
    assert.deepEqual(routeFromPosition({ x, z }, id), [{ x, z }]);
  }
});
