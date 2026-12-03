// Word Broker — bootstrap: read the scene from the URL, start the table,
// keep the clock ticking and the best score on the shelf.
import { newGame } from './game.js';
import { createTable } from './render.js';
import { stageShot } from './shots.js';

const BEST_KEY = 'word-broker-best';

function loadBest() {
  try {
    return Number(window.localStorage.getItem(BEST_KEY) || 0) || 0;
  } catch (err) {
    return 0;
  }
}

function saveBest(score) {
  try {
    window.localStorage.setItem(BEST_KEY, String(score));
  } catch (err) { /* a shelf that will not hold is fine */ }
}

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') || 7);
const shot = params.get('shot');
const state = newGame(seed);
state.best = loadBest();

const root = document.getElementById('app');
let table = null;

function rerender() {
  table.render();
  const fill = root.querySelector('.timerfill');
  const timeStat = root.querySelector('.time-stat');
  if (fill) fill.style.width = `${Math.max(0, (state.timeLeft / 60) * 100)}%`;
  if (timeStat) timeStat.textContent = `${Math.ceil(state.timeLeft)}s`;
}

function onEvent(kind) {
  if (kind === 'again') {
    const fresh = newGame((seed + Date.now()) % 100000);
    fresh.best = loadBest();
    Object.assign(state, fresh);
    state.screen = 'play';
    table = createTable(root, state, onEvent);
    rerender();
    return;
  }
  if (state.over && state.score > loadBest()) saveBest(state.score);
  if (state.screen === 'over' && state.score > state.best) state.best = state.score;
  rerender();
}

if (shot) {
  stageShot(shot, state);
  if (state.screen === 'over' && state.score > state.best) state.best = state.score;
  table = createTable(root, state, onEvent);
  rerender();
} else {
  table = createTable(root, state, onEvent);
  rerender();
  document.addEventListener('keydown', (event) => table.onKey(event));
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.25, (now - last) / 1000);
    last = now;
    if (state.screen === 'play') {
      const result = table.tick(dt);
      if (result) onEvent('tick');
      else {
        const fill = root.querySelector('.timerfill');
        const timeStat = root.querySelector('.time-stat');
        if (fill) fill.style.width = `${Math.max(0, (state.timeLeft / 60) * 100)}%`;
        if (timeStat) timeStat.textContent = `${Math.ceil(state.timeLeft)}s`;
      }
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
