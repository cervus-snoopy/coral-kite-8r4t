// Paper Kite Post — a bright sky-mail roguelike deckbuilder.
// You are a kite courier delivering letters across floating islands. Cards are
// postage-paid paper tricks; energy is Postage, relics are Stamps & Seals,
// potions are flasks of thermos tea. One seeded RNG drives the whole run, cards
// live in exactly one zone at a time, and a single op interpreter resolves every
// card, potion and event effect. Canvas 2D only: card text stays razor sharp at
// the 1280x480 design frame, and there is nothing to download.
import { CARDS, CARD, STARTER, RELICS, RELIC, POTIONS, POTION, ENEMIES, EVENTS, DISTRICTS } from './data.js';
import { drawSky, drawHero, drawEnemy, drawIcon, INK, PAPER, RED, TEAL, GOLD } from './art.js';

const W = 1280, H = 480;
const canvas = document.getElementById('game'), ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
let DPR = 1, viewScale = 1, viewX = 0, viewY = 0;
function resize() {
  DPR = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = innerWidth * DPR; canvas.height = innerHeight * DPR;
  viewScale = Math.min(innerWidth / W, innerHeight / H);
  viewX = (innerWidth - W * viewScale) / 2; viewY = (innerHeight - H * viewScale) / 2;
}
addEventListener('resize', resize); resize();

// ---------- seeded RNG (mulberry32; separate stream per system via seed mixing) ----------
function rngFrom(seed) {
  let s = (seed >>> 0) || 1;
  const f = () => { s = (s + 0x6D2B79F5) >>> 0; let z = s; z = Math.imul(z ^ (z >>> 15), z | 1); z ^= z + Math.imul(z ^ (z >>> 7), z | 61); return ((z ^ (z >>> 14)) >>> 0) / 4294967296; };
  f.int = (a, b) => a + Math.floor(f() * (b - a + 1));
  f.pick = arr => arr[Math.floor(f() * arr.length)];
  f.shuffle = arr => { for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(f() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; } return arr; };
  f.chance = p => f() < p;
  return f;
}
const hashSeed = str => { let h = 2166136261; for (const ch of String(str)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };

// ---------- audio: tiny WebAudio synth, muted until first interaction ----------
let AC = null, muted = false;
function beep(freq, dur = 0.09, type = 'triangle', vol = 0.12, slide = 0) {
  if (muted) return;
  try {
    AC = AC || new (window.AudioContext || window.webkitAudioContext)();
    const o = AC.createOscillator(), g = AC.createGain(), t = AC.currentTime;
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(AC.destination); o.start(t); o.stop(t + dur);
  } catch (e) { /* audio is decoration */ }
}
const sfx = {
  play: () => beep(660, 0.08, 'triangle', 0.1, 240),
  hit: () => beep(180, 0.12, 'square', 0.07, -90),
  block: () => beep(320, 0.1, 'sine', 0.12, -60),
  coin: () => { beep(990, 0.07); setTimeout(() => beep(1320, 0.1), 60); },
  hurt: () => beep(140, 0.16, 'sawtooth', 0.08, -60),
  draw: () => beep(520, 0.05, 'sine', 0.05, 120),
  win: () => [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => beep(f, 0.16), i * 110)),
  lose: () => [392, 330, 262].forEach((f, i) => setTimeout(() => beep(f, 0.2), i * 140)),
};

// ---------- game state ----------
let uidSeq = 1;
const G = {
  screen: 'title', overlay: null, t: 0, frozen: false,
  seed: 20261212, seedText: '20261212', rng: rngFrom(1),
  hp: 80, maxHp: 80, gold: 99, deck: [], relics: [], potions: [],
  map: [], current: null, available: [], floor: 0, nodeType: null,
  combat: null, reward: null, shop: null, event: null, restMode: null, msg: '',
  floats: [], parts: [], shake: 0, mouse: { x: -99, y: -99 }, buttons: [], hoverTip: null,
  stats: { fights: 0, cardsPlayed: 0, goldEarned: 0 },
};
const hasRelic = id => G.relics.includes(id);
function say(s) { statusEl.textContent = s; }

function cardDef(inst) {
  const b = CARD[inst.id];
  if (!inst.up) return b;
  return { ...b, name: b.name + '+', text: b.up[0], ops: b.up[1], kw: b.up[2] || b.kw, cost: b.up[3] ?? b.cost };
}
const newInst = id => ({ uid: uidSeq++, id, up: false });

// ---------- route map: 15 columns, 3 sky-lanes, branching paths, boss at the end ----------
function genMap(rng) {
  const cols = 15, nodes = [];
  const typeFor = (col) => {
    if (col === 0) return 'battle';
    if (col === cols - 1) return 'boss';
    if (col === 13) return 'rest';
    const r = rng();
    if ((col === 4 || col === 8 || col === 11) && r < 0.42) return 'elite';
    if (r < 0.52) return 'battle';
    if (r < 0.64) return 'event';
    if (r < 0.76) return 'shop';
    if (r < 0.88) return 'rest';
    return 'battle';
  };
  for (let col = 0; col < cols; col++) {
    const lanes = col === 0 || col === cols - 1 ? [1]
      : rng.chance(0.45) ? [0, 1, 2] : rng.shuffle([0, 1, 2]).slice(0, 2).sort();
    for (const lane of lanes) nodes.push({
      id: nodes.length, col, lane, type: typeFor(col), visited: false, next: [],
      x: 86 + col * 79, y: 150 + lane * 96,
    });
  }
  // guarantee a rest + shop somewhere mid-route
  const mid = nodes.filter(n => n.col >= 5 && n.col <= 7 && n.type === 'battle');
  if (mid.length && !nodes.some(n => n.type === 'rest' && n.col < 10)) mid[0].type = 'rest';
  const mid2 = nodes.filter(n => n.col >= 6 && n.col <= 10 && n.type === 'battle');
  if (mid2.length && !nodes.some(n => n.type === 'shop')) mid2[0].type = 'shop';
  for (let col = 0; col < cols - 1; col++) {
    const here = nodes.filter(n => n.col === col), nxt = nodes.filter(n => n.col === col + 1);
    for (const n of here) {
      const sorted = [...nxt].sort((a, b) => Math.abs(a.lane - n.lane) - Math.abs(b.lane - n.lane));
      n.next.push(sorted[0].id);
      if (sorted[1] && rng.chance(0.55)) n.next.push(sorted[1].id);
    }
    for (const m of nxt) if (!here.some(n => n.next.includes(m.id))) {
      const src = [...here].sort((a, b) => Math.abs(a.lane - m.lane) - Math.abs(b.lane - m.lane))[0];
      src.next.push(m.id);
    }
  }
  return nodes;
}

function startRun(seed) {
  G.seed = seed; G.seedText = String(seed);
  G.rng = rngFrom(hashSeed('run' + seed));
  G.hp = G.maxHp = 80; G.gold = 99;
  G.deck = STARTER.map(newInst);
  G.relics = []; G.potions = ['ginger', 'mint'];
  G.map = genMap(rngFrom(hashSeed('map' + seed)));
  G.current = null; G.floor = 0;
  G.available = G.map.filter(n => n.col === 0).map(n => n.id);
  G.combat = null; G.reward = null; G.shop = null; G.event = null;
  G.stats = { fights: 0, cardsPlayed: 0, goldEarned: 0 };
  G.screen = 'map'; G.overlay = null;
  say('Route map. Choose your first island.');
}

// ---------- combat ----------
function makeEnemy(kind, col, rng) {
  const b = ENEMIES[kind];
  const hp = rng.int(b.hp[0], b.hp[1]) + Math.floor(col * 1.4);
  return {
    key: kind, kind: b.kind, name: b.name, hp, maxHp: hp, block: 0, elite: !!b.elite, boss: !!b.boss,
    st: { tailwind: 0, ink: 0, soaked: 0, damp: 0 },
    moveIdx: rng.int(0, b.moves.length - 1), intent: null, flash: 0, dead: false, phase2: false,
    atkBonus: Math.floor(col / 5),
  };
}
function rollIntent(e) {
  const b = ENEMIES[e.key];
  const moves = e.boss && e.hp <= e.maxHp / 2 ? b.moves2 : b.moves;
  if (e.boss && e.hp <= e.maxHp / 2 && !e.phase2) { e.phase2 = true; float(e.x, e.y - 120, 'PHASE 2!', RED, 26); }
  e.intent = moves[e.moveIdx % moves.length];
  e.moveIdx++;
}
function startCombat(node) {
  const rng = G.rng, col = node.col;
  let kinds;
  if (node.type === 'boss') kinds = ['postmaster'];
  else if (node.type === 'elite') kinds = [rng.pick(['admiral', 'zeppelin'])];
  else {
    const pool = col < 3 ? ['gull', 'sprite', 'moth', 'crow']
      : col < 8 ? ['gull', 'sprite', 'balloon', 'crab', 'moth', 'imp', 'crow', 'jelly']
      : ['balloon', 'crab', 'imp', 'turtle', 'jelly', 'knight', 'crow', 'sprite'];
    const n = col === 0 ? 1 : rng.chance(0.38) ? 3 : rng.chance(0.72) ? 2 : 1;
    kinds = Array.from({ length: n }, () => rng.pick(pool));
  }
  const enemies = kinds.map(k => makeEnemy(k, col, rng));
  const xs = enemies.length === 1 ? [940] : enemies.length === 2 ? [830, 1060] : [700, 890, 1075];
  enemies.forEach((e, i) => { e.x = xs[i]; e.y = e.boss ? 200 : 186; e.s = e.boss ? 1.12 : e.elite ? 1.08 : 0.95; rollIntent(e); });
  const drawPile = rng.shuffle(G.deck.map(d => ({ ...d })));
  G.combat = {
    enemies, hand: [], drawPile, discard: [], exhaust: [],
    energy: 3, maxEnergy: 3, block: 0, turn: 0, target: 0,
    st: { tailwind: 0, ink: 0, soaked: 0 }, powers: {}, playedThisTurn: 0,
    retainHand: false, queue: [], queueT: 0, over: false, node,
  };
  if (hasRelic('brass')) G.combat.block += RELIC.brass.v;
  if (hasRelic('redwax')) G.combat.st.tailwind += 1;
  if (hasRelic('inkpot')) enemies.forEach(e => e.st.ink += 1);
  G.screen = 'combat'; G.stats.fights++;
  beginTurn(true);
  say('Combat! ' + enemies.map(e => e.name).join(', '));
}
function drawCards(n) {
  const c = G.combat;
  for (let i = 0; i < n; i++) {
    if (!c.drawPile.length) {
      if (!c.discard.length) return;
      c.drawPile = G.rng.shuffle(c.discard); c.discard = [];
      float(120, 300, 'reshuffled!', TEAL, 16);
    }
    const card = c.drawPile.pop();
    if (c.hand.length >= 10) { c.discard.push(card); float(640, 300, 'hand full — burned', RED, 16); }
    else c.hand.push(card);
  }
  sfx.draw();
}
function beginTurn(first = false) {
  const c = G.combat;
  c.turn++; c.playedThisTurn = 0; c.retainHand = false;
  if (!first) {
    c.block = hasRelic('anchor') ? Math.floor(c.block * 0.5) : 0;
    if (c.powers.seal) gainBlock(c.powers.seal);
    if (c.powers.thermos) healPlayer(c.powers.thermos, true);
  }
  c.energy = c.maxEnergy + (c.powers.firstclass || 0) + (first && hasRelic('satchel2') ? 1 : 0);
  drawCards(5 + (first && hasRelic('feather') ? 1 : 0));
  c.st.soaked = Math.max(0, c.st.soaked - 1);
  c.st.ink = Math.max(0, c.st.ink - 1);
}

