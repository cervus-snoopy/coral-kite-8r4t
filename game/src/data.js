// Paper Kite Post — all game data. Cards are pure data: each card's text maps to a
// list of ops that ONE interpreter in main.js resolves (zones, costs, targeting and
// resolution order live there, never inside a card). Power budget: 1 Postage ≈ 6
// damage or 5 Guard; an upgrade adds roughly half again; rares may break budget,
// 0-cost cards stay small. Rarity weights widen as the route climbs.
const C = (id, name, cost, type, rarity, art, text, ops, kw, up) =>
  ({ id, name, cost, type, rarity, art, text, ops, kw: kw || [], up });

export const CARDS = [
  // ---- starter ----
  C('flutter','Flutter Jab',1,'attack','starter','kite','Deal 6 damage.',[['dmg',6]],[],['Deal 9 damage.',[['dmg',9]]]),
  C('fold','Paper Fold',1,'skill','starter','fold','Gain 5 Guard.',[['block',5]],[],['Gain 8 Guard.',[['block',8]]]),
  C('gust','Postmark Gust',2,'attack','starter','stamp','Deal 8 damage. Apply 2 Ink.',[['dmg',8],['ink',2]],[],['Deal 11 damage. Apply 3 Ink.',[['dmg',11],['ink',3]]]),
  // ---- common attacks ----
  C('stringcut','String Cut',0,'attack','common','scissors','Deal 4 damage.',[['dmg',4]],[],['Deal 6 damage.',[['dmg',6]]]),
  C('divebomb','Dive Bomb',1,'attack','common','dive','Deal 9 damage. Lose 2 Guard.',[['dmg',9],['loseBlock',2]],[],['Deal 13 damage. Lose 2 Guard.',[['dmg',13],['loseBlock',2]]]),
  C('doublepost','Double Post',1,'attack','common','letters','Deal 4 damage twice.',[['hits',2,4]],[],['Deal 5 damage twice.',[['hits',2,5]]]),
  C('inkblot','Ink Blot',1,'attack','common','ink','Deal 5 damage. Apply 2 Ink.',[['dmg',5],['ink',2]],[],['Deal 7 damage. Apply 3 Ink.',[['dmg',7],['ink',3]]]),
  C('soggy','Soggy Parcel',1,'attack','common','parcel','Deal 6 damage. Apply 2 Soaked.',[['dmg',6],['soaked',2]],[],['Deal 8 damage. Apply 3 Soaked.',[['dmg',8],['soaked',3]]]),
  C('tailspin','Tailspin',2,'attack','common','swirl','Deal 7 damage to ALL enemies.',[['dmgAll',7]],[],['Deal 10 damage to ALL enemies.',[['dmgAll',10]]]),
  C('heavy','Heavy Satchel',2,'attack','common','satchel','Deal 14 damage.',[['dmg',14]],[],['Deal 19 damage.',[['dmg',19]]]),
  C('raincheck','Rain Check',1,'attack','common','rain','Deal 5 damage. Apply 3 Damp.',[['dmg',5],['damp',3]],[],['Deal 7 damage. Apply 5 Damp.',[['dmg',7],['damp',5]]]),
  C('headwind','Headwind Slam',2,'attack','common','wind','Deal damage equal to your Guard.',[['dmgBlock',0]],[],['Deal damage equal to your Guard + 4.',[['dmgBlock',4]]]),
  // ---- common skills ----
  C('patch','Patch the Sail',1,'skill','common','patch','Gain 7 Guard.',[['block',7]],[],['Gain 10 Guard.',[['block',10]]]),
  C('peek','Peek at Route',0,'skill','common','map','Draw 1 card.',[['draw',1]],['exhaust'],['Draw 2 cards.',[['draw',2]],['exhaust']]),
  C('teabreak','Tea Break',1,'skill','common','tea','Gain 4 Guard. Draw 1 card.',[['block',4],['draw',1]],[],['Gain 6 Guard. Draw 1 card.',[['block',6],['draw',1]]]),
  C('tailwindcard','Catch a Tailwind',1,'skill','common','wind','Gain 1 Tailwind.',[['tailwind',1]],[],['Gain 2 Tailwind.',[['tailwind',2]]]),
  C('drench','Drench',1,'skill','common','rain','Apply 3 Soaked to ALL enemies.',[['soakedAll',3]],['exhaust'],['Apply 4 Soaked to ALL enemies.',[['soakedAll',4]],['exhaust']]),
  C('stampede','Stampede',1,'skill','common','stamp','Gain 2 Postage.',[['energy',2]],['exhaust'],['Gain 2 Postage. Draw 1.',[['energy',2],['draw',1]],['exhaust']]),
  C('ribbon','Ribbon Guard',2,'skill','common','ribbon','Gain 12 Guard.',[['block',12]],[],['Gain 16 Guard.',[['block',16]]]),
  C('sortmail','Sort the Mail',1,'skill','common','letters','Draw 2 cards. Discard 1 at random.',[['draw',2],['discardRand',1]],[],['Draw 3 cards. Discard 1 at random.',[['draw',3],['discardRand',1]]]),
  // ---- uncommon ----
  C('cyclone','Cyclone Delivery',2,'attack','uncommon','swirl','Deal 6 damage to ALL enemies twice.',[['hitsAll',2,6]],[],['Deal 8 damage to ALL enemies twice.',[['hitsAll',2,8]]]),
  C('calligraphy','Calligraphy Slash',1,'attack','uncommon','ink','Deal 7 damage. Draw 1 if target has Ink.',[['dmg',7],['drawIfInk',1]],[],['Deal 10 damage. Draw 1 if target has Ink.',[['dmg',10],['drawIfInk',1]]]),
  C('updraft','Updraft',1,'skill','uncommon','wind','Gain 5 Guard. Gain 1 Tailwind.',[['block',5],['tailwind',1]],[],['Gain 7 Guard. Gain 1 Tailwind.',[['block',7],['tailwind',1]]]),
  C('express','Express Lane',0,'skill','uncommon','kite','Draw 2 cards.',[['draw',2]],['exhaust','ethereal'],['Draw 3 cards.',[['draw',3]],['exhaust','ethereal']]),
  C('waxseal','Wax Seal',2,'power','uncommon','seal','At the start of your turn, gain 4 Guard.',[['power','seal',4]],[],['At the start of your turn, gain 6 Guard.',[['power','seal',6]]]),
  C('thermos','Bottomless Thermos',1,'power','uncommon','tea','At the start of your turn, heal 2 HP.',[['power','thermos',2]],[],['At the start of your turn, heal 3 HP.',[['power','thermos',3]]]),
  C('crosswind','Crosswind',1,'skill','uncommon','wind','Apply 2 Ink and 2 Soaked.',[['ink',2],['soaked',2]],[],['Apply 3 Ink and 3 Soaked.',[['ink',3],['soaked',3]]]),
  C('paperstorm','Paper Storm',2,'attack','uncommon','letters','Deal 3 damage 4 times to random enemies.',[['hitsRand',4,3]],[],['Deal 3 damage 5 times to random enemies.',[['hitsRand',5,3]]]),
  C('keepsake','Keepsake Letter',1,'skill','uncommon','letter','Gain 6 Guard. Retain your hand this turn.',[['block',6],['retainHand',1]],['retain'],['Gain 9 Guard. Retain your hand this turn.',[['block',9],['retainHand',1]],['retain']]),
  C('monsoon','Monsoon Post',2,'skill','uncommon','rain','Apply 6 Damp to ALL enemies.',[['dampAll',6]],[],['Apply 9 Damp to ALL enemies.',[['dampAll',9]]]),
  C('gilded','Gilded Envelope',1,'skill','uncommon','letter','Gain 15 gold. Exhaust.',[['gold',15]],['exhaust'],['Gain 25 gold. Exhaust.',[['gold',25]],['exhaust']]),
  // ---- rare ----
  C('skywhale','Sky-Whale Stamp',3,'attack','rare','whale','Deal 24 damage. Apply 3 Ink.',[['dmg',24],['ink',3]],[],['Deal 32 damage. Apply 3 Ink.',[['dmg',32],['ink',3]]]),
  C('firstclass','First Class',2,'power','rare','stamp','At the start of your turn, gain 1 Postage.',[['power','firstclass',1]],[],['At the start of your turn, gain 1 Postage. Draw 1 now.',[['power','firstclass',1],['draw',1]]]),
  C('grandtour','Grand Tour',2,'skill','rare','map','Draw 3 cards. Gain 1 Postage.',[['draw',3],['energy',1]],['exhaust'],['Draw 4 cards. Gain 1 Postage.',[['draw',4],['energy',1]],['exhaust']]),
  C('hurricane','Storm Postmark',3,'attack','rare','swirl','Deal 16 damage to ALL enemies. Apply 2 Ink to ALL.',[['dmgAll',16],['inkAll',2]],[],['Deal 21 damage to ALL enemies. Apply 2 Ink to ALL.',[['dmgAll',21],['inkAll',2]]]),
  C('lighthouse','Lighthouse Seal',2,'power','rare','seal','Whenever you play a Skill, gain 3 Guard.',[['power','lighthouse',3]],[],['Whenever you play a Skill, gain 5 Guard.',[['power','lighthouse',5]]]),
  C('secondwind','Second Wind',1,'skill','rare','wind','Heal 10 HP. Exhaust.',[['heal',10]],['exhaust'],['Heal 15 HP. Exhaust.',[['heal',15]],['exhaust']]),
  C('avalanche','Paper Avalanche',2,'attack','rare','letters','Deal 5 damage for each card in your discard pile (max 30).',[['dmgDiscard',5]],[],['Deal 7 damage for each card in your discard pile (max 42).',[['dmgDiscard',7]]]),
];
export const CARD = Object.fromEntries(CARDS.map(c => [c.id, c]));
export const STARTER = ['flutter','flutter','flutter','flutter','fold','fold','fold','fold','gust','teabreak'];

