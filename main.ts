// He Brought His Own Freezer to the Coffee Line
// A snowman queues for hot coffee from inside his own wheeled chest freezer,
// so the long wait cannot melt him. Flat storybook shapes, drawn from scratch.
// Node standard library only: hand-written rasterizer + PNG encoder.
import { deflateSync } from "node:zlib";
import { mkdirSync, writeFileSync, chmodSync } from "node:fs";
import { join } from "node:path";

const W = 1024, SS = 2, S = W * SS; // supersample 2x, box-downsample for AA
const px = new Uint8Array(S * S * 3);

type RGB = [number, number, number];
const C = (h: string): RGB => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];

const INK = C("#21303e"), SNOW = C("#ffffff"), SNOW_SH = C("#cfe6f2"),
  ICE = C("#a8d8ea"), ICE_D = C("#5f9db8"), TEAL = C("#2e7d8c"), TEAL_D = C("#1f5a66"),
  RED = C("#d64541"), RED_D = C("#a9322e"), CARROT = C("#f08a24"), CARROT_D = C("#c96a12"),
  TWIG = C("#6b4226"), WOOD = C("#9a6238"), WOOD_D = C("#74471f"),
  CREAM = C("#fff3dd"), AMBER = C("#ffb84d"), GLOW = C("#ff9a3c"),
  SKIN1 = C("#f2c49b"), SKIN2 = C("#c98a5e"), MUSTARD = C("#e0a81c"),
  RUST = C("#c8552e"), PLUM = C("#6c4a7a"), HAIR = C("#3a2a20"),
  STEAM = C("#ffffff"), VAPOUR = C("#bfe6f5"), GOLD = C("#f7c948");

function blend(x: number, y: number, c: RGB, a: number) {
  if (x < 0 || y < 0 || x >= S || y >= S || a <= 0) return;
  const i = (y * S + x) * 3, b = 1 - a;
  px[i] = px[i] * b + c[0] * a; px[i + 1] = px[i + 1] * b + c[1] * a; px[i + 2] = px[i + 2] * b + c[2] * a;
}
// coordinates below are in 1024-space; scale at the primitive level
function bbox(x0: number, y0: number, x1: number, y1: number, fn: (x: number, y: number) => void) {
  const ax = Math.max(0, Math.floor(x0 * SS)), bx = Math.min(S - 1, Math.ceil(x1 * SS));
  const ay = Math.max(0, Math.floor(y0 * SS)), by = Math.min(S - 1, Math.ceil(y1 * SS));
  for (let y = ay; y <= by; y++) for (let x = ax; x <= bx; x++) fn(x / SS, y / SS);
}
function disc(cx: number, cy: number, r: number, c: RGB, a = 1) {
  bbox(cx - r, cy - r, cx + r, cy + r, (x, y) => {
    if ((x - cx) ** 2 + (y - cy) ** 2 <= r * r) blend(Math.round(x * SS), Math.round(y * SS), c, a);
  });
}
function ellipse(cx: number, cy: number, rx: number, ry: number, c: RGB, a = 1) {
  bbox(cx - rx, cy - ry, cx + rx, cy + ry, (x, y) => {
    if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1) blend(Math.round(x * SS), Math.round(y * SS), c, a);
  });
}
function ring(cx: number, cy: number, r: number, w: number, c: RGB, a = 1) {
  bbox(cx - r - w, cy - r - w, cx + r + w, cy + r + w, (x, y) => {
    const d = Math.hypot(x - cx, y - cy);
    if (Math.abs(d - r) <= w / 2) blend(Math.round(x * SS), Math.round(y * SS), c, a);
  });
}
function rect(x0: number, y0: number, x1: number, y1: number, c: RGB, a = 1) {
  bbox(x0, y0, x1, y1, (x, y) => { if (x >= x0 && x <= x1 && y >= y0 && y <= y1) blend(Math.round(x * SS), Math.round(y * SS), c, a); });
}
function rrect(x0: number, y0: number, x1: number, y1: number, r: number, c: RGB, a = 1) {
  bbox(x0, y0, x1, y1, (x, y) => {
    const qx = Math.max(x0 + r, Math.min(x1 - r, x)), qy = Math.max(y0 + r, Math.min(y1 - r, y));
    if ((x - qx) ** 2 + (y - qy) ** 2 <= r * r) blend(Math.round(x * SS), Math.round(y * SS), c, a);
  });
}
function poly(pts: [number, number][], c: RGB, a = 1) {
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
  bbox(Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys), (x, y) => {
    let inside = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const [xi, yi] = pts[i], [xj, yj] = pts[j];
      if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
    }
    if (inside) blend(Math.round(x * SS), Math.round(y * SS), c, a);
  });
}
function line(x0: number, y0: number, x1: number, y1: number, w: number, c: RGB, a = 1) {
  const dx = x1 - x0, dy = y1 - y0, len2 = dx * dx + dy * dy || 1;
  bbox(Math.min(x0, x1) - w, Math.min(y0, y1) - w, Math.max(x0, x1) + w, Math.max(y0, y1) + w, (x, y) => {
    const t = Math.max(0, Math.min(1, ((x - x0) * dx + (y - y0) * dy) / len2));
    if (Math.hypot(x - (x0 + t * dx), y - (y0 + t * dy)) <= w / 2) blend(Math.round(x * SS), Math.round(y * SS), c, a);
  });
}
function path(pts: [number, number][], w: number, c: RGB, a = 1) {
  for (let i = 0; i + 1 < pts.length; i++) line(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], w, c, a);
}
function arc(cx: number, cy: number, r: number, a0: number, a1: number, w: number, c: RGB, a = 1) {
  const pts: [number, number][] = [];
  for (let i = 0; i <= 40; i++) { const t = a0 + (a1 - a0) * i / 40; pts.push([cx + r * Math.cos(t), cy + r * Math.sin(t)]); }
  path(pts, w, c, a);
}
// a curling steam / vapour wisp: sine ribbon rising from (x,y)
function wisp(x: number, y: number, h: number, amp: number, w: number, c: RGB, a: number, phase = 0) {
  const pts: [number, number][] = [];
  for (let i = 0; i <= 36; i++) { const t = i / 36; pts.push([x + Math.sin(phase + t * Math.PI * 2.2) * amp * (0.4 + t), y - t * h]); }
  path(pts, w, c, a);
}
function sparkle(x: number, y: number, r: number, c: RGB, a = 0.9) {
  line(x - r, y, x + r, y, 4, c, a); line(x, y - r, x, y + r, 4, c, a);
  line(x - r * 0.7, y - r * 0.7, x + r * 0.7, y + r * 0.7, 3, c, a * 0.8);
  line(x - r * 0.7, y + r * 0.7, x + r * 0.7, y - r * 0.7, 3, c, a * 0.8);
}
function icicle(x: number, y: number, len: number, w: number) {
  poly([[x - w / 2, y], [x + w / 2, y], [x, y + len]], ICE, 0.95);
  line(x - w / 2, y, x, y + len, 3, ICE_D, 0.7);
}

