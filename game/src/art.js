// Paper Kite Post — every visual is drawn in code on Canvas 2D. No images, no fonts
// beyond the system stack, no network. Bright paper-and-sky palette throughout.
export const INK = '#43302b', PAPER = '#fff8ea', RED = '#d64541', TEAL = '#1f8a8c',
  GOLD = '#e9a13b', SKY1 = '#aee3f5', SKY2 = '#ffe3c2', CREAM = '#fdf3dd';

function rr(c, x, y, w, h, r) { c.beginPath(); c.roundRect(x, y, w, h, r); }
function circ(c, x, y, r, fill) { c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = fill; c.fill(); }
function ell(c, x, y, rx, ry, fill, rot = 0) { c.beginPath(); c.ellipse(x, y, rx, ry, rot, 0, 7); c.fillStyle = fill; c.fill(); }
function poly(c, pts, fill) { c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.closePath(); c.fillStyle = fill; c.fill(); }
function line(c, x1, y1, x2, y2, w, col) { c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.lineWidth = w; c.strokeStyle = col; c.lineCap = 'round'; c.stroke(); }

// Layered sky: gradient, sun with stamp-perforation ring, drifting clouds, floating
// islands with tiny houses, distant kites, paper birds. District shifts the hue.
export function drawSky(c, W, H, t, district = 0, seed = 7) {
  const tops = ['#8fd4f2', '#a5dcf0', '#c9c8f2'], bots = ['#ffe9c4', '#ffd9b8', '#ffe0d6'];
  const g = c.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, tops[district]); g.addColorStop(0.55, '#cdeffb'); g.addColorStop(1, bots[district]);
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  // sun
  const sx = W - 150, sy = 86;
  c.save(); c.globalAlpha = 0.35; circ(c, sx, sy, 58, '#fff3c4'); c.restore();
  circ(c, sx, sy, 40, '#ffd66e');
  c.save(); c.strokeStyle = '#e9a13b'; c.lineWidth = 3; c.setLineDash([2, 7]); c.beginPath(); c.arc(sx, sy, 47, 0, 7); c.stroke(); c.restore();
  // clouds (parallax drift)
  for (let i = 0; i < 9; i++) {
    const cx = ((i * 173 + seed * 31 + t * (4 + i % 3 * 2)) % (W + 260)) - 130;
    const cy = 34 + (i * 47) % 190, s = 0.7 + (i % 4) * 0.22;
    c.save(); c.globalAlpha = 0.75;
    ell(c, cx, cy, 44 * s, 15 * s, '#ffffff'); ell(c, cx - 26 * s, cy + 5 * s, 30 * s, 12 * s, '#ffffff');
    ell(c, cx + 28 * s, cy + 5 * s, 32 * s, 12 * s, '#ffffff'); ell(c, cx + 2 * s, cy - 9 * s, 28 * s, 14 * s, '#ffffff');
    c.restore();
  }
  // floating islands
  const isl = [[90, 300, 1], [330, 120, 0.55], [640, 300, 0.8], [1010, 130, 0.6], [1180, 310, 0.9], [520, 90, 0.4]];
  for (const [ix, iy, s] of isl) {
    const bob = Math.sin(t * 0.7 + ix) * 4;
    c.save(); c.translate(ix, iy + bob); c.scale(s, s);
    poly(c, [[-70, 0], [70, 0], [38, 34], [8, 58], [-30, 40]], '#b08968');
    poly(c, [[-70, 0], [70, 0], [58, 12], [-58, 12]], '#7fbf6a');
    ell(c, 0, -2, 70, 10, '#93d17c');
    // tiny house + tree
    c.fillStyle = '#fff3dd'; c.fillRect(-34, -34, 30, 26);
    poly(c, [[-38, -34], [-19, -50], [0, -34]], RED);
    c.fillStyle = '#7a4a2b'; c.fillRect(-24, -22, 9, 14);
    line(c, 34, -6, 34, -30, 5, '#7a4a2b'); circ(c, 34, -40, 17, '#5da653'); circ(c, 22, -30, 12, '#6fba5e'); circ(c, 46, -30, 12, '#6fba5e');
    c.restore();
  }
  // distant kites + birds
  for (let i = 0; i < 4; i++) {
    const kx = (i * 331 + seed * 17 + Math.sin(t * 0.5 + i * 2) * 16) % W, ky = 60 + (i * 53) % 120 + Math.cos(t * 0.8 + i) * 6;
    const cols = [RED, TEAL, GOLD, '#7c5cbf'];
    poly(c, [[kx, ky - 13], [kx + 9, ky], [kx, ky + 16], [kx - 9, ky]], cols[i]);
    line(c, kx, ky + 16, kx - 6, ky + 34, 1.6, 'rgba(67,48,43,.5)');
  }
  c.strokeStyle = 'rgba(67,48,43,.55)'; c.lineWidth = 2; c.lineCap = 'round';
  for (let i = 0; i < 5; i++) {
    const bx = ((i * 257 + t * 14) % (W + 80)) - 40, by = 56 + (i * 37) % 110, f = Math.sin(t * 6 + i * 2) * 4;
    c.beginPath(); c.moveTo(bx - 9, by + f); c.quadraticCurveTo(bx - 3, by - 4, bx, by);
    c.quadraticCurveTo(bx + 3, by - 4, bx + 9, by + f); c.stroke();
  }
  // sea of clouds at the bottom
  for (let i = 0; i < 14; i++) {
    const cx = i * 102 - ((t * 9) % 102), cy = H - 26 + (i % 3) * 9;
    ell(c, cx, cy, 72, 26, 'rgba(255,255,255,.85)');
  }
}

