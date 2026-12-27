// Single-Source-of-Truth Vector Geometry for 4x6 IECC Attic Card & US Letter Contractor Receipt (16 CFR §460.17 / §460.16)
// HARD RULE: NEVER sums coverage areas or R-values across different parts of the house!
import { STATUTORY_TEXT } from './cfr460-constants.mjs';
import { validateInsulState } from './cfr460-rules.mjs';
import { measureTextPt, PT_PER_IN, wrapTextStrict } from './text-metrics.mjs';

function zoneDetailsText(z) {
  const form = z.insulationForm || 'loose_fill';
  if (form === 'loose_fill') {
    return `Init ${z.initialInstalledIn}" / Settled ${z.minSettledIn}" | ${z.bagsUsed} bags (max ${z.maxCoveragePerBagSqFt} sq ft/bag)`;
  }
  if (form === 'reflective') {
    return `${z.numAirSpaces} air space(s) @ ${z.airSpaceThicknessIn}" | Heat Flow: ${z.heatFlowDirection}`;
  }
  return `Installed Thickness: ${z.installedThicknessIn}"`;
}

function drawZoneTable(panel, errors, zones, x, y, w, { fsHdr, fsRow, hdrH, compact }) {
  const fracs = [0.18, 0.24, 0.14, 0.10, 0.34];
  const headers = ['House Area', 'Type & Manufacturer', 'Area (sq ft)', 'R-Val', 'Installed Specs (§460.17)'];
  const colW = fracs.map((f) => w * f);
  const colX = [];
  let acc = x;
  for (const cw of colW) { colX.push(acc); acc += cw; }

  let cy = y;
  panel.rects.push({ x, y: cy, w, h: hdrH, fill: 'headerBg', stroke: 'black', sw: 0.7 });
  for (let i = 0; i < headers.length; i += 1) {
    const cx = colX[i] + colW[i] / 2;
    panel.texts.push({ x: cx, y: cy + hdrH * 0.67, text: headers[i], fs: fsHdr, bold: true, color: 'white', align: 'center' });
    if (i > 0) panel.lines.push({ x1: colX[i], y1: cy, x2: colX[i], y2: cy + hdrH, sw: 0.45, color: 'white' });
  }
  cy += hdrH;

  const lead = fsRow * 1.28;
  for (let idx = 0; idx < zones.length; idx += 1) {
    const z = zones[idx];
    const locLines = wrapTextStrict(z.location || '', colW[0] - 6, fsRow, true, { allowCharBreak: true }).lines;
    const typeStr = compact ? `${z.insulationType} (${z.manufacturer})` : `${z.insulationType} — ${z.manufacturer}${z.productName ? ` / ${z.productName}` : ''}`;
    const typeLines = wrapTextStrict(typeStr, colW[1] - 6, fsRow, false, { allowCharBreak: true }).lines;
    const specLines = wrapTextStrict(zoneDetailsText(z), colW[4] - 6, fsRow, false, { allowCharBreak: true }).lines;

    const maxLines = Math.max(1, locLines.length, typeLines.length, specLines.length);
    const rowH = Math.max(compact ? 16 : 20, maxLines * lead + 7);

    panel.rects.push({ x, y: cy, w, h: rowH, fill: idx % 2 === 1 ? 'softBg' : 'white', stroke: 'rule', sw: 0.45 });
    for (let i = 1; i < colX.length; i += 1) {
      panel.lines.push({ x1: colX[i], y1: cy, x2: colX[i], y2: cy + rowH, sw: 0.4, color: 'rule' });
    }

    let ty = cy + 3 + fsRow * 0.92;
    for (const ln of locLines) { panel.texts.push({ x: colX[0] + 3, y: ty, text: ln, fs: fsRow, bold: true, color: 'black', align: 'left' }); ty += lead; }
    ty = cy + 3 + fsRow * 0.92;
    for (const ln of typeLines) { panel.texts.push({ x: colX[1] + 3, y: ty, text: ln, fs: fsRow, bold: false, color: 'black', align: 'left' }); ty += lead; }

    const areaStr = `${z.coverageAreaSqFt}`;
    const rStr = `R-${z.rValue}`;
    if (measureTextPt(areaStr, fsRow, true, 1.0) > colW[2] - 3) {
      errors.push({ code: 'TEXT_OVERFLOW', field: `zones[${idx}].coverageAreaSqFt`, message: `Area "${areaStr}" exceeds column width.` });
    }
    if (measureTextPt(rStr, fsRow + 0.3, true, 1.0) > colW[3] - 3) {
      errors.push({ code: 'TEXT_OVERFLOW', field: `zones[${idx}].rValue`, message: `R-value "${rStr}" exceeds column width.` });
    }
    panel.texts.push({ x: colX[2] + colW[2] / 2, y: cy + rowH * 0.5 + fsRow * 0.3, text: areaStr, fs: fsRow, bold: true, color: 'black', align: 'center' });
    panel.texts.push({ x: colX[3] + colW[3] / 2, y: cy + rowH * 0.5 + fsRow * 0.3, text: rStr, fs: fsRow + 0.3, bold: true, color: 'navy', align: 'center' });

    ty = cy + 3 + fsRow * 0.92;
    for (const ln of specLines) { panel.texts.push({ x: colX[4] + 3, y: ty, text: ln, fs: fsRow, bold: false, color: 'black', align: 'left' }); ty += lead; }

    cy += rowH;
  }
  panel.rects.push({ x, y, w, h: cy - y, stroke: 'black', sw: 0.8 });
  return cy;
}

