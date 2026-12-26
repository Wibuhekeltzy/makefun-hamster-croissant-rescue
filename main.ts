// 1 Hamster, 1 Croissant, 3 Sweat Drops
// A wordless rescue: one tiny hamster, leaning back with both paws on a
// rope harness, drags one enormous croissant across a kitchen counter,
// away from its plate, leaving 4 flour pawprints and 5 crumbs behind.
// No text anywhere in the picture. Drawn from scratch, stdlib only.
import { chmodSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { deflateSync } from "node:zlib";

const W = 1024, SS = 2, CW = W * SS;
type RGB = [number, number, number];
const rgb = (h: string): RGB => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];

class Canvas {
  px = new Uint8ClampedArray(CW * CW * 3);
  set(x: number, y: number, c: RGB, a = 1) {
    if (x < 0 || y < 0 || x >= CW || y >= CW) return;
    const i = (y * CW + x) * 3;
    this.px[i] = this.px[i] * (1 - a) + c[0] * a;
    this.px[i + 1] = this.px[i + 1] * (1 - a) + c[1] * a;
    this.px[i + 2] = this.px[i + 2] * (1 - a) + c[2] * a;
  }
  rect(x: number, y: number, w: number, h: number, c: RGB, a = 1) {
    for (let yy = Math.round(y * SS); yy < Math.round((y + h) * SS); yy++)
      for (let xx = Math.round(x * SS); xx < Math.round((x + w) * SS); xx++) this.set(xx, yy, c, a);
  }
  ellipse(cx: number, cy: number, rx: number, ry: number, c: RGB, a = 1, rot = 0) {
    const cos = Math.cos(rot), sin = Math.sin(rot), ext = Math.max(rx, ry) + 2;
    for (let yy = Math.floor((cy - ext) * SS); yy <= Math.ceil((cy + ext) * SS); yy++)
      for (let xx = Math.floor((cx - ext) * SS); xx <= Math.ceil((cx + ext) * SS); xx++) {
        const dx = xx / SS - cx, dy = yy / SS - cy;
        const u = (dx * cos + dy * sin) / rx, v = (-dx * sin + dy * cos) / ry;
        if (u * u + v * v <= 1) this.set(xx, yy, c, a);
      }
  }
  ring(cx: number, cy: number, rx: number, ry: number, t: number, c: RGB, a = 1, rot = 0) {
    const cos = Math.cos(rot), sin = Math.sin(rot), ext = Math.max(rx, ry) + t + 2;
    for (let yy = Math.floor((cy - ext) * SS); yy <= Math.ceil((cy + ext) * SS); yy++)
      for (let xx = Math.floor((cx - ext) * SS); xx <= Math.ceil((cx + ext) * SS); xx++) {
        const dx = xx / SS - cx, dy = yy / SS - cy;
        const u = (dx * cos + dy * sin) / rx, v = (-dx * sin + dy * cos) / ry;
        if (Math.abs(Math.sqrt(u * u + v * v) - 1) * Math.min(rx, ry) <= t / 2) this.set(xx, yy, c, a);
      }
  }
  poly(pts: [number, number][], c: RGB, a = 1) {
    const ys = pts.map(p => p[1]);
    for (let yy = Math.floor(Math.min(...ys) * SS); yy <= Math.ceil(Math.max(...ys) * SS); yy++) {
      const y = yy / SS, nodes: number[] = [];
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        const [xi, yi] = pts[i], [xj, yj] = pts[j];
        if (yi > y !== yj > y) nodes.push(((xj - xi) * (y - yi)) / (yj - yi) + xi);
      }
      nodes.sort((p, q) => p - q);
      for (let n = 0; n + 1 < nodes.length; n += 2)
        for (let xx = Math.round(nodes[n] * SS); xx <= Math.round(nodes[n + 1] * SS); xx++) this.set(xx, yy, c, a);
    }
  }
  line(x1: number, y1: number, x2: number, y2: number, w: number, c: RGB, a = 1) {
    const ext = w / 2 + 2, dx = x2 - x1, dy = y2 - y1, len2 = dx * dx + dy * dy || 1;
    for (let yy = Math.floor((Math.min(y1, y2) - ext) * SS); yy <= Math.ceil((Math.max(y1, y2) + ext) * SS); yy++)
      for (let xx = Math.floor((Math.min(x1, x2) - ext) * SS); xx <= Math.ceil((Math.max(x1, x2) + ext) * SS); xx++) {
        const px = xx / SS, py = yy / SS;
        let t = ((px - x1) * dx + (py - y1) * dy) / len2;
        t = Math.max(0, Math.min(1, t));
        const ex = px - (x1 + t * dx), ey = py - (y1 + t * dy);
        if (ex * ex + ey * ey <= (w / 2) ** 2) this.set(xx, yy, c, a);
      }
  }
  blob(pts: [number, number][], c: RGB, a = 1) {
    const out: [number, number][] = [], n = pts.length;
    for (let i = 0; i < n; i++) {
      const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
      for (let s = 0; s < 10; s++) {
        const t = s / 10, t2 = t * t, t3 = t2 * t;
        out.push([
          0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
          0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
        ]);
      }
    }
    this.poly(out, c, a);
  }
}