// Relics = "Stamps & Seals". hook names are checked by the engine at fixed points.
export const RELICS = [
  { id:'brass',  name:'Brass Post Horn', icon:'horn',  text:'Start each fight with 6 Guard.', hook:'combatStartBlock', v:6 },
  { id:'redwax', name:'Red Wax Seal',    icon:'seal',  text:'Start each fight with 1 Tailwind.', hook:'combatStartTailwind', v:1 },
  { id:'feather',name:'Lucky Feather',   icon:'feather',text:'Draw 1 extra card on turn 1.', hook:'firstTurnDraw', v:1 },
  { id:'ledger', name:'Postage Ledger',  icon:'book',  text:'Gain 12 extra gold after each fight.', hook:'goldBonus', v:12 },
  { id:'kettle', name:'Travel Kettle',   icon:'tea',   text:'Heal 4 HP after each fight.', hook:'healAfter', v:4 },
  { id:'ribbon2',name:'Silk Ribbon',     icon:'ribbon',text:'Shop prices are 20% lower.', hook:'shopDiscount', v:0.2 },
  { id:'anchor', name:'Pocket Anchor',   icon:'anchor',text:'Your Guard is not removed at turn start (half kept).', hook:'keepBlock', v:0.5 },
  { id:'inkpot', name:'Bottomless Inkpot',icon:'ink',  text:'Enemies start each fight with 1 Ink.', hook:'enemyInk', v:1 },
  { id:'compass',name:'Cloud Compass',   icon:'compass',text:'Card rewards offer 4 choices instead of 3.', hook:'rewardChoices', v:4 },
  { id:'thimble',name:'Steel Thimble',   icon:'thimble',text:'Every 3rd card you play each turn gains 4 Guard.', hook:'thirdCardBlock', v:4 },
  { id:'satchel2',name:'Deep Satchel',   icon:'satchel',text:'Gain 1 extra Postage on turn 1.', hook:'firstTurnEnergy', v:1 },
  { id:'sunseal',name:'Sunrise Seal',    icon:'sun',   text:'Heal 15 HP when you collect this seal.', hook:'onPickupHeal', v:15 },
];
export const RELIC = Object.fromEntries(RELICS.map(r => [r.id, r]));

