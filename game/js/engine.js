// Turn engine: telegraphed foe intents make every ordinary encounter a choice.
import { generateWorld, GEAR, REGION_NAMES, regionAt, W, H } from './world.js';
import { hashSeed, mulberry32 } from './rng.js';

const BLOCKING = new Set(['#', 'T', '^']);
export function createGame(seedText) {
  const world = generateWorld(seedText);
  const rng = mulberry32(hashSeed(world.seed + ':play'));
  const state = {
    world, rng, turn: 0, over: false, won: false, changed: false, questDone: false,
    player: { x: world.start.x, y: world.start.y, hp: 12, maxHp: 12, stones: 3, gear: new Set(), cooldown: 0 },
    foes: world.foes.map((f) => ({ ...f })), items: world.items.map((i) => ({ ...i })),
    explored: new Set(), visible: new Set(), log: [`Quest: ${world.quest.goal}`, 'Find the true clue (?) in Cairn Shelf.'],
  };
  for (const foe of state.foes) decideIntent(state, foe);
  updateFov(state);
  return state;
}
export const key = (x, y) => x + ',' + y;
export function tileAt(state, x, y) {
  if (x < 0 || y < 0 || x >= W || y >= H) return '#';
  return state.world.grid[y][x];
}
export function foeAt(state, x, y) { return state.foes.find((f) => f.hp > 0 && f.x === x && f.y === y); }
function passable(state, x, y, isPlayer = false) {
  const t = tileAt(state, x, y);
  if (BLOCKING.has(t)) return false;
  if (t === 'I') return isPlayer && state.player.gear.has('crampons');
  if (t === '=') return isPlayer && state.player.gear.has('rope');
  return true;
}
function los(state, x0, y0, x1, y1) {
  let dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  let err = dx + dy, x = x0, y = y0;
  for (;;) {
    if (x === x1 && y === y1) return true;
    if (!(x === x0 && y === y0) && BLOCKING.has(tileAt(state, x, y))) return false;
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; x += sx; }
    if (e2 <= dx) { err += dx; y += sy; }
  }
}
export function updateFov(state) {
  const region = regionAt(state.player.x, state.player.y);
  const dark = region >= 6 && !state.player.gear.has('lantern');
  const radius = dark ? 3 : 8;
  state.visible = new Set();
  for (let y = state.player.y - radius; y <= state.player.y + radius; y++)
    for (let x = state.player.x - radius; x <= state.player.x + radius; x++) {
      if (Math.hypot(x - state.player.x, y - state.player.y) <= radius && los(state, state.player.x, state.player.y, x, y)) {
        state.visible.add(key(x, y)); state.explored.add(key(x, y));
      }
    }
}
function say(state, msg) { state.log.push(msg); if (state.log.length > 40) state.log.shift(); }
function decideIntent(state, foe) {
  if (foe.hp <= 0) { foe.intent = null; return; }
  const p = state.player, dist = Math.abs(foe.x - p.x) + Math.abs(foe.y - p.y);
  if (dist > 9) { foe.intent = { kind: 'stalk', tx: p.x, ty: p.y, label: 'stalks toward you' }; return; }
  const roll = state.rng();
  if (dist <= 1 && roll < 0.65) foe.intent = { kind: 'strike', tx: p.x, ty: p.y, label: `will strike ${p.x},${p.y} — step away or finish it` };
  else if (dist <= 4 && roll < 0.45) foe.intent = { kind: 'charge', tx: p.x, ty: p.y, label: 'will charge your tile — sidestep or throw a stone' };
  else if (dist >= 3 && dist <= 6 && roll < 0.6) foe.intent = { kind: 'spit', tx: p.x, ty: p.y, label: 'will spit at your tile — break line of sight' };
  else if (roll < 0.75) foe.intent = { kind: 'guard', tx: foe.x, ty: foe.y, label: 'guards — bump attacks are blunted, throw or wait' };
  else foe.intent = { kind: 'stalk', tx: p.x, ty: p.y, label: 'stalks toward you' };
}
function hurtPlayer(state, dmg, why) {
  state.player.hp -= dmg; say(state, `${why} You take ${dmg} damage (HP ${Math.max(0, state.player.hp)}).`);
  if (state.player.hp <= 0) { state.over = true; state.won = false; say(state, 'Death ends the run. The mountain keeps its secret.'); }
}
function hurtFoe(state, foe, dmg, why) {
  if (foe.guarding && why === 'bump') { dmg = Math.max(0, dmg - 2); say(state, `The ${foe.kind} guards; your blow is blunted.`); }
  foe.hp -= dmg;
  if (tileAt(state, foe.x, foe.y) === ':') { foe.hp -= 1; say(state, `Scree shifts under the ${foe.kind} (+1 damage).`); }
  say(state, `You hit the ${foe.kind} for ${dmg}.`);
  if (foe.hp <= 0) { foe.intent = null; say(state, `The ${foe.kind} is driven off.`); }
}
function foePhase(state) {
  for (const foe of state.foes) {
    if (state.over || foe.hp <= 0) continue;
    if (foe.stunned > 0) { foe.stunned--; say(state, `The ${foe.kind} is stunned.`); decideIntent(state, foe); continue; }
    const intent = foe.intent || { kind: 'stalk', tx: state.player.x, ty: state.player.y };
    foe.guarding = intent.kind === 'guard';
    const p = state.player;
    if (intent.kind === 'strike' || intent.kind === 'spit') {
      if (p.x === intent.tx && p.y === intent.ty) hurtPlayer(state, foe.dmg, `The ${foe.kind} ${intent.kind === 'strike' ? 'strikes' : 'spits'} true.`);
      else say(state, `The ${foe.kind} ${intent.kind === 'strike' ? 'strikes' : 'spits'} at empty ground — your move mattered.`);
    } else if (intent.kind === 'charge') {
      for (let step = 0; step < 2; step++) {
        const dx = Math.sign(intent.tx - foe.x), dy = Math.sign(intent.ty - foe.y);
        const nx = foe.x + (Math.abs(intent.tx - foe.x) >= Math.abs(intent.ty - foe.y) ? dx : 0);
        const ny = foe.y + (Math.abs(intent.tx - foe.x) >= Math.abs(intent.ty - foe.y) ? 0 : dy);
        if (nx === p.x && ny === p.y) { hurtPlayer(state, foe.dmg + 1, `The ${foe.kind} charges into you.`); break; }
        if (passable(state, nx, ny) && !foeAt(state, nx, ny)) { foe.x = nx; foe.y = ny; } else break;
      }
    } else if (intent.kind === 'stalk') {
      const steps = foe.speed;
      for (let s = 0; s < steps; s++) {
        if (Math.abs(foe.x - p.x) + Math.abs(foe.y - p.y) > 12) break;
        const opts = [[1,0],[-1,0],[0,1],[0,-1]].map(([dx,dy]) => ({ x: foe.x+dx, y: foe.y+dy }))
          .filter((c) => passable(state, c.x, c.y) && !foeAt(state, c.x, c.y) && !(c.x === p.x && c.y === p.y))
          .sort((a, b) => (Math.abs(a.x-p.x)+Math.abs(a.y-p.y)) - (Math.abs(b.x-p.x)+Math.abs(b.y-p.y)));
        if (opts[0]) { foe.x = opts[0].x; foe.y = opts[0].y; }
      }
    }
    decideIntent(state, foe);
  }
}
function endTurn(state) {
  state.turn++;
  if (state.player.cooldown > 0) state.player.cooldown--;
  foePhase(state);
  updateFov(state);
}
function pickup(state) {
  const i = state.items.findIndex((it) => it.x === state.player.x && it.y === state.player.y);
  if (i < 0) return;
  const [item] = state.items.splice(i, 1);
  if (item.type === 'gear') {
    state.player.gear.add(item.id);
    const info = GEAR[item.id];
    say(state, `Picked up ${info ? info.name : item.name}. ${info ? info.blurb : 'It is what the quest needs.'}`);
  } else if (item.type === 'food') { state.player.hp = Math.min(state.player.maxHp, state.player.hp + 4); say(state, 'Trail food: +4 HP.'); }
  else { state.player.stones += 3; say(state, 'Picked up 3 throwing stones (F).'); }
}
function changePass(state) {
  state.changed = true;
  const grid = state.world.grid;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (grid[y][x] === '*') grid[y][x] = '~';           // ice melts on the way back
    else if (grid[y][x] === '.' && state.rng() < 0.02) grid[y][x] = 'x'; // storm thorns
  }
  for (let i = 0; i < 6; i++) {
    const region = [7, 6, 3, 4, 5, 2][i];
    const foe = { kind: 'storm wolf', glyph: 'w', hp: 3, maxHp: 3, dmg: 1, speed: 1, region,
      x: (region % 3) * 30 + 5 + Math.floor(state.rng() * 20), y: Math.floor(region / 3) * 18 + 4 + Math.floor(state.rng() * 10),
      intent: null, stunned: 0, guarding: false };
    if (passable(state, foe.x, foe.y) && !foeAt(state, foe.x, foe.y)) { state.foes.push(foe); decideIntent(state, foe); }
  }
  say(state, 'The pass changes behind you: ice melts to water, thorns spread, storm wolves hunt the trail home.');
}
function checkObjective(state) {
  const o = state.world.objective, p = state.player;
  if (!state.questDone && p.x === o.x && p.y === o.y) {
    if (!p.gear.has(state.world.quest.tool)) { say(state, `You need the ${state.world.quest.toolName} first — the clue told true.`); return; }
    state.questDone = true;
    say(state, state.world.quest.id === 'beast' ? 'The beast bell tolls; the great beast flees the pass!'
      : state.world.quest.id === 'relic' ? 'You take the Sun Relic. Now get home.'
      : 'The salt bell rings; the curse breaks like thin ice.');
    changePass(state);
  }
  if (state.questDone && p.x === state.world.start.x && p.y === state.world.start.y) {
    state.over = true; state.won = true;
    say(state, `You return through the changed pass. Quest complete in ${state.turn} turns.`);
  }
}
export function act(state, action) {
  if (state.over) return state;
  const p = state.player;
  if (action.type === 'wait') { say(state, 'You wait, watching intents.'); endTurn(state); return state; }
  if (action.type === 'throw') {
    if (p.stones <= 0) { say(state, 'No stones left.'); return state; }
    const targets = state.foes.filter((f) => f.hp > 0 && state.visible.has(key(f.x, f.y)) &&
      Math.abs(f.x - p.x) + Math.abs(f.y - p.y) <= 6)
      .sort((a, b) => (Math.abs(a.x-p.x)+Math.abs(a.y-p.y)) - (Math.abs(b.x-p.x)+Math.abs(b.y-p.y)));
    if (!targets[0]) { say(state, 'No foe in stone range.'); return state; }
    p.stones--; const foe = targets[0];
    foe.intent = { kind: 'guard', tx: foe.x, ty: foe.y, label: 'reeling from your stone' };
    hurtFoe(state, foe, 1, 'stone'); endTurn(state); return state;
  }
  if (action.type === 'gear') {
    if (p.cooldown > 0) { say(state, `Gear needs ${p.cooldown} more turn(s).`); return state; }
    const near = state.foes.filter((f) => f.hp > 0 && Math.abs(f.x-p.x)+Math.abs(f.y-p.y) <= 2);
    if (p.gear.has('lantern') && near.length) { near.forEach((f) => { f.stunned = 1; }); p.cooldown = 6; say(state, 'Lantern flash: nearby foes are blinded for a turn.'); }
    else if (p.gear.has('rope') && near.length) { const f = near[0]; f.x = p.x + Math.sign(f.x-p.x); f.y = p.y + Math.sign(f.y-p.y); f.stunned = 1; p.cooldown = 6; say(state, `Rope pull: the ${f.kind} is dragged close and stunned.`); }
    else { say(state, 'No gear trick applies here (lantern/rope near a foe).'); return state; }
    endTurn(state); return state;
  }
  if (action.type === 'move') {
    const nx = p.x + action.dx, ny = p.y + action.dy;
    const foe = foeAt(state, nx, ny);
    if (foe) { hurtFoe(state, foe, p.gear.has(state.world.quest.tool) ? 3 : 2, 'bump'); endTurn(state); return state; }
    const t = tileAt(state, nx, ny);
    if (t === 'I' && !p.gear.has('crampons')) { say(state, 'An icefall blocks the trail. Crampons would open it.'); return state; }
    if (t === '=' && !p.gear.has('rope')) { say(state, 'A chasm cuts the trail. A climbing rope would open it.'); return state; }
    if (!passable(state, nx, ny, true)) { say(state, 'Blocked.'); return state; }
    p.x = nx; p.y = ny;
    if (t === '*' && !p.gear.has('crampons')) {
      const sx = p.x + action.dx, sy = p.y + action.dy;
      if (passable(state, sx, sy, true) && !foeAt(state, sx, sy)) { p.x = sx; p.y = sy; say(state, 'You slide on the ice!'); }
    }
    if (t === 'x') hurtPlayer(state, 1, 'Thorns rake you.');
    if (t === '?') say(state, `True clue: the ${state.world.quest.toolName} waits in ${REGION_NAMES[6]}, and the shrine lies in ${REGION_NAMES[8]}. Gear opens the gates between.`);
    pickup(state); checkObjective(state);
    if (!state.over) endTurn(state);
    return state;
  }
  return state;
}
