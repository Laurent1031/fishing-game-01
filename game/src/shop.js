// Duskwater — the shop, the journal and the catch card. Panels are drawn
// on the canvas in the same glass-and-parchment language as the HUD, and
// each draw returns its clickable rows so main can route mouse input.

import { BAITS, CREELS, LINES, RODS, creelValue } from './state.js';
import { RARITY, SPECIES, SPECIES_BY_ID, drawFish } from './fish.js';
import { roundRectPath } from './cast.js';

const PANEL = { x: 290, y: 74, w: 700, h: 572 };

export function drawPanelShell(ctx, title, subtitle) {
  ctx.save();
  ctx.fillStyle = 'rgba(8,16,26,0.45)';
  ctx.fillRect(0, 0, 1280, 720);
  const g = ctx.createLinearGradient(0, PANEL.y, 0, PANEL.y + PANEL.h);
  g.addColorStop(0, 'rgba(24,38,54,0.94)');
  g.addColorStop(1, 'rgba(14,26,40,0.96)');
  ctx.fillStyle = g;
  roundRectPath(ctx, PANEL.x, PANEL.y, PANEL.w, PANEL.h, 22);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,214,150,0.35)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  roundRectPath(ctx, PANEL.x + 3, PANEL.y + 3, PANEL.w - 6, 64, 19);
  ctx.fill();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#f7ecd2';
  ctx.font = '700 34px Georgia, serif';
  ctx.fillText(title, PANEL.x + 34, PANEL.y + 48);
  ctx.font = 'italic 16px Georgia, serif';
  ctx.fillStyle = 'rgba(240,226,196,0.78)';
  ctx.fillText(subtitle, PANEL.x + 36, PANEL.y + 74);
  ctx.restore();
  return PANEL;
}

