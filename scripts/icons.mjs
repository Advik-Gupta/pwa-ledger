import sharp from "sharp";
import { mkdirSync } from "node:fs";
import { join } from "node:path";

const root = join(import.meta.dirname, "..", "public");
mkdirSync(join(root, "icons"), { recursive: true });
mkdirSync(join(root, "splash"), { recursive: true });

const mark = (stroke) => `
  <path d="M35 31 H66 M35 43 H66 M42 31 Q61 31 61 43 Q61 55 42 55 L63 74" fill="none" stroke="${stroke}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>`;

const icon = (size, padded) => {
  const inset = padded ? 10 : 0;
  const scale = (100 - inset * 2) / 100;
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 100 100">
  <rect width="100" height="100" fill="#4B4FC4"/>
  <g transform="translate(${inset} ${inset}) scale(${scale})">${mark("#FAFAF9")}</g>
</svg>`);
};

const icons = [
  ["icon-192.png", 192, false],
  ["icon-512.png", 512, false],
  ["icon-maskable-512.png", 512, true],
  ["apple-touch-icon.png", 180, false],
  ["favicon-32.png", 32, false],
];
for (const [name, size, padded] of icons) await sharp(icon(size, padded)).png().toFile(join(root, "icons", name));

const splashSizes = [
  [1320, 2868, 440, 956],
  [1290, 2796, 430, 932],
  [1206, 2622, 402, 874],
  [1284, 2778, 428, 926],
  [1179, 2556, 393, 852],
  [1170, 2532, 390, 844],
  [1125, 2436, 375, 812],
  [828, 1792, 414, 896],
  [750, 1334, 375, 667],
];

for (const [w, h] of splashSizes) {
  for (const [theme, bg] of [["light", "#FAFAF9"], ["dark", "#111111"]]) {
    const s = Math.round(w * 0.22);
    const svg = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">
  <rect width="${w}" height="${h}" fill="${bg}"/>
  <g transform="translate(${(w - s) / 2} ${(h - s) / 2})">
    <rect width="${s}" height="${s}" rx="${s * 0.23}" fill="#4B4FC4"/>
    <g transform="scale(${s / 100})">${mark("#FAFAF9")}</g>
  </g>
</svg>`);
    await sharp(svg).png({ compressionLevel: 9 }).toFile(join(root, "splash", `${theme}-${w}x${h}.png`));
  }
}

console.log(JSON.stringify(splashSizes));
