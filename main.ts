// One Image: Grandpa Napping Through His Own Birthday Surprise.
//
// A single 1024x1024 PNG drawn entirely in code (no image assets, no deps):
// grandpa fast asleep in his armchair in the middle — closed eyes, white
// beard, tilted party hat, big Zzz — while his family freezes mid-surprise
// around him: cake with lit candles tiptoed in from the left, a finger-to-
// lips hush and a hands-over-mouth kid on the right, balloons and bunting
// bursting everywhere. Rendered at 2x and box-downsampled for smooth edges,
// then encoded as PNG with node:zlib.
const fs = require("node:fs");
const zlib = require("node:zlib");

const S = 1024, SS = 2, W = S * SS;
const px = new Uint8Array(W * W * 3);

function hex(h) {
  return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
}
function put(x, y, c) {
  if (x < 0 || y < 0 || x >= W || y >= W) return;
  const i = (y * W + x) * 3;
  px[i] = c[0]; px[i + 1] = c[1]; px[i + 2] = c[2];
}
// Fill every supersampled pixel in a bounding box whose centre passes test.
// Coordinates are in final-image (1024) space.
function shape(x0, y0, x1, y1, test, color) {
  const c = hex(color);
  const ax = Math.max(0, Math.floor(x0 * SS)), bx = Math.min(W - 1, Math.ceil(x1 * SS));
  const ay = Math.max(0, Math.floor(y0 * SS)), by = Math.min(W - 1, Math.ceil(y1 * SS));
  for (let y = ay; y <= by; y++) {
    const fy = (y + 0.5) / SS;
    for (let x = ax; x <= bx; x++) {
      if (test((x + 0.5) / SS, fy)) put(x, y, c);
    }
  }
}
const ellipse = (cx, cy, rx, ry, color) =>
  shape(cx - rx, cy - ry, cx + rx, cy + ry,
    (x, y) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1, color);
const circle = (cx, cy, r, color) => ellipse(cx, cy, r, r, color);
const rect = (x0, y0, x1, y1, color) => shape(x0, y0, x1, y1, () => true, color);
function rrect(x0, y0, x1, y1, r, color) {
  shape(x0, y0, x1, y1, (x, y) => {
    const cx = Math.min(Math.max(x, x0 + r), x1 - r);
    const cy = Math.min(Math.max(y, y0 + r), y1 - r);
    return (x - cx) ** 2 + (y - cy) ** 2 <= r * r;
  }, color);
}
function poly(pts, color) {
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
  shape(Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys), (x, y) => {
    let inside = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const [xi, yi] = pts[i], [xj, yj] = pts[j];
      if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
  }, color);
}
function line(x0, y0, x1, y1, w, color) {
  const dx = x1 - x0, dy = y1 - y0, len2 = dx * dx + dy * dy || 1;
  shape(Math.min(x0, x1) - w, Math.min(y0, y1) - w, Math.max(x0, x1) + w, Math.max(y0, y1) + w,
    (x, y) => {
      let t = ((x - x0) * dx + (y - y0) * dy) / len2;
      t = Math.min(1, Math.max(0, t));
      return (x - (x0 + t * dx)) ** 2 + (y - (y0 + t * dy)) ** 2 <= (w / 2) ** 2;
    }, color);
}
// Stroked arc (angles in degrees, 0 = east, going clockwise as y grows).
function arc(cx, cy, r, w, a0, a1, color) {
  shape(cx - r - w, cy - r - w, cx + r + w, cy + r + w, (x, y) => {
    const d = Math.hypot(x - cx, y - cy);
    if (Math.abs(d - r) > w / 2) return false;
    let a = Math.atan2(y - cy, x - cx) * 180 / Math.PI;
    if (a < 0) a += 360;
    return a >= a0 && a <= a1;
  }, color);
}
function letterZ(x, y, s, w, color) {
  line(x, y, x + s, y, w, color);
  line(x + s, y, x, y + s, w, color);
  line(x, y + s, x + s, y + s, w, color);
}
function partyHat(cx, cy, w, h, tilt, c1, c2) {
  // Cone with stripes, drawn as stacked slices leaning by `tilt` px at top.
  for (let i = 0; i < 5; i++) {
    const t0 = i / 5, t1 = (i + 1) / 5;
    const yb = cy - h * t0, yt = cy - h * t1;
    const wb = (w / 2) * (1 - t0), wt = (w / 2) * (1 - t1);
    const xb = cx + tilt * t0, xt = cx + tilt * t1;
    poly([[xb - wb, yb], [xb + wb, yb], [xt + wt, yt], [xt - wt, yt]], i % 2 ? c2 : c1);
  }
  circle(cx + tilt, cy - h, w * 0.16, "#ffffff");
}
function balloon(cx, cy, r, color, stringToX, stringToY) {
  line(cx, cy + r * 1.15, stringToX, stringToY, 3, "#8a7a68");
  ellipse(cx, cy, r * 0.82, r, color);
  poly([[cx - 8, cy + r * 0.98], [cx + 8, cy + r * 0.98], [cx, cy + r * 1.18]], color);
  ellipse(cx - r * 0.3, cy - r * 0.35, r * 0.18, r * 0.3, "#ffffff");
}
function eye(cx, cy, r, lookX, lookY) {
  circle(cx, cy, r, "#ffffff");
  circle(cx + lookX, cy + lookY, r * 0.48, "#2b2118");
  circle(cx + lookX + r * 0.16, cy + lookY - r * 0.16, r * 0.16, "#ffffff");
}