const cv = new Canvas();
const C = {
  wall: rgb("#f6e3c2"), wallLow: rgb("#eccd9d"), tile: rgb("#d9b77c"),
  counter: rgb("#9a6238"), counterTop: rgb("#b57a45"), counterDark: rgb("#7c4c26"),
  wood: rgb("#8a5a2b"), ink: rgb("#2e1c10"), cream: rgb("#fff4dc"),
  crust: rgb("#d98e35"), crustDark: rgb("#a8641d"), crustLight: rgb("#f2b95c"), crustPale: rgb("#f7d08a"),
  ham: rgb("#e08a3c"), hamDark: rgb("#b96a26"), hamCream: rgb("#fbe8c8"), pink: rgb("#f2a7a0"),
  teal: rgb("#1f6f6b"), red: rgb("#c33b2e"), leaf: rgb("#2e7d4f"), sun: rgb("#ffcf5c"),
  sky: rgb("#bfe3ea"), rope: rgb("#7a4a22"), shadow: rgb("#5c3418"), sweat: rgb("#6fb9cf"),
};

// --- cozy kitchen: tiled wall, round window, shelf of jars ---
for (let y = 0; y < 690; y += 4) {
  const t = y / 690;
  cv.rect(0, y, W, 4, [C.wall[0] + (C.wallLow[0] - C.wall[0]) * t, C.wall[1] + (C.wallLow[1] - C.wall[1]) * t, C.wall[2] + (C.wallLow[2] - C.wall[2]) * t]);
}
for (let x = 0; x <= W; x += 128) cv.line(x, 0, x, 690, 3, C.tile, 0.55);
for (let y = 0; y <= 690; y += 115) cv.line(0, y, W, y, 3, C.tile, 0.55);
cv.ellipse(180, 190, 118, 118, C.sky);
cv.ellipse(140, 150, 42, 42, C.sun);
cv.ellipse(230, 235, 58, 26, C.cream, 0.9);
cv.ellipse(120, 255, 44, 20, C.cream, 0.85);
cv.ring(180, 190, 118, 118, 16, C.wood);
cv.line(180, 72, 180, 308, 11, C.wood);
cv.line(62, 190, 298, 190, 11, C.wood);
// shelf with three jars and a plant (no labels, no words)
cv.rect(560, 252, 400, 18, C.wood);
cv.rect(560, 270, 400, 8, C.counterDark);
const jar = (x: number, w: number, h: number, fill: RGB) => {
  cv.rect(x, 252 - h, w, h, fill);
  cv.rect(x - 4, 252 - h - 16, w + 8, 16, C.red);
  cv.rect(x + 8, 252 - h + 12, 10, h - 30, C.cream, 0.5);
};
jar(600, 62, 96, rgb("#e9b44c"));
jar(690, 54, 76, rgb("#b8523f"));
jar(772, 66, 108, rgb("#7fae5a"));
cv.poly([[884, 252], [946, 252], [936, 196], [894, 196]], C.red);
for (let i = 0; i < 5; i++) {
  const a = -Math.PI / 2 + (i - 2) * 0.45;
  cv.line(915, 198, 915 + Math.cos(a) * 62, 198 + Math.sin(a) * 78, 11, C.leaf);
  cv.ellipse(915 + Math.cos(a) * 66, 198 + Math.sin(a) * 82, 13, 24, C.leaf, 1, a + Math.PI / 2);
}
// hanging ladle + whisk silhouettes
cv.line(420, 60, 420, 170, 9, C.ink, 0.75);
cv.ellipse(420, 205, 34, 42, rgb("#8d99a4"));
cv.ellipse(420, 198, 24, 30, rgb("#c7d2da"));
cv.line(500, 60, 500, 150, 9, C.ink, 0.75);
for (let i = -2; i <= 2; i++) cv.ring(500 + i * 9, 205, 20, 58, 5, rgb("#8d99a4"), 0.9, i * 0.16);

