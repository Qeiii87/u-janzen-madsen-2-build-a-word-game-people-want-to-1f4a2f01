// Word Broker — the table: everything the player sees and touches.
// Plain DOM, no canvas: every tile is a button, every number is text, so the
// game reads clearly in a screenshot and plays with mouse or keyboard.
import {
  ROUNDS, ROUND_SECONDS, HINT_COST,
  buyLetter, trayAdd, trayRemove, clearTray, sellWord, hintWord, tick,
  trayWord, trayPoints,
} from './game.js';
import { LETTER_VALUE } from './words.js';

function el(tag, cls, text) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text !== undefined) node.textContent = text;
  return node;
}

// A short synthesized blip: no audio files, no network, just the oscillator.
let audio = null;
function blip(kind) {
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state === 'suspended') audio.resume();
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = kind === 'good' ? 'sine' : kind === 'bad' ? 'sawtooth' : 'triangle';
    osc.frequency.value = kind === 'good' ? 660 : kind === 'bad' ? 140 : 440;
    gain.gain.value = 0.06;
    osc.connect(gain).connect(audio.destination);
    osc.start();
    osc.stop(audio.currentTime + 0.12);
  } catch (err) { /* silence is fine */ }
}

export function createTable(root, state, onEvent) {
  const table = { root, state, onEvent };

  function header() {
    const head = el('header', 'hud');
    head.append(
      el('div', 'brand', 'WORD BROKER'),
      el('div', 'stat', `Round ${state.round}/${ROUNDS}`),
      el('div', 'stat time-stat', `${Math.ceil(state.timeLeft)}s`),
      el('div', 'stat', `Score ${state.score}`),
      el('div', 'stat', `Coins ${state.coins}`),
      el('div', 'stat', `Best ${state.best}`),
    );
    const bar = el('div', 'timerbar');
    bar.append(el('div', 'timerfill'));
    head.append(bar);
    return head;
  }

  function marketRow() {
    const wrap = el('section', 'market');
    wrap.append(el('h2', '', 'Letter market — click a tile to buy it'));
    const row = el('div', 'tiles');
    state.market.forEach((tile, i) => {
      const b = el('button', 'tile' + (tile.sold ? ' sold' : ''));
      b.disabled = tile.sold;
      b.append(el('span', 'letter', tile.letter), el('span', 'price', `${tile.price}c`));
      b.addEventListener('click', () => {
        if (buyLetter(state, i)) blip('info');
        else blip('bad');
        onEvent('buy');
      });
      row.append(b);
    });
    wrap.append(row);
    return wrap;
  }

  function rackRow() {
    const wrap = el('section', 'rack');
    wrap.append(el('h2', '', 'Your rack — click a letter to add it to the word'));
    const row = el('div', 'tiles');
    for (let i = 0; i < 8; i += 1) {
      const letter = state.rack[i];
      const b = el('button', 'tile rack-tile' + (letter ? '' : ' empty'));
      if (letter) {
        b.append(el('span', 'letter', letter), el('span', 'price', `${LETTER_VALUE[letter]} pts`));
        b.addEventListener('click', () => { trayAdd(state, i); blip('info'); onEvent('tray'); });
      } else {
        b.disabled = true;
        b.append(el('span', 'letter', '·'));
      }
      row.append(b);
    }
    wrap.append(row);
    return wrap;
  }

  function trayRow() {
    const wrap = el('section', 'tray');
    const word = trayWord(state);
    const points = trayPoints(state);
    wrap.append(el('h2', '', word ? `Your word: ${word}` : 'Your word — build it from the rack'));
    const row = el('div', 'tiles');
    state.tray.forEach((letter, i) => {
      const b = el('button', 'tile tray-tile');
      b.append(el('span', 'letter', letter));
      b.addEventListener('click', () => { trayRemove(state, i); onEvent('tray'); });
      row.append(b);
    });
    if (state.tray.length === 0) row.append(el('div', 'tray-hint', 'Click rack letters to spell a word.'));
    wrap.append(row);
    const actions = el('div', 'actions');
    const sell = el('button', 'btn sell', `SELL${points ? ` — ${points} pts` : ''}`);
    sell.disabled = state.tray.length < 3;
    sell.addEventListener('click', () => {
      if (sellWord(state)) blip('good'); else blip('bad');
      onEvent('sell');
    });
    const clear = el('button', 'btn', 'Clear');
    clear.addEventListener('click', () => { clearTray(state); onEvent('tray'); });
    const hint = el('button', 'btn', `Hint (${HINT_COST}c)`);
    hint.addEventListener('click', () => { hintWord(state); onEvent('hint'); });
    const pass = el('button', 'btn', 'End round');
    pass.addEventListener('click', () => { state.timeLeft = 0; onEvent('tick'); });
    actions.append(sell, clear, hint, pass);
    wrap.append(actions);
    return wrap;
  }

  function soldRow() {
    const wrap = el('section', 'sold');
    const text = state.sold.length === 0
      ? 'Nothing sold yet — your first word pays for the next letters.'
      : state.sold.map((s) => `${s.word} (+${s.points})`).join('  ·  ');
    wrap.append(el('h2', '', 'Words sold'), el('p', '', text));
    return wrap;
  }

  function messageRow() {
    const p = el('p', 'message ' + state.messageKind, state.message);
    return p;
  }

  function titleScreen() {
    const wrap = el('section', 'panel title-screen');
    wrap.append(
      el('h1', '', 'WORD BROKER'),
      el('p', 'tagline', 'Buy letters. Spell words. Sell them before the clock runs out.'),
      el('h2', '', 'How to play'),
      el('ul', '', ''),
    );
    const list = wrap.querySelector('ul');
    [
      'Each round the market deals 12 letters with prices. Rare letters cost more — and pay more.',
      'Click a market tile to buy its letter into your rack (8 slots). Click a rack letter to add it to your word.',
      'SELL a real word of 3+ letters: it pays its letter values × its length in points, plus coins back.',
      'A hint costs 5 coins and names the best word your rack can spell. Coins carry over; each new round adds 15.',
      'Five rounds of 60 seconds. The highest score wins — beat your best.',
      'Keyboard: type a letter to buy or add it, Enter sells, Backspace takes a letter back, Esc clears the word.',
    ].forEach((line) => list.append(el('li', '', line)));
    const play = el('button', 'btn big', 'PLAY');
    play.addEventListener('click', () => { state.screen = 'play'; onEvent('start'); });
    wrap.append(play);
    wrap.append(el('p', 'best-line', state.best > 0 ? `Best score so far: ${state.best}` : 'No best score yet — set one.'));
    return wrap;
  }

  function overScreen() {
    const wrap = el('section', 'panel over-screen');
    wrap.append(
      el('h1', '', 'MARKET CLOSED'),
      el('p', 'tagline', `Final score: ${state.score} points`),
      el('p', '', `Words sold: ${state.sold.length} — ${state.sold.map((s) => s.word).join(', ') || 'none'}`),
      el('p', 'best-line', `Best score: ${Math.max(state.best, state.score)}`),
    );
    const again = el('button', 'btn big', 'PLAY AGAIN');
    again.addEventListener('click', () => onEvent('again'));
    wrap.append(again);
    return wrap;
  }

  table.render = function render() {
    root.innerHTML = '';
    if (state.screen === 'title') { root.append(titleScreen()); return; }
    if (state.screen === 'over') { root.append(overScreen()); return; }
    root.append(header(), messageRow(), marketRow(), rackRow(), trayRow(), soldRow());
    const fill = root.querySelector('.timerfill');
    if (fill) fill.style.width = `${Math.max(0, (state.timeLeft / ROUND_SECONDS) * 100)}%`;
  };

  table.onKey = function onKey(event) {
    if (state.screen !== 'play') return;
    if (event.key === 'Enter') {
      if (sellWord(state)) blip('good'); else blip('bad');
      onEvent('sell');
    } else if (event.key === 'Backspace') {
      if (state.tray.length > 0) { trayRemove(state, state.tray.length - 1); onEvent('tray'); }
      event.preventDefault();
    } else if (event.key === 'Escape') {
      clearTray(state); onEvent('tray');
    } else if (/^[a-zA-Z]$/.test(event.key)) {
      const letter = event.key.toUpperCase();
      const marketIndex = state.market.findIndex((t) => !t.sold && t.letter === letter);
      if (marketIndex >= 0 && state.coins >= state.market[marketIndex].price && state.rack.length < 8) {
        buyLetter(state, marketIndex);
        onEvent('buy');
      } else {
        const rackIndex = state.rack.indexOf(letter);
        if (rackIndex >= 0) { trayAdd(state, rackIndex); onEvent('tray'); }
      }
    }
  };

  table.tick = function tickTable(dt) {
    const result = tick(state, dt);
    if (result === 'round') blip('info');
    if (result === 'over') blip('good');
    return result;
  };

  return table;
}
