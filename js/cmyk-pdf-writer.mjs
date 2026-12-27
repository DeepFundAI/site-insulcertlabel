// Native DeviceCMYK Vector PDF Writers for InsulCertLabel Local v1.0.1
// STRICT: Zero pdf-lib, zero RGB operators, explicit 100 Tz in every BT...ET
import {
  assemblePdfDocument, drawCropMarksCmyk, drawLineCmyk, drawRectCmyk, drawTextCmyk
} from './pdf-primitives.mjs';
import { PT_PER_IN } from './text-metrics.mjs';

function assertExportable(layout) {
  if (!layout || !layout.ok) {
    const codes = (layout?.errors || []).map((e) => e.code).join(', ') || 'NON_COMPLIANT';
    throw new Error(`Export blocked by 16 CFR Part 460 compliance/layout gate: ${codes}`);
  }
}

function renderPanel(ops, panel, ox, oy, pageH) {
  for (const r of panel.rects) {
    drawRectCmyk(ops, ox + r.x, oy + r.y, r.w, r.h, { fill: r.fill, stroke: r.stroke, sw: r.sw, dash: r.dash }, pageH);
  }
  for (const l of panel.lines) {
    drawLineCmyk(ops, ox + l.x1, oy + l.y1, ox + l.x2, oy + l.y2, l.sw, l.color, pageH, l.dash);
  }
  for (const t of panel.texts) {
    drawTextCmyk(ops, ox + t.x, oy + t.y, t.text, t.fs, t.bold, t.color, pageH, t.align);
  }
}

// 1. 1:1 Inch Bag Label PDF (with 0.35 in. crop margin)
export function generateBagLabelPdf(layout) {
  assertExportable(layout);
  const margin = 0.35 * PT_PER_IN;
  const w = layout.metrics.widthPt + margin * 2;
  const h = layout.metrics.heightPt + margin * 2;
  const ops = [];
  drawCropMarksCmyk(ops, margin, margin, layout.metrics.widthPt, layout.metrics.heightPt, h);
  renderPanel(ops, layout.panel, margin, margin, h);
  return assemblePdfDocument([{ w, h, ops }]);
}

// 2. 1-Page FTC Fact Sheet PDF (Exact US Letter 8.5 x 11 in., "Do not add anything else", >=12pt boxed §460.13(e))
export function generateFactSheetPdf(layout) {
  assertExportable(layout);
  const ops = [];
  renderPanel(ops, layout.panel, 0, 0, layout.metrics.heightPt);
  return assemblePdfDocument([{ w: layout.metrics.widthPt, h: layout.metrics.heightPt, ops }]);
}

// 3. 4x6 in. IECC Attic Card PDF (Single Card with crop marks OR US Letter 2-Up Cut Sheet)
export function generateAtticCardPdf(layout, { twoUpLetter = false } = {}) {
  assertExportable(layout);
  if (!twoUpLetter) {
    const margin = 0.30 * PT_PER_IN;
    const w = layout.metrics.widthPt + margin * 2;
    const h = layout.metrics.heightPt + margin * 2;
    const ops = [];
    drawCropMarksCmyk(ops, margin, margin, layout.metrics.widthPt, layout.metrics.heightPt, h);
    renderPanel(ops, layout.panel, margin, margin, h);
    return assemblePdfDocument([{ w, h, ops }]);
  }
  const pw = 8.5 * PT_PER_IN;
  const ph = 11.0 * PT_PER_IN;
  const ox = (pw - layout.metrics.widthPt) / 2;
  const topY1 = 72;
  const topY2 = topY1 + layout.metrics.heightPt + 64; // 64 pt gutter -> zero crop mark collisions
  const ops = [];
  drawTextCmyk(ops, 36, 36, 'InsulCertLabel Local v1.0.1 — 2-Up 4x6 in. IECC Attic Certification Cards (US Letter, Print at 100% Scale)', 8.5, true, 'navy', ph, 'left');
  drawCropMarksCmyk(ops, ox, topY1, layout.metrics.widthPt, layout.metrics.heightPt, ph);
  renderPanel(ops, layout.panel, ox, topY1, ph);
  drawLineCmyk(ops, 36, topY1 + layout.metrics.heightPt + 32, pw - 36, topY1 + layout.metrics.heightPt + 32, 0.45, 'rule', ph, '4 3');
  drawCropMarksCmyk(ops, ox, topY2, layout.metrics.widthPt, layout.metrics.heightPt, ph);
  renderPanel(ops, layout.panel, ox, topY2, ph);
  return assemblePdfDocument([{ w: pw, h: ph, ops }]);
}

// 4. US Letter Contractor Compliance Receipt PDF (§460.17 / §460.16)
export function generateContractorReceiptPdf(layout) {
  assertExportable(layout);
  const ops = [];
  renderPanel(ops, layout.panel, 0, 0, layout.metrics.heightPt);
  return assemblePdfDocument([{ w: layout.metrics.widthPt, h: layout.metrics.heightPt, ops }]);
}

// 5. Multi-Page Batch DeviceCMYK PDF (supports bag_labels & attic_cards 1-up or 2-up Letter)
export function generateBatchPdf(layouts, { twoUpLetter = false } = {}) {
  if (!Array.isArray(layouts) || layouts.length === 0) {
    throw new Error('Batch PDF requires at least one compliant row.');
  }
  for (const lay of layouts) assertExportable(lay);

  if (twoUpLetter && layouts[0].metrics.mode === 'attic_card') {
    const pw = 8.5 * PT_PER_IN;
    const ph = 11.0 * PT_PER_IN;
    const pages = [];
    for (let i = 0; i < layouts.length; i += 2) {
      const a = layouts[i], b = layouts[i + 1];
      const ox = (pw - a.metrics.widthPt) / 2;
      const topY1 = 72;
      const topY2 = topY1 + a.metrics.heightPt + 64;
      const ops = [];
      drawTextCmyk(ops, 36, 36, `InsulCertLabel Local v1.0.1 — Batch 2-Up 4x6 Attic Cards (Sheet ${Math.floor(i / 2) + 1})`, 8.5, true, 'navy', ph, 'left');
      drawCropMarksCmyk(ops, ox, topY1, a.metrics.widthPt, a.metrics.heightPt, ph);
      renderPanel(ops, a.panel, ox, topY1, ph);
      if (b) {
        drawLineCmyk(ops, 36, topY1 + a.metrics.heightPt + 32, pw - 36, topY1 + a.metrics.heightPt + 32, 0.45, 'rule', ph, '4 3');
        drawCropMarksCmyk(ops, ox, topY2, b.metrics.widthPt, b.metrics.heightPt, ph);
        renderPanel(ops, b.panel, ox, topY2, ph);
      }
      pages.push({ w: pw, h: ph, ops });
    }
    return assemblePdfDocument(pages);
  }

  const pages = layouts.map((lay) => {
    const margin = lay.metrics.mode === 'fact_sheet' || lay.metrics.mode === 'contractor_receipt' ? 0 : 0.30 * PT_PER_IN;
    const w = lay.metrics.widthPt + margin * 2;
    const h = lay.metrics.heightPt + margin * 2;
    const ops = [];
    if (margin > 0) drawCropMarksCmyk(ops, margin, margin, lay.metrics.widthPt, lay.metrics.heightPt, h);
    renderPanel(ops, lay.panel, margin, margin, h);
    return { w, h, ops };
  });
  return assemblePdfDocument(pages);
}