// --- the counter the rescue crosses ---
cv.rect(0, 690, W, 334, C.counter);
cv.rect(0, 690, W, 26, C.counterTop);
cv.rect(0, 716, W, 8, C.counterDark);
for (let i = 0; i < 6; i++) cv.line(0, 770 + i * 46, W, 762 + i * 46, 4, C.counterDark, 0.5);
for (let i = 0; i < 9; i++) cv.line(60 + i * 118, 724, 20 + i * 118, 1024, 4, C.counterDark, 0.35);
// checkered cloth under the escape route
for (let r = 0; r < 3; r++) for (let col = 0; col < 12; col++)
  if ((r + col) % 2 === 0) cv.poly([[120 + col * 64, 838 + r * 34], [184 + col * 64, 838 + r * 34], [176 + col * 64, 872 + r * 34], [112 + col * 64, 872 + r * 34]], C.red, 0.28);
// back-of-counter props: mug and jam jar, small against the croissant
cv.rect(66, 596, 76, 94, C.teal);
cv.ring(152, 640, 26, 30, 13, C.teal);
cv.ellipse(104, 600, 38, 10, rgb("#5a3820"));
cv.rect(880, 612, 64, 78, rgb("#a8324a"));
cv.rect(874, 596, 76, 18, C.red);
cv.rect(892, 628, 12, 44, C.cream, 0.45);

// --- the abandoned plate, far right: where the croissant was ---
cv.ellipse(918, 806, 96, 30, C.shadow, 0.35);
cv.ellipse(918, 796, 98, 32, C.cream);
cv.ellipse(918, 794, 72, 21, rgb("#e8dcc2"));
cv.ring(918, 796, 98, 32, 5, C.teal, 0.8);

// --- ONE enormous croissant, centre-right, crescent tips up ---
cv.ellipse(650, 806, 272, 34, C.shadow, 0.32);
const seg: [number, number, number, number, number][] = [
  // cx, cy, rx, ry, rot — a wide crescent: fat middle, tips curling down
  [424, 676, 56, 82, 0.72], [504, 626, 84, 114, 0.4], [602, 600, 104, 134, 0.13],
  [706, 604, 104, 132, -0.13], [802, 638, 84, 110, -0.42], [874, 690, 54, 78, -0.74],
];
for (const [x, y, rx, ry, rot] of seg) cv.ellipse(x, y + 16, rx, ry, C.crustDark, 1, rot);
seg.forEach(([x, y, rx, ry, rot], i) =>
  cv.ellipse(x, y, rx, ry, i % 2 ? rgb("#e09a3e") : C.crust, 1, rot));
for (const [x, y, rx, ry, rot] of seg)
  cv.ellipse(x - rx * 0.2, y - ry * 0.42, rx * 0.58, ry * 0.3, C.crustLight, 0.75, rot);
for (const [x, y, rx, ry, rot] of seg)
  cv.ellipse(x - rx * 0.28, y - ry * 0.55, rx * 0.3, ry * 0.14, C.crustPale, 0.85, rot);