// damage pipelines — order fixed: base + Tailwind, Soaked cut, Ink bonus, Guard absorbs
function damageEnemy(e, base, opts = {}) {
  if (e.dead) return 0;
  let dmg = base + (opts.fromCard ? G.combat.st.tailwind : 0);
  if (opts.fromCard && G.combat.st.soaked > 0) dmg = Math.floor(dmg * 0.75);
  if (e.st.ink > 0) dmg = Math.floor(dmg * 1.5);
  dmg = Math.max(0, dmg);
  const blocked = Math.min(e.block, dmg); e.block -= blocked;
  const dealt = dmg - blocked; e.hp -= dealt; e.flash = 1;
  float(e.x + G.rng.int(-24, 24), e.y - 78, blocked && !dealt ? 'Guarded!' : '-' + dealt, dealt ? RED : '#5b7a8c', dealt >= 16 ? 30 : 22);
  burst(e.x, e.y - 10, dealt ? '#ff8a75' : '#bcd8e8', dealt ? 14 : 7);
  if (dealt) sfx.hit(); else sfx.block();
  if (e.hp <= 0 && !e.dead) {
    e.dead = true; e.hp = 0;
    float(e.x, e.y - 110, 'DELIVERED!', TEAL, 24); burst(e.x, e.y, GOLD, 26);
    sfx.coin();
    const alive = G.combat.enemies.findIndex(x => !x.dead);
    if (alive >= 0) G.combat.target = alive;
  }
  checkCombatEnd();
  return dealt;
}
function damagePlayer(base, src) {
  const c = G.combat;
  let dmg = base + (src ? src.st.tailwind : 0);
  if (src && src.st.soaked > 0) dmg = Math.floor(dmg * 0.75);
  if (c.st.ink > 0) dmg = Math.floor(dmg * 1.5);
  const blocked = Math.min(c.block, dmg); c.block -= blocked;
  const dealt = dmg - blocked; G.hp -= dealt;
  G.shake = dealt ? Math.min(9, 3 + dealt * 0.3) : 2;
  float(215, 110, dealt ? '-' + dealt + ' HP' : 'Guarded!', dealt ? RED : TEAL, dealt >= 14 ? 28 : 21);
  burst(215, 190, dealt ? '#ff8a75' : '#bcd8e8', 12);
  if (dealt) sfx.hurt(); else sfx.block();
  if (G.hp <= 0) { G.hp = 0; c.over = true; G.screen = 'over'; sfx.lose(); say('Your kite falls. Run over.'); }
}
function gainBlock(n) { G.combat.block += n; float(215, 128, '+' + n + ' Guard', '#2e7fb8', 19); sfx.block(); }
function healPlayer(n, quiet = false) {
  const before = G.hp; G.hp = Math.min(G.maxHp, G.hp + n);
  if (!quiet && G.hp > before) float(215, 100, '+' + (G.hp - before) + ' HP', '#3d9e4d', 21);
}