// ---------- background: cold room, warm counter glow, floor ----------
for (let y = 0; y < S; y++) {
  const t = y / S, top = C("#2c4a63"), bot = C("#6f9db8");
  const c: RGB = [top[0] + (bot[0] - top[0]) * t, top[1] + (bot[1] - top[1]) * t, top[2] + (bot[2] - top[2]) * t];
  for (let x = 0; x < S; x++) { const i = (y * S + x) * 3; px[i] = c[0]; px[i + 1] = c[1]; px[i + 2] = c[2]; }
}
disc(905, 430, 310, GLOW, 0.20); disc(905, 430, 220, AMBER, 0.22); disc(905, 430, 140, C("#ffd9a0"), 0.30);
rect(0, 862, 1024, 1024, C("#4a6a80"));
rect(0, 862, 1024, 878, C("#5d8299"));
ellipse(210, 930, 230, 34, SNOW, 0.20); ellipse(700, 965, 300, 30, SNOW, 0.14); ellipse(930, 905, 170, 24, C("#ffb84d"), 0.18);
// falling snow dots (few, quiet)
for (const [x, y, r] of [[70, 110, 6], [180, 60, 5], [560, 90, 6], [660, 150, 5], [90, 300, 5], [600, 240, 4], [250, 140, 4]] as const)
  disc(x, y, r, SNOW, 0.55);
// hanging lamp over the counter
line(905, 0, 905, 120, 7, INK);
poly([[855, 178], [955, 178], [928, 118], [882, 118]], TEAL_D);
disc(905, 186, 17, C("#ffe6b0"));
disc(905, 210, 90, AMBER, 0.22);