// baked segment seams: one clean curved line between segments
for (const bx of [466, 556, 654, 756, 842]) {
  const top = 500 + Math.abs(bx - 654) * 0.42;
  let px = bx - 26, py = top;
  for (let s = 1; s <= 8; s++) {
    const t = s / 8, nx = bx - 26 + Math.sin(t * Math.PI) * 34, ny = top + t * 196;
    cv.line(px, py, nx, ny, 8, C.crustDark, 0.42);
    px = nx; py = ny;
  }
}
// butter pat melting on top, sliding toward the hamster
cv.poly([[616, 452], [692, 440], [704, 482], [628, 496]], rgb("#ffe08a"));
cv.poly([[628, 496], [704, 482], [698, 510], [636, 520]], rgb("#f7c95c"));
cv.ellipse(646, 534, 12, 22, rgb("#ffe08a"), 0.9);

// --- rope harness: a loop hugging the near tip, taut to the paws ---
for (let s = 0; s < 10; s++) {
  const a1 = Math.PI * (0.72 + s * 0.075), a2 = Math.PI * (0.72 + (s + 1) * 0.075);
  cv.line(452 + Math.cos(a1) * 62, 676 + Math.sin(a1) * 88, 452 + Math.cos(a2) * 62, 676 + Math.sin(a2) * 88, 13, C.rope);
}
cv.line(402, 646, 362, 718, 11, C.rope);
cv.line(402, 646, 362, 718, 4, rgb("#a8763e"));
cv.line(414, 722, 364, 750, 11, C.rope);
cv.line(414, 722, 364, 750, 4, rgb("#a8763e"));
cv.ellipse(404, 688, 15, 15, C.rope); // knot where the lines meet the loop

// --- ONE tiny hamster, left, leaning back and heaving ---
const hx = 238, hy = 742;
cv.ellipse(hx + 10, 852, 118, 26, C.shadow, 0.45);
// braced feet, toes dug in, one sliding back
cv.ellipse(hx - 62, 838, 46, 20, C.hamDark, 1, -0.25);
cv.ellipse(hx + 44, 844, 48, 20, C.hamDark, 1, 0.18);
for (let i = 0; i < 3; i++) {
  cv.line(hx - 96 + i * 16, 850, hx - 108 + i * 16, 864, 7, C.pink);
  cv.line(hx + 66 + i * 16, 856, hx + 78 + i * 16, 868, 7, C.pink);
}
// round body tilted away from the load
cv.ellipse(hx, hy, 96, 104, C.ham, 1, 0.42);
cv.ellipse(hx - 34, hy + 44, 48, 58, C.hamCream, 1, 0.42);
cv.ellipse(hx - 58, hy - 62, 44, 30, C.hamDark, 0.85, 0.5); // back patch
// stub tail
cv.ellipse(hx - 92, hy + 62, 24, 20, C.hamCream);
// ears, flattened with effort
cv.ellipse(hx - 34, hy - 104, 30, 34, C.hamDark, 1, -0.4);
cv.ellipse(hx - 34, hy - 104, 16, 20, C.pink, 1, -0.4);
cv.ellipse(hx + 44, hy - 96, 28, 32, C.ham, 1, 0.35);
cv.ellipse(hx + 44, hy - 96, 14, 18, C.pink, 1, 0.35);
// face: puffed cheeks, one determined eye, gritted teeth
cv.ellipse(hx + 56, hy - 36, 44, 40, C.hamCream);
cv.ellipse(hx + 84, hy - 20, 28, 27, C.hamCream);
cv.ellipse(hx + 104, hy - 46, 11, 9, C.pink); // nose
cv.line(hx + 28, hy - 78, hx + 64, hy - 66, 11, C.ink); // brow, angled down
cv.ellipse(hx + 48, hy - 54, 10, 12, C.ink); // eye, fixed on the prize
cv.ellipse(hx + 52, hy - 59, 4, 4, C.cream);
cv.poly([[hx + 76, hy + 4], [hx + 108, hy - 2], [hx + 106, hy + 24], [hx + 78, hy + 28]], C.cream);
cv.line(hx + 92, hy + 1, hx + 91, hy + 26, 5, C.ink, 0.7);
cv.ellipse(hx + 44, hy - 12, 16, 11, C.pink, 0.75); // blush of effort
// whiskers swept back
for (let i = 0; i < 3; i++) cv.line(hx + 98, hy - 38 + i * 9, hx + 148, hy - 56 + i * 16, 4, C.ink, 0.55);
// both arms stretched low to the rope, paws gripping clear of the face
cv.line(hx + 62, hy + 24, 360, 718, 21, C.ham);
cv.line(hx + 52, hy + 54, 362, 750, 21, C.hamDark);
cv.ellipse(362, 718, 18, 15, C.pink);
cv.ellipse(364, 750, 18, 15, C.pink);
for (let i = 0; i < 3; i++) {
  cv.line(352 + i * 10, 706, 348 + i * 10, 694, 6, C.pink);
  cv.line(354 + i * 10, 764, 350 + i * 10, 776, 6, C.pink);
}
// 3 sweat drops flying off
for (const [x, y, r] of [[172, 596, 15], [222, 558, 12], [140, 552, 11]] as const)
  cv.blob([[x, y - r * 1.7], [x + r, y + r * 0.5], [x, y + r * 1.2], [x - r, y + r * 0.5]], C.sweat, 0.95);