export function drawCoinPill(ctx, x, y, coins, label = '') {
  ctx.save();
  ctx.font = '700 19px Georgia, serif';
  const text = `${label}${coins}`;
  const w = ctx.measureText(text).width + 52;
  ctx.fillStyle = 'rgba(10,20,30,0.55)';
  roundRectPath(ctx, x - w, y - 19, w, 38, 19);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,214,150,0.4)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  // Coin.
  ctx.fillStyle = '#f2c14e';
  ctx.beginPath(); ctx.arc(x - w + 21, y, 11, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#d9a832';
  ctx.beginPath(); ctx.arc(x - w + 21, y, 7.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#8a6420';
  ctx.font = '900 11px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('c', x - w + 21, y + 4);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#f7ecd2';
  ctx.font = '700 19px Georgia, serif';
  ctx.fillText(text, x - w + 40, y + 7);
  ctx.restore();
  return w;
}

// What the shop sells right now, in display order.
export function shopRows(save) {
  const rows = [];
  const value = creelValue(save);
  rows.push({
    id: 'sell', icon: 'sell',
    label: `Sell the creel (${save.creelFish.length} fish)`,
    detail: save.creelFish.length
      ? 'The fishmonger pays the day\u2019s worth, no haggling.'
      : 'Your creel is empty. The lake is waiting.',
    price: -value, enabled: save.creelFish.length > 0,
  });
  const gear = [
    ['rod', RODS, save.rod, (n) => `Cast reach and a wider sweet band. Now: ${RODS[save.rod].name}.`],
    ['line', LINES, save.line, () => `Survive longer in the red. Now: ${LINES[save.line].name}.`],
    ['creel', CREELS, save.creel, () => `Carry more before selling. Now: ${CREELS[save.creel].name} (${CREELS[save.creel].capacity}).`],
  ];
  for (const [id, ladder, level, detail] of gear) {
    const next = ladder[level + 1];
    rows.push({
      id, icon: id,
      label: next ? next.name : `${ladder[level].name} — finest there is`,
      detail: detail(),
      price: next ? next.price : null,
      enabled: Boolean(next) && save.coins >= next.price,
      owned: !next,
    });
  }
  for (const bait of BAITS) {
    rows.push({
      id: `bait:${bait.id}`, icon: 'bait',
      label: `${bait.name} ×5  (you have ${save.baitStock[bait.id]})`,
      detail: bait.blurb,
      price: bait.price * 5,
      enabled: save.coins >= bait.price * 5,
    });
  }
  return rows;
}

export function drawShop(ctx, save, hoverId) {
  const p = drawPanelShell(ctx, 'The Tackle Shop', 'Sell the day\u2019s catch, mend your gear, stock the bait tin.  [Tab / Esc to close]');
  drawCoinPill(ctx, p.x + p.w - 30, p.y + 42, save.coins);
  const rows = shopRows(save);
  const regions = [];
  let y = p.y + 104;
  for (const row of rows) {
    const h = 58;
    const hovered = hoverId === row.id && row.enabled;
    ctx.save();
    ctx.fillStyle = hovered ? 'rgba(255,214,150,0.16)' : 'rgba(255,255,255,0.05)';
    roundRectPath(ctx, p.x + 26, y, p.w - 52, h, 13);
    ctx.fill();
    ctx.strokeStyle = hovered ? 'rgba(255,214,150,0.65)' : 'rgba(255,255,255,0.10)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    drawShopIcon(ctx, row.icon, p.x + 62, y + h / 2, row.enabled);
    ctx.textAlign = 'left';
    ctx.fillStyle = row.enabled ? '#f7ecd2' : 'rgba(240,226,196,0.45)';
    ctx.font = '700 20px Georgia, serif';
    ctx.fillText(row.label, p.x + 102, y + 26);
    ctx.font = 'italic 14.5px Georgia, serif';
    ctx.fillStyle = 'rgba(240,226,196,0.62)';
    ctx.fillText(row.detail, p.x + 102, y + 47);
    ctx.textAlign = 'right';
    if (row.owned) {
      ctx.fillStyle = '#7fd08c';
      ctx.font = '700 16px Georgia, serif';
      ctx.fillText('OWNED', p.x + p.w - 48, y + 36);
    } else if (row.price < 0) {
      ctx.fillStyle = '#ffd23e';
      ctx.font = '700 21px Georgia, serif';
      ctx.fillText(`+${-row.price}c`, p.x + p.w - 48, y + 37);
    } else if (row.price !== null) {
      ctx.fillStyle = row.enabled ? '#f2c14e' : 'rgba(242,193,78,0.45)';
      ctx.font = '700 21px Georgia, serif';
      ctx.fillText(`${row.price}c`, p.x + p.w - 48, y + 37);
    }
    ctx.restore();
    regions.push({ id: row.id, x: p.x + 26, y, w: p.w - 52, h, enabled: row.enabled });
    y += h + 9;
  }
  return regions;
}

function drawShopIcon(ctx, icon, x, y, enabled) {
  ctx.save();
  ctx.translate(x, y);
  ctx.globalAlpha = enabled ? 1 : 0.45;
  ctx.lineCap = 'round';
  if (icon === 'sell') {
    const sp = SPECIES_BY_ID.trout;
    ctx.save(); ctx.translate(0, 2); drawFish(ctx, sp, 52, { bend: 0.25 }); ctx.restore();
  } else if (icon === 'rod') {
    ctx.strokeStyle = '#d8b98a'; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.moveTo(-20, 16); ctx.quadraticCurveTo(2, -4, 22, -20); ctx.stroke();
    ctx.strokeStyle = 'rgba(235,242,248,0.8)'; ctx.lineWidth = 1.3;
    ctx.beginPath(); ctx.moveTo(22, -20); ctx.quadraticCurveTo(24, 2, 17, 14); ctx.stroke();
    ctx.fillStyle = '#e23b2e';
    ctx.beginPath(); ctx.arc(17, 16, 4, 0, Math.PI * 2); ctx.fill();
  } else if (icon === 'line') {
    ctx.strokeStyle = '#bcd6e8'; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.arc(0, 0, 15, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, 9, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(13, 8); ctx.quadraticCurveTo(24, 14, 20, 22); ctx.stroke();
  } else if (icon === 'creel') {
    ctx.fillStyle = '#a07c48';
    ctx.beginPath();
    ctx.moveTo(-19, -10); ctx.lineTo(19, -10); ctx.lineTo(14, 17); ctx.lineTo(-14, 17);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(60,40,18,0.6)'; ctx.lineWidth = 1.6;
    for (let i = 1; i < 4; i++) {
      ctx.beginPath(); ctx.moveTo(-19 + i * 1.4, -10 + i * 7); ctx.lineTo(19 - i * 1.4, -10 + i * 7); ctx.stroke();
    }
    ctx.strokeStyle = '#6e532e'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, -10, 12, Math.PI, Math.PI * 2); ctx.stroke();
  } else {
    // Bait tin.
    ctx.fillStyle = '#7d8b96';
    roundRectPath(ctx, -16, -8, 32, 24, 5); ctx.fill();
    ctx.fillStyle = '#5d6a74';
    roundRectPath(ctx, -18, -15, 36, 9, 4); ctx.fill();
    ctx.strokeStyle = '#e8a0a8'; ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-8, -15); ctx.quadraticCurveTo(-2, -24, 5, -16);
    ctx.stroke();
  }
  ctx.restore();
}