// ---------- coffee counter (right) ----------
rrect(838, 560, 1024, 868, 10, WOOD);                       // counter body
rrect(838, 560, 870, 868, 10, WOOD_D, 0.55);
for (let i = 0; i < 4; i++) rect(880 + i * 38, 600, 886 + i * 38, 840, WOOD_D, 0.5);
rrect(822, 528, 1024, 566, 12, C("#6e4525"));               // counter top
rrect(822, 528, 1024, 542, 8, C("#8a5a30"));
// awning stripes above
for (let i = 0; i < 5; i++) poly([[838 + i * 40, 250], [878 + i * 40, 250], [888 + i * 40, 308], [828 + i * 40, 308]], i % 2 ? CREAM : RED);
path([[828, 308], [1028, 308]], 8, RED_D);
for (let i = 0; i < 5; i++) arc(848 + i * 40, 308, 20, 0, Math.PI, 10, i % 2 ? CREAM : RED);
// espresso machine behind counter
rrect(918, 392, 1012, 528, 14, C("#8d99a6"));
rrect(918, 392, 1012, 430, 14, C("#6e7a88"));
disc(942, 452, 11, INK); disc(985, 452, 11, RED);
rrect(946, 470, 986, 492, 6, C("#5a6572"));
line(966, 492, 966, 512, 7, C("#3d2c1c"));                  // coffee stream
rrect(946, 508, 988, 530, 6, CREAM);                        // little cup under spout
// BIG steaming cup on the counter — the prize
poly([[852, 438], [932, 438], [922, 528], [862, 528]], CREAM);
poly([[852, 438], [932, 438], [929, 472], [855, 472]], RED);
arc(940, 482, 26, -Math.PI / 2, Math.PI / 2, 13, CREAM);
ellipse(892, 438, 40, 9, C("#5a3a22"));
wisp(874, 424, 72, 11, 11, STEAM, 0.95, 0.4);
wisp(906, 424, 86, 12, 11, STEAM, 0.9, 2.4);

// ---------- two humans ahead in the queue ----------
// person 2 (middle, mustard coat, bun, seen from behind-side)
function human(cx: number, coat: RGB, skin: RGB, hair: RGB, bun: boolean) {
  // legs + boots
  rrect(cx - 30, 742, cx - 4, 848, 10, C("#33424f")); rrect(cx + 6, 742, cx + 32, 848, 10, C("#2b3945"));
  rrect(cx - 38, 840, cx + 2, 868, 9, INK); rrect(cx + 2, 840, cx + 44, 868, 9, INK);
  // coat (trapezoid with rounded shoulders)
  poly([[cx - 52, 760], [cx + 54, 760], [cx + 40, 520], [cx - 40, 520]], coat);
  ellipse(cx, 528, 42, 30, coat);
  rect(cx - 52, 730, cx + 54, 760, coat);
  line(cx - 52, 748, cx + 54, 748, 7, INK, 0.18);
  // head
  disc(cx + 6, 452, 44, skin);
  arc(cx + 2, 448, 42, Math.PI * 1.02, Math.PI * 1.98, 22, hair); // hair cap
  if (bun) disc(cx - 34, 414, 20, hair);
  disc(cx + 30, 458, 5.5, INK);                              // eye looking toward counter
  arc(cx + 26, 472, 12, 0.15 * Math.PI, 0.75 * Math.PI, 5, C("#a05a3a"));
  disc(cx + 38, 474, 9, C("#f0a08a"), 0.65);                 // cheek
}
human(648, MUSTARD, SKIN2, HAIR, true);
// her scarf + arm reaching forward, empty-handed, impatient foot tap
rrect(606, 492, 692, 526, 16, PLUM);
path([[686, 580], [724, 640], [716, 700]], 30, MUSTARD);
disc(714, 706, 15, SKIN2);
human(788, RUST, SKIN1, C("#7a4a22"), false);
// his scarf, both hands around a steaming cup — he already got his
rrect(746, 492, 832, 526, 16, TEAL);
path([[818, 580], [846, 622]], 30, RUST);
poly([[830, 576], [892, 576], [884, 644], [838, 644]], CREAM);
poly([[830, 576], [892, 576], [890, 602], [832, 602]], TEAL);
ellipse(861, 576, 31, 7, C("#5a3a22"));
disc(838, 636, 15, SKIN1); disc(886, 636, 15, SKIN1);
wisp(850, 562, 58, 9, 8, STEAM, 0.95, 1.2);
wisp(874, 562, 68, 10, 8, STEAM, 0.9, 3.4);