// THE op interpreter — every card / potion effect resolves through here, in list order.
function applyOps(ops, target, inst) {
  const c = G.combat;
  const tgt = () => (target && !target.dead) ? target : c.enemies.find(e => !e.dead);
  for (const [op, a, b] of ops) {
    switch (op) {
      case 'dmg': if (tgt()) damageEnemy(tgt(), a, { fromCard: true }); break;
      case 'hits': for (let i = 0; i < a; i++) if (tgt()) damageEnemy(tgt(), b, { fromCard: true }); break;
      case 'dmgAll': c.enemies.filter(e => !e.dead).forEach(e => damageEnemy(e, a, { fromCard: true })); break;
      case 'hitsAll': for (let i = 0; i < a; i++) c.enemies.filter(e => !e.dead).forEach(e => damageEnemy(e, b, { fromCard: true })); break;
      case 'hitsRand': for (let i = 0; i < a; i++) { const alive = c.enemies.filter(e => !e.dead); if (alive.length) damageEnemy(G.rng.pick(alive), b, { fromCard: true }); } break;
      case 'dmgBlock': if (tgt()) damageEnemy(tgt(), c.block + a, { fromCard: true }); break;
      case 'dmgDiscard': if (tgt()) damageEnemy(tgt(), Math.min(c.discard.length * a, a * 6), { fromCard: true }); break;
      case 'block': gainBlock(a); break;
      case 'loseBlock': c.block = Math.max(0, c.block - a); break;
      case 'draw': drawCards(a); break;
      case 'drawIfInk': if (tgt() && tgt().st.ink > 0) drawCards(a); break;
      case 'discardRand': for (let i = 0; i < a && c.hand.length; i++) c.discard.push(c.hand.splice(G.rng.int(0, c.hand.length - 1), 1)[0]); break;
      case 'energy': c.energy += a; float(112, 330, '+' + a + ' Postage', GOLD, 19); break;
      case 'heal': healPlayer(a); break;
      case 'gold': G.gold += a; float(640, 90, '+' + a + ' gold', GOLD, 20); sfx.coin(); break;
      case 'tailwind': c.st.tailwind += a; float(215, 96, '+' + a + ' Tailwind', '#e07b2a', 19); break;
      case 'ink': if (tgt()) { tgt().st.ink += a; float(tgt().x, tgt().y - 96, '+' + a + ' Ink', '#5b3d7d', 18); } break;
      case 'inkAll': c.enemies.filter(e => !e.dead).forEach(e => e.st.ink += a); break;
      case 'soaked': if (tgt()) { tgt().st.soaked += a; float(tgt().x, tgt().y - 96, '+' + a + ' Soaked', '#2e7fb8', 18); } break;
      case 'soakedAll': c.enemies.filter(e => !e.dead).forEach(e => e.st.soaked += a); break;
      case 'damp': if (tgt()) { tgt().st.damp += a; float(tgt().x, tgt().y - 96, '+' + a + ' Damp', '#3d9e8c', 18); } break;
      case 'dampAll': c.enemies.filter(e => !e.dead).forEach(e => e.st.damp += a); break;
      case 'power': c.powers[a] = (c.powers[a] || 0) + b; float(215, 84, 'Power active!', '#7c5cbf', 20); break;
      case 'retainHand': c.retainHand = true; break;
    }
    if (c.over) return;
  }
}
function playCard(idx) {
  const c = G.combat;
  if (!c || c.over || c.queue.length) return;
  const inst = c.hand[idx]; if (!inst) return;
  const def = cardDef(inst);
  if (def.cost > c.energy) { float(640, 300, 'Not enough Postage!', RED, 20); beep(160, 0.1, 'square', 0.06); return; }
  c.energy -= def.cost;
  c.hand.splice(idx, 1);                       // limbo while resolving
  const target = c.enemies[c.target] && !c.enemies[c.target].dead ? c.enemies[c.target] : c.enemies.find(e => !e.dead);
  sfx.play(); G.stats.cardsPlayed++; c.playedThisTurn++;
  burst(640, 330, '#ffd9a8', 8);
  applyOps(def.ops, target, inst);
  if (def.type === 'skill' && c.powers.lighthouse) gainBlock(c.powers.lighthouse);
  if (hasRelic('thimble') && c.playedThisTurn % 3 === 0) gainBlock(RELIC.thimble.v);
  if (def.type === 'power' || def.kw.includes('exhaust')) c.exhaust.push(inst); else c.discard.push(inst);
  say('Played ' + def.name);
}
function usePotion(idx) {
  const c = G.combat; if (!c || c.over || c.queue.length) return;
  const id = G.potions[idx]; if (!id) return;
  G.potions.splice(idx, 1);
  const p = POTION[id];
  float(215, 92, p.name + '!', TEAL, 20); sfx.play();
  applyOps(p.ops, c.enemies[c.target], null);
}
function endTurn() {
  const c = G.combat;
  if (!c || c.over || c.queue.length) return;
  const keep = [];
  for (const inst of c.hand) {
    const def = cardDef(inst);
    if (def.kw.includes('retain') || c.retainHand) keep.push(inst);
    else if (def.kw.includes('ethereal')) { c.exhaust.push(inst); float(640, 320, def.name + ' faded away', '#8a7a6a', 15); }
    else c.discard.push(inst);
  }
  c.hand = keep;
  // enemy phase as a timed queue so each intent reads clearly
  for (const e of c.enemies) if (!e.dead) c.queue.push(() => enemyAct(e));
  c.queue.push(() => {
    if (c.over) return;
    for (const e of c.enemies) if (!e.dead) {
      e.block = 0;
      e.st.ink = Math.max(0, e.st.ink - 1); e.st.soaked = Math.max(0, e.st.soaked - 1);
      rollIntent(e);
    }
    beginTurn();
  });
  c.queueT = 0.35;
}
function enemyAct(e) {
  const c = G.combat; if (e.dead || c.over) return;
  if (e.st.damp > 0) { // Damp ticks at the start of the enemy's act, then fades by 1
    const d = e.st.damp; e.st.damp--;
    e.hp -= d; e.flash = 1; float(e.x, e.y - 96, 'Damp -' + d, '#3d9e8c', 19);
    if (e.hp <= 0) { e.dead = true; e.hp = 0; float(e.x, e.y - 110, 'DELIVERED!', TEAL, 24); checkCombatEnd(); return; }
  }
  const [kind, a, b] = e.intent;
  e.lunge = 1;
  if (kind === 'atk') damagePlayer(a + e.atkBonus, e);
  else if (kind === 'atkHits') for (let i = 0; i < a; i++) damagePlayer(b + e.atkBonus, e);
  else if (kind === 'block') { e.block += a; float(e.x, e.y - 96, '+' + a + ' Guard', '#2e7fb8', 18); sfx.block(); }
  else if (kind === 'buff') { e.st.tailwind += a; float(e.x, e.y - 96, '+' + a + ' Tailwind', '#e07b2a', 18); }
  else if (kind === 'heal') { e.hp = Math.min(e.maxHp, e.hp + a); float(e.x, e.y - 96, '+' + a + ' HP', '#3d9e4d', 18); }
  else if (kind === 'debuff') {
    if (a === 'ink') c.st.ink += b; else c.st.soaked += b;
    float(215, 96, '+' + b + ' ' + (a === 'ink' ? 'Ink' : 'Soaked') + '!', a === 'ink' ? '#5b3d7d' : '#2e7fb8', 19);
    beep(240, 0.12, 'sine', 0.08, -80);
  }
}
function checkCombatEnd() {
  const c = G.combat;
  if (!c || c.over || G.hp <= 0) return;
  if (c.enemies.every(e => e.dead)) {
    c.over = true;
    setTimeout(() => { if (G.screen === 'combat') combatWon(); }, G.frozen ? 0 : 650);
  }
}
function rarityRoll(rng, col) {
  const r = rng();
  const rareP = 0.04 + col * 0.008, uncP = 0.30 + col * 0.01;
  return r < rareP ? 'rare' : r < rareP + uncP ? 'uncommon' : 'common';
}
function randomCardId(rng, col, forceRarity) {
  const rar = forceRarity || rarityRoll(rng, col);
  return rng.pick(CARDS.filter(x => x.rarity === rar)).id;
}
function randomRelic(rng) {
  const left = RELICS.filter(r => !G.relics.includes(r.id));
  return left.length ? rng.pick(left).id : null;
}
function gainRelic(id) {
  if (!id || G.relics.includes(id)) return;
  G.relics.push(id);
  if (id === 'sunseal') G.hp = Math.min(G.maxHp, G.hp + RELIC.sunseal.v);
  say('Gained seal: ' + RELIC[id].name);
}
function combatWon() {
  const c = G.combat, node = c.node, rng = G.rng;
  if (node.type === 'boss') { G.screen = 'win'; sfx.win(); say('The Grand Postmaster stamps your route COMPLETE!'); return; }
  let gold = node.type === 'elite' ? rng.int(45, 65) : rng.int(18, 34) + node.col;
  if (hasRelic('ledger')) gold += RELIC.ledger.v;
  G.gold += gold; G.stats.goldEarned += gold;
  if (hasRelic('kettle')) G.hp = Math.min(G.maxHp, G.hp + RELIC.kettle.v);
  const nChoices = hasRelic('compass') ? 4 : 3;
  const choices = [];
  while (choices.length < nChoices) {
    const id = randomCardId(rng, node.col);
    if (!choices.includes(id)) choices.push(id);
  }
  G.reward = {
    cards: choices, gold,
    relic: node.type === 'elite' ? randomRelic(rng) : (rng.chance(0.12) ? randomRelic(rng) : null),
    potion: rng.chance(0.4) && G.potions.length < 3 ? rng.pick(POTIONS).id : null,
    elite: node.type === 'elite',
  };
  if (G.reward.relic) gainRelic(G.reward.relic);
  if (G.reward.potion) G.potions.push(G.reward.potion);
  G.screen = 'reward'; sfx.win();
  say('Victory! Choose a card for your deck.');
}
function finishNode() {
  const node = G.map[G.current];
  node.visited = true;
  G.available = node.next.slice();
  G.combat = null; G.reward = null; G.shop = null; G.event = null; G.restMode = null;
  G.screen = 'map';
  say('Choose your next island.');
}
function enterNode(id) {
  const node = G.map[id];
  G.current = id; G.floor = node.col + 1; G.nodeType = node.type;
  const rng = G.rng;
  if (node.type === 'battle' || node.type === 'elite' || node.type === 'boss') startCombat(node);
  else if (node.type === 'shop') {
    const disc = hasRelic('ribbon2') ? 0.8 : 1;
    const price = base => Math.round(base * disc);
    const cards = [];
    while (cards.length < 5) { const cid = randomCardId(rng, node.col); if (!cards.some(x => x.id === cid)) cards.push({ id: cid, price: price(CARD[cid].rarity === 'rare' ? 150 : CARD[cid].rarity === 'uncommon' ? 95 : 55), sold: false }); }
    G.shop = {
      cards,
      relics: [randomRelic(rng), randomRelic(rng)].filter(Boolean).filter((v, i, a) => a.indexOf(v) === i)
        .map(id => ({ id, price: price(160), sold: false })),
      potions: [rng.pick(POTIONS).id, rng.pick(POTIONS).id].map(id => ({ id, price: price(50), sold: false })),
      removePrice: price(75), removed: false, removeMode: false,
    };
    G.screen = 'shop'; say('A sky-market. Spend your gold.');
  } else if (node.type === 'rest') { G.restMode = null; G.screen = 'rest'; say('A quiet roost. Rest or upgrade.'); }
  else if (node.type === 'event') { G.event = { ev: rng.pick(EVENTS), msg: '' }; G.screen = 'event'; say(G.event.ev.title); }
}
function applyEventFx(fx) {
  const rng = G.rng; let notes = [];
  for (const [op, a] of fx) {
    if (op === 'hp') { G.hp = Math.max(1, Math.min(G.maxHp, G.hp + a)); notes.push((a > 0 ? 'Healed ' : 'Lost ') + Math.abs(a) + ' HP'); }
    if (op === 'gold') { G.gold = Math.max(0, G.gold + a); notes.push((a > 0 ? '+' : '') + a + ' gold'); }
    if (op === 'relic') { const r = randomRelic(rng); if (r) { gainRelic(r); notes.push('Seal: ' + RELIC[r].name); } }
    if (op === 'potion') for (let i = 0; i < a && G.potions.length < 3; i++) { const p = rng.pick(POTIONS).id; G.potions.push(p); notes.push('Tea: ' + POTION[p].name); }
    if (op === 'cardRare') { const id = randomCardId(rng, 10, 'rare'); G.deck.push(newInst(id)); notes.push('Card: ' + CARD[id].name); }
    if (op === 'upgradeRand') { const cands = G.deck.filter(d => !d.up); if (cands.length) { const d = rng.pick(cands); d.up = true; notes.push('Upgraded ' + CARD[d.id].name + '+'); } }
    if (op === 'remove') G.event.removeMode = true;
    if (op === 'gamble') {
      if (rng.chance(0.5)) { const r = randomRelic(rng); if (r) { gainRelic(r); notes.push('You win! Seal: ' + RELIC[r].name); } }
      else { G.hp = Math.max(1, G.hp - 10); notes.push('The whale wins. -10 HP'); }
    }
  }
  return notes.join(' · ') || 'You fly on.';
}

// ---------- particles & floating numbers ----------
function float(x, y, text, col, size = 20) { G.floats.push({ x, y, text, col, size, life: 1 }); }
function burst(x, y, col, n) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, sp = 40 + Math.random() * 130;
    G.parts.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 50, life: 1, col, r: 2 + Math.random() * 4, rot: Math.random() * 6 });
  }
}

