/**
 * Dummy campus image + fee brochure for the admission bot.
 * Run: node scripts/generate-school-assets.mjs
 */
import { deflateSync } from "node:zlib";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "public", "school");
mkdirSync(root, { recursive: true });

function crc32(buf) {
  let c = ~0;
  for (const b of buf) {
    c ^= b;
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return ~c >>> 0;
}

function chunk(type, data) {
  const body = Buffer.concat([Buffer.from(type), data]);
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}

const FONT = {
  "0": ["01110", "10001", "10011", "10101", "11001", "10001", "01110"],
  "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
  "2": ["01110", "10001", "00001", "00010", "00100", "01000", "11111"],
  "7": ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
  "-": ["00000", "00000", "00000", "11111", "00000", "00000", "00000"],
  "8": ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
};

function drawGlyph(set, glyph, x, y, scale, color) {
  const rows = FONT[glyph];
  if (!rows) return;
  for (let gy = 0; gy < rows.length; gy++) {
    for (let gx = 0; gx < rows[gy].length; gx++) {
      if (rows[gy][gx] !== "1") continue;
      for (let sy = 0; sy < scale; sy++) {
        for (let sx = 0; sx < scale; sx++) {
          set(x + gx * scale + sx, y + gy * scale + sy, color[0], color[1], color[2]);
        }
      }
    }
  }
}

function drawText(set, text, x, y, scale, color) {
  let cursor = x;
  for (const ch of text) {
    drawGlyph(set, ch, cursor, y, scale, color);
    cursor += 6 * scale;
  }
}

const width = 800;
const height = 450;
const raw = Buffer.alloc((width * 3 + 1) * height);

function setPixel(x, y, r, g, b) {
  if (x < 0 || y < 0 || x >= width || y >= height) return;
  const i = y * (width * 3 + 1) + 1 + x * 3;
  raw[i] = r;
  raw[i + 1] = g;
  raw[i + 2] = b;
}

for (let y = 0; y < height; y++) {
  for (let x = 0; x < width; x++) {
    const sky = y < 250;
    if (sky) setPixel(x, y, 186 + Math.floor(y / 18), 214, 196);
    else setPixel(x, y, 214, 206, 176);
  }
}

function rect(x, y, w, h, color) {
  for (let yy = y; yy < y + h; yy++) {
    for (let xx = x; xx < x + w; xx++) setPixel(xx, yy, color[0], color[1], color[2]);
  }
}

function tri(x, y, w, h, color) {
  for (let row = 0; row < h; row++) {
    const half = Math.floor(((row + 1) / h) * (w / 2));
    for (let xx = x + w / 2 - half; xx < x + w / 2 + half; xx++) {
      setPixel(xx, y + row, color[0], color[1], color[2]);
    }
  }
}

rect(80, 300, 640, 28, [92, 122, 78]);
rect(210, 188, 380, 150, [244, 240, 230]);
tri(180, 70, 440, 130, [47, 93, 78]);
rect(250, 250, 36, 88, [120, 72, 48]);
rect(276, 292, 10, 10, [255, 214, 120]);
for (const wx of [300, 390, 480]) {
  rect(wx, 220, 48, 40, [164, 206, 214]);
  rect(wx + 22, 220, 4, 40, [244, 240, 230]);
  rect(wx, 238, 48, 4, [244, 240, 230]);
}
rect(0, 400, 800, 50, [36, 72, 58]);
drawText(setPixel, "2027-28", 250, 412, 4, [255, 248, 230]);

const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(width, 0);
ihdr.writeUInt32BE(height, 4);
ihdr[8] = 8;
ihdr[9] = 2;
const png = Buffer.concat([
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  chunk("IHDR", ihdr),
  chunk("IDAT", deflateSync(raw)),
  chunk("IEND", Buffer.alloc(0)),
]);
writeFileSync(join(root, "admissions-2027-28.png"), png);

function pdfEscape(text) {
  return text.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
}

const lines = [
  "Vidya Niketan School",
  "Vijay Nagar, Indore  |  CBSE  |  Nursery to Class 8",
  "Admissions 2027-28  —  dummy fee structure",
  "",
  "Nursery / KG          Rs 45,000 per year",
  "Class 1 to 5          Rs 55,000 per year",
  "Class 6 to 8          Rs 62,000 per year",
  "",
  "Admission form        Rs 1,000 (one time)",
  "Transport             Route-wise, shared at the campus visit",
  "",
  "This is a placeholder brochure for the WhatsApp admission bot.",
  "Replace it with the approved school brochure before going live.",
  "",
  "Documents to bring for a campus visit:",
  "1. Child birth certificate",
  "2. Aadhaar card (child and parents)",
  "3. Previous school TC, if any",
  "",
  "Vidya Niketan School, Vijay Nagar, Indore, Madhya Pradesh",
];

const commands = ["BT", "/F1 12 Tf", "50 800 Td", "16 TL"];
for (const line of lines) {
  const size = line === lines[0] ? 20 : line.startsWith("Admissions") ? 14 : 12;
  commands.push(`/F1 ${size} Tf`);
  commands.push(`(${pdfEscape(line)}) Tj`);
  commands.push("T*");
}
commands.push("ET");
const stream = commands.join("\n");
const objects = [
  "<< /Type /Catalog /Pages 2 0 R >>",
  "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
  "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
  `<< /Length ${Buffer.byteLength(stream)} >>\nstream\n${stream}\nendstream`,
  "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
];

let pdf = "%PDF-1.4\n";
const offsets = [0];
objects.forEach((body, i) => {
  offsets.push(Buffer.byteLength(pdf));
  pdf += `${i + 1} 0 obj\n${body}\nendobj\n`;
});
const xref = Buffer.byteLength(pdf);
pdf += `xref\n0 ${objects.length + 1}\n`;
pdf += "0000000000 65535 f \n";
for (let i = 1; i < offsets.length; i++) {
  pdf += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
}
pdf += `trailer << /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
writeFileSync(join(root, "Brochure_Fee_2027-28.pdf"), pdf);
console.log("wrote", root);