// Potions = flasks of thermos tea.
export const POTIONS = [
  { id:'ginger', name:'Ginger Tea',   icon:'tea', text:'Heal 12 HP.', ops:[['heal',12]] },
  { id:'mint',   name:'Mint Tea',     icon:'leaf',text:'Gain 2 Postage.', ops:[['energy',2]] },
  { id:'berry',  name:'Berry Tea',    icon:'berry',text:'Deal 14 damage to an enemy.', ops:[['dmg',14]], target:true },
  { id:'smoke',  name:'Smoky Tea',    icon:'smoke',text:'Gain 12 Guard.', ops:[['block',12]] },
  { id:'honey',  name:'Honey Tea',    icon:'honey',text:'Draw 3 cards.', ops:[['draw',3]] },
];
export const POTION = Object.fromEntries(POTIONS.map(p => [p.id, p]));

// Enemies: kind drives the code-drawn body. moves = intent pattern (cycled with
// seeded jitter): atk n / atkHits h×n / block n / buff n (Tailwind) / debuff kind n / heal n.
export const ENEMIES = {
  gull:    { name:'Tax Gull',        kind:'gull',    hp:[26,32], moves:[['atk',7],['atk',9],['debuff','soaked',2],['atk',7]] },
  sprite:  { name:'Storm Sprite',    kind:'sprite',  hp:[22,28], moves:[['atkHits',2,4],['buff',1],['atk',8],['block',8]] },
  balloon: { name:'Pirate Balloon',  kind:'balloon', hp:[34,42], moves:[['atk',10],['block',10],['atk',12],['debuff','ink',1]] },
  crab:    { name:'Stamp Crab',      kind:'crab',    hp:[30,38], moves:[['block',12],['atk',11],['block',8],['atk',13]] },
  moth:    { name:'Lantern Moth',    kind:'moth',    hp:[24,30], moves:[['debuff','soaked',3],['atk',8],['atkHits',3,3],['heal',6]] },
  imp:     { name:'Updraft Imp',     kind:'imp',     hp:[28,36], moves:[['atk',8],['buff',2],['atk',11],['debuff','ink',2]] },
  turtle:  { name:'Parcel Turtle',   kind:'turtle',  hp:[44,54], moves:[['block',14],['atk',12],['block',10],['atkHits',2,7]] },
  crow:    { name:'Post Crow',       kind:'crow',    hp:[26,34], moves:[['atkHits',2,5],['atk',10],['debuff','soaked',2],['buff',1]] },
  jelly:   { name:'Rain Jelly',      kind:'jelly',   hp:[32,40], moves:[['debuff','damp',3],['atk',9],['heal',8],['atk',11]] },
  knight:  { name:'Tin Knight',      kind:'knight',  hp:[48,58], moves:[['atk',13],['block',12],['atkHits',2,6],['buff',1]] },
  // elites
  admiral: { name:'Gull Admiral',    kind:'admiral', hp:[78,88], elite:true, moves:[['atk',14],['buff',2],['atkHits',3,5],['block',14],['debuff','soaked',3]] },
  zeppelin:{ name:'Dread Zeppelin',  kind:'zeppelin',hp:[92,104],elite:true, moves:[['atkHits',2,8],['block',16],['atk',17],['debuff','ink',2]] },
  // boss — two phases: below half HP the pattern hardens
  postmaster:{ name:'The Grand Postmaster', kind:'boss', hp:[168,168], boss:true,
    moves:[['atk',15],['block',16],['atkHits',3,6],['debuff','soaked',3],['buff',2]],
    moves2:[['atkHits',4,6],['atk',20],['block',18],['debuff','ink',2],['atk',17]] },
};