// The journal: what the day was worth, best catch, species discovered.
export function drawJournal(ctx, save) {
  const p = drawPanelShell(ctx, 'Fishing Journal', 'Every catch, counted.  [J / Esc to close]');
  drawCoinPill(ctx, p.x + p.w - 30, p.y + 42, save.coins);

  const todayValue = creelValue(save);
  const stats = [
    ['In the creel now', `${save.creelFish.length} fish · ${todayValue}c`],
    ['Caught all time', `${save.totalCaught} fish`],
    ['Earned all time', `${save.totalEarned}c`],
    ['Best catch', save.best
      ? `${SPECIES_BY_ID[save.best.speciesId].name} · ${save.best.kg.toFixed(2)} kg · ${save.best.cm} cm`
      : '— none yet —'],
  ];
  ctx.save();
  let y = p.y + 116;
  for (const [label, value] of stats) {
    ctx.textAlign = 'left';
    ctx.font = '700 16px Georgia, serif';
    ctx.fillStyle = 'rgba(240,226,196,0.66)';
    ctx.fillText(label.toUpperCase(), p.x + 36, y);
    ctx.textAlign = 'right';
    ctx.font = '700 20px Georgia, serif';
    ctx.fillStyle = '#f7ecd2';
    ctx.fillText(value, p.x + p.w - 36, y);
    ctx.strokeStyle = 'rgba(255,255,255,0.09)';
    ctx.beginPath(); ctx.moveTo(p.x + 36, y + 12); ctx.lineTo(p.x + p.w - 36, y + 12); ctx.stroke();
    y += 42;
  }

  // Recent catches, newest first, with a little portrait of each fish.
  ctx.textAlign = 'left';
  ctx.font = '700 16px Georgia, serif';
  ctx.fillStyle = 'rgba(240,226,196,0.66)';
  ctx.fillText('RECENT CATCHES', p.x + 36, y + 8);
  y += 22;
  const recent = [...save.journal].slice(-4).reverse();
  if (!recent.length) {
    ctx.font = 'italic 17px Georgia, serif';
    ctx.fillStyle = 'rgba(240,226,196,0.6)';
    ctx.fillText('No catches yet — hold to charge a cast, release in the gold band.', p.x + 36, y + 26);
    y += 44;
  }
  for (const entry of recent) {
    const sp = SPECIES_BY_ID[entry.speciesId];
    ctx.save();
    ctx.translate(p.x + 74, y + 19);
    drawFish(ctx, sp, 66, { bend: 0.2 });
    ctx.restore();
    ctx.font = '700 18px Georgia, serif';
    ctx.fillStyle = RARITY[sp.rarity].color;
    ctx.fillText(sp.name, p.x + 122, y + 17);
    ctx.font = '15px Georgia, serif';
    ctx.fillStyle = 'rgba(240,226,196,0.75)';
    ctx.fillText(`${entry.cm} cm · ${entry.kg.toFixed(2)} kg · ${entry.phase}`, p.x + 122, y + 37);
    ctx.textAlign = 'right';
    ctx.font = '700 18px Georgia, serif';
    ctx.fillStyle = '#f2c14e';
    ctx.fillText(`${entry.price}c`, p.x + p.w - 36, y + 27);
    ctx.textAlign = 'left';
    y += 42;
  }

  // Species collection: silhouettes until discovered.
  const discovered = new Set(save.journal.map((e) => e.speciesId));
  ctx.font = '700 16px Georgia, serif';
  ctx.fillStyle = 'rgba(240,226,196,0.66)';
  ctx.fillText(`SPECIES DISCOVERED  ${discovered.size} / ${SPECIES.length}`, p.x + 36, p.y + p.h - 88);
  const cellW = (p.w - 72) / 6;
  SPECIES.forEach((sp, i) => {
    const cx = p.x + 36 + cellW * (i % 6) + cellW / 2;
    const rowY = p.y + p.h - 62 + Math.floor(i / 6) * 36;
    ctx.save();
    ctx.translate(cx, rowY);
    if (discovered.has(sp.id)) drawFish(ctx, sp, 62, { bend: 0.15 });
    else drawFish(ctx, sp, 62, { bend: 0.15, silhouette: true, alpha: 0.55 });
    ctx.restore();
  });
  ctx.restore();
  return [];
}