// ---------- room ----------
for (let y = 0; y < W; y++) {
  const t = y / W;
  const c = t < 0.78
    ? [253 - 18 * t, 238 - 34 * t, 205 - 42 * t]   // warm cream wall
    : [196, 138, 92];                                // wooden floor
  for (let x = 0; x < W; x++) put(x, y, c.map(Math.round));
}
rect(0, 790, 1024, 800, "#a9744a");                  // skirting / floor edge
for (let i = 0; i < 6; i++) line(0, 838 + i * 34, 1024, 838 + i * 34, 3, "#b07c50");
ellipse(512, 905, 430, 92, "#c94f4f");              // rug
ellipse(512, 905, 380, 76, "#e0705f");
ellipse(512, 905, 300, 56, "#c94f4f");

// bunting: two swags of triangle flags
const flagColors = ["#e74c3c", "#f39c12", "#27ae60", "#2980d9", "#e84393", "#16a085"];
for (const [x0, x1, sag] of [[-20, 512, 118], [512, 1044, 118]]) {
  for (let i = 0; i < 9; i++) {
    const t0 = i / 9, t1 = (i + 1) / 9;
    const yAt = t => 26 + sag * 4 * t * (1 - t) * 0.62;
    const xa = x0 + (x1 - x0) * t0, xb = x0 + (x1 - x0) * t1;
    poly([[xa, yAt(t0)], [xb, yAt(t1)], [(xa + xb) / 2, Math.max(yAt(t0), yAt(t1)) + 58]],
      flagColors[i % flagColors.length]);
  }
  for (let i = 0; i < 40; i++) {
    const t = i / 39, t2 = (i + 1) / 39;
    const yAt = u => 26 + sag * 4 * u * (1 - u) * 0.62;
    line(x0 + (x1 - x0) * t, yAt(t), x0 + (x1 - x0) * t2, yAt(t2), 4, "#7a5c3e");
  }
}

// balloons bursting in both top corners
balloon(92, 210, 74, "#e74c3c", 150, 470);
balloon(185, 150, 62, "#2980d9", 150, 470);
balloon(70, 330, 56, "#f39c12", 150, 470);
balloon(932, 205, 74, "#e84393", 878, 460);
balloon(845, 140, 60, "#27ae60", 878, 460);
balloon(958, 325, 54, "#8e44ad", 878, 460);

// confetti in the air (kept off grandpa's face)
let seed = 42;
const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
for (let i = 0; i < 130; i++) {
  const x = 30 + rnd() * 964, y = 90 + rnd() * 560;
  if (Math.hypot(x - 512, y - 430) < 150) continue;
  const c = flagColors[i % flagColors.length];
  if (i % 3 === 0) circle(x, y, 6, c);
  else rect(x - 9, y - 3, x + 9, y + 3, c);
}

// ---------- armchair ----------
rrect(330, 330, 694, 800, 70, "#1f7a6d");           // chair back
rrect(356, 356, 668, 760, 56, "#27937f");
for (let i = 0; i < 5; i++) circle(412 + i * 50, 430, 7, "#1f7a6d"); // buttons
rrect(292, 560, 420, 800, 48, "#1f7a6d");           // arms
rrect(604, 560, 732, 800, 48, "#1f7a6d");
rrect(312, 580, 400, 790, 40, "#27937f");
rrect(624, 580, 712, 790, 40, "#27937f");
rect(360, 800, 396, 852, "#6b4a2f");                // legs
rect(628, 800, 664, 852, "#6b4a2f");

