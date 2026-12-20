export type CardRow = { label: string; value: string; tone?: "pos" | "neg" | "muted" };

export type CardSpec = {
  title: string;
  subtitle?: string;
  hero?: { label: string; value: string; tone?: "pos" | "neg" };
  rows: CardRow[];
  footer?: string[];
  qr?: string;
};

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

export async function renderCard(spec: CardSpec): Promise<Blob> {
  const W = 1080;
  const pad = 80;
  const rowH = 76;
  const qrSize = spec.qr ? 360 : 0;
  const H = pad + 120 + (spec.subtitle ? 50 : 0) + (spec.hero ? 200 : 0) + spec.rows.length * rowH + 40 + (spec.footer?.length ?? 0) * 50 + (qrSize ? qrSize + 60 : 0) + pad;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas unavailable");
  const font = getComputedStyle(document.body).fontFamily;
  const color = { fg: "#111111", muted: "#6b6a66", pos: "#1e8e57", neg: "#cc4b3b", line: "#ecebe8" };

  ctx.fillStyle = "#fafaf9";
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.roundRect(40, 40, W - 80, H - 80, 48);
  ctx.fill();

  let y = pad + 70;
  ctx.fillStyle = color.fg;
  ctx.font = `600 56px ${font}`;
  ctx.fillText(spec.title, pad, y);
  if (spec.subtitle) {
    y += 50;
    ctx.fillStyle = color.muted;
    ctx.font = `400 34px ${font}`;
    ctx.fillText(spec.subtitle, pad, y);
  }
  if (spec.hero) {
    y += 80;
    ctx.fillStyle = color.muted;
    ctx.font = `400 34px ${font}`;
    ctx.fillText(spec.hero.label, pad, y);
    y += 100;
    ctx.fillStyle = spec.hero.tone ? color[spec.hero.tone] : color.fg;
    ctx.font = `600 96px ${font}`;
    ctx.fillText(spec.hero.value, pad, y);
  }
  y += 40;
  for (const row of spec.rows) {
    ctx.strokeStyle = color.line;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(pad, y);
    ctx.lineTo(W - pad, y);
    ctx.stroke();
    y += rowH - 24;
    ctx.fillStyle = color.fg;
    ctx.font = `400 36px ${font}`;
    let label = row.label;
    while (ctx.measureText(label).width > W - pad * 2 - 300 && label.length > 4) label = `${label.slice(0, -2)}…`;
    ctx.fillText(label, pad, y);
    ctx.fillStyle = row.tone ? color[row.tone] : color.fg;
    ctx.font = `600 36px ${font}`;
    ctx.textAlign = "right";
    ctx.fillText(row.value, W - pad, y);
    ctx.textAlign = "left";
    y += 24;
  }
  y += 20;
  for (const line of spec.footer ?? []) {
    y += 50;
    ctx.fillStyle = color.muted;
    ctx.font = `400 32px ${font}`;
    ctx.fillText(line, pad, y);
  }
  if (spec.qr) {
    const img = await loadImage(spec.qr);
    y += 40;
    ctx.drawImage(img, (W - qrSize) / 2, y, qrSize, qrSize);
  }
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Render failed"))), "image/png"));
}