// 1. 4x6 in. IECC Attic Insulation Certification Card (6.0" x 4.0" landscape = 432 x 288 pt)
export function buildAtticCardLayout(state) {
  const val = validateInsulState({ ...state, mode: 'attic_card' });
  const widthPt = 6.0 * PT_PER_IN;  // 432 pt
  const heightPt = 4.0 * PT_PER_IN; // 288 pt
  const pad = 12;
  const innerW = widthPt - pad * 2;
  const panel = { rects: [], lines: [], texts: [] };
  const errors = [...val.errors];

  panel.rects.push({ x: 0, y: 0, w: widthPt, h: heightPt, fill: 'white', stroke: 'black', sw: 1.0 });
  panel.rects.push({ x: 4, y: 4, w: widthPt - 8, h: heightPt - 8, stroke: 'navy', sw: 0.6 });

  // Top Header Bar
  const hdrTitle = 'IECC ATTIC INSULATION CERTIFICATE  |  16 CFR § 460.17';
  const badgeText = String(state.climateZone || '').trim() || 'POST NEAR ACCESS';
  const maxBadgeW = innerW - 14 - measureTextPt(hdrTitle, 9.2, true, 1.0) - 8;
  if (measureTextPt(badgeText, 7.2, true, 1.0) > maxBadgeW) {
    errors.push({ code: 'TEXT_OVERFLOW', field: 'climateZone', message: `IECC Climate Zone "${badgeText}" exceeds 4x6 header badge space.` });
  }
  panel.rects.push({ x: pad, y: 10, w: innerW, h: 24, fill: 'navy' });
  panel.texts.push({ x: pad + 7, y: 25.5, text: hdrTitle, fs: 9.2, bold: true, color: 'white', align: 'left' });
  panel.texts.push({ x: widthPt - pad - 7, y: 25.5, text: badgeText, fs: 7.2, bold: true, color: 'white', align: 'right' });

  let cy = 44;
  const meta1 = `Jobsite: ${state.jobAddress || 'N/A'}${state.permitNumber ? `  |  Permit: ${state.permitNumber}` : ''}`;
  const m1 = wrapTextStrict(meta1, innerW, 6.8, true, { allowCharBreak: true });
  for (const ln of m1.lines) { panel.texts.push({ x: pad, y: cy, text: ln, fs: 6.8, bold: true, color: 'black', align: 'left' }); cy += 9.0; }

  const meta2 = `Installer: ${state.installerName || 'N/A'}${state.installerLicense ? ` (Lic: ${state.installerLicense})` : ''}  |  Date: ${state.installDate || 'YYYY-MM-DD'}`;
  const m2 = wrapTextStrict(meta2, innerW, 6.5, false, { allowCharBreak: true });
  for (const ln of m2.lines) { panel.texts.push({ x: pad, y: cy, text: ln, fs: 6.5, bold: false, color: 'slate', align: 'left' }); cy += 8.8; }
  cy += 2;

  if (val.ok) {
    cy = drawZoneTable(panel, errors, state.zones, pad, cy, innerW, { fsHdr: 6.5, fsRow: 6.3, hdrH: 15.5, compact: true });
  } else {
    cy += 20;
  }

  // Bottom notice + Signature block anchored at bottom of 4x6 card
  const sigTop = heightPt - 54;
  if (cy > sigTop - 6) {
    errors.push({ code: 'TEXT_OVERFLOW', field: 'zones', message: `Zones table exceeds 4x6 card height (${cy.toFixed(0)}pt > ${sigTop - 6}pt). Use US Letter Contractor Receipt for additional zones.` });
  }

  const noticeLines = wrapTextStrict(STATUTORY_TEXT.c460_17_noAddRule, innerW, 6.1, true).lines;
  let ny = sigTop;
  for (const ln of noticeLines) { panel.texts.push({ x: pad, y: ny, text: ln, fs: 6.1, bold: true, color: 'navy', align: 'left' }); ny += 7.8; }

  const lineY = heightPt - 24;
  panel.lines.push({ x1: pad, y1: lineY, x2: pad + 185, y2: lineY, sw: 0.6, color: 'black' });
  panel.texts.push({ x: pad, y: lineY + 8.5, text: 'Installer Signature (Required per 16 CFR § 460.17)', fs: 6.2, bold: false, color: 'slate', align: 'left' });
  panel.lines.push({ x1: pad + 200, y1: lineY, x2: widthPt - pad, y2: lineY, sw: 0.6, color: 'black' });
  const addrW = widthPt - pad - (pad + 200);
  const addrLines = wrapTextStrict(`Address: ${state.installerAddress || ''}`, addrW, 6.0, false, { allowCharBreak: true }).lines;
  if (addrLines.length > 2) {
    errors.push({ code: 'TEXT_OVERFLOW', field: 'installerAddress', message: 'Installer address exceeds 4x6 card signature footer space.' });
  }
  addrLines.slice(0, 2).forEach((ln, idx) => {
    panel.texts.push({ x: pad + 200, y: lineY + 8.2 + idx * 7.6, text: ln, fs: 6.0, bold: false, color: 'slate', align: 'left' });
  });

  return { ok: errors.length === 0, errors, warnings: val.warnings, state, panel, metrics: { ...val.metrics, widthPt, heightPt, widthIn: 6.0, heightIn: 4.0, mode: 'attic_card' } };
}

