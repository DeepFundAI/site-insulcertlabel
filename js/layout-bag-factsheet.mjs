// Single-Source-of-Truth Vector Geometry for 16 CFR §460.12 Bag Labels & §460.13 1-Page Fact Sheets
import { STATUTORY_TEXT } from './cfr460-constants.mjs';
import { parseStrictPositive, validateInsulState } from './cfr460-rules.mjs';
import { measureTextPt, PT_PER_IN, wrapTextStrict } from './text-metrics.mjs';

function checkCellWidth(errors, text, maxW, fs, bold, field) {
  if (measureTextPt(text, fs, bold, 1.0) > maxW) {
    errors.push({ code: 'TEXT_OVERFLOW', field, message: `Cell value "${text}" exceeds column width (${maxW.toFixed(1)}pt) at ${fs}pt.` });
  }
}

function pushWrapped(panel, errors, text, x, y, maxW, fs, bold, color, leading, align = 'left', field = 'layout', allowCharBreak = false) {
  const res = wrapTextStrict(text, maxW, fs, bold, { allowDelimiterBreak: true, allowCharBreak });
  if (!res.ok) {
    errors.push({ code: 'TEXT_OVERFLOW', field, message: `Token "${res.overflowToken}" exceeds column width at ${fs}pt.` });
    return y;
  }
  let cy = y;
  for (const line of res.lines) {
    panel.texts.push({ x, y: cy, text: line, fs, bold, color, align });
    cy += leading;
  }
  return cy;
}