// strain lines behind the heels
for (let i = 0; i < 4; i++) cv.line(96 - i * 6, 792 + i * 22, 150 - i * 4, 786 + i * 22, 7, C.ink, 0.35);

// --- the trail: 4 flour pawprints, 5 crumbs ---
for (const [x, y] of [[356, 872], [428, 896], [512, 876], [596, 900]] as const) {
  cv.ellipse(x, y, 15, 11, C.cream, 0.85);
  for (let i = -1; i <= 1; i++) cv.ellipse(x + i * 15, y - 15, 6, 8, C.cream, 0.85);
}
for (const [x, y, r] of [[486, 846, 13], [560, 862, 10], [648, 850, 14], [736, 866, 10], [820, 848, 12]] as const) {
  cv.ellipse(x, y, r, r * 0.72, C.crustLight);
  cv.ellipse(x - r * 0.3, y - r * 0.3, r * 0.4, r * 0.3, C.crustPale);
}

// --- downsample + PNG encode (stdlib only) ---
const raw = Buffer.alloc(W * (W * 3 + 1));
for (let y = 0; y < W; y++) {
  raw[y * (W * 3 + 1)] = 0;
  for (let x = 0; x < W; x++) {
    const o = y * (W * 3 + 1) + 1 + x * 3;
    for (let ch = 0; ch < 3; ch++) {
      let sum = 0;
      for (let dy = 0; dy < SS; dy++) for (let dx = 0; dx < SS; dx++)
        sum += cv.px[((y * SS + dy) * CW + x * SS + dx) * 3 + ch];
      raw[o + ch] = Math.round(sum / (SS * SS));
    }
  }
}
const crcTable = new Int32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c;
});
const crc32 = (buf: Buffer) => {
  let c = -1;
  for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ -1) >>> 0;
};
const chunk = (type: string, data: Buffer) => {
  const head = Buffer.alloc(8);
  head.writeUInt32BE(data.length, 0);
  head.write(type, 4, "ascii");
  const tail = Buffer.alloc(4);
  tail.writeUInt32BE(crc32(Buffer.concat([head.subarray(4), data])), 0);
  return Buffer.concat([head, data, tail]);
};
const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(W, 4);
ihdr[8] = 8; ihdr[9] = 2;
const png = Buffer.concat([
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  chunk("IHDR", ihdr), chunk("IDAT", deflateSync(raw, { level: 9 })), chunk("IEND", Buffer.alloc(0)),
]);
const out = process.env.ENTRY_OUT ?? join(process.env.MAKEFUN_OUTPUT_DIR ?? "/output", "entry.png");
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, png);
chmodSync(out, 0o644);
console.log(`entry.png ${W}x${W} ${png.length} bytes: 1 hamster, 1 croissant, 3 sweat drops, 4 pawprints, 5 crumbs, 0 words`);