// ---------- grandpa, fast asleep in the middle ----------
ellipse(512, 640, 150, 150, "#8e2f45");             // cardigan belly
poly([[452, 520], [572, 520], [540, 700], [484, 700]], "#f5e6c8"); // shirt V
for (let i = 0; i < 4; i++) circle(512, 590 + i * 44, 8, "#5e1f30"); // buttons
line(408, 570, 352, 690, 62, "#8e2f45");            // arms to the armrests
line(616, 570, 672, 690, 62, "#8e2f45");
circle(352, 700, 34, "#f2c094");                    // hands
circle(672, 700, 34, "#f2c094");
// blanket over his lap, draped with a soft rounded top edge
poly([[392, 720], [632, 720], [660, 860], [364, 860]], "#d97742");
ellipse(512, 722, 122, 26, "#d97742");
for (let i = 0; i < 4; i++) line(380, 752 + i * 30, 648, 752 + i * 30, 7, "#b85c2e");
for (let i = 0; i < 5; i++) line(430 + i * 42, 722, 416 + i * 46, 858, 7, "#e89a5f");
// slippers poking out under the blanket
ellipse(448, 878, 52, 24, "#5b7fa6");
ellipse(580, 878, 52, 24, "#5b7fa6");
ellipse(448, 868, 40, 16, "#7ea3c8");
ellipse(580, 868, 40, 16, "#7ea3c8");

// head
circle(512, 428, 104, "#f2c094");
ellipse(420, 452, 26, 58, "#f4f1ea");               // white hair at the sides
ellipse(604, 452, 26, 58, "#f4f1ea");
ellipse(512, 348, 62, 26, "#f8cf9f");               // bald shine
circle(412, 448, 20, "#f2c094");                    // ears
circle(612, 448, 20, "#f2c094");
partyHat(566, 352, 104, 128, 34, "#e84393", "#f7d154"); // hat slipped sideways
// closed, contented eyes + raised white brows
arc(466, 432, 26, 9, 15, 165, "#4a3423");
arc(558, 432, 26, 9, 15, 165, "#4a3423");
arc(466, 404, 30, 13, 195, 345, "#f4f1ea");
arc(558, 404, 30, 13, 195, 345, "#f4f1ea");
ellipse(512, 466, 17, 24, "#e8a878");               // nose
circle(440, 482, 24, "#f0a08a");                    // rosy cheeks
circle(584, 482, 24, "#f0a08a");
// big white moustache and beard, mouth a tiny sleeping "o" inside it
ellipse(512, 540, 86, 62, "#f4f1ea");
ellipse(468, 502, 46, 22, "#f4f1ea");
ellipse(556, 502, 46, 22, "#f4f1ea");
ellipse(512, 512, 15, 19, "#7a3b2e");
// Zzz drifting up from his head
letterZ(648, 330, 34, 11, "#33527a");
letterZ(700, 262, 48, 14, "#33527a");
letterZ(766, 172, 66, 18, "#33527a");

// ---------- left: daughter tiptoeing in with the cake ----------
poly([[150, 560], [238, 560], [268, 860], [118, 860]], "#e2603f"); // dress
line(228, 600, 318, 648, 40, "#e2603f");            // arms stretched out, frozen
line(168, 600, 300, 682, 40, "#e2603f");
circle(322, 650, 20, "#f2c094");
circle(304, 686, 20, "#f2c094");
ellipse(168, 884, 40, 16, "#4a3423");               // tiptoe shoes
ellipse(238, 872, 40, 16, "#4a3423");
circle(194, 478, 62, "#f2c094");                    // head
arc(194, 462, 64, 34, 180, 360, "#5a3a22");         // hair
circle(194, 408, 26, "#5a3a22");                    // bun
partyHat(238, 438, 62, 82, 16, "#2980d9", "#f7d154");
eye(176, 486, 13, 5, 2);                            // wide eyes on grandpa
eye(216, 486, 13, 5, 2);
arc(196, 516, 16, 7, 20, 160, "#7a3b2e");           // held-breath grin
circle(152, 512, 14, "#f0a08a");
// sleeves reaching out under the tray, tiptoeing it toward him
line(226, 592, 300, 646, 36, "#c94f30");
line(214, 640, 288, 668, 36, "#c94f30");
circle(306, 650, 17, "#f2c094");
circle(294, 670, 17, "#f2c094");
// the cake, held out toward him
ellipse(330, 640, 104, 20, "#c0c8d4");              // tray
rrect(252, 566, 408, 640, 12, "#f7d154");           // sponge layer
rrect(268, 508, 392, 572, 12, "#f9a8c9");           // pink layer
rrect(288, 458, 372, 514, 12, "#ffffff");           // top layer
for (let i = 0; i < 7; i++) circle(268 + i * 21, 578, 10, "#ffffff"); // icing drips
for (let i = 0; i < 5; i++) circle(288 + i * 21, 520, 9, "#e84393");
for (const cx of [306, 330, 354]) {                 // candles + flames
  rect(cx - 5, 414, cx + 5, 460, "#2980d9");
  ellipse(cx, 398, 11, 19, "#f39c12");
  ellipse(cx, 404, 6, 11, "#f7d154");
}
circle(330, 448, 13, "#e74c3c");                    // cherry