function renderCoverageChart(panel, errors, state, metrics, x, y, w, isFactSheet) {
  const form = state.productForm;
  const fsHdr = isFactSheet ? 8.0 : (w < 300 ? 6.2 : 7.0);
  const fsRow = isFactSheet ? 8.5 : (w < 300 ? 6.5 : 7.4);
  const hdrH = isFactSheet ? 26 : 22;
  const rowH = isFactSheet ? 18 : 15.5;
  let cy = y;

  if (form === 'loose_fill') {
    const fracs = [0.13, 0.17, 0.17, 0.18, 0.17, 0.18];
    const headers = [
      ['R-Value', '(Marked)'], ['Min Settled', 'Thick. (in)'], ['Initial Inst.', 'Thick. (in)'],
      ['Max Cov.', '(sq ft/bag)'], ['Min Bags', '/ 1,000 sq ft'], ['Min Weight', '(lb/sq ft)']
    ];
    const colW = fracs.map((f) => w * f);
    const colX = [];
    let acc = x;
    for (const cw of colW) { colX.push(acc); acc += cw; }

    panel.rects.push({ x, y: cy, w, h: hdrH, fill: 'headerBg', stroke: 'black', sw: 0.7 });
    for (let i = 0; i < headers.length; i += 1) {
      const cx = colX[i] + colW[i] / 2;
      panel.texts.push({ x: cx, y: cy + hdrH * 0.40, text: headers[i][0], fs: fsHdr, bold: true, color: 'white', align: 'center' });
      panel.texts.push({ x: cx, y: cy + hdrH * 0.80, text: headers[i][1], fs: fsHdr, bold: true, color: 'white', align: 'center' });
      if (i > 0) panel.lines.push({ x1: colX[i], y1: cy, x2: colX[i], y2: cy + hdrH, sw: 0.45, color: 'white' });
    }
    cy += hdrH;

    const tiers = metrics.sortedTiers || [];
    for (let r = 0; r < tiers.length; r += 1) {
      const t = tiers[r];
      panel.rects.push({ x, y: cy, w, h: rowH, fill: r % 2 === 1 ? 'softBg' : 'white', stroke: 'rule', sw: 0.45 });
      const vals = [`R-${t.rVal}`, `${t.settled}`, `${t.initial}`, `${t.maxCov}`, `${t.bags1k}`, `${t.minWt}`];
      for (let i = 0; i < vals.length; i += 1) {
        const cx = colX[i] + colW[i] / 2;
        checkCellWidth(errors, vals[i], colW[i] - 3, fsRow, i === 0, `looseFillTiers[${r}]`);
        panel.texts.push({ x: cx, y: cy + rowH * 0.68, text: vals[i], fs: fsRow, bold: i === 0, color: 'black', align: 'center' });
        if (i > 0) panel.lines.push({ x1: colX[i], y1: cy, x2: colX[i], y2: cy + rowH, sw: 0.4, color: 'rule' });
      }
      cy += rowH;
    }
    panel.rects.push({ x, y, w, h: cy - y, stroke: 'black', sw: 0.8 });
    cy += isFactSheet ? 12 : 10;
    const metaFs = isFactSheet ? 8.5 : 7.0;
    cy = pushWrapped(panel, errors, `Minimum Net Weight per Package: ${state.bagNetWeightLb} lb`, x, cy, w, metaFs, true, 'black', metaFs * 1.32, 'left', 'bagNetWeightLb', true);
    cy = pushWrapped(panel, errors, `Blowing Machine: ${state.blowingMachine}  |  Settings: ${state.machineSettings}`, x, cy, w, metaFs, false, 'black', metaFs * 1.32, 'left', 'blowingMachine', true);
    return cy;
  }

  if (form === 'reflective') {
    const upOk = parseStrictPositive(state.rHeatFlowUp) !== null;
    const downOk = parseStrictPositive(state.rHeatFlowDown) !== null;
    const horizOk = parseStrictPositive(state.rHeatFlowHoriz) !== null;
    const singleDirCol = upOk
      ? ['Heat Flow Up', `R-${String(state.rHeatFlowUp).trim()}`]
      : downOk
        ? ['Heat Flow Down', `R-${String(state.rHeatFlowDown).trim()}`]
        : horizOk
          ? ['Heat Flow Horiz.', `R-${String(state.rHeatFlowHoriz).trim()}`]
          : ['Heat Flow', 'N/A'];
    const cols = state.singleDirectionOnly
      ? [['Sheets', state.numSheets], ['Air Spaces', `${state.numAirSpaces} @ ${state.airSpaceThicknessIn} in`], singleDirCol]
      : [['Sheets', state.numSheets], ['Air Spaces', `${state.numAirSpaces} @ ${state.airSpaceThicknessIn} in`],
        ['Heat Flow Up', `R-${state.rHeatFlowUp}`], ['Heat Flow Down', `R-${state.rHeatFlowDown}`], ['Horizontal', `R-${state.rHeatFlowHoriz}`]];
    const cw = w / cols.length;
    panel.rects.push({ x, y: cy, w, h: hdrH, fill: 'headerBg', stroke: 'black', sw: 0.7 });
    panel.rects.push({ x, y: cy + hdrH, w, h: rowH + 4, fill: 'white', stroke: 'black', sw: 0.7 });
    for (let i = 0; i < cols.length; i += 1) {
      const cx = x + i * cw + cw / 2;
      checkCellWidth(errors, String(cols[i][1]), cw - 4, fsRow + 0.5, i >= 2, 'reflective');
      panel.texts.push({ x: cx, y: cy + hdrH * 0.66, text: cols[i][0], fs: fsHdr, bold: true, color: 'white', align: 'center' });
      panel.texts.push({ x: cx, y: cy + hdrH + (rowH + 4) * 0.66, text: String(cols[i][1]), fs: fsRow + 0.5, bold: i >= 2, color: 'black', align: 'center' });
      if (i > 0) {
        panel.lines.push({ x1: x + i * cw, y1: cy, x2: x + i * cw, y2: cy + hdrH, sw: 0.45, color: 'white' });
        panel.lines.push({ x1: x + i * cw, y1: cy + hdrH, x2: x + i * cw, y2: cy + hdrH + rowH + 4, sw: 0.45, color: 'rule' });
      }
    }
    cy += hdrH + rowH + 14;
    if (state.singleDirectionOnly && state.singleDirectionQualifier) {
      const qFs = isFactSheet ? 8.5 : 7.0;
      cy = pushWrapped(panel, errors, `Application Limitation: ${state.singleDirectionQualifier}`, x, cy, w, qFs, true, 'black', qFs * 1.32, 'left', 'singleDirectionQualifier', true);
    }
    return cy;
  }

  if (form === 'foamed_in_place') {
    const rawRows = [{ thk: 3.5, label: '3-1/2 in. (Mandatory §460.13(c)(1))', val: `R-${state.rValueAt35In}`, isBase: true }];
    for (const ex of (state.foamExtraTiers || [])) {
      const thkN = Number(ex?.thicknessIn);
      if (Number.isFinite(thkN) && thkN > 0 && ex?.rValue) {
        rawRows.push({ thk: thkN, label: `${ex.thicknessIn} in.`, val: `R-${ex.rValue}`, isBase: false });
      }
    }
    rawRows.sort((a, b) => a.thk - b.thk);
    const rows = rawRows.map((r) => [r.label, r.val, r.isBase]);
    const cw1 = w * 0.65, cw2 = w * 0.35;
    panel.rects.push({ x, y: cy, w, h: hdrH, fill: 'headerBg', stroke: 'black', sw: 0.7 });
    panel.texts.push({ x: x + cw1 / 2, y: cy + hdrH * 0.66, text: 'Installed Thickness', fs: fsHdr, bold: true, color: 'white', align: 'center' });
    panel.texts.push({ x: x + cw1 + cw2 / 2, y: cy + hdrH * 0.66, text: 'Marked R-Value', fs: fsHdr, bold: true, color: 'white', align: 'center' });
    panel.lines.push({ x1: x + cw1, y1: cy, x2: x + cw1, y2: cy + hdrH, sw: 0.45, color: 'white' });
    cy += hdrH;
    for (let r = 0; r < rows.length; r += 1) {
      panel.rects.push({ x, y: cy, w, h: rowH + 2, fill: r % 2 === 1 ? 'softBg' : 'white', stroke: 'rule', sw: 0.45 });
      checkCellWidth(errors, rows[r][1], cw2 - 6, fsRow + 0.5, true, 'foamExtraTiers');
      panel.texts.push({ x: x + 8, y: cy + (rowH + 2) * 0.66, text: rows[r][0], fs: fsRow, bold: rows[r][2], color: 'black', align: 'left' });
      panel.texts.push({ x: x + cw1 + cw2 / 2, y: cy + (rowH + 2) * 0.66, text: rows[r][1], fs: fsRow + 0.5, bold: true, color: 'black', align: 'center' });
      panel.lines.push({ x1: x + cw1, y1: cy, x2: x + cw1, y2: cy + rowH + 2, sw: 0.45, color: 'rule' });
      cy += rowH + 2;
    }
    panel.rects.push({ x, y, w, h: cy - y, stroke: 'black', sw: 0.8 });
    return cy + 12;
  }

  // batts_blankets, boardstock, air_duct, reflective_faced
  const cols = [
    ['R-Value', `R-${state.rValue}`], ['Thickness', `${state.thicknessIn} in.`],
    ['Width', `${state.widthIn} in.`], ['Length', `${state.lengthIn} in.`], ['Coverage / Pkg', `${state.packageSqFt} sq ft`]
  ];
  const cw = w / cols.length;
  panel.rects.push({ x, y: cy, w, h: hdrH, fill: 'headerBg', stroke: 'black', sw: 0.7 });
  panel.rects.push({ x, y: cy + hdrH, w, h: rowH + 4, fill: 'white', stroke: 'black', sw: 0.7 });
  for (let i = 0; i < cols.length; i += 1) {
    const cx = x + i * cw + cw / 2;
    checkCellWidth(errors, cols[i][1], cw - 4, fsRow + 0.5, i === 0, 'dimensions');
    panel.texts.push({ x: cx, y: cy + hdrH * 0.66, text: cols[i][0], fs: fsHdr, bold: true, color: 'white', align: 'center' });
    panel.texts.push({ x: cx, y: cy + hdrH + (rowH + 4) * 0.66, text: cols[i][1], fs: fsRow + 0.5, bold: i === 0, color: 'black', align: 'center' });
    if (i > 0) {
      panel.lines.push({ x1: x + i * cw, y1: cy, x2: x + i * cw, y2: cy + hdrH, sw: 0.45, color: 'white' });
      panel.lines.push({ x1: x + i * cw, y1: cy + hdrH, x2: x + i * cw, y2: cy + hdrH + rowH + 4, sw: 0.45, color: 'rule' });
    }
  }
  cy += hdrH + rowH + 14;
  if (form === 'reflective_faced' && state.showSystemRValue) {
    const sFs = isFactSheet ? 8.5 : 7.0;
    cy = pushWrapped(panel, errors, `System R-Value: R-${state.systemRValue} — Conditions: ${state.systemRConditions}`, x, cy, w, sFs, true, 'black', sFs * 1.32, 'left', 'systemRConditions', true);
  }
  return cy;
}