// The courier: a kid with a mail satchel riding a big coral paper kite.
export function drawHero(c, x, y, s, t, flash = 0) {
  const bob = Math.sin(t * 2.1) * 5, tilt = Math.sin(t * 1.4) * 0.05;
  c.save(); c.translate(x, y + bob); c.scale(s, s); c.rotate(tilt);
  if (flash > 0) { c.save(); c.globalAlpha = flash * 0.55; circ(c, 0, 0, 74, '#ffffff'); c.restore(); }
  // kite sail (diamond, coral + cream panels)
  poly(c, [[0, -88], [62, -6], [0, 66], [-62, -6]], '#ff8a75');
  poly(c, [[0, -88], [62, -6], [0, -6]], '#ffb59d');
  poly(c, [[0, -88], [-62, -6], [0, -6]], '#ff7a63');
  poly(c, [[0, 66], [62, -6], [0, -6]], '#ffd9a8');
  poly(c, [[0, 66], [-62, -6], [0, -6]], '#ffc48f');
  c.strokeStyle = 'rgba(122,58,43,.55)'; c.lineWidth = 2.4;
  c.beginPath(); c.moveTo(0, -88); c.lineTo(0, 66); c.moveTo(-62, -6); c.lineTo(62, -6); c.stroke();
  circ(c, 0, -6, 7, GOLD);
  // tail with bows
  c.beginPath(); c.moveTo(0, 66);
  for (let i = 1; i <= 4; i++) c.lineTo(Math.sin(t * 3 + i * 1.2) * 13, 66 + i * 17);
  c.strokeStyle = 'rgba(67,48,43,.6)'; c.lineWidth = 2; c.stroke();
  for (let i = 1; i <= 4; i++) {
    const tx = Math.sin(t * 3 + i * 1.2) * 13, ty = 66 + i * 17;
    poly(c, [[tx, ty], [tx - 11, ty - 6], [tx - 11, ty + 6]], i % 2 ? TEAL : RED);
    poly(c, [[tx, ty], [tx + 11, ty - 6], [tx + 11, ty + 6]], i % 2 ? RED : TEAL);
  }
  // courier kid sitting on the crossbar
  const ky = -34;
  line(c, -6, ky + 26, -22, ky + 44, 8, '#3d5a80');           // legs
  line(c, 8, ky + 26, 24, ky + 42, 8, '#3d5a80');
  ell(c, -24, ky + 47, 8, 5, RED); ell(c, 26, ky + 45, 8, 5, RED); // shoes
  rr(c, -15, ky - 4, 31, 34, 10); c.fillStyle = TEAL; c.fill();   // coat
  line(c, -13, ky + 6, -34, ky + 20, 8, TEAL);                    // arms
  line(c, 14, ky + 6, 36, ky - 6, 8, TEAL);
  circ(c, -36, ky + 22, 6, '#f2c29b'); circ(c, 38, ky - 8, 6, '#f2c29b');
  // satchel with letters
  rr(c, 12, ky + 12, 30, 24, 5); c.fillStyle = '#a9713f'; c.fill();
  rr(c, 12, ky + 12, 30, 11, 5); c.fillStyle = '#8a5527'; c.fill();
  c.save(); c.translate(20, ky + 8); c.rotate(-0.3); c.fillStyle = PAPER; c.fillRect(-8, -7, 16, 11); c.restore();
  circ(c, 27, ky + 24, 4, GOLD);
  // head, cap, scarf
  circ(c, 1, ky - 22, 17, '#f2c29b');
  c.beginPath(); c.arc(1, ky - 26, 17, Math.PI * 1.02, Math.PI * 1.98); c.fillStyle = '#5b3a29'; c.fill(); // hair
  poly(c, [[-16, ky - 34], [18, ky - 34], [12, ky - 46], [-10, ky - 46]], RED); // cap
  ell(c, 20, ky - 33, 11, 4, '#b23a36');
  circ(c, 7, ky - 20, 2.4, INK); circ(c, -5, ky - 20, 2.4, INK);
  c.beginPath(); c.arc(1, ky - 13, 6, 0.15 * Math.PI, 0.85 * Math.PI); c.strokeStyle = INK; c.lineWidth = 2; c.stroke();
  ell(c, 12, ky - 14, 5, 3.4, 'rgba(255,140,120,.65)'); ell(c, -11, ky - 14, 5, 3.4, 'rgba(255,140,120,.65)');
  const sc = Math.sin(t * 4) * 5;
  poly(c, [[-8, ky - 6], [-38, ky + 2 + sc], [-34, ky + 12 + sc], [-6, ky + 4]], GOLD); // scarf
  c.restore();
}

