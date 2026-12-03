// Word Broker — the rules: buy letters, spell words, sell them before the
// clock runs out. Five rounds, one market per round, coins carry over.
import { LETTER_VALUE, isWord, wordValue, findWords } from './words.js';
import { dealMarket } from './market.js';

export const ROUNDS = 5;
export const ROUND_SECONDS = 60;
export const START_COINS = 30;
export const ROUND_BONUS_COINS = 15;
export const RACK_MAX = 8;
export const HINT_COST = 5;

export function newGame(seed) {
  return {
    seed,
    screen: 'title',
    round: 1,
    score: 0,
    coins: START_COINS,
    best: 0,
    market: dealMarket(1, seed),
    rack: [],
    tray: [],
    sold: [],
    timeLeft: ROUND_SECONDS,
    message: 'Buy letters, spell a word, sell it before the clock runs out.',
    messageKind: 'info',
    over: false,
  };
}

export function startRound(state) {
  state.market = dealMarket(state.round, state.seed);
  state.rack = [];
  state.tray = [];
  state.timeLeft = ROUND_SECONDS;
  state.message = `Round ${state.round} — the market has fresh letters.`;
  state.messageKind = 'info';
}

// Buy a market tile into the rack. Returns true when the purchase lands.
export function buyLetter(state, index) {
  const tile = state.market[index];
  if (!tile || tile.sold) return false;
  if (state.rack.length >= RACK_MAX) {
    state.message = 'Your rack is full — sell a word first.';
    state.messageKind = 'bad';
    return false;
  }
  if (state.coins < tile.price) {
    state.message = `Not enough coins — ${tile.letter} costs ${tile.price}.`;
    state.messageKind = 'bad';
    return false;
  }
  state.coins -= tile.price;
  state.rack.push(tile.letter);
  tile.sold = true;
  state.message = `Bought ${tile.letter} for ${tile.price} coins.`;
  state.messageKind = 'info';
  return true;
}

// Move a rack letter into the word tray.
export function trayAdd(state, index) {
  if (index < 0 || index >= state.rack.length) return false;
  state.tray.push(state.rack.splice(index, 1)[0]);
  return true;
}

// Move a tray letter back to the rack.
export function trayRemove(state, index) {
  if (index < 0 || index >= state.tray.length) return false;
  state.rack.push(state.tray.splice(index, 1)[0]);
  return true;
}

export function clearTray(state) {
  while (state.tray.length > 0) state.rack.push(state.tray.pop());
}

// Sell the word in the tray. A real word pays its value in points and a few
// coins back per letter; a made-up one just costs the player a shrug.
export function sellWord(state) {
  const word = state.tray.join('');
  if (word.length < 3) {
    state.message = 'A word needs at least 3 letters.';
    state.messageKind = 'bad';
    return false;
  }
  if (!isWord(word)) {
    state.message = `"${word}" is not in the broker's book — try another.`;
    state.messageKind = 'bad';
    return false;
  }
  const points = wordValue(word);
  const refund = 2 * word.length;
  state.score += points;
  state.coins += refund;
  state.sold.push({ word, points });
  state.tray = [];
  state.message = `Sold ${word} for ${points} points (+${refund} coins).`;
  state.messageKind = 'good';
  return true;
}

// A hint costs coins and names the best word the rack can spell right now.
export function hintWord(state) {
  if (state.coins < HINT_COST) {
    state.message = `A hint costs ${HINT_COST} coins.`;
    state.messageKind = 'bad';
    return null;
  }
  const options = findWords(state.rack);
  if (options.length === 0) {
    state.message = 'No word hides in this rack — buy more letters.';
    state.messageKind = 'bad';
    return null;
  }
  state.coins -= HINT_COST;
  const best = options[0];
  state.message = `Hint: your rack can spell ${best} (${wordValue(best)} points).`;
  state.messageKind = 'good';
  return best;
}

// One clock tick. Returns 'round' when a round ends, 'over' at the last one.
export function tick(state, dt) {
  if (state.screen !== 'play' || state.over) return null;
  state.timeLeft -= dt;
  if (state.timeLeft > 0) return null;
  if (state.round >= ROUNDS) {
    state.over = true;
    state.screen = 'over';
    return 'over';
  }
  state.round += 1;
  state.coins += ROUND_BONUS_COINS;
  startRound(state);
  return 'round';
}

export function trayWord(state) {
  return state.tray.join('');
}

export function trayPoints(state) {
  const word = trayWord(state);
  return word.length >= 3 ? wordValue(word) : 0;
}
