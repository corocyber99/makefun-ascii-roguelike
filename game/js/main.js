// Browser entry: keyboard turns, seed entry, new runs.
import { createGame, act } from './engine.js';
import { render } from './render.js';

const els = { map: document.getElementById('map'), hud: document.getElementById('hud'),
  intents: document.getElementById('intents'), log: document.getElementById('log'), banner: document.getElementById('banner') };
const seedInput = document.getElementById('seed');
let state = createGame(new URLSearchParams(location.search).get('seed') || 'mountain');
seedInput.value = state.world.seed;
const draw = () => render(state, els);
draw();
const MOVES = { ArrowUp: [0,-1], ArrowDown: [0,1], ArrowLeft: [-1,0], ArrowRight: [1,0],
  w: [0,-1], s: [0,1], a: [-1,0], d: [1,0], k: [0,-1], j: [0,1], h: [-1,0], l: [1,0],
  y: [-1,-1], u: [1,-1], b: [-1,1], n: [1,1] };
document.addEventListener('keydown', (e) => {
  if (e.target === seedInput) return;
  const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  if (k === 'n' && state.over) { state = createGame('seed-' + Math.floor(Math.random() * 1e9)); seedInput.value = state.world.seed; draw(); return; }
  if (MOVES[k] && !(k === 'n')) { act(state, { type: 'move', dx: MOVES[k][0], dy: MOVES[k][1] }); e.preventDefault(); }
  else if (k === '.' || k === ' ') act(state, { type: 'wait' });
  else if (k === 'f') act(state, { type: 'throw' });
  else if (k === 'q') act(state, { type: 'gear' });
  else return;
  draw();
});
document.getElementById('new').addEventListener('click', () => { state = createGame(seedInput.value || 'mountain'); draw(); });