// One body per enemy kind — silhouette + colour differ so the field reads at a glance.
export function drawEnemy(c, kind, x, y, s, t, flash = 0) {
  const bob = Math.sin(t * 2 + x * 0.01) * 4;
  c.save(); c.translate(x, y + bob); c.scale(s, s);
  if (flash > 0) { c.save(); c.globalAlpha = flash * 0.6; circ(c, 0, 0, 62, '#ffffff'); c.restore(); }
  const eye = (ex, ey, r = 3) => { circ(c, ex, ey, r + 2.4, '#fff'); circ(c, ex - 1, ey, r, INK); };
  const angry = (ex, ey) => line(c, ex - 7, ey - 8, ex + 5, ey - 3, 3, INK);
  switch (kind) {
    case 'gull': case 'admiral': {
      const adm = kind === 'admiral';
      ell(c, 0, 6, 40, 28, '#ffffff'); ell(c, -6, 14, 34, 20, '#e8eef2');
      const flap = Math.sin(t * 7) * 14;
      poly(c, [[-8, -6], [-58, -30 - flap], [-46, 8], [-10, 10]], '#dfe9ee');
      poly(c, [[6, -8], [44, -38 - flap], [40, 2], [8, 8]], '#eef4f7');
      circ(c, -34, -22, 19, '#ffffff');
      poly(c, [[-50, -20], [-78, -13], [-50, -8]], GOLD);           // beak
      circ(c, -70, -13, 4, RED);
      eye(-38, -26); angry(-38, -26);
      if (adm) { // admiral hat + medal + epaulettes
        rr(c, -54, -52, 40, 16, 5); c.fillStyle = '#274b73'; c.fill();
        ell(c, -34, -36, 26, 6, '#1d3a5c'); circ(c, -34, -44, 5, GOLD);
        circ(c, -2, 12, 7, GOLD); circ(c, -2, 12, 3.4, RED);
        ell(c, -30, -8, 13, 7, GOLD); ell(c, 26, -10, 13, 7, GOLD);
      } else { poly(c, [[-44, -38], [-24, -38], [-34, -52]], RED); } // tax cap
      line(c, -8, 32, -10, 46, 4, GOLD); line(c, 10, 32, 12, 46, 4, GOLD);
      break; }
    case 'sprite': {
      ell(c, 0, 0, 38, 30, '#8d9db5'); ell(c, -24, 10, 26, 20, '#7c8da6'); ell(c, 24, 10, 26, 20, '#9fb0c4');
      ell(c, 0, 18, 40, 16, '#6e7f99');
      eye(-13, -4, 3.4); eye(13, -4, 3.4); angry(-13, -4); angry(13, -4);
      poly(c, [[-8, 14], [0, 26], [8, 14]], '#ffd66e');             // lightning tooth
      for (let i = -1; i <= 1; i++) line(c, i * 20, 30, i * 20 - 4, 46 + Math.sin(t * 9 + i) * 3, 3, 'rgba(90,140,200,.8)');
      break; }
    case 'balloon': case 'zeppelin': {
      const z = kind === 'zeppelin';
      if (z) { ell(c, 0, -18, 72, 34, '#8a5a44'); ell(c, 0, -26, 72, 26, '#a06a4e');
        c.strokeStyle = 'rgba(67,48,43,.4)'; c.lineWidth = 3;
        for (const dx of [-44, -15, 15, 44]) { c.beginPath(); c.ellipse(dx, -18, 12, 33, 0, 0, 7); c.stroke(); }
        poly(c, [[66, -18], [92, -40], [92, 2]], RED);
      } else { ell(c, 0, -22, 42, 48, '#e4572e');
        c.save(); c.beginPath(); c.ellipse(0, -22, 42, 48, 0, 0, 7); c.clip();
        c.fillStyle = '#f2a541'; c.fillRect(-16, -72, 14, 100); c.fillRect(14, -72, 14, 100);
        c.fillStyle = '#fff3dd'; c.fillRect(-1, -72, 13, 100); c.restore();
        poly(c, [[-30, -58], [30, -58], [0, -84]], INK); circ(c, 0, -66, 6, '#fff'); // pirate flag patch
      }
      line(c, -20, 22, -16, 44, 2.4, INK); line(c, 20, 22, 16, 44, 2.4, INK);
      rr(c, -26, 44, 52, 26, 4); c.fillStyle = '#a9713f'; c.fill();
      c.strokeStyle = 'rgba(67,48,43,.45)'; c.lineWidth = 2; c.strokeRect(-26, 44, 52, 26);
      circ(c, 0, 30, 13, '#f2c29b'); poly(c, [[-14, 24], [14, 24], [8, 12], [-8, 12]], INK);
      ell(c, 0, 23, 17, 4.4, INK); eye(-5, 31, 2.2); circ(c, 6, 31, 4.6, INK); // eyepatch
      break; }
    case 'crab': {
      ell(c, 0, 12, 44, 28, '#e4572e'); ell(c, 0, 4, 38, 22, '#f06a3d');
      for (const sd of [-1, 1]) {
        line(c, sd * 34, 4, sd * 58, -16, 9, '#e4572e');
        circ(c, sd * 62, -22, 17, '#f06a3d'); poly(c, [[sd * 62, -38], [sd * 80, -30], [sd * 64, -18]], '#ffd9a8');
        for (let i = 0; i < 3; i++) line(c, sd * 36, 26 + i * 4, sd * (58 + i * 6), 44, 5, '#c94a26');
      }
      line(c, -12, -12, -14, -30, 4, '#c94a26'); line(c, 12, -12, 14, -30, 4, '#c94a26');
      eye(-14, -34, 3.6); eye(14, -34, 3.6);
      rr(c, -17, -16, 34, 22, 3); c.fillStyle = PAPER; c.fill();     // stamp on shell
      c.strokeStyle = RED; c.setLineDash([3, 3]); c.lineWidth = 2; c.strokeRect(-17, -16, 34, 22); c.setLineDash([]);
      circ(c, 0, -5, 6, RED);
      break; }
    case 'moth': {
      const flap = Math.sin(t * 10) * 0.35;
      for (const sd of [-1, 1]) { c.save(); c.rotate(sd * flap);
        ell(c, sd * 36, -14, 34, 20, '#c9a7e8', sd * -0.5); ell(c, sd * 30, 16, 26, 15, '#b18fd9', sd * 0.5);
        circ(c, sd * 44, -20, 7, '#ffe9a8'); c.restore(); }
      ell(c, 0, 4, 15, 32, '#7c5cbf');
      circ(c, 0, -30, 14, '#8f6fd0'); eye(-6, -32, 2.6); eye(6, -32, 2.6);
      line(c, -6, -42, -18, -58, 2.6, INK); line(c, 6, -42, 18, -58, 2.6, INK);
      circ(c, -19, -59, 4, '#ffd66e'); circ(c, 19, -59, 4, '#ffd66e');
      circ(c, 0, 6, 9, 'rgba(255,214,110,.9)'); circ(c, 0, 6, 5, '#fff3c4'); // lantern belly
      break; }
    case 'imp': {
      ell(c, 0, 8, 26, 30, '#7fbf6a'); circ(c, 0, -28, 21, '#93d17c');
      poly(c, [[-18, -40], [-30, -62], [-6, -48]], '#5da653'); poly(c, [[18, -40], [30, -62], [6, -48]], '#5da653');
      eye(-8, -30, 3); eye(8, -30, 3); angry(-8, -30); angry(8, -30);
      c.beginPath(); c.arc(0, -16, 9, 0.1 * Math.PI, 0.9 * Math.PI); c.strokeStyle = INK; c.lineWidth = 2.6; c.stroke();
      poly(c, [[-6, -12], [-2, -4], [2, -12]], '#fff');
      const flap = Math.sin(t * 12) * 10;
      poly(c, [[-22, -6], [-56, -26 - flap], [-44, 12], [-22, 14]], 'rgba(190,235,220,.85)');
      poly(c, [[22, -6], [56, -26 - flap], [44, 12], [22, 14]], 'rgba(190,235,220,.85)');
      line(c, -22, 10, -40, 26, 7, '#7fbf6a'); line(c, 22, 10, 40, -8, 7, '#7fbf6a');
      break; }
    case 'turtle': {
      ell(c, 4, 8, 52, 34, '#5da653'); ell(c, 4, 0, 46, 28, '#6fba5e');
      c.strokeStyle = 'rgba(46,90,40,.5)'; c.lineWidth = 3;
      c.beginPath(); c.ellipse(4, 2, 30, 19, 0, 0, 7); c.stroke();
      line(c, -26, -12, 34, 16, 3, 'rgba(46,90,40,.4)'); line(c, 34, -12, -26, 16, 3, 'rgba(46,90,40,.4)');
      circ(c, -52, -6, 16, '#93d17c'); eye(-56, -10, 2.8);
      ell(c, -34, 38, 14, 8, '#7fbf6a'); ell(c, 36, 38, 14, 8, '#7fbf6a');
      rr(c, -16, -46, 40, 28, 4); c.fillStyle = '#c98d54'; c.fill();  // parcel on shell
      line(c, 4, -46, 4, -18, 3, '#8a5527'); line(c, -16, -32, 24, -32, 3, '#8a5527');
      rr(c, 12, -44, 12, 9, 2); c.fillStyle = PAPER; c.fill();
      break; }
    case 'crow': {
      ell(c, 0, 8, 34, 26, '#3b3f58'); ell(c, -4, 14, 28, 18, '#2e3247');
      const flap = Math.sin(t * 8) * 12;
      poly(c, [[-4, -4], [-52, -34 - flap], [-40, 6], [-6, 10]], '#454b6b');
      poly(c, [[8, -6], [40, -40 - flap], [38, 0], [10, 8]], '#50587c');
      circ(c, -30, -20, 17, '#3b3f58');
      poly(c, [[-44, -18], [-70, -11], [-44, -6]], '#22263a');
      eye(-34, -24, 2.8); angry(-34, -24);
      rr(c, -58, 2, 26, 17, 3); c.fillStyle = PAPER; c.fill();        // stolen letter
      c.strokeStyle = RED; c.lineWidth = 2; c.strokeRect(-58, 2, 26, 17);
      poly(c, [[30, 16], [58, 30], [34, 34]], '#2e3247');
      break; }
    case 'jelly': {
      c.beginPath(); c.arc(0, 2, 40, Math.PI, 0); c.quadraticCurveTo(40, 22, 24, 16);
      c.quadraticCurveTo(12, 26, 0, 17); c.quadraticCurveTo(-12, 26, -24, 16);
      c.quadraticCurveTo(-40, 22, -40, 2); c.closePath();
      c.fillStyle = 'rgba(120,190,235,.75)'; c.fill();
      c.strokeStyle = 'rgba(60,120,180,.6)'; c.lineWidth = 2.4; c.stroke();
      ell(c, -14, -18, 13, 8, 'rgba(255,255,255,.65)', -0.5);
      eye(-12, -2, 3); eye(12, -2, 3);
      c.beginPath(); c.arc(0, 8, 7, 0.15 * Math.PI, 0.85 * Math.PI); c.strokeStyle = INK; c.lineWidth = 2.4; c.stroke();
      for (let i = -2; i <= 2; i++) {
        c.beginPath(); c.moveTo(i * 15, 18);
        c.quadraticCurveTo(i * 15 + Math.sin(t * 5 + i * 2) * 8, 36, i * 15, 52);
        c.strokeStyle = 'rgba(90,160,220,.85)'; c.lineWidth = 4; c.stroke();
      }
      circ(c, -22, -26, 5, 'rgba(255,255,255,.8)'); circ(c, 26, -30, 4, 'rgba(255,255,255,.8)');
      break; }
    case 'knight': {
      rr(c, -26, -6, 52, 52, 10); c.fillStyle = '#b8c4cc'; c.fill();
      rr(c, -26, -6, 52, 16, 8); c.fillStyle = '#9fb2bd'; c.fill();
      rr(c, -22, -52, 44, 48, 12); c.fillStyle = '#cdd9e0'; c.fill();
      rr(c, -16, -34, 32, 9, 4); c.fillStyle = INK; c.fill();
      circ(c, -7, -29.5, 2.6, '#ffd66e'); circ(c, 7, -29.5, 2.6, '#ffd66e');
      poly(c, [[0, -52], [6, -78], [22, -66], [4, -58]], RED);        // plume
      circ(c, 0, 16, 11, GOLD); circ(c, 0, 16, 5.5, RED);             // stamp crest
      line(c, -26, 8, -48, 30, 10, '#9fb2bd'); line(c, 26, 8, 46, -14, 10, '#9fb2bd');
      poly(c, [[46, -14], [58, -52], [50, -14]], '#dfe9ee');          // tin sword
      rr(c, -62, 18, 30, 38, 6); c.fillStyle = '#8fa5b3'; c.fill();    // shield
      circ(c, -47, 37, 8, GOLD);
      break; }
    case 'boss': {
      // The Grand Postmaster: a vast owl in a postmaster's uniform on a mail throne.
      ell(c, 0, 22, 58, 62, '#6b4a8f'); ell(c, 0, 34, 44, 48, '#7c5cbf');
      ell(c, 0, 44, 30, 34, '#e9def7');
      const flap = Math.sin(t * 2.4) * 8;
      poly(c, [[-48, -6], [-104, 6 + flap], [-88, 58], [-46, 48]], '#5b3d7d');
      poly(c, [[48, -6], [104, 6 - flap], [88, 58], [46, 48]], '#5b3d7d');
      circ(c, 0, -44, 44, '#7c5cbf');
      poly(c, [[-40, -66], [-52, -98], [-18, -80]], '#5b3d7d');
      poly(c, [[40, -66], [52, -98], [18, -80]], '#5b3d7d');
      circ(c, -18, -46, 17, '#fff'); circ(c, 18, -46, 17, '#fff');
      circ(c, -18, -46, 8, GOLD); circ(c, 18, -46, 8, GOLD);
      circ(c, -18, -46, 4, INK); circ(c, 18, -46, 4, INK);
      line(c, -34, -66, -6, -58, 5, INK); line(c, 34, -66, 6, -58, 5, INK);
      poly(c, [[-8, -30], [8, -30], [0, -16]], GOLD);                 // beak
      rr(c, -34, -104, 68, 24, 7); c.fillStyle = '#274b73'; c.fill(); // postmaster cap
      ell(c, 0, -80, 42, 8, '#1d3a5c'); circ(c, 0, -92, 8, GOLD); circ(c, 0, -92, 3.6, RED);
      for (let i = 0; i < 3; i++) circ(c, 0, 22 + i * 20, 5, GOLD);   // brass buttons
      rr(c, -70, 66, 34, 24, 4); c.fillStyle = '#a9713f'; c.fill();   // mail sacks
      rr(c, 38, 66, 34, 24, 4); c.fillStyle = '#a9713f'; c.fill();
      c.save(); c.translate(-52, 60); c.rotate(-0.25); c.fillStyle = PAPER; c.fillRect(-11, -8, 22, 15); c.restore();
      c.save(); c.translate(56, 58); c.rotate(0.3); c.fillStyle = PAPER; c.fillRect(-11, -8, 22, 15); c.restore();
      break; }
    default: ell(c, 0, 0, 36, 32, '#c9a7e8'); eye(-11, -6); eye(11, -6);
  }
  c.restore();
}