// 2. US Letter Contractor Compliance Receipt (8.5" x 11.0" = 612 x 792 pt, 16 CFR §460.17 & §460.16)
export function buildContractorReceiptLayout(state) {
  const val = validateInsulState({ ...state, mode: 'attic_card' });
  const widthPt = 8.5 * PT_PER_IN;
  const heightPt = 11.0 * PT_PER_IN;
  const m = 36;
  const innerW = widthPt - m * 2;
  const panel = { rects: [], lines: [], texts: [] };
  const errors = [...val.errors];

  panel.rects.push({ x: 0, y: 0, w: widthPt, h: heightPt, fill: 'white' });
  panel.rects.push({ x: m, y: 32, w: innerW, h: 36, fill: 'navy' });
  panel.texts.push({ x: m + 12, y: 54, text: 'HOME INSULATION INSTALLATION RECEIPT & CERTIFICATION', fs: 12.0, bold: true, color: 'white', align: 'left' });
  panel.texts.push({ x: widthPt - m - 12, y: 54, text: '16 CFR § 460.17 / § 460.16', fs: 8.5, bold: true, color: 'white', align: 'right' });

  let cy = 88;
  const colHalf = innerW * 0.46;
  const drawKV = (x0, y0, label, valText) => {
    panel.texts.push({ x: x0, y: y0, text: label, fs: 7.4, bold: true, color: 'slate', align: 'left' });
    const lines = wrapTextStrict(valText || '—', colHalf, 8.2, false, { allowCharBreak: true }).lines;
    let ky = y0 + 11.0;
    for (const ln of lines) {
      panel.texts.push({ x: x0, y: ky, text: ln, fs: 8.2, bold: false, color: 'black', align: 'left' });
      ky += 10.5;
    }
    return ky;
  };
  const l1End = drawKV(m + 10, cy + 4, 'INSTALLER / CONTRACTOR', `${state.installerName || ''}${state.installerLicense ? ` (Lic: ${state.installerLicense})` : ''}`);
  const r1End = drawKV(m + innerW * 0.52, cy + 4, 'JOBSITE / PROPERTY ADDRESS', state.jobAddress || '');
  const row2Y = Math.max(l1End, r1End) + 6;
  const l2End = drawKV(m + 10, row2Y, 'INSTALLER ADDRESS', state.installerAddress || '');
  const r2End = drawKV(m + innerW * 0.52, row2Y, 'INSTALL DATE | PERMIT | CLIMATE ZONE', `${state.installDate || ''} | ${state.permitNumber || 'N/A'} | ${state.climateZone || 'N/A'}`);
  const boxH = Math.max(l2End, r2End) - (cy - 10) + 6;
  panel.rects.unshift({ x: m, y: cy - 10, w: innerW, h: boxH, fill: 'softBg', stroke: 'rule', sw: 0.6 });
  // Keep background rect behind text (ensure white page rect remains index 0)
  const bg = panel.rects.shift();
  panel.rects.splice(1, 0, bg);
  cy = (cy - 10) + boxH + 14;

  if (state.customerName) {
    const custLines = wrapTextStrict(`Customer / Builder: ${state.customerName}`, innerW, 8.5, true, { allowCharBreak: true }).lines;
    for (const ln of custLines) {
      panel.texts.push({ x: m, y: cy, text: ln, fs: 8.5, bold: true, color: 'black', align: 'left' });
      cy += 12.5;
    }
    cy += 4;
  }

  panel.texts.push({ x: m, y: cy, text: 'INSTALLED INSULATION BY HOUSE AREA (LISTED SEPARATELY — NEVER SUMMED)', fs: 9.0, bold: true, color: 'navy', align: 'left' });
  cy += 8;

  if (val.ok) {
    cy = drawZoneTable(panel, errors, state.zones, m, cy, innerW, { fsHdr: 8.0, fsRow: 7.8, hdrH: 20, compact: false });
  } else {
    cy += 24;
  }

  // Per-zone loose-fill bag conservation proof (never summing across zones!)
  if (val.ok && val.metrics.zoneChecks.length > 0) {
    cy += 14;
    panel.texts.push({ x: m, y: cy, text: 'LOOSE-FILL BAG CONSERVATION CHECK (PER INDIVIDUAL AREA)', fs: 8.5, bold: true, color: 'navy', align: 'left' });
    cy += 13;
    for (const zc of val.metrics.zoneChecks) {
      const line = `${zc.location}: Installed bag capacity ${zc.capacitySqFt} sq ft >= ${zc.areaSqFt} sq ft area (min ${zc.minBagsNeeded} bags) — PASS`;
      const wrapped = wrapTextStrict(line, innerW - 12, 8.0, false, { allowCharBreak: true }).lines;
      for (const ln of wrapped) {
        panel.texts.push({ x: m + 6, y: cy, text: ln, fs: 8.0, bold: false, color: 'black', align: 'left' });
        cy += 11.5;
      }
    }
  }

  // Statutory non-summation box
  cy += 14;
  const nLines = wrapTextStrict(STATUTORY_TEXT.c460_17_noAddRule, innerW - 18, 8.2, true).lines;
  const nH = 14 + nLines.length * 11.5 + 8;
  panel.rects.push({ x: m, y: cy, w: innerW, h: nH, fill: 'tintWarm', stroke: 'black', sw: 0.9 });
  let ny = cy + 16;
  for (const ln of nLines) { panel.texts.push({ x: m + 9, y: ny, text: ln, fs: 8.2, bold: true, color: 'black', align: 'left' }); ny += 11.5; }
  cy += nH + 28;

  // Signature block
  const sigY = Math.max(cy + 22, heightPt - 88);
  if (sigY > heightPt - 58) {
    errors.push({ code: 'TEXT_OVERFLOW', field: 'zones', message: 'Contractor receipt exceeds 1 US Letter page safe margin above footer disclaimer.' });
  }
  panel.lines.push({ x1: m, y1: sigY, x2: m + 230, y2: sigY, sw: 0.75, color: 'black' });
  panel.texts.push({ x: m, y: sigY + 12, text: 'Installer Authorized Signature (16 CFR § 460.17)', fs: 8.0, bold: false, color: 'slate', align: 'left' });
  panel.lines.push({ x1: m + 280, y1: sigY, x2: widthPt - m, y2: sigY, sw: 0.75, color: 'black' });
  panel.texts.push({ x: m + 280, y: sigY + 12, text: `Date Signed: ${state.installDate || 'YYYY-MM-DD'}`, fs: 8.0, bold: false, color: 'slate', align: 'left' });

  panel.texts.push({ x: m, y: heightPt - 28, text: 'Scope: 16 CFR Part 460 formatting & bag-count verification only. Does not replace ASTM lab testing or local IECC building official inspection.', fs: 6.5, bold: false, color: 'slate', align: 'left' });

  return { ok: errors.length === 0, errors, warnings: val.warnings, state, panel, metrics: { ...val.metrics, widthPt, heightPt, widthIn: 8.5, heightIn: 11.0, mode: 'contractor_receipt' } };
}