// ---------- the snowman in his freezer (hero, centre-left) ----------
// open freezer lid leaning back behind him
poly([[128, 648], [96, 372], [238, 330], [286, 640]], C("#dceef5"));
poly([[146, 622], [122, 396], [228, 364], [262, 614]], ICE);
poly([[146, 622], [122, 396], [160, 384], [182, 618]], C("#ffffff"), 0.65);
path([[128, 648], [96, 372], [238, 330], [286, 640]], 9, ICE_D);
icicle(150, 392, 44, 20); icicle(196, 372, 56, 22); icicle(238, 356, 38, 18);
// cold vapour spilling out around him
wisp(168, 650, 170, 20, 16, VAPOUR, 0.75, 0.8);
wisp(560, 660, 140, 18, 15, VAPOUR, 0.65, 2.9);
wisp(360, 660, 90, 24, 16, VAPOUR, 0.35, 5.0);
// belly rising out of the freezer
ellipse(368, 585, 168, 150, SNOW);
ellipse(452, 620, 96, 112, SNOW_SH, 0.55);
ring(368, 585, 0, 0, SNOW); // no-op keep shape order obvious
arc(368, 585, 158, Math.PI * 0.55, Math.PI * 1.45, 7, SNOW_SH, 0.8);
// twig arms: left down clutching gold coins, right reaching out with empty cup
path([[238, 560], [180, 610]], 15, TWIG); // shoulder stub; forearm+coins drawn over the rim below
path([[492, 540], [548, 470], [588, 414]], 15, TWIG);
path([[588, 414], [606, 386]], 9, TWIG); path([[588, 414], [620, 414]], 9, TWIG);
// his empty cup, held up hopefully toward the counter, clear of the queue ahead
poly([[582, 318], [650, 318], [642, 388], [590, 388]], CREAM);
poly([[582, 318], [650, 318], [648, 344], [584, 344]], RED);
arc(656, 352, 18, -Math.PI / 2, Math.PI / 2, 9, CREAM);
ellipse(616, 318, 34, 7, SNOW_SH); // empty: pale inside, no coffee yet
// head
disc(368, 352, 142, SNOW);
arc(368, 352, 134, Math.PI * 0.5, Math.PI * 1.5, 7, SNOW_SH, 0.85);
ellipse(452, 410, 62, 78, SNOW_SH, 0.35);
// knit hat with pompom
arc(368, 322, 122, Math.PI * 1.04, Math.PI * 1.96, 66, TEAL);
for (let i = 0; i < 5; i++) { const a = Math.PI * (1.12 + i * 0.19); line(368 + 96 * Math.cos(a), 330 + 96 * Math.sin(a), 368 + 158 * Math.cos(a), 330 + 158 * Math.sin(a), 9, TEAL_D, 0.65); }
rrect(246, 252, 492, 296, 20, TEAL_D);
for (let i = 0; i < 7; i++) rect(268 + i * 32, 256, 276 + i * 32, 292, TEAL, 0.8);
disc(368, 172, 34, RED); disc(356, 160, 12, C("#f08a84"), 0.8);
// patient, hopeful face — eyes up toward the counter
disc(322, 368, 17, SNOW); disc(412, 362, 17, SNOW);
disc(331, 360, 10, INK); disc(421, 354, 10, INK);
disc(335, 356, 3.5, SNOW); disc(425, 350, 3.5, SNOW);
arc(322, 338, 22, Math.PI * 1.15, Math.PI * 1.75, 8, INK, 0.75); // raised brows
arc(412, 332, 22, Math.PI * 1.2, Math.PI * 1.8, 8, INK, 0.75);
// carrot nose pointing at the coffee
poly([[356, 392], [356, 428], [492, 404]], CARROT);
line(398, 398, 400, 420, 6, CARROT_D); line(436, 402, 437, 416, 6, CARROT_D);
disc(282, 436, 24, C("#f5a58e"), 0.75); disc(452, 430, 22, C("#f5a58e"), 0.7);
// small hopeful smile
arc(368, 432, 32, Math.PI * 0.12, Math.PI * 0.72, 9, INK);
// scarf wrapped round his neck, tail hanging
rrect(252, 482, 488, 536, 26, RED);
for (let i = 0; i < 6; i++) rect(282 + i * 38, 486, 292 + i * 38, 532, RED_D, 0.75);
poly([[438, 524], [492, 524], [484, 628], [446, 628]], RED);
for (let i = 0; i < 3; i++) rect(446, 548 + i * 26, 488, 556 + i * 26, RED_D, 0.75);
for (let i = 0; i < 4; i++) line(452 + i * 10, 622, 452 + i * 10, 646, 5, RED_D);
// coal buttons peeking above the freezer rim
disc(368, 560, 13, INK); disc(368, 606, 13, INK);
// frosty breath puff toward the warm counter
ellipse(528, 428, 30, 17, VAPOUR, 0.75); ellipse(566, 416, 22, 13, VAPOUR, 0.55); ellipse(596, 406, 15, 10, VAPOUR, 0.4);