// Small line icons for cards, relics, intents, map nodes. Drawn centred at x,y, size s.
export function drawIcon(c, name, x, y, s, col = INK) {
  c.save(); c.translate(x, y); c.scale(s / 24, s / 24);
  c.strokeStyle = col; c.fillStyle = col; c.lineWidth = 2.6; c.lineCap = 'round'; c.lineJoin = 'round';
  const P = pts => { c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.closePath(); };
  switch (name) {
    case 'kite': P([[0,-12],[8,0],[0,13],[-8,0]]); c.fill(); c.beginPath(); c.moveTo(0,13); c.quadraticCurveTo(-5,18,2,22); c.stroke(); break;
    case 'fold': P([[-10,8],[0,-11],[10,8],[0,3]]); c.fill(); break;
    case 'stamp': c.setLineDash([3,3]); c.strokeRect(-9,-11,18,22); c.setLineDash([]); circ(c,0,0,4.5,col); break;
    case 'scissors': circ(c,-6,8,4,col); circ(c,6,8,4,col); line(c,-5,5,8,-11,2.6,col); line(c,5,5,-8,-11,2.6,col); break;
    case 'dive': P([[0,12],[-9,-6],[0,-1],[9,-6]]); c.fill(); break;
    case 'letters': case 'letter': c.strokeRect(-11,-7,22,15); P([[-11,-7],[0,2],[11,-7]]); c.stroke(); break;
    case 'ink': P([[0,-12],[7,2],[4,10],[-4,10],[-7,2]]); c.fill(); break;
    case 'parcel': case 'satchel': c.strokeRect(-10,-6,20,15); line(c,-10,-1,10,-1,2.6,col); circ(c,0,4,2.6,col); break;
    case 'swirl': c.beginPath(); c.arc(0,0,10,0.4,5.4); c.stroke(); c.beginPath(); c.arc(0,0,5.5,2.4,7.6); c.stroke(); break;
    case 'rain': ell(c,0,-6,10,6,col); for (const dx of [-7,0,7]) line(c,dx,3,dx-2,11,2.6,col); break;
    case 'wind': c.beginPath(); c.moveTo(-11,-4); c.lineTo(4,-4); c.arc(4,-8,4,Math.PI/2,-Math.PI/2,true); c.stroke();
      c.beginPath(); c.moveTo(-11,4); c.lineTo(7,4); c.arc(7,8,4,-Math.PI/2,Math.PI/2,true); c.stroke(); break;
    case 'patch': c.strokeRect(-10,-10,20,20); c.setLineDash([3,3]); c.strokeRect(-6,-6,12,12); c.setLineDash([]); break;
    case 'map': P([[-11,-9],[-4,-6],[4,-9],[11,-6],[11,9],[4,6],[-4,9],[-11,6]]); c.stroke(); break;
    case 'tea': P([[-9,-4],[9,-4],[6,9],[-6,9]]); c.fill(); c.beginPath(); c.arc(11,1,4.5,-1.2,1.2); c.stroke();
      c.beginPath(); c.moveTo(-3,-9); c.quadraticCurveTo(-5,-13,-3,-16); c.stroke(); break;
    case 'ribbon': P([[0,0],[-11,-8],[-11,8]]); c.fill(); P([[0,0],[11,-8],[11,8]]); c.fill(); circ(c,0,0,3.4,col); break;
    case 'seal': circ(c,0,-2,8,col); P([[-5,4],[-8,13],[0,8],[8,13],[5,4]]); c.fill(); break;
    case 'whale': ell(c,-1,1,12,7,col); P([[10,0],[15,-7],[15,6]]); c.fill(); circ(c,-7,-1,1.8,'#fff'); break;
    case 'horn': P([[-11,-3],[6,-9],[6,9],[-11,3]]); c.fill(); line(c,-6,4,-4,12,3,col); break;
    case 'feather': P([[8,-12],[10,4],[0,12],[-8,10],[-2,-4]]); c.fill(); line(c,-6,11,7,-10,2,col); break;
    case 'book': c.strokeRect(-8,-11,16,22); line(c,-8,-6,8,-6,2.4,col); break;
    case 'anchor': circ(c,0,-9,3.4,col); line(c,0,-6,0,10,3,col); c.beginPath(); c.arc(0,1,10,0.25*Math.PI,0.75*Math.PI); c.stroke(); break;
    case 'compass': circ(c,0,0,11,'rgba(0,0,0,0)'); c.beginPath(); c.arc(0,0,11,0,7); c.stroke(); P([[0,-8],[3,0],[0,8],[-3,0]]); c.fill(); break;
    case 'thimble': P([[-8,10],[-6,-6],[6,-6],[8,10]]); c.fill(); break;
    case 'sun': circ(c,0,0,6,col); for (let i=0;i<8;i++){const a=i*Math.PI/4; line(c,Math.cos(a)*9,Math.sin(a)*9,Math.cos(a)*13,Math.sin(a)*13,2.6,col);} break;
    case 'leaf': P([[9,-11],[9,6],[-4,11],[-9,2],[-2,-8]]); c.fill(); break;
    case 'berry': circ(c,-4,4,6,col); circ(c,5,6,5.4,col); circ(c,1,-3,5.6,col); line(c,1,-8,4,-13,2.6,col); break;
    case 'smoke': ell(c,-4,4,8,6,col); ell(c,5,-3,7,6,col); ell(c,-2,-9,6,5,col); break;
    case 'honey': P([[-7,-4],[7,-4],[9,11],[-9,11]]); c.fill(); c.fillRect(-5,-10,10,5); break;
    case 'sword': line(c,-8,10,7,-9,3.4,col); line(c,-10,4,-3,11,3,col); P([[7,-12],[11,-6],[4,-5]]); c.fill(); break;
    case 'shield': P([[0,-12],[10,-8],[10,2],[0,13],[-10,2],[-10,-8]]); c.fill(); break;
    case 'heart': c.beginPath(); c.moveTo(0,11); c.bezierCurveTo(-14,0,-10,-12,-4,-12); c.bezierCurveTo(-1,-12,0,-9,0,-7);
      c.bezierCurveTo(0,-9,1,-12,4,-12); c.bezierCurveTo(10,-12,14,0,0,11); c.fill(); break;
    case 'coin': circ(c,0,0,10,col); c.fillStyle='rgba(255,255,255,.75)'; c.font='bold 13px system-ui'; c.textAlign='center'; c.textBaseline='middle'; c.fillText('g',0,1); break;
    case 'skull': circ(c,0,-3,9,col); c.fillRect(-6,3,12,7); circ(c,-4,-3,2.6,'#fff'); circ(c,4,-3,2.6,'#fff'); break;
    case 'shop': P([[-11,-4],[11,-4],[8,-12],[-8,-12]]); c.fill(); c.strokeRect(-8,-2,16,13); break;
    case 'rest': P([[-12,9],[0,-11],[12,9]]); c.stroke(); P([[-4,9],[0,1],[4,9]]); c.fill(); break;
    case 'event': c.font='bold 24px system-ui'; c.textAlign='center'; c.textBaseline='middle'; c.fillText('?',0,1); break;
    case 'crown': P([[-11,8],[-11,-6],[-4,2],[0,-11],[4,2],[11,-6],[11,8]]); c.fill(); break;
    case 'drop': P([[0,-12],[7,3],[4,10],[-4,10],[-7,3]]); c.fill(); break;
    case 'up': P([[0,-12],[9,2],[3,2],[3,12],[-3,12],[-3,2],[-9,2]]); c.fill(); break;
    case 'down': P([[0,12],[9,-2],[3,-2],[3,-12],[-3,-12],[-3,-2],[-9,-2]]); c.fill(); break;
    case 'eye': ell(c,0,0,12,7,col); circ(c,0,0,3.4,'#fff'); break;
    default: circ(c,0,0,7,col);
  }
  c.restore();
}
