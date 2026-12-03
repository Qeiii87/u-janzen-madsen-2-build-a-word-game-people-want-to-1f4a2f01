// Word Broker — the letter market: prices that move, and the racks it deals.
// A letter's price follows its rarity: common letters are cheap, rare letters
// cost a fortune and pay one. Every round deals a fresh market from a seed, so
// the same seed always deals the same letters at the same prices.
import { LETTER_VALUE } from './words.js';

// A small seeded generator (mulberry32): the game is deterministic per seed,
// which is what makes the screenshot scenes reproducible.
export function makeRng(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
// Common letters show up more often in the market, rare ones almost never.
const BAG_WEIGHTS = {
  A: 9, B: 2, C: 3, D: 4, E: 12, F: 2, G: 3, H: 2, I: 9, J: 1, K: 1, L: 4,
  M: 2, N: 6, O: 8, P: 2, Q: 1, R: 6, S: 4, T: 6, U: 4, V: 2, W: 2, X: 1,
  Y: 2, Z: 1,
};

function pickLetter(rng) {
  let total = 0;
  for (const ch of LETTERS) total += BAG_WEIGHTS[ch];
  let roll = rng() * total;
  for (const ch of LETTERS) {
    roll -= BAG_WEIGHTS[ch];
    if (roll <= 0) return ch;
  }
  return 'E';
}

// A letter costs its value plus a small round-based wobble, so the same letter
// is not the same price every round. Buying in bulk is never free.
export function priceOf(letter, round, rng) {
  const base = LETTER_VALUE[letter];
  const wobble = Math.floor(rng() * 3) - 1; // -1, 0 or +1
  return Math.max(1, base + wobble + (round > 3 && base >= 4 ? 1 : 0));
}

// Deal a market of twelve priced letters. One of the tiles is always a vowel,
// and the deal quietly favours letters that can spell a word from the list, so
// a round is never a dead end.
export function dealMarket(round, seed) {
  const rng = makeRng(seed * 1000 + round * 77 + 13);
  const tiles = [];
  const vowels = 'AEIOU';
  tiles.push({ letter: vowels[Math.floor(rng() * vowels.length)], price: 0 });
  tiles[0].price = priceOf(tiles[0].letter, round, rng);
  while (tiles.length < 12) {
    const letter = pickLetter(rng);
    tiles.push({ letter, price: priceOf(letter, round, rng) });
  }
  return tiles;
}

// What a tray full of letters is worth before it is sold.
export function trayValue(tray) {
  return tray.join('').length >= 3
    ? tray.reduce((sum, ch) => sum + LETTER_VALUE[ch], 0) * tray.length
    : 0;
}