export function buildBagLabelLayout(state) {
  const val = validateInsulState({ ...state, mode: 'bag_label' });
  const wIn = Math.min(8.5, Math.max(4.0, Number(state.bagWidthIn) || 6.0));
  const hIn = Math.min(11.0, Math.max(5.0, Number(state.bagHeightIn) || 8.0));
  const widthPt = wIn * PT_PER_IN;
  const heightPt = hIn * PT_PER_IN;
  const pad = 16;
  const innerW = widthPt - pad * 2;
  const panel = { rects: [], lines: [], texts: [] };
  const errors = [...val.errors];

  panel.rects.push({ x: 0, y: 0, w: widthPt, h: heightPt, fill: 'white', stroke: 'black', sw: 1.0 });
  panel.rects.push({ x: 5, y: 5, w: widthPt - 10, h: heightPt - 10, stroke: 'navy', sw: 0.6 });

  let cy = 22;
  const titleFs = innerW < 300 ? 10.5 : 12.5;
  cy = pushWrapped(panel, errors, state.productName || 'Home Insulation Package Label', pad, cy, innerW, titleFs, true, 'navy', titleFs * 1.25, 'left', 'productName', true);
  cy = pushWrapped(panel, errors, `Insulation Type: ${state.insulationTypeDesc || 'N/A'}  |  16 CFR § 460.12 Package Label`, pad, cy, innerW, 7.6, true, 'black', 10.5, 'left', 'insulationTypeDesc', true);
  cy = pushWrapped(panel, errors, `${state.manufacturerName || ''} — ${state.manufacturerAddress || ''}${state.skuId ? `  |  SKU: ${state.skuId}` : ''}`, pad, cy, innerW, 6.8, false, 'slate', 9.5, 'left', 'manufacturerName', true);
  panel.lines.push({ x1: pad, y1: cy - 2, x2: widthPt - pad, y2: cy - 2, sw: 0.75, color: 'navy' });
  cy += 8;

  if (val.ok) cy = renderCoverageChart(panel, errors, state, val.metrics, pad, cy, innerW, false);
  else cy += 12;

  if (state.productForm === 'air_duct') {
    cy += 4;
    cy = pushWrapped(panel, errors, STATUTORY_TEXT.c460_13_d_airDuct, pad, cy, innerW, 7.2, true, 'black', 9.8, 'left', 'airDuctNote');
  }
  if (state.productForm === 'batts_blankets' && state.compressedWallDisclosure) {
    cy += 4;
    cy = pushWrapped(panel, errors, state.compressedWallDisclosure, pad, cy, innerW, 7.0, false, 'black', 9.5, 'left', 'compressedWallDisclosure', true);
  }

  // Mandatory §460.12(c) + (d)/(e) Box
  cy += 6;
  const boxTop = cy;
  const stFs = innerW < 300 ? 6.8 : 7.6;
  const stLead = stFs * 1.35;
  const installStmt = state.includeInstructions ? STATUTORY_TEXT.c460_12_d : STATUTORY_TEXT.c460_12_e;
  const w1 = wrapTextStrict(STATUTORY_TEXT.c460_12_c, innerW - 14, stFs, true);
  const w2 = wrapTextStrict(installStmt, innerW - 14, stFs, false);
  const boxH = 12 + (w1.lines.length + w2.lines.length) * stLead + 10;
  panel.rects.push({ x: pad, y: boxTop, w: innerW, h: boxH, fill: 'tintWarm', stroke: 'black', sw: 0.9 });
  let ty = boxTop + 13;
  for (const ln of w1.lines) { panel.texts.push({ x: pad + 7, y: ty, text: ln, fs: stFs, bold: true, color: 'black', align: 'left' }); ty += stLead; }
  ty += 3;
  for (const ln of w2.lines) { panel.texts.push({ x: pad + 7, y: ty, text: ln, fs: stFs, bold: false, color: 'black', align: 'left' }); ty += stLead; }
  cy = boxTop + boxH + 8;

  if (cy > heightPt - 10) {
    errors.push({ code: 'TEXT_OVERFLOW', field: 'bagHeightIn', message: `Bag label content (${(cy / PT_PER_IN).toFixed(2)}") exceeds trim height (${hIn}"). Increase label height.` });
  }
  return { ok: errors.length === 0, errors, warnings: val.warnings, state, panel, metrics: { ...val.metrics, widthPt, heightPt, widthIn: wIn, heightIn: hIn, mode: 'bag_label' } };
}