// ---------- right: son frozen mid-shout, finger to lips ----------
poly([[806, 540], [902, 540], [916, 860], [792, 860]], "#2f6db3"); // shirt/body
line(816, 580, 762, 470, 42, "#2f6db3");            // one arm thrown up, frozen
circle(758, 458, 22, "#e8a878");
line(896, 580, 856, 500, 42, "#2f6db3");            // other arm to his mouth
circle(854, 492, 21, "#e8a878");
ellipse(824, 884, 42, 16, "#333333");
ellipse(898, 884, 42, 16, "#333333");
circle(854, 446, 60, "#e8a878");                    // head
arc(854, 430, 62, 30, 185, 355, "#2b2118");         // hair
partyHat(812, 404, 62, 84, -18, "#27ae60", "#f7d154");
eye(836, 452, 13, -5, 3);                           // eyes darting to grandpa
eye(874, 452, 13, -5, 3);
arc(836, 438, 17, 7, 200, 340, "#2b2118");          // brows up in alarm
arc(874, 438, 17, 7, 200, 340, "#2b2118");
ellipse(854, 488, 16, 12, "#a8543f");               // mouth frozen mid-shout…
line(900, 596, 862, 512, 40, "#2f6db3");            // …arm swung up to hush it
circle(858, 506, 20, "#e8a878");
line(854, 462, 854, 506, 14, "#e8a878");            // finger pressed to lips

// ---------- front right: kid with hands over mouth ----------
poly([[700, 760], [772, 760], [788, 918], [686, 918]], "#f39c12");
line(706, 786, 722, 730, 30, "#f39c12");
line(766, 786, 750, 730, 30, "#f39c12");
circle(736, 682, 50, "#f2c094");
arc(736, 668, 52, 26, 180, 360, "#7a4a22");
partyHat(736, 640, 58, 80, 10, "#e74c3c", "#ffffff");
eye(720, 688, 12, -4, -2);
eye(754, 688, 12, -4, -2);
circle(728, 722, 15, "#f2c094");                    // hands clamped over mouth
circle(746, 722, 15, "#f2c094");

// cat asleep on the rug — nobody is waking anybody
ellipse(150, 930, 74, 34, "#8d8d99");
circle(96, 916, 30, "#8d8d99");
poly([[76, 896], [88, 868], [102, 892]], "#8d8d99");
poly([[104, 890], [122, 866], [128, 894]], "#8d8d99");
arc(92, 918, 11, 5, 15, 165, "#4a4a55");
line(216, 938, 262, 912, 16, "#8d8d99");
letterZ(52, 828, 22, 8, "#33527a");

// ---------- downsample 2x and encode PNG ----------
const out = new Uint8Array(S * S * 3);
for (let y = 0; y < S; y++) {
  for (let x = 0; x < S; x++) {
    const o = (y * S + x) * 3;
    for (let ch = 0; ch < 3; ch++) {
      let sum = 0;
      for (let dy = 0; dy < SS; dy++)
        for (let dx = 0; dx < SS; dx++)
          sum += px[((y * SS + dy) * W + x * SS + dx) * 3 + ch];
      out[o + ch] = Math.round(sum / (SS * SS));
    }
  }
}
const raw = Buffer.alloc(S * (1 + S * 3));
for (let y = 0; y < S; y++) {
  raw[y * (1 + S * 3)] = 0; // filter: none
  Buffer.from(out.buffer, y * S * 3, S * 3).copy(raw, y * (1 + S * 3) + 1);
}
const crcTable = [];
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  crcTable[n] = c >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  let crc = 0xffffffff;
  for (const b of body) crc = crcTable[(crc ^ b) & 0xff] ^ (crc >>> 8);
  const crcBuf = Buffer.alloc(4); crcBuf.writeUInt32BE((crc ^ 0xffffffff) >>> 0);
  return Buffer.concat([len, body, crcBuf]);
}
const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(S, 0); ihdr.writeUInt32BE(S, 4);
ihdr[8] = 8; ihdr[9] = 2; // 8-bit RGB
const png = Buffer.concat([
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  chunk("IHDR", ihdr),
  chunk("IDAT", zlib.deflateSync(raw, { level: 9 })),
  chunk("IEND", Buffer.alloc(0)),
]);

const outDir = process.env.OUTPUT_DIR || process.env.MAKEFUN_OUTPUT_DIR || "/output";
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(outDir + "/entry.png", png);
console.log("entry.png", png.length, "bytes");