// ---------- rendering helpers ----------
const FONT = 'system-ui, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';
function text(s, x, y, size = 16, col = INK, align = 'center', weight = 700) {
  ctx.font = `${weight} ${size}px ${FONT}`; ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillStyle = col; ctx.fillText(s, x, y);
}
function wrap(s, x, y, maxW, size, col, lh = 15) {
  ctx.font = `600 ${size}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = col;
  const words = s.split(' '); let line = '', yy = y;
  for (const w of words) {
    if (ctx.measureText(line + ' ' + w).width > maxW && line) { ctx.fillText(line, x, yy); yy += lh; line = w; }
    else line = line ? line + ' ' + w : w;
  }
  if (line) ctx.fillText(line, x, yy);
  return yy;
}
function panel(x, y, w, h, fill = 'rgba(255,248,234,.94)', stroke = 'rgba(122,74,43,.45)', r = 14) {
  ctx.save();
  ctx.shadowColor = 'rgba(90,50,20,.25)'; ctx.shadowBlur = 14; ctx.shadowOffsetY = 4;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fillStyle = fill; ctx.fill();
  ctx.restore();
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.strokeStyle = stroke; ctx.lineWidth = 2; ctx.stroke();
}
function button(x, y, w, h, label, fn, opts = {}) {
  const hov = G.mouse.x >= x && G.mouse.x <= x + w && G.mouse.y >= y && G.mouse.y <= y + h;
  const dis = opts.disabled;
  ctx.save();
  ctx.shadowColor = 'rgba(90,50,20,.3)'; ctx.shadowBlur = hov && !dis ? 12 : 6; ctx.shadowOffsetY = 3;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, h / 2);
  ctx.fillStyle = dis ? '#cbb9a3' : opts.col || (hov ? '#e4572e' : RED); ctx.fill();
  ctx.restore();
  ctx.beginPath(); ctx.roundRect(x, y, w, h, h / 2);
  ctx.strokeStyle = 'rgba(255,255,255,.65)'; ctx.lineWidth = 2; ctx.stroke();
  text(label, x + w / 2, y + h / 2 + 1, opts.size || 17, '#fff8ea');
  if (!dis) G.buttons.push({ x, y, w, h, fn });
  return hov;
}
const RARITY_COL = { starter: '#8a7a6a', common: '#5b7a8c', uncommon: '#1f8a8c', rare: '#c9930a' };
const TYPE_COL = { attack: '#d64541', skill: '#2e7fb8', power: '#7c5cbf' };

// A card with perforated stamp edges — the game's signature object.
function drawCard(x, y, w, h, inst, opts = {}) {
  const def = cardDef(inst);
  const dim = opts.dim, hov = opts.hover;
  ctx.save();
  if (hov) { ctx.translate(x + w / 2, y + h / 2); ctx.scale(1.07, 1.07); ctx.translate(-x - w / 2, -y - h / 2); }
  ctx.shadowColor = 'rgba(90,50,20,.35)'; ctx.shadowBlur = hov ? 18 : 9; ctx.shadowOffsetY = 5;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 10);
  ctx.fillStyle = dim ? '#e8dcc4' : PAPER; ctx.fill();
  ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
  // perforation dots
  ctx.fillStyle = dim ? '#c9b995' : '#e5cf9f';
  for (let px = x + 9; px < x + w - 4; px += 13) { ctx.beginPath(); ctx.arc(px, y + 5, 2.6, 0, 7); ctx.fill(); ctx.beginPath(); ctx.arc(px, y + h - 5, 2.6, 0, 7); ctx.fill(); }
  for (let py = y + 9; py < y + h - 4; py += 13) { ctx.beginPath(); ctx.arc(x + 5, py, 2.6, 0, 7); ctx.fill(); ctx.beginPath(); ctx.arc(x + w - 5, py, 2.6, 0, 7); ctx.fill(); }
  ctx.beginPath(); ctx.roundRect(x + 9, y + 9, w - 18, h - 18, 7);
  ctx.strokeStyle = RARITY_COL[def.rarity]; ctx.lineWidth = def.rarity === 'rare' ? 3.4 : 2.2; ctx.stroke();
  // header band by type
  ctx.save(); ctx.beginPath(); ctx.roundRect(x + 9, y + 9, w - 18, 30, 7); ctx.clip();
  ctx.fillStyle = TYPE_COL[def.type]; ctx.globalAlpha = dim ? 0.45 : 0.92; ctx.fillRect(x + 9, y + 9, w - 18, 30);
  ctx.restore();
  text(def.name, x + 43, y + 25, def.name.length > 13 ? 11 : def.name.length > 11 ? 12.5 : 14, '#fff8ea', 'left');
  // cost stamp
  ctx.beginPath(); ctx.arc(x + 24, y + 24, 14, 0, 7); ctx.fillStyle = dim ? '#b09a76' : GOLD; ctx.fill();
  ctx.strokeStyle = '#fff8ea'; ctx.lineWidth = 2.4; ctx.stroke();
  text(String(def.cost), x + 24, y + 25, 17, '#43302b');
  // art window
  const ay = y + 42, ah = h * 0.20;
  const g = ctx.createLinearGradient(0, ay, 0, ay + ah);
  g.addColorStop(0, '#bfe8f7'); g.addColorStop(1, '#ffe9c4');
  ctx.beginPath(); ctx.roundRect(x + 15, ay, w - 30, ah, 6); ctx.fillStyle = g; ctx.fill();
  ctx.strokeStyle = 'rgba(122,74,43,.35)'; ctx.lineWidth = 1.6; ctx.stroke();
  drawIcon(ctx, def.art, x + w / 2, ay + ah / 2, ah * 0.95, TYPE_COL[def.type]);
  text(def.type.toUpperCase() + ' · ' + def.rarity.toUpperCase(), x + w / 2, ay + ah + 11, 10, RARITY_COL[def.rarity]);
  wrap(def.text, x + w / 2, ay + ah + 25, w - 24, 11.8, dim ? '#8a7a6a' : INK, 13.5);
  const kw = def.kw.filter(k => k !== 'retain' || true);
  if (kw.length) text(kw.map(k => k[0].toUpperCase() + k.slice(1)).join(' · '), x + w / 2, y + h - 17, 10.5, '#a05a2c');
  if (opts.price !== undefined) {
    ctx.beginPath(); ctx.arc(x + w - 22, y + h - 20, 16, 0, 7);
    ctx.fillStyle = opts.afford ? GOLD : '#cbb9a3'; ctx.fill();
    ctx.strokeStyle = '#fff8ea'; ctx.lineWidth = 2.4; ctx.stroke();
    text(String(opts.price), x + w - 22, y + h - 19, 13, '#43302b');
  }
  ctx.restore();
}

function statusPips(x, y, st, alignLeft = true) {
  const items = [];
  if (st.tailwind) items.push(['up', 'Tailwind ' + st.tailwind, '#e07b2a', 'Attacks deal +' + st.tailwind + ' damage']);
  if (st.ink) items.push(['ink', 'Ink ' + st.ink, '#5b3d7d', 'Takes 50% more damage (' + st.ink + ' turns)']);
  if (st.soaked) items.push(['drop', 'Soaked ' + st.soaked, '#2e7fb8', 'Deals 25% less damage (' + st.soaked + ' turns)']);
  if (st.damp) items.push(['rain', 'Damp ' + st.damp, '#3d9e8c', 'Takes ' + st.damp + ' damage at its act start']);
  let cx = x;
  for (const [icon, label, col, tip] of items) {
    ctx.font = `700 12px ${FONT}`;
    const w = ctx.measureText(label).width + 30;
    const bx = alignLeft ? cx : cx - w;
    ctx.beginPath(); ctx.roundRect(bx, y - 11, w, 22, 11);
    ctx.fillStyle = 'rgba(255,248,234,.92)'; ctx.fill();
    ctx.strokeStyle = col; ctx.lineWidth = 1.8; ctx.stroke();
    drawIcon(ctx, icon, bx + 13, y, 15, col);
    text(label, bx + 24, y + 0.5, 12, col, 'left');
    if (G.mouse.x >= bx && G.mouse.x <= bx + w && Math.abs(G.mouse.y - y) < 13) G.hoverTip = tip;
    cx += alignLeft ? w + 6 : -(w + 6);
  }
}
function hpBar(x, y, w, hp, maxHp, block) {
  ctx.beginPath(); ctx.roundRect(x - w / 2, y, w, 17, 8.5); ctx.fillStyle = 'rgba(67,48,43,.55)'; ctx.fill();
  const frac = Math.max(0, hp / maxHp);
  if (frac > 0) { ctx.beginPath(); ctx.roundRect(x - w / 2 + 2, y + 2, (w - 4) * frac, 13, 6.5); ctx.fillStyle = frac > 0.35 ? '#e4572e' : '#b23a36'; ctx.fill(); }
  text(hp + ' / ' + maxHp, x, y + 9, 12.5, '#fff8ea');
  if (block > 0) {
    ctx.beginPath(); ctx.arc(x - w / 2 - 4, y + 8, 14, 0, 7); ctx.fillStyle = '#2e7fb8'; ctx.fill();
    ctx.strokeStyle = '#fff8ea'; ctx.lineWidth = 2.2; ctx.stroke();
    text(String(block), x - w / 2 - 4, y + 9, 13, '#fff8ea');
    if (Math.abs(G.mouse.x - (x - w / 2 - 4)) < 15 && Math.abs(G.mouse.y - (y + 8)) < 15) G.hoverTip = 'Guard ' + block + ' — absorbs damage first';
  }
}
function intentBubble(e) {
  const [kind, a, b] = e.intent;
  let icon, label, tip, col;
  if (kind === 'atk') { const d = a + e.atkBonus + e.st.tailwind; icon = 'sword'; label = String(d); col = RED; tip = e.name + ' will attack for ' + d; }
  else if (kind === 'atkHits') { const d = b + e.atkBonus + e.st.tailwind; icon = 'sword'; label = d + '×' + a; col = RED; tip = e.name + ' will attack ' + a + ' times for ' + d; }
  else if (kind === 'block') { icon = 'shield'; label = String(a); col = '#2e7fb8'; tip = e.name + ' will gain ' + a + ' Guard'; }
  else if (kind === 'buff') { icon = 'up'; label = '+' + a; col = '#e07b2a'; tip = e.name + ' will gain ' + a + ' Tailwind (more damage)'; }
  else if (kind === 'heal') { icon = 'heart'; label = '+' + a; col = '#3d9e4d'; tip = e.name + ' will heal ' + a + ' HP'; }
  else { icon = a === 'ink' ? 'ink' : 'drop'; label = '+' + b; col = a === 'ink' ? '#5b3d7d' : '#2e7fb8'; tip = e.name + ' will apply ' + b + ' ' + (a === 'ink' ? 'Ink (you take +50% damage)' : 'Soaked (you deal -25% damage)'); }
  const y = e.y - (e.boss ? 142 : 104) + Math.sin(G.t * 3 + e.x) * 3;
  ctx.save(); ctx.shadowColor = 'rgba(90,50,20,.3)'; ctx.shadowBlur = 8; ctx.shadowOffsetY = 3;
  ctx.beginPath(); ctx.roundRect(e.x - 34, y - 17, 68, 34, 17); ctx.fillStyle = 'rgba(255,248,234,.96)'; ctx.fill();
  ctx.restore();
  ctx.beginPath(); ctx.roundRect(e.x - 34, y - 17, 68, 34, 17); ctx.strokeStyle = col; ctx.lineWidth = 2.4; ctx.stroke();
  poly2([[e.x - 7, y + 16], [e.x + 7, y + 16], [e.x, y + 26]], 'rgba(255,248,234,.96)');
  drawIcon(ctx, icon, e.x - 16, y, 21, col);
  text(label, e.x + 13, y + 1, 17, col);
  if (Math.abs(G.mouse.x - e.x) < 36 && Math.abs(G.mouse.y - y) < 19) G.hoverTip = tip;
}
function poly2(pts, fill) { ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); }

// top HUD bar, present on every run screen
function topBar() {
  ctx.fillStyle = 'rgba(255,248,234,.88)'; ctx.fillRect(0, 0, W, 40);
  ctx.fillStyle = 'rgba(214,69,65,.85)'; ctx.fillRect(0, 40, W, 3);
  drawIcon(ctx, 'kite', 26, 20, 24, RED);
  text('Paper Kite Post', 44, 21, 16, INK, 'left', 800);
  drawIcon(ctx, 'heart', 212, 20, 19, RED);
  text(G.hp + '/' + G.maxHp, 226, 21, 15, INK, 'left');
  drawIcon(ctx, 'coin', 300, 20, 19, GOLD);
  text(String(G.gold), 314, 21, 15, INK, 'left');
  const district = DISTRICTS[Math.min(2, Math.floor(Math.max(0, G.floor - 1) / 5))];
  text(G.floor ? 'Island ' + G.floor + '/15 · ' + district : district, 392, 21, 14, '#7a5a43', 'left', 600);
  // relics row
  let rx = 700;
  for (const id of G.relics.slice(0, 12)) {
    ctx.beginPath(); ctx.arc(rx, 20, 14, 0, 7); ctx.fillStyle = '#fff3dd'; ctx.fill();
    ctx.strokeStyle = GOLD; ctx.lineWidth = 2; ctx.stroke();
    drawIcon(ctx, RELIC[id].icon, rx, 20, 19, '#a05a2c');
    if (Math.hypot(G.mouse.x - rx, G.mouse.y - 20) < 15) G.hoverTip = RELIC[id].name + ' — ' + RELIC[id].text;
    rx += 33;
  }
  // potions
  let px = 1128;
  for (let i = 0; i < 3; i++) {
    const id = G.potions[i];
    ctx.beginPath(); ctx.arc(px, 20, 14, 0, 7);
    ctx.fillStyle = id ? '#e6f4f1' : 'rgba(200,180,150,.35)'; ctx.fill();
    ctx.strokeStyle = id ? TEAL : 'rgba(160,140,110,.5)'; ctx.lineWidth = 2; ctx.stroke();
    if (id) {
      drawIcon(ctx, POTION[id].icon, px, 20, 18, TEAL);
      if (Math.hypot(G.mouse.x - px, G.mouse.y - 20) < 15) G.hoverTip = POTION[id].name + ' — ' + POTION[id].text + (G.screen === 'combat' ? ' (click to drink)' : '');
      if (G.screen === 'combat') G.buttons.push({ x: px - 15, y: 5, w: 30, h: 30, fn: () => usePotion(i) });
    }
    px += 34;
  }
  const tb = (x, label, fn, tip) => {
    const hov = Math.abs(G.mouse.x - x) < 15 && Math.abs(G.mouse.y - 20) < 15;
    ctx.beginPath(); ctx.arc(x, 20, 14, 0, 7); ctx.fillStyle = hov ? '#ffe3c2' : '#fff3dd'; ctx.fill();
    ctx.strokeStyle = 'rgba(122,74,43,.5)'; ctx.lineWidth = 1.8; ctx.stroke();
    text(label, x, 21, 13, INK);
    if (hov) G.hoverTip = tip;
    G.buttons.push({ x: x - 15, y: 5, w: 30, h: 30, fn });
  };
  tb(1046, '≡', () => G.overlay = G.overlay === 'deck' ? null : 'deck', 'View deck (' + G.deck.length + ' cards)');
  tb(1082, '?', () => G.overlay = G.overlay === 'help' ? null : 'help', 'How to play');
  tb(1248, muted ? '✕' : '♪', () => muted = !muted, muted ? 'Unmute' : 'Mute');
  if (G.screen === 'combat') text('seed ' + G.seedText, 16, 466, 11, 'rgba(67,48,43,.55)', 'left', 600);
}

// ---------- screens ----------
function drawCombat() {
  const c = G.combat;
  drawSky(ctx, W, H, G.t, Math.min(2, Math.floor(c.node.col / 5)), G.seed % 97);
  topBar();
  // hero
  ctx.save(); ctx.globalAlpha = 0.22; ctx.beginPath(); ctx.ellipse(215, 292, 66, 13, 0, 0, 7); ctx.fillStyle = '#7a4a2b'; ctx.fill(); ctx.restore();
  drawHero(ctx, 215, 192, 1.06, G.t, 0);
  text('You, the Courier', 215, 68, 14, INK);
  hpBar(215, 266, 150, G.hp, G.maxHp, c.block);
  statusPips(150, 298, c.st);
  const powers = Object.entries(c.powers);
  if (powers.length) text('Powers: ' + powers.map(([k, v]) => k + ' ' + v).join(' · '), 215, 64, 12, '#7c5cbf');
  // enemies
  c.enemies.forEach((e, i) => {
    if (e.dead) return;
    const lunge = e.lunge ? Math.sin(Math.min(1, e.lunge) * Math.PI) * -34 : 0;
    ctx.save(); ctx.globalAlpha = 0.22; ctx.beginPath(); ctx.ellipse(e.x, e.y + 92 * e.s, 58 * e.s, 11, 0, 0, 7); ctx.fillStyle = '#7a4a2b'; ctx.fill(); ctx.restore();
    if (i === c.target && c.enemies.filter(x => !x.dead).length > 1) {
      ctx.save(); ctx.strokeStyle = RED; ctx.lineWidth = 3; ctx.setLineDash([7, 6]);
      ctx.beginPath(); ctx.arc(e.x, e.y - 6, 84 * e.s, 0, 7); ctx.stroke(); ctx.restore();
      text('TARGET', e.x, e.y + 126 * e.s, 11, RED);
    }
    drawEnemy(ctx, e.kind, e.x + lunge, e.y, e.s, G.t + i * 1.7, e.flash);
    intentBubble(e);
    text(e.name, e.x, e.y + 76 * e.s, e.boss ? 17 : 14, INK);
    hpBar(e.x, e.y + 84 * e.s, e.boss ? 190 : 132, e.hp, e.maxHp, e.block);
    if (e.x > 1000) statusPips(e.x + 62, e.y + 112 * e.s, e.st, false); else statusPips(e.x - 60, e.y + 112 * e.s, e.st);
    G.buttons.push({ x: e.x - 78, y: e.y - 96, w: 156, h: 196, fn: () => { c.target = i; beep(880, 0.05, 'sine', 0.05); } });
  });
  // energy orb = Postage stamps
  ctx.save(); ctx.shadowColor = 'rgba(233,161,59,.7)'; ctx.shadowBlur = 18;
  ctx.beginPath(); ctx.arc(96, 398, 40, 0, 7); ctx.fillStyle = GOLD; ctx.fill(); ctx.restore();
  ctx.beginPath(); ctx.arc(96, 398, 40, 0, 7); ctx.strokeStyle = '#fff8ea'; ctx.lineWidth = 3.4; ctx.stroke();
  ctx.save(); ctx.strokeStyle = '#fff8ea'; ctx.setLineDash([2, 6]); ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(96, 398, 33, 0, 7); ctx.stroke(); ctx.restore();
  text(c.energy + '/' + c.maxEnergy, 96, 392, 25, '#43302b', 'center', 800);
  text('POSTAGE', 96, 414, 10.5, '#7a4a2b');
  if (Math.hypot(G.mouse.x - 96, G.mouse.y - 398) < 42) G.hoverTip = 'Postage: spend it to play cards. Refills each turn.';
  // piles
  const pile = (x, n, label, col, tip) => {
    ctx.save(); ctx.translate(x, 398); ctx.rotate(-0.06);
    ctx.beginPath(); ctx.roundRect(-27, -38, 54, 76, 7); ctx.fillStyle = col; ctx.fill();
    ctx.strokeStyle = '#fff8ea'; ctx.lineWidth = 2.4; ctx.stroke();
    drawIcon(ctx, 'kite', 0, -8, 30, 'rgba(255,248,234,.9)');
    ctx.restore();
    text(String(n), x, 424, 16, INK);
    text(label, x, 446, 10.5, '#7a5a43');
    if (Math.abs(G.mouse.x - x) < 30 && Math.abs(G.mouse.y - 398) < 42) G.hoverTip = tip;
  };
  pile(176, c.drawPile.length, 'DRAW', TEAL, 'Draw pile: ' + c.drawPile.length + ' cards');
  pile(1104, c.discard.length, 'DISCARD', '#a9713f', 'Discard pile: ' + c.discard.length + ' cards');
  pile(1176, c.exhaust.length, 'EXHAUST', '#7c5cbf', 'Exhausted (gone this fight): ' + c.exhaust.length);
  // hand
  const n = c.hand.length, cw = 152, ch = 142, gap = n > 6 ? Math.min(120, 760 / n) : 160;
  const totalW = gap * (n - 1) + cw, x0 = 640 - totalW / 2;
  c.hand.forEach((inst, i) => {
    const def = cardDef(inst);
    const x = x0 + i * gap, hov = G.mouse.x >= x && G.mouse.x <= x + cw && G.mouse.y >= 330 && G.mouse.y <= 472 && !c.queue.length;
    const y = hov ? 318 : 332;
    drawCard(x, y, cw, ch, inst, { dim: def.cost > c.energy, hover: hov });
    text(String(i + 1), x + cw - 15, y + ch - 15, 11, 'rgba(67,48,43,.5)');
    G.buttons.push({ x, y: 330, w: cw, h: 142, fn: () => playCard(i) });
  });
  if (!n) text('Hand empty — end your turn (E)', 640, 400, 17, '#7a5a43');
  text('Turn ' + c.turn, 640, 66, 14, 'rgba(67,48,43,.75)');
  button(1140, 258, 126, 42, c.queue.length ? 'Enemy…' : 'End Turn ▸', endTurn, { disabled: !!c.queue.length, size: 16 });
  text('E', 1203, 310, 11, 'rgba(67,48,43,.55)');
}

const NODE_STYLE = {
  battle: ['sword', '#d64541', 'Battle'], elite: ['skull', '#7c3aed', 'Elite'],
  rest: ['rest', '#3d9e4d', 'Roost'], shop: ['shop', '#c9930a', 'Market'],
  event: ['event', '#1f8a8c', 'Mystery'], boss: ['crown', '#b23a36', 'BOSS'],
};
function drawMap() {
  drawSky(ctx, W, H, G.t, 0, G.seed % 97);
  topBar();
  panel(28, 54, W - 56, 392, 'rgba(255,248,234,.82)');
  text('The Delivery Route', 640, 84, 27, INK, 'center', 800);
  text('Choose a glowing island. Reach the Grand Postmaster at the far end — 15 islands, 3 sky districts.', 640, 110, 14.5, '#7a5a43', 'center', 600);
  DISTRICTS.forEach((d, i) => text(d.toUpperCase(), 250 + i * 395, 136, 12, ['#d97b4f', '#1f8a8c', '#7c5cbf'][i]));
  // paths
  for (const n of G.map) for (const mId of n.next) {
    const m = G.map[mId];
    const taken = n.visited && m.visited, live = G.current === n.id && G.available.includes(mId);
    ctx.save();
    ctx.strokeStyle = taken ? RED : live ? 'rgba(214,69,65,.75)' : 'rgba(122,90,67,.4)';
    ctx.lineWidth = taken || live ? 3.4 : 2.2;
    ctx.setLineDash(taken ? [] : [6, 6]);
    ctx.beginPath(); ctx.moveTo(n.x, n.y + 26);
    ctx.quadraticCurveTo((n.x + m.x) / 2, (n.y + m.y) / 2 + 26, m.x, m.y + 26);
    ctx.stroke(); ctx.restore();
  }
  for (const n of G.map) {
    const avail = G.available.includes(n.id), cur = G.current === n.id;
    const [icon, col, label] = NODE_STYLE[n.type];
    const r = n.type === 'boss' ? 30 : n.type === 'elite' ? 24 : 21;
    const pulse = avail ? Math.sin(G.t * 4) * 3 : 0;
    if (avail) { ctx.beginPath(); ctx.arc(n.x, n.y + 26, r + 9 + pulse, 0, 7); ctx.fillStyle = 'rgba(255,214,110,.55)'; ctx.fill(); }
    ctx.save(); ctx.shadowColor = 'rgba(90,50,20,.35)'; ctx.shadowBlur = 8; ctx.shadowOffsetY = 3;
    ctx.beginPath(); ctx.arc(n.x, n.y + 26, r, 0, 7);
    ctx.fillStyle = n.visited ? '#e8dcc4' : avail ? '#fff8ea' : 'rgba(255,248,234,.75)'; ctx.fill();
    ctx.restore();
    ctx.beginPath(); ctx.arc(n.x, n.y + 26, r, 0, 7);
    ctx.strokeStyle = cur ? RED : col; ctx.lineWidth = cur || avail ? 3.6 : 2.4; ctx.stroke();
    drawIcon(ctx, icon, n.x, n.y + 26, r * 1.25, n.visited ? '#a08a6a' : col);
    if (n.visited) text('✓', n.x + r - 4, n.y + 26 - r + 4, 15, '#3d9e4d');
    if (cur) drawHero(ctx, n.x - 36, n.y + 20, 0.32, G.t, 0);
    if (avail || n.type === 'boss' || n.type === 'elite')
      text(label, n.x, n.y + 26 + r + 13, 11.5, col);
    if (Math.hypot(G.mouse.x - n.x, G.mouse.y - (n.y + 26)) < r + 4)
      G.hoverTip = label + ' — island ' + (n.col + 1) + (avail ? ' (click to fly here)' : n.visited ? ' (delivered ✓)' : '');
    if (avail) G.buttons.push({ x: n.x - r - 6, y: n.y + 26 - r - 6, w: (r + 6) * 2, h: (r + 6) * 2, fn: () => enterNode(n.id) });
  }
  text('Deck ' + G.deck.length + ' cards · ' + G.relics.length + ' seals · ' + G.potions.length + ' teas · seed ' + G.seedText, 640, 428, 13.5, '#7a5a43', 'center', 600);
}

function drawReward() {
  const r = G.reward;
  drawSky(ctx, W, H, G.t, Math.min(2, Math.floor(G.floor / 5)), G.seed % 97);
  topBar();
  panel(120, 62, W - 240, 386);
  text(r.elite ? 'Elite Delivered!' : 'Delivery Complete!', 640, 98, 31, INK, 'center', 800);
  let sub = '+' + r.gold + ' gold';
  if (r.relic) sub += '   ·   New seal: ' + RELIC[r.relic].name;
  if (r.potion) sub += '   ·   Tea: ' + POTION[r.potion].name;
  text(sub, 640, 128, 16, '#a05a2c');
  if (r.relic) { drawIcon(ctx, RELIC[r.relic].icon, 640, 156, 30, '#a05a2c'); text(RELIC[r.relic].text, 640, 182, 13.5, '#7a5a43', 'center', 600); }
  text('Add one card to your deck — or skip to keep it lean:', 640, r.relic ? 210 : 168, 16, INK);
  const n = r.cards.length, cw = 168, ch = 196, gap = 190;
  const x0 = 640 - (gap * (n - 1) + cw) / 2, y = r.relic ? 228 : 192;
  r.cards.forEach((id, i) => {
    const x = x0 + i * gap;
    const hov = G.mouse.x >= x && G.mouse.x <= x + cw && G.mouse.y >= y && G.mouse.y <= y + ch;
    drawCard(x, y, cw, ch, { id, up: false }, { hover: hov });
    G.buttons.push({ x, y, w: cw, h: ch, fn: () => { G.deck.push(newInst(id)); sfx.coin(); say('Added ' + CARD[id].name); finishNode(); } });
  });
  button(1086, 392, 130, 40, 'Skip ▸', () => finishNode(), { col: TEAL, size: 15 });
}

function drawShop() {
  const s = G.shop;
  drawSky(ctx, W, H, G.t, 1, G.seed % 97);
  topBar();
  panel(36, 54, W - 72, 398);
  text('Sky-Market of ' + DISTRICTS[Math.min(2, Math.floor(G.floor / 5))], 640, 84, 26, INK, 'center', 800);
  text('“Fresh stamps! Warm tea! No refunds past the clouds!”', 640, 110, 14, '#7a5a43', 'center', 600);
  if (s.removeMode) {
    text('Choose a card to remove from your deck (' + s.removePrice + ' gold):', 640, 142, 17, RED);
    drawDeckGrid(150, 168, inst => {
      G.gold -= s.removePrice; s.removed = true; s.removeMode = false;
      G.deck = G.deck.filter(d => d.uid !== inst.uid); sfx.coin();
      say('Removed ' + CARD[inst.id].name);
    }, 8);
    button(560, 404, 160, 38, 'Cancel', () => s.removeMode = false, { col: TEAL, size: 15 });
    return;
  }
  s.cards.forEach((item, i) => {
    const x = 70 + i * 178, y = 132, cw = 162, ch = 188;
    if (item.sold) { panel(x, y, cw, ch, 'rgba(232,220,196,.8)'); text('SOLD', x + cw / 2, y + ch / 2, 22, '#a08a6a'); return; }
    const afford = G.gold >= item.price;
    const hov = G.mouse.x >= x && G.mouse.x <= x + cw && G.mouse.y >= y && G.mouse.y <= y + ch;
    drawCard(x, y, cw, ch, { id: item.id, up: false }, { hover: hov, dim: !afford, price: item.price, afford });
    G.buttons.push({ x, y, w: cw, h: ch, fn: () => {
      if (G.gold < item.price) { float(640, 120, 'Not enough gold!', RED, 19); return; }
      G.gold -= item.price; item.sold = true; G.deck.push(newInst(item.id)); sfx.coin();
      say('Bought ' + CARD[item.id].name);
    } });
  });
  // right column: relics, potions, removal
  let ry = 140;
  const ware = (icon, name, desc, price, sold, fn) => {
    panel(972, ry, 252, 62, sold ? 'rgba(232,220,196,.85)' : 'rgba(255,243,221,.95)');
    drawIcon(ctx, icon, 1002, ry + 31, 34, '#a05a2c');
    text(sold ? 'SOLD' : name, 1026, ry + 19, 14.5, INK, 'left');
    wrap(desc, 1026 + 88, ry + 42, 176, 11, '#7a5a43', 13);
    if (!sold) {
      ctx.beginPath(); ctx.arc(1196, ry + 20, 15, 0, 7); ctx.fillStyle = G.gold >= price ? GOLD : '#cbb9a3'; ctx.fill();
      text(String(price), 1196, ry + 21, 12, '#43302b');
      G.buttons.push({ x: 972, y: ry, w: 252, h: 62, fn: () => {
        if (G.gold < price) { float(640, 120, 'Not enough gold!', RED, 19); return; }
        G.gold -= price; fn(); sfx.coin();
      } });
    }
    ry += 72;
  };
  for (const item of s.relics) ware(RELIC[item.id].icon, RELIC[item.id].name, RELIC[item.id].text, item.price, item.sold,
    () => { item.sold = true; gainRelic(item.id); });
  for (const item of s.potions) ware(POTION[item.id].icon, POTION[item.id].name, POTION[item.id].text, item.price, item.sold || G.potions.length >= 3,
    () => { item.sold = true; G.potions.push(item.id); });
  ware('scissors', 'Card Removal', s.removed ? 'Already used here.' : 'Remove one card from your deck.', s.removePrice, s.removed,
    () => { G.gold += s.removePrice; s.removeMode = true; }); // refund: paid on pick
  button(70, 392, 170, 42, 'Leave Market ▸', () => finishNode(), { size: 15 });
  text('Your gold: ' + G.gold, 290, 414, 16, '#a05a2c', 'left');
}

function drawDeckGrid(x0, y0, onPick, perRow = 8, onlyUpgradable = false) {
  const list = G.deck.filter(d => !onlyUpgradable || !d.up);
  const cw = 128, ch = 118, gx = 136, gy = 126;
  list.slice(0, perRow * 2).forEach((inst, i) => {
    const x = x0 + (i % perRow) * gx, y = y0 + Math.floor(i / perRow) * gy;
    const hov = G.mouse.x >= x && G.mouse.x <= x + cw && G.mouse.y >= y && G.mouse.y <= y + ch;
    drawCard(x, y, cw, ch, inst, { hover: hov });
    if (onPick) G.buttons.push({ x, y, w: cw, h: ch, fn: () => onPick(inst) });
  });
  if (list.length > perRow * 2) text('…and ' + (list.length - perRow * 2) + ' more', 640, y0 + gy * 2 + 8, 13, '#7a5a43');
}

function drawRest() {
  drawSky(ctx, W, H, G.t, 0, G.seed % 97);
  topBar();
  panel(90, 60, W - 180, 384);
  text('A Quiet Roost', 640, 96, 30, INK, 'center', 800);
  if (G.restMode === 'upgrade') {
    text('Choose a card to upgrade — permanently stronger:', 640, 130, 16, INK);
    drawDeckGrid(116, 156, inst => {
      const d = G.deck.find(x => x.uid === inst.uid); if (d) d.up = true;
      sfx.win(); say('Upgraded ' + CARD[inst.id].name + '+'); finishNode();
    }, 8, true);
    button(560, 404, 160, 38, 'Back', () => G.restMode = null, { col: TEAL, size: 15 });
    return;
  }
  drawHero(ctx, 400, 250, 1.15, G.t, 0);
  text('Your kite rests on warm updrafts. The kettle is on.', 640, 132, 15.5, '#7a5a43', 'center', 600);
  const healAmt = Math.floor(G.maxHp * 0.3);
  button(600, 196, 320, 54, 'Rest — heal ' + healAmt + ' HP', () => {
    G.hp = Math.min(G.maxHp, G.hp + healAmt); sfx.win(); say('Rested. HP ' + G.hp); finishNode();
  }, { col: '#3d9e4d', size: 18 });
  button(600, 268, 320, 54, 'Upgrade a card', () => G.restMode = 'upgrade', { col: TEAL, size: 18 });
  text('HP ' + G.hp + '/' + G.maxHp + ' · Deck ' + G.deck.length + ' cards', 760, 356, 15, '#7a5a43');
}

function drawEvent() {
  const { ev, msg } = G.event;
  drawSky(ctx, W, H, G.t, 1, G.seed % 97);
  topBar();
  panel(190, 58, 900, 388);
  drawIcon(ctx, ev.art === 'whale' ? 'whale' : ev.art === 'storm' ? 'rain' : ev.art === 'vendor' ? 'kite' : 'letter', 640, 116, 54, TEAL);
  text(ev.title, 640, 162, 28, INK, 'center', 800);
  wrap(ev.body, 640, 198, 760, 15.5, '#5a4232', 21);
  if (G.event.removeMode) {
    text('Choose a card to leave behind:', 640, 238, 16, RED);
    drawDeckGrid(116, 262, inst => {
      G.deck = G.deck.filter(d => d.uid !== inst.uid);
      G.event.removeMode = false; G.event.msg = 'Left behind: ' + CARD[inst.id].name;
    }, 8);
    return;
  }
  if (msg) {
    panel(340, 248, 600, 64, 'rgba(230,244,241,.95)', TEAL);
    wrap(msg, 640, 280, 560, 16, INK, 20);
    button(550, 344, 180, 46, 'Fly On ▸', () => finishNode(), { size: 17 });
    return;
  }
  ev.choices.forEach((ch, i) => {
    const y = 246 + i * 62, dis = ch.needGold && G.gold < ch.needGold;
    button(340, y, 600, 52, '', () => {
      G.event.msg = applyEventFx(ch.fx); sfx.coin();
    }, { col: [RED, TEAL, '#c9930a'][i], disabled: dis });
    text(ch.label, 640, y + 18, 16.5, '#fff8ea');
    text(ch.desc + (dis ? ' (not enough gold)' : ''), 640, y + 38, 12.5, 'rgba(255,248,234,.85)', 'center', 600);
  });
}

function drawTitle() {
  drawSky(ctx, W, H, G.t, 0, 7);
  drawHero(ctx, 300, 238, 1.55, G.t, 0);
  drawEnemy(ctx, 'gull', 1010, 150, 0.9, G.t, 0);
  drawEnemy(ctx, 'balloon', 1120, 300, 0.85, G.t + 2, 0);
  drawEnemy(ctx, 'sprite', 920, 330, 0.8, G.t + 4, 0);
  text('PAPER KITE POST', 640, 104, 64, INK, 'center', 800);
  ctx.save(); ctx.strokeStyle = RED; ctx.lineWidth = 4; ctx.setLineDash([2, 8]);
  ctx.beginPath(); ctx.moveTo(360, 140); ctx.lineTo(920, 140); ctx.stroke(); ctx.restore();
  text('A sky-mail roguelike deckbuilder — deliver every letter, dodge every tax gull.', 640, 166, 17, '#5a4232', 'center', 600);
  text('38 cards · 13 sky pests · 12 seals · branching route of 15 islands · one very grand Postmaster', 640, 192, 14, '#7a5a43', 'center', 600);
  button(500, 228, 280, 58, '✉  Start Delivery', () => startRun(hashSeed(G.seedText) % 100000000), { size: 21 });
  panel(470, 306, 340, 52, 'rgba(255,248,234,.92)');
  text('Seed:', 540, 333, 15, '#7a5a43', 'right');
  text(G.seedText || '—', 640, 333, 19, INK);
  text('(type digits, ⌫ edits)', 740, 333, 11.5, '#a08a6a', 'left', 600);
  button(500, 374, 130, 40, 'How to Play', () => G.overlay = 'help', { col: TEAL, size: 15 });
  button(650, 374, 130, 40, muted ? 'Unmute ♪' : 'Mute ♪', () => muted = !muted, { col: TEAL, size: 15 });
  text('Click cards to play · 1–5 play card · E end turn · M map · Esc pause', 640, 444, 13.5, 'rgba(67,48,43,.7)', 'center', 600);
}

function drawEnd(win) {
  drawSky(ctx, W, H, G.t, 2, G.seed % 97);
  topBar();
  panel(300, 70, 680, 340);
  if (win) { drawHero(ctx, 640, 196, 1.25, G.t, 0); }
  else { ctx.save(); ctx.translate(640, 200); ctx.rotate(0.5); drawHero(ctx, 0, 0, 1.1, G.t, 0); ctx.restore(); }
  text(win ? 'ROUTE COMPLETE!' : 'KITE DOWN', 640, 308, 40, win ? '#3d9e4d' : RED, 'center', 800);
  text(win ? 'The Grand Postmaster stamps your logbook: EVERY LETTER DELIVERED.'
           : 'Your letters scatter on the wind at island ' + G.floor + ' of 15.', 640, 342, 15.5, '#5a4232', 'center', 600);
  text('Fights ' + G.stats.fights + ' · Cards played ' + G.stats.cardsPlayed + ' · Gold earned ' + G.stats.goldEarned +
       ' · Deck ' + G.deck.length + ' · Seals ' + G.relics.length + ' · Seed ' + G.seedText, 640, 370, 14, '#7a5a43');
  button(500, 392, 280, 50, '↻  New Delivery', () => { G.screen = 'title'; }, { size: 18 });
}

function drawOverlay() {
  if (!G.overlay) return;
  ctx.fillStyle = 'rgba(67,48,43,.45)'; ctx.fillRect(0, 0, W, H);
  if (G.overlay === 'help') {
    panel(290, 52, 700, 392);
    text('How to Play', 640, 86, 28, INK, 'center', 800);
    const lines = [
      ['Goal', 'Fly the 15-island route and defeat the Grand Postmaster.'],
      ['Combat', 'Each turn: 3 Postage, draw 5. Click a card (or press 1–5) to play it.'],
      ['Target', 'Click an enemy to target it. The bubble above it is its next move.'],
      ['Guard', 'Blocks damage; yours resets each turn. Ink = +50% damage taken.'],
      ['Statuses', 'Soaked = -25% damage dealt. Tailwind = +damage. Damp = ticking damage.'],
      ['Deck', 'Win fights to draft 1 of 3 cards. Skip to stay lean. Remove at markets.'],
      ['Route', 'Elites drop seals. Roosts heal or upgrade. Markets sell cards & tea.'],
      ['Keys', 'E end turn · M map · Esc pause/close · click tea (top-right) to drink.'],
    ];
    lines.forEach(([k, v], i) => {
      text(k, 350, 128 + i * 36, 15, RED, 'left', 800);
      text(v, 452, 128 + i * 36, 14.5, INK, 'left', 600);
    });
    button(550, 402, 180, 38, 'Close', () => G.overlay = null, { col: TEAL, size: 15 });
  } else if (G.overlay === 'deck') {
    panel(52, 48, W - 104, 398);
    text('Your Deck — ' + G.deck.length + ' cards', 640, 80, 24, INK, 'center', 800);
    drawDeckGrid(92, 112, null, 8);
    button(550, 404, 180, 38, 'Close', () => G.overlay = null, { col: TEAL, size: 15 });
  } else if (G.overlay === 'pause') {
    panel(440, 120, 400, 240);
    text('Paused', 640, 168, 34, INK, 'center', 800);
    text('The wind holds its breath…', 640, 202, 14.5, '#7a5a43', 'center', 600);
    button(520, 232, 240, 48, 'Resume', () => G.overlay = null, { size: 17 });
    button(520, 294, 240, 44, 'Abandon Run', () => { G.overlay = null; G.screen = 'title'; }, { col: TEAL, size: 15 });
  }
}

// ---------- main loop ----------
let lastTs = 0;
function frame(ts) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (ts - lastTs) / 1000 || 0.016); lastTs = ts;
  if (!G.frozen && G.overlay !== 'pause') {
    G.t += dt;
    const c = G.combat;
    if (c && c.queue.length && G.screen === 'combat') {
      c.queueT -= dt;
      if (c.queueT <= 0) { const fn = c.queue.shift(); fn(); c.queueT = 0.55; }
    }
    if (c) for (const e of c.enemies) { e.flash = Math.max(0, e.flash - dt * 3); if (e.lunge) e.lunge = Math.max(0, e.lunge - dt * 2.2); }
    for (const f of G.floats) { f.y -= dt * 42; f.life -= dt * 0.75; }
    G.floats = G.floats.filter(f => f.life > 0);
    for (const p of G.parts) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 260 * dt; p.life -= dt * 1.1; p.rot += dt * 6; }
    G.parts = G.parts.filter(p => p.life > 0);
    G.shake = Math.max(0, G.shake - dt * 26);
  }
  // render
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.fillStyle = '#f7e8cf'; ctx.fillRect(0, 0, innerWidth, innerHeight);
  ctx.translate(viewX, viewY); ctx.scale(viewScale, viewScale);
  if (G.shake > 0) ctx.translate((Math.random() - 0.5) * G.shake, (Math.random() - 0.5) * G.shake);
  ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.clip();
  G.buttons = []; G.hoverTip = null;
  if (G.screen === 'title') drawTitle();
  else if (G.screen === 'map') drawMap();
  else if (G.screen === 'combat') drawCombat();
  else if (G.screen === 'reward') drawReward();
  else if (G.screen === 'shop') drawShop();
  else if (G.screen === 'rest') drawRest();
  else if (G.screen === 'event') drawEvent();
  else if (G.screen === 'win') drawEnd(true);
  else if (G.screen === 'over') drawEnd(false);
  drawOverlay();
  // paper particles
  for (const p of G.parts) {
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.globalAlpha = Math.max(0, p.life);
    ctx.fillStyle = p.col; ctx.fillRect(-p.r, -p.r * 0.7, p.r * 2, p.r * 1.4); ctx.restore();
  }
  for (const f of G.floats) {
    ctx.save(); ctx.globalAlpha = Math.min(1, f.life * 1.6);
    ctx.font = `800 ${f.size}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(255,248,234,.9)';
    ctx.strokeText(f.text, f.x, f.y); ctx.fillStyle = f.col; ctx.fillText(f.text, f.x, f.y);
    ctx.restore();
  }
  if (G.hoverTip) {
    ctx.font = `600 13px ${FONT}`;
    const w = ctx.measureText(G.hoverTip).width + 22;
    const x = Math.min(W - w - 8, Math.max(8, G.mouse.x - w / 2)), y = Math.min(H - 44, G.mouse.y + 22);
    panel(x, y, w, 30, 'rgba(67,48,43,.93)', 'rgba(255,248,234,.4)', 9);
    text(G.hoverTip, x + w / 2, y + 16, 13, '#fff8ea', 'center', 600);
  }
  ctx.restore();
}