export function buildFactSheetLayout(state) {
  // STRICT 16 CFR §460.13 "Do not add anything else" — US Letter 8.5 x 11 in (612 x 792 pt)
  const val = validateInsulState({ ...state, mode: 'fact_sheet' });
  const widthPt = 8.5 * PT_PER_IN;
  const heightPt = 11.0 * PT_PER_IN;
  const m = 36;
  const innerW = widthPt - m * 2;
  const panel = { rects: [], lines: [], texts: [] };
  const errors = [...val.errors];

  panel.rects.push({ x: 0, y: 0, w: widthPt, h: heightPt, fill: 'white' });
  let cy = 48;

  // (a) Manufacturer name, address, optional monochrome vector mark slot
  const logoStr = String(state.logoText || '').trim().toUpperCase();
  const logoSlotW = logoStr ? 116 : 0;
  if (logoStr) {
    if (measureTextPt(logoStr, 9.0, true, 1.0) > 98) {
      errors.push({ code: 'TEXT_OVERFLOW', field: 'logoText', message: `Manufacturer mark "${logoStr}" exceeds 106pt monochrome logo box width.` });
    }
    panel.rects.push({ x: widthPt - m - 106, y: 36, w: 106, h: 30, stroke: 'black', sw: 0.9 });
    panel.texts.push({ x: widthPt - m - 53, y: 55, text: logoStr, fs: 9.0, bold: true, color: 'black', align: 'center' });
  }
  cy = pushWrapped(panel, errors, state.manufacturerName || 'Manufacturer Name', m, cy, innerW - logoSlotW, 12.0, true, 'black', 15.0, 'left', 'manufacturerName', true);
  cy = pushWrapped(panel, errors, state.manufacturerAddress || 'Manufacturer Address', m, cy, innerW - logoSlotW, 9.0, false, 'black', 12.5, 'left', 'manufacturerAddress', true);
  cy = Math.max(cy, 74);
  panel.lines.push({ x1: m, y1: cy, x2: widthPt - m, y2: cy, sw: 1.0, color: 'black' });
  cy += 22;

  // (b) Exact statutory heading: "This is ________ insulation."
  const heading = `This is ${String(state.insulationTypeDesc || '').trim() || 'home'} insulation.`;
  cy = pushWrapped(panel, errors, heading, m, cy, innerW, 14.0, true, 'black', 18.0, 'left', 'insulationTypeDesc', true);
  cy += 6;

  // (c) Required §460.12(b) / §460.13(c)(1) chart
  if (val.ok) cy = renderCoverageChart(panel, errors, state, val.metrics, m, cy, innerW, true);
  else cy += 18;

  // (d) Air duct statement (only when air_duct)
  if (state.productForm === 'air_duct') {
    cy += 4;
    cy = pushWrapped(panel, errors, STATUTORY_TEXT.c460_13_d_airDuct, m, cy, innerW, 10.0, true, 'black', 13.5, 'left', 'airDuctNote');
  }
  // (f) R-19 batts compressed wall cavity disclosure (only when R-19 batt)
  if (state.productForm === 'batts_blankets' && Math.abs(Number(state.rValue) - 19) < 0.01 && state.compressedWallDisclosure) {
    cy += 4;
    cy = pushWrapped(panel, errors, state.compressedWallDisclosure, m, cy, innerW, 10.0, false, 'black', 13.5, 'left', 'compressedWallDisclosure', true);
  }

  // (e) MANDATORY BOXED STATEMENT — STRICT >= 12.0 pt, 100% Tz, VERBATIM
  cy += 12;
  const boxTop = cy;
  const boxPad = 14;
  const boxTextW = innerW - boxPad * 2;
  const bodyFs = 12.0;
  const bodyLead = 15.2;
  const wrappedParas = STATUTORY_TEXT.c460_13_e_paragraphs.map((p) => wrapTextStrict(p, boxTextW, bodyFs, false));
  const totalLines = wrappedParas.reduce((acc, w) => acc + w.lines.length, 0);
  const boxH = 18 + 18 + 18 + totalLines * bodyLead + (wrappedParas.length - 1) * 7 + 16;

  panel.rects.push({ x: m, y: boxTop, w: innerW, h: boxH, fill: 'white', stroke: 'black', sw: 1.5 });
  let by = boxTop + 22;
  panel.texts.push({ x: m + innerW / 2, y: by, text: STATUTORY_TEXT.c460_13_e_title, fs: 12.5, bold: true, color: 'black', align: 'center' });
  by += 18;
  panel.texts.push({ x: m + innerW / 2, y: by, text: STATUTORY_TEXT.c460_13_e_subtitle, fs: 12.0, bold: true, color: 'black', align: 'center' });
  by += 20;

  for (let pi = 0; pi < wrappedParas.length; pi += 1) {
    for (const ln of wrappedParas[pi].lines) {
      panel.texts.push({ x: m + boxPad, y: by, text: ln, fs: bodyFs, bold: false, color: 'black', align: 'left' });
      by += bodyLead;
    }
    if (pi < wrappedParas.length - 1) by += 7;
  }

  cy = boxTop + boxH;
  if (cy > heightPt - 28) {
    errors.push({ code: 'TEXT_OVERFLOW', field: 'factSheet', message: `Fact Sheet content (${cy.toFixed(0)}pt) exceeds 1-page US Letter limit (${heightPt - 28}pt).` });
  }
  return {
    ok: errors.length === 0, errors, warnings: val.warnings, state, panel,
    metrics: { ...val.metrics, widthPt, heightPt, widthIn: 8.5, heightIn: 11.0, mode: 'fact_sheet', box46013eTop: boxTop, box46013eBottom: boxTop + boxH }
  };
}