export const EVENTS = [
  { id:'shrine', title:'A Shrine of Lost Letters', art:'shrine',
    body:'Hundreds of undelivered letters flutter around a small sky-shrine. One envelope glows faintly, addressed to you.',
    choices:[
      { label:'Open the glowing letter', desc:'Gain a random Seal, lose 6 HP.', fx:[['relic',1],['hp',-6]] },
      { label:'Leave a letter of your own', desc:'Remove a card from your deck.', fx:[['remove',1]] },
      { label:'Rest in the paper shade', desc:'Heal 12 HP.', fx:[['hp',12]] } ] },
  { id:'vendor', title:'The Wandering Kite-Mender', art:'vendor',
    body:'An old mender drifts by on a raft of patched sails. "Your kite sings off-key, courier. I can tune her — for a price."',
    choices:[
      { label:'Pay 40 gold for a tune-up', desc:'Upgrade a random card.', fx:[['gold',-40],['upgradeRand',1]], needGold:40 },
      { label:'Trade stories instead', desc:'Gain 35 gold.', fx:[['gold',35]] },
      { label:'Wave and fly on', desc:'Nothing happens.', fx:[] } ] },
  { id:'storm', title:'A Pocket Thunderstorm', art:'storm',
    body:'A fist-sized storm rattles inside a glass jar on a drifting dock. It hums with bottled lightning and bad ideas.',
    choices:[
      { label:'Crack the jar open', desc:'Gain a rare card, take 8 damage.', fx:[['cardRare',1],['hp',-8]] },
      { label:'Sell the jar down-route', desc:'Gain 55 gold.', fx:[['gold',55]] },
      { label:'Brew tea with storm-water', desc:'Gain 2 random teas.', fx:[['potion',2]] } ] },
  { id:'whale', title:'The Sky-Whale Crossing', art:'whale',
    body:'A sky-whale the size of a village cruises across your route, barnacles of old post-boxes along its back.',
    choices:[
      { label:'Hitch a ride on its back', desc:'Heal 18 HP, gain a tea.', fx:[['hp',18],['potion',1]] },
      { label:'Race it for glory', desc:'Gain 1 Tailwind relic... or lose 10 HP.', fx:[['gamble',1]] },
      { label:'Sketch it in your logbook', desc:'Upgrade a random card.', fx:[['upgradeRand',1]] } ] },
];

export const DISTRICTS = ['Peachwater Reach','The Stamp Shoals','Postmaster Heights'];
