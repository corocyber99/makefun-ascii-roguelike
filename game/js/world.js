// Seeded generation of the nine-region mountain pass.
import { hashSeed, mulberry32, randInt, pick } from './rng.js';

export const W = 90, H = 54, RW = 30, RH = 18;
// Snake order through the 3x3 pass, so region 8 is the far summit.
export const ORDER = [0, 1, 2, 5, 4, 3, 6, 7, 8];
export const REGION_NAMES = ['Pine Foot', 'Cairn Shelf', 'Icefall Steps', 'Rope Chasm', 'Scree Bowl',
  'Lantern Hollow', 'Thorn Traverse', 'Beast Ledge', 'Summit Shrine'];
const THEMES = [
  { floor: '.', scatter: 'T', density: 0.10 }, { floor: '.', scatter: '^', density: 0.06 },
  { floor: '*', scatter: '^', density: 0.05 }, { floor: '.', scatter: '^', density: 0.08 },
  { floor: ':', scatter: '^', density: 0.07 }, { floor: '.', scatter: 'T', density: 0.09 },
  { floor: '.', scatter: 'x', density: 0.08 }, { floor: ':', scatter: '^', density: 0.06 },
  { floor: '*', scatter: '^', density: 0.04 },
];
export const QUESTS = [
  { id: 'relic', title: 'Recover the Sun Relic', tool: 'sun-key', toolName: 'Sun Key',
    goal: 'Take the Sun Relic from the Summit Shrine, then return to the trailhead.' },
  { id: 'curse', title: 'Break the Pass Curse', tool: 'salt-bell', toolName: 'Salt Bell',
    goal: 'Ring the Salt Bell at the cursed shrine, then return to the trailhead.' },
  { id: 'beast', title: 'Drive Out the Beast', tool: 'beast-bell', toolName: 'Beast Bell',
    goal: 'Face the great beast at the Summit Shrine and drive it out, then return.' },
];
export const GEAR = {
  crampons: { name: 'Crampons', glyph: 'c', opens: 'icefall', blurb: 'Cross icefalls; no sliding on ice.' },
  rope: { name: 'Climbing Rope', glyph: 'r', opens: 'chasm', blurb: 'Cross the rope chasm; pull foes with Q.' },
  lantern: { name: 'Storm Lantern', glyph: 'l', opens: 'dark', blurb: 'Full sight in dark regions; Q blinds adjacent foes.' },
};
const FOE_KINDS = [
  { kind: 'wolf', glyph: 'w', hp: 3, dmg: 1, speed: 1 },
  { kind: 'goat', glyph: 'g', hp: 4, dmg: 2, speed: 1 },
  { kind: 'raven', glyph: 'v', hp: 2, dmg: 1, speed: 2 },
  { kind: 'troll', glyph: 'O', hp: 7, dmg: 3, speed: 1 },
  { kind: 'wraith', glyph: 'W', hp: 4, dmg: 2, speed: 1 },
];
export const regionAt = (x, y) => Math.floor(y / RH) * 3 + Math.floor(x / RW);
export const centerOf = (region) => ({ x: (region % 3) * RW + RW / 2, y: Math.floor(region / 3) * RH + RH / 2 });

export function generateWorld(seedText) {
  const seed = String(seedText || 'mountain');
  const rng = mulberry32(hashSeed(seed));
  const quest = QUESTS[hashSeed(seed + ':quest') % QUESTS.length];
  const grid = Array.from({ length: H }, () => Array(W).fill('#'));
  for (let r = 0; r < 9; r++) {
    const ox = (r % 3) * RW, oy = Math.floor(r / 3) * RH, theme = THEMES[r];
    for (let y = 1; y < RH - 1; y++) for (let x = 1; x < RW - 1; x++) {
      grid[oy + y][ox + x] = rng() < theme.density ? theme.scatter : theme.floor;
    }
  }
  // Carve the pass: a two-wide trail through region centers in snake order.
  const path = [];
  const carve = (x, y) => {
    for (const [dx, dy] of [[0, 0], [1, 0], [0, 1]]) {
      const px = x + dx, py = y + dy;
      if (px > 0 && py > 0 && px < W - 1 && py < H - 1) { grid[py][px] = THEMES[regionAt(px, py)].floor; path.push({ x: px, y: py }); }
    }
  };
  for (let i = 0; i < ORDER.length - 1; i++) {
    let { x, y } = centerOf(ORDER[i]); const end = centerOf(ORDER[i + 1]);
    while (x !== end.x) { carve(x, y); x += Math.sign(end.x - x); }
    while (y !== end.y) { carve(x, y); y += Math.sign(end.y - y); }
    carve(x, y);
  }
  const freeIn = (region, minDist = 0) => {
    const c = centerOf(region);
    for (let tries = 0; tries < 400; tries++) {
      const x = (region % 3) * RW + randInt(rng, 2, RW - 3);
      const y = Math.floor(region / 3) * RH + randInt(rng, 2, RH - 3);
      if (!'#T^'.includes(grid[y][x]) && Math.abs(x - c.x) + Math.abs(y - c.y) >= minDist) return { x, y };
    }
    return c;
  };
  const start = { x: 3, y: 9 };
  grid[start.y][start.x] = '<';
  const summit = centerOf(8);
  const objective = { x: summit.x + 4, y: summit.y };
  grid[objective.y][objective.x] = quest.id === 'beast' ? 'B' : quest.id === 'relic' ? 'R' : 'C';
  const clue = freeIn(1); grid[clue.y][clue.x] = '?';
  const items = [];
  const place = (region, item) => { const p = freeIn(region, 3); items.push({ ...p, ...item }); };
  place(1, { type: 'gear', id: 'crampons' });
  place(4, { type: 'gear', id: 'rope' });
  place(3, { type: 'gear', id: 'lantern' });
  place(6, { type: 'gear', id: quest.tool, name: quest.toolName });
  for (let r = 0; r < 9; r++) { place(r, { type: 'food' }); place(r, { type: 'stones' }); }
  // Gates sit on the trail between regions; the gear that opens each is found earlier.
  const gates = [];
  const gateOnTrail = (fromRegion, toRegion, kind, glyph) => {
    const a = centerOf(fromRegion), b = centerOf(toRegion);
    const x = Math.round((a.x + b.x) / 2), y = Math.round((a.y + b.y) / 2);
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (grid[y + dy][x + dx] !== '#') grid[y + dy][x + dx] = glyph;
    }
    gates.push({ x, y, kind });
  };
  gateOnTrail(2, 5, 'icefall', 'I');
  gateOnTrail(4, 3, 'chasm', '=');
  const foes = [];
  for (let step = 1; step < 9; step++) {
    const region = ORDER[step], count = step < 3 ? 2 : 3;
    for (let i = 0; i < count; i++) {
      const base = pick(rng, FOE_KINDS.slice(0, step < 4 ? 3 : 5));
      const p = freeIn(region, 4);
      foes.push({ ...p, ...base, maxHp: base.hp, region, intent: null, stunned: 0, guarding: false });
    }
  }
  return { seed, quest, grid, start, objective, clue, items, gates, foes, path };
}