// ---------- input ----------
function toGame(ev) {
  const r = canvas.getBoundingClientRect();
  return { x: (ev.clientX - r.left - viewX) / viewScale, y: (ev.clientY - r.top - viewY) / viewScale };
}
canvas.addEventListener('pointermove', ev => { G.mouse = toGame(ev); });
canvas.addEventListener('pointerdown', ev => {
  G.mouse = toGame(ev);
  if (!AC && !muted) beep(1, 0.01, 'sine', 0.001); // unlock audio
  for (let i = G.buttons.length - 1; i >= 0; i--) {
    const b = G.buttons[i];
    if (G.mouse.x >= b.x && G.mouse.x <= b.x + b.w && G.mouse.y >= b.y && G.mouse.y <= b.y + b.h) { b.fn(); return; }
  }
});
addEventListener('keydown', ev => {
  const k = ev.key.toLowerCase();
  if (G.screen === 'title') {
    if (/^[0-9]$/.test(k) && G.seedText.length < 10) G.seedText += k;
    else if (k === 'backspace') G.seedText = G.seedText.slice(0, -1);
    else if (k === 'enter') startRun(hashSeed(G.seedText) % 100000000);
    else if (k === 'escape') G.overlay = null;
    return;
  }
  if (k === 'escape') { G.overlay = G.overlay ? null : 'pause'; return; }
  if (G.overlay) return;
  if (G.screen === 'combat') {
    if (/^[1-9]$/.test(k)) playCard(Number(k) - 1);
    else if (k === 'e' || k === ' ') { ev.preventDefault(); endTurn(); }
    else if (k === 'm') { /* map is view-only mid-fight: show deck instead */ G.overlay = 'deck'; }
  } else if (k === 'm' && G.screen !== 'map') G.overlay = 'deck';
});

