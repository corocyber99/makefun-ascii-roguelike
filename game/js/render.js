// ASCII rendering: map, telegraphed intent tiles, HUD panels.
import { key, tileAt, foeAt } from './engine.js';
import { GEAR, REGION_NAMES, regionAt } from './world.js';

const VIEW_W = 48, VIEW_H = 26;
const COLORS = { '@': '#ffd75e', '#': '#5a6b7a', T: '#3f9e4d', '^': '#9aa7b4', '*': '#aee6ff', '~': '#3e7bdb',
  ':': '#c2a878', x: '#d95f8e', I: '#dff6ff', '=': '#b08968', '?': '#ffe08a', '<': '#8affc1', R: '#ffd700',
  C: '#c792ff', B: '#ff5e5e', '.': '#7d8a96' };
export function render(state, els) {
  const p = state.player;
  const ox = Math.max(0, Math.min(90 - VIEW_W, p.x - VIEW_W / 2));
  const oy = Math.max(0, Math.min(54 - VIEW_H, p.y - VIEW_H / 2));
  const intentTiles = new Set(state.foes.filter((f) => f.hp > 0 && f.intent && f.intent.kind !== 'stalk' && f.intent.kind !== 'guard')
    .map((f) => key(f.intent.tx, f.intent.ty)));
  let html = '';
  for (let y = oy; y < oy + VIEW_H; y++) {
    for (let x = ox; x < ox + VIEW_W; x++) {
      const k = key(x, y), seen = state.visible.has(k), known = state.explored.has(k);
      let ch = ' ', color = '#222';
      if (known) { ch = tileAt(state, x, y); color = COLORS[ch] || '#aab'; }
      const item = state.items.find((i) => i.x === x && i.y === y);
      if (seen && item) { ch = item.type === 'gear' ? (GEAR[item.id]?.glyph || 'k') : item.type === 'food' ? '!' : 'o'; color = '#ffd75e'; }
      const foe = seen ? foeAt(state, x, y) : null;
      if (foe) { ch = foe.glyph; color = '#ff7b72'; }
      if (x === p.x && y === p.y) { ch = '@'; color = COLORS['@']; }
      const danger = seen && intentTiles.has(k) && !(x === p.x && y === p.y);
      html += `<span style="color:${color};opacity:${seen ? 1 : known ? 0.35 : 1}${danger ? ';background:#5c1a1a' : ''}">${ch}</span>`;
    }
    html += '\n';
  }
  els.map.innerHTML = html;
  const region = REGION_NAMES[regionAt(p.x, p.y)];
  const gearList = [...p.gear].map((id) => GEAR[id]?.name || id).join(', ') || 'none yet';
  els.hud.innerHTML = `<b>${state.world.quest.title}</b><br>${state.world.quest.goal}<br><br>` +
    `Seed <b>${state.world.seed}</b> · Turn ${state.turn} · ${region}<br>` +
    `HP <b>${Math.max(0, p.hp)}/${p.maxHp}</b> · Stones ${p.stones} (F) · Gear trick Q${p.cooldown ? ` (${p.cooldown})` : ''}<br>` +
    `Gear: ${gearList}<br>${state.questDone ? '<b>Return to &lt; trailhead — the pass has changed.</b>' : 'Red tiles = foe intent landing zone.'}`;
  const near = state.foes.filter((f) => f.hp > 0 && state.visible.has(key(f.x, f.y)));
  els.intents.innerHTML = near.length
    ? near.map((f) => `<span style="color:#ff7b72">${f.glyph} ${f.kind}</span> HP ${f.hp} — ${f.intent ? f.intent.label : ''}`).join('<br>')
    : 'No foes in sight.';
  els.log.innerHTML = state.log.slice(-7).map((m) => `· ${m}`).join('<br>');
  els.banner.textContent = state.over
    ? (state.won ? `🏔 Quest complete in ${state.turn} turns — press N for a new seed.` : '☠ Death ends the run — press N for a new seed.')
    : '';
}
