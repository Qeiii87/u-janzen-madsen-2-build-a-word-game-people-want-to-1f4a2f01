// Word Broker — screenshot scenes behind ?shot=start|play|sell|end.
// Each scene plays the real rules forward from a fresh game with a fixed seed,
// steered by a simple broker autopilot (buy the cheapest letters that help the
// best word, sell as soon as a word pays), so every frame is what a short game
// really looks like and the same seed always gives the same frame.
import { newGame, buyLetter, trayAdd, sellWord, tick } from './game.js';
import { findWords, wordValue } from './words.js';

// One broker move: buy letters until the rack can spell something, then sell it.
function brokerMove(state) {
  const best = findWords(state.rack)[0];
  if (best) {
    for (const ch of best) {
      const i = state.rack.indexOf(ch);
      if (i >= 0) trayAdd(state, i);
    }
    sellWord(state);
    return;
  }
  // No word yet: buy the cheapest unsold tile that appears in some word.
  let pick = -1;
  let pickPrice = Infinity;
  state.market.forEach((tile, i) => {
    if (tile.sold || tile.price > state.coins || tile.price >= pickPrice) return;
    pick = i; pickPrice = tile.price;
  });
  if (pick >= 0) buyLetter(state, pick);
}

// Play `seconds` of game time in 0.1s steps. The broker makes one move per
// second of game time — a human pace — so the market is still alive mid-round.
function playFor(state, seconds) {
  const step = 0.1;
  let sinceMove = 0;
  for (let t = 0; t < seconds; t += step) {
    sinceMove += step;
    if (sinceMove >= 1) {
      brokerMove(state);
      sinceMove = 0;
    }
    if (tick(state, step) === 'over') break;
    if (state.screen !== 'play') break;
  }
}

// Set `state` to the named scene and return the best score to show.
export function stageShot(name, state) {
  if (name === 'play') {
    state.screen = 'play';
    playFor(state, 10);
    return state.best;
  }
  if (name === 'sell') {
    state.screen = 'play';
    playFor(state, 14);
    // Top the rack up until it can spell a word, then leave that word in
    // the tray, ready to sell.
    for (let i = 0; i < 12 && !findWords(state.rack)[0]; i += 1) brokerMove(state);
    const best = findWords(state.rack)[0];
    if (best) {
      for (const ch of best) {
        const i = state.rack.indexOf(ch);
        if (i >= 0) trayAdd(state, i);
      }
      state.message = `${best} is worth ${wordValue(best)} points — sell it.`;
    }
    return state.best;
  }
  if (name === 'end') {
    state.screen = 'play';
    for (let round = 0; round < 5; round += 1) {
      playFor(state, 60);
      if (state.screen === 'over') break;
      state.timeLeft = 0;
      tick(state, 0.1);
    }
    return state.best;
  }
  // Anything else is the title screen.
  state.screen = 'title';
  return state.best;
}

export function freshShotState(seed, name) {
  const state = newGame(seed);
  state.best = 0;
  stageShot(name, state);
  return state;
}