// ---------- screenshot staging (?shot=cover|map|reward|shop|boss&seed=N) ----------
// Each shot builds a real, rich mid-run state through the same engine paths a
// player reaches, then freezes the clock so the frame is deterministic.
function stageRichRun(seed) {
  startRun(seed);
  G.gold = 186; G.hp = 58;
  ['brass', 'redwax', 'feather', 'inkpot', 'compass'].forEach(id => G.relics.push(id));
  G.potions = ['ginger', 'berry', 'honey'];
  for (const id of ['cyclone', 'skywhale', 'express', 'updraft', 'paperstorm', 'waxseal', 'monsoon', 'calligraphy'])
    G.deck.push(newInst(id));
  G.deck[0].up = true; G.deck[4].up = true;
}
function stageCombat(seed, kinds, handIds, col, tweak) {
  stageRichRun(seed);
  const node = G.map.find(n => n.col === col) || G.map[0];
  node.type = kinds[0] === 'postmaster' ? 'boss' : 'battle';
  G.current = node.id; G.floor = col + 1;
  startCombat(node);
  const c = G.combat, rng = rngFrom(hashSeed('shot' + seed));
  c.enemies = kinds.map(k => makeEnemy(k, col, rng));
  const xs = c.enemies.length === 1 ? [940] : c.enemies.length === 2 ? [830, 1060] : [700, 890, 1075];
  c.enemies.forEach((e, i) => { e.x = xs[i]; e.y = e.boss ? 200 : 186; e.s = e.boss ? 1.12 : e.elite ? 1.08 : 0.95; rollIntent(e); });
  c.hand = handIds.map(id => { const inst = newInst(id); return inst; });
  c.hand[1].up = true;
  c.drawPile = G.deck.slice(0, 7).map(d => ({ ...d }));
  c.discard = G.deck.slice(7, 11).map(d => ({ ...d }));
  c.exhaust = [{ ...G.deck[12] }];
  c.energy = 2; c.turn = 3; c.block = 9; c.st.tailwind = 2; c.target = 0;
  if (tweak) tweak(c);
  G.screen = 'combat';
}
function setupShot(name, seed) {
  G.frozen = true; G.t = 2.35; G.mouse = { x: -99, y: -99 };
  if (name === 'cover' || name === 'play') {
    stageCombat(seed, ['balloon', 'gull', 'sprite'],
      ['skywhale', 'cyclone', 'express', 'updraft', 'calligraphy'], 6, c => {
        c.enemies[0].hp = 24; c.enemies[0].block = 8; c.enemies[0].st.ink = 2;
        c.enemies[1].hp = 19; c.enemies[1].st.soaked = 2;
        c.enemies[2].hp = 22; c.enemies[2].st.damp = 3; c.enemies[2].st.tailwind = 1;
        c.enemies[0].intent = ['atk', 12]; c.enemies[1].intent = ['debuff', 'soaked', 2]; c.enemies[2].intent = ['atkHits', 2, 5];
      });
    float(830, 96, '-18', RED, 28); float(215, 104, '+2 Tailwind', '#e07b2a', 19);
    burst(830, 190, '#ff8a75', 16); burst(215, 180, '#ffd9a8', 8);
  } else if (name === 'boss' || name === 'end') {
    stageCombat(seed, ['postmaster'],
      ['hurricane', 'skywhale', 'grandtour', 'lighthouse', 'secondwind'], 14, c => {
        const e = c.enemies[0]; e.hp = 84; e.block = 12; e.st.ink = 2; e.phase2 = true;
        e.intent = ['atkHits', 4, 6]; c.energy = 3; c.turn = 6; c.block = 14;
        G.relics.push('thimble', 'kettle', 'ledger'); G.hp = 44;
      });
    float(640, 92, 'PHASE 2!', RED, 26);
  } else if (name === 'map' || name === 'start') {
    stageRichRun(seed);
    // stage a mid-route state on a fork: current island offers two glowing choices
    const cur = G.map.find(n => n.col === 5 && n.next.length >= 2) || G.map.find(n => n.col === 5);
    let node = cur;
    while (node) { node.visited = true; node = G.map.find(m => m.next.includes(node.id)); }
    G.current = cur.id;
    G.available = cur.next.slice(); G.floor = 6; G.screen = 'map';
  } else if (name === 'reward') {
    stageRichRun(seed); G.floor = 9;
    G.reward = { cards: ['hurricane', 'firstclass', 'paperstorm'], gold: 57, relic: 'thimble', potion: 'berry', elite: true };
    gainRelic('thimble'); G.screen = 'reward';
  } else if (name === 'shop') {
    stageRichRun(seed);
    const node = G.map.find(n => n.col === 7); G.current = node.id; G.floor = 8;
    enterNode(node.id); node.type = 'shop'; enterNode(node.id);
  } else if (name === 'title') {
    G.screen = 'title';
  }
}

// ---------- boot ----------
const params = new URLSearchParams(location.search);
const seedParam = params.get('seed');
if (seedParam) G.seedText = seedParam;
const shot = params.get('shot');
if (shot) setupShot(shot, seedParam ? Number(seedParam) || hashSeed(seedParam) : 20261212);
window.__pk = { G, startRun, enterNode, playCard, endTurn, usePotion, setupShot };
requestAnimationFrame(frame);