// ---------- freezer chest in front of his waist ----------
rrect(128, 640, 608, 862, 26, C("#e8f4f8"));
rrect(128, 640, 608, 862, 26, TEAL, 0.10);
rrect(128, 788, 608, 862, 26, ICE, 0.55);                    // frosty lower band
rrect(112, 618, 624, 668, 22, TEAL);                        // rim
rrect(112, 618, 624, 640, 20, C("#3d99a8"));
// snow piled inside, around his base
ellipse(216, 636, 78, 24, SNOW); ellipse(368, 642, 112, 26, SNOW); ellipse(524, 636, 74, 22, SNOW);
ellipse(268, 618, 60, 22, SNOW); ellipse(472, 616, 56, 20, SNOW);
// icicles along the front rim
for (const [x, l, w] of [[170, 58, 24], [228, 40, 18], [300, 66, 26], [386, 44, 20], [462, 62, 24], [540, 42, 18], [588, 54, 22]] as const)
  icicle(x, 662, l, w);
// front panel detail: handle + frost sparkles (no text, no dials to misread)
rrect(318, 700, 420, 728, 13, TEAL_D);
sparkle(208, 742, 17, ICE_D, 0.85); sparkle(512, 756, 14, ICE_D, 0.8); sparkle(268, 812, 12, C("#ffffff"), 0.9); sparkle(470, 820, 11, C("#ffffff"), 0.85);
path([[128, 862], [608, 862]], 8, ICE_D, 0.6);
// left forearm draped over the rim, clutching his coffee money
path([[196, 604], [168, 668], [176, 724]], 14, TWIG);
path([[176, 724], [146, 706]], 8, TWIG); path([[176, 724], [150, 742]], 8, TWIG); path([[176, 724], [196, 752]], 8, TWIG);
disc(168, 736, 22, GOLD); ring(168, 736, 22, 5, CARROT_D);
disc(202, 756, 17, GOLD); ring(202, 756, 17, 5, CARROT_D);
// little wheels — he rolled his freezer into the line
for (const wx of [205, 535]) {
  disc(wx, 892, 36, INK); disc(wx, 892, 24, C("#5a6a76")); disc(wx, 892, 9, CREAM);
  line(wx - 20, 892, wx + 20, 892, 6, INK, 0.6); line(wx, 872, wx, 912, 6, INK, 0.6);
}
// wheel tracks + footprints trailing toward the counter (the queue path)
path([[120, 936], [330, 928], [560, 936], [800, 928]], 7, SNOW, 0.35);
for (const [x, y] of [[652, 896], [706, 884], [762, 896], [820, 884]] as const)
  ellipse(x, y, 17, 8, C("#33505f"), 0.55);

// ---------- downsample + PNG encode ----------
const out = new Uint8Array(W * W * 3);
for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
  for (let ch = 0; ch < 3; ch++) {
    let s = 0;
    for (let dy = 0; dy < SS; dy++) for (let dx = 0; dx < SS; dx++)
      s += px[((y * SS + dy) * S + x * SS + dx) * 3 + ch];
    out[(y * W + x) * 3 + ch] = Math.round(s / (SS * SS));
  }
}
const crcTable = new Int32Array(256);
for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; crcTable[n] = c; }
function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}
const raw = Buffer.alloc(W * (W * 3 + 1));
for (let y = 0; y < W; y++) { raw[y * (W * 3 + 1)] = 0; Buffer.from(out.buffer, y * W * 3, W * 3).copy(raw, y * (W * 3 + 1) + 1); }
const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(W, 4);
ihdr[8] = 8; ihdr[9] = 2; // 8-bit truecolour
const png = Buffer.concat([
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  chunk("IHDR", ihdr),
  chunk("IDAT", deflateSync(raw, { level: 9 })),
  chunk("IEND", Buffer.alloc(0)),
]);
const dir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
mkdirSync(dir, { recursive: true });
const file = join(dir, "entry.png");
writeFileSync(file, png, { mode: 0o644 });
chmodSync(file, 0o644);
console.log(`wrote ${file} ${png.length} bytes`);