// The card that celebrates a landed fish.
export function drawCatchCard(ctx, fish, species, { creelCount, capacity, time = 0, isBest = false }) {
  const w = 430, h = 300;
  const x = 640 - w / 2, y = 196;
  const rarity = RARITY[species.rarity];
  ctx.save();
  const pop = 1 + Math.sin(Math.min(1, time * 3) * Math.PI) * 0.03;
  ctx.translate(640, y + h / 2);
  ctx.scale(pop, pop);
  ctx.translate(-640, -(y + h / 2));

  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, 'rgba(28,44,62,0.95)');
  g.addColorStop(1, 'rgba(15,28,42,0.97)');
  ctx.fillStyle = g;
  roundRectPath(ctx, x, y, w, h, 24);
  ctx.fill();
  ctx.strokeStyle = rarity.color;
  ctx.lineWidth = 2.4;
  ctx.stroke();

  // Sunburst behind the fish.
  ctx.save();
  roundRectPath(ctx, x, y, w, h, 24);
  ctx.clip();
  ctx.translate(640, y + 118);
  for (let i = 0; i < 18; i++) {
    ctx.rotate((Math.PI * 2) / 18);
    ctx.fillStyle = i % 2 ? 'rgba(255,214,150,0.05)' : 'rgba(255,214,150,0.10)';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, 300, -0.09, 0.09);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  ctx.textAlign = 'center';
  ctx.font = '700 15px Georgia, serif';
  ctx.fillStyle = rarity.color;
  const stars = '★'.repeat(rarity.stars) + '☆'.repeat(5 - rarity.stars);
  ctx.fillText(`${rarity.label.toUpperCase()}  ${stars}`, 640, y + 36);
  if (isBest) {
    ctx.fillStyle = '#ffd23e';
    ctx.font = '900 16px Georgia, serif';
    ctx.fillText('★ NEW BEST CATCH ★', 640, y + 58);
  }

  // The fish itself, still flexing.
  ctx.save();
  ctx.translate(640, y + 124);
  ctx.rotate(Math.sin(time * 5) * 0.05);
  const drawLen = Math.min(320, 130 + fish.cm * 2.1);
  drawFish(ctx, species, drawLen, { bend: Math.sin(time * 6) * 0.55 });
  ctx.restore();

  ctx.fillStyle = '#f7ecd2';
  ctx.font = '700 33px Georgia, serif';
  ctx.fillText(species.name, 640, y + 216);
  ctx.font = '18px Georgia, serif';
  ctx.fillStyle = 'rgba(240,226,196,0.88)';
  ctx.fillText(`${fish.cm} cm   ·   ${fish.kg.toFixed(2)} kg   ·   worth ${fish.price}c`, 640, y + 246);
  ctx.font = 'italic 15.5px Georgia, serif';
  ctx.fillStyle = 'rgba(240,226,196,0.66)';
  ctx.fillText(`Creel ${creelCount} / ${capacity} — click or press Space to keep fishing`, 640, y + 274);
  ctx.restore();
}

// Small toast messages ("The line snapped!") that fade on their own.
export function drawToast(ctx, text, alpha, y = 574) {
  if (alpha <= 0) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = '700 26px Georgia, serif';
  const w = ctx.measureText(text).width + 56;
  ctx.fillStyle = 'rgba(10,20,30,0.62)';
  roundRectPath(ctx, 640 - w / 2, y - 30, w, 52, 26);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,214,150,0.45)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f7ecd2';
  ctx.fillText(text, 640, y + 5);
  ctx.restore();
}
