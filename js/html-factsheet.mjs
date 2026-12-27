// Standalone Zero-Tracker Static HTML Fact Sheet Generator (16 CFR §460.13 & §460.14 E-Commerce Proximity)
// STRICT: Zero external links, zero scripts, strict "Do not add anything else" content, >= 12pt boxed §460.13(e)
import { STATUTORY_TEXT } from './cfr460-constants.mjs';
import { parseStrictPositive, validateInsulState } from './cfr460-rules.mjs';

export function escHtml(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function buildChartHtml(state, metrics) {
  const form = state.productForm;
  if (form === 'loose_fill') {
    const rows = (metrics.sortedTiers || []).map((t) =>
      `<tr><td><strong>R-${escHtml(t.rVal)}</strong></td><td>${escHtml(t.settled)}</td><td>${escHtml(t.initial)}</td><td>${escHtml(t.maxCov)}</td><td>${escHtml(t.bags1k)}</td><td>${escHtml(t.minWt)}</td></tr>`
    ).join('\n');
    return `<table><thead><tr><th>R-Value</th><th>Min Settled Thickness (in)</th><th>Initial Installed Thickness (in)</th><th>Max Net Coverage (sq ft/bag)</th><th>Min Bags / 1,000 sq ft</th><th>Min Weight (lb/sq ft)</th></tr></thead><tbody>${rows}</tbody></table>
<p class="meta"><strong>Minimum Net Weight per Package:</strong> ${escHtml(state.bagNetWeightLb)} lb<br><strong>Blowing Machine &amp; Settings:</strong> ${escHtml(state.blowingMachine)} — ${escHtml(state.machineSettings)}</p>`;
  }
  if (form === 'reflective') {
    const upOk = parseStrictPositive(state.rHeatFlowUp) !== null;
    const downOk = parseStrictPositive(state.rHeatFlowDown) !== null;
    const horizOk = parseStrictPositive(state.rHeatFlowHoriz) !== null;
    const dirCols = state.singleDirectionOnly
      ? (upOk ? '<th>Heat Flow Up</th>' : downOk ? '<th>Heat Flow Down</th>' : horizOk ? '<th>Horizontal</th>' : '<th>Heat Flow</th>')
      : '<th>Heat Flow Up</th><th>Heat Flow Down</th><th>Horizontal</th>';
    const dirVals = state.singleDirectionOnly
      ? (upOk
        ? `<td><strong>R-${escHtml(String(state.rHeatFlowUp).trim())}</strong></td>`
        : downOk
          ? `<td><strong>R-${escHtml(String(state.rHeatFlowDown).trim())}</strong></td>`
          : horizOk
            ? `<td><strong>R-${escHtml(String(state.rHeatFlowHoriz).trim())}</strong></td>`
            : '<td><strong>N/A</strong></td>')
      : `<td><strong>R-${escHtml(state.rHeatFlowUp)}</strong></td><td><strong>R-${escHtml(state.rHeatFlowDown)}</strong></td><td><strong>R-${escHtml(state.rHeatFlowHoriz)}</strong></td>`;
    const qual = state.singleDirectionOnly && state.singleDirectionQualifier
      ? `<p class="meta"><strong>Application Limitation:</strong> ${escHtml(state.singleDirectionQualifier)}</p>` : '';
    return `<table><thead><tr><th>Sheets</th><th>Air Spaces</th>${dirCols}</tr></thead><tbody><tr><td>${escHtml(state.numSheets)}</td><td>${escHtml(state.numAirSpaces)} @ ${escHtml(state.airSpaceThicknessIn)} in.</td>${dirVals}</tr></tbody></table>${qual}`;
  }
  if (form === 'foamed_in_place') {
    const rows = [{ thk: 3.5, html: `<tr><td><strong>3-1/2 in. (16 CFR §460.13(c)(1))</strong></td><td><strong>R-${escHtml(state.rValueAt35In)}</strong></td></tr>` }];
    for (const e of (state.foamExtraTiers || [])) {
      const thkN = Number(e?.thicknessIn);
      if (Number.isFinite(thkN) && thkN > 0 && e?.rValue) {
        rows.push({ thk: thkN, html: `<tr><td>${escHtml(e.thicknessIn)} in.</td><td><strong>R-${escHtml(e.rValue)}</strong></td></tr>` });
      }
    }
    rows.sort((a, b) => a.thk - b.thk);
    return `<table><thead><tr><th>Installed Thickness</th><th>Marked R-Value</th></tr></thead><tbody>${rows.map((r) => r.html).join('')}</tbody></table>`;
  }
  const sysNote = form === 'reflective_faced' && state.showSystemRValue
    ? `<p class="meta"><strong>System R-Value:</strong> R-${escHtml(state.systemRValue)} — ${escHtml(state.systemRConditions)}</p>` : '';
  return `<table><thead><tr><th>R-Value</th><th>Thickness (in)</th><th>Width (in)</th><th>Length (in)</th><th>Coverage per Package (sq ft)</th></tr></thead><tbody><tr><td><strong>R-${escHtml(state.rValue)}</strong></td><td>${escHtml(state.thicknessIn)}</td><td>${escHtml(state.widthIn)}</td><td>${escHtml(state.lengthIn)}</td><td>${escHtml(state.packageSqFt)}</td></tr></tbody></table>${sysNote}`;
}

export function generateFactSheetHtml(state) {
  const val = validateInsulState({ ...state, mode: 'fact_sheet' });
  if (!val.ok) {
    throw new Error(`Fact Sheet HTML blocked by 16 CFR §460.13 gate: ${val.errors.map((e) => e.code).join(', ')}`);
  }
  const heading = `This is ${String(state.insulationTypeDesc || '').trim()} insulation.`;
  const logoHtml = state.logoText ? `<div class="logo-box">${escHtml(state.logoText.toUpperCase())}</div>` : '';
  const airDuctHtml = state.productForm === 'air_duct' ? `<p class="addendum">${escHtml(STATUTORY_TEXT.c460_13_d_airDuct)}</p>` : '';
  const r19Html = state.productForm === 'batts_blankets' && Math.abs(Number(state.rValue) - 19) < 0.01 && state.compressedWallDisclosure
    ? `<p class="addendum">${escHtml(state.compressedWallDisclosure)}</p>` : '';
  const boxParas = STATUTORY_TEXT.c460_13_e_paragraphs.map((p) => `<p>${escHtml(p)}</p>`).join('\n    ');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none';">
  <title>FTC Fact Sheet — ${escHtml(state.productName)}</title>
  <style>
    body{font-family:Helvetica,Arial,sans-serif;color:#000;background:#fff;margin:0;padding:24px;line-height:1.4;}
    .sheet{max-width:760px;margin:0 auto;}
    .hdr{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:1.5px solid #000;padding-bottom:10px;margin-bottom:16px;gap:16px;}
    .mfr{font-size:12pt;font-weight:700;margin:0;}
    .addr{font-size:9.5pt;margin:4px 0 0;}
    .logo-box{border:1px solid #000;padding:6px 14px;font-weight:700;font-size:10pt;white-space:nowrap;}
    h1{font-size:14pt;margin:0 0 12px;}
    table{width:100%;border-collapse:collapse;margin:8px 0 12px;font-size:9.5pt;}
    th,td{border:1px solid #000;padding:6px 8px;text-align:center;}
    th{background:#0f294a;color:#fff;}
    .meta,.addendum{font-size:10pt;margin:8px 0;}
    .addendum{font-weight:700;}
    .ftc-box{border:2px solid #000;padding:14px 16px;margin-top:16px;font-size:12pt;line-height:1.38;}
    .ftc-box h2{font-size:12.5pt;text-align:center;margin:0 0 4px;text-transform:uppercase;}
    .ftc-box h3{font-size:12pt;text-align:center;margin:0 0 10px;}
    .ftc-box p{font-size:12pt;margin:0 0 9px;}
    .ftc-box p:last-child{margin-bottom:0;}
    @media print{body{padding:0;}.sheet{max-width:none;}}
  </style>
</head>
<body>
  <main class="sheet">
    <div class="hdr">
      <div><p class="mfr">${escHtml(state.manufacturerName)}</p><p class="addr">${escHtml(state.manufacturerAddress)}</p></div>
      ${logoHtml}
    </div>
    <h1>${escHtml(heading)}</h1>
    ${buildChartHtml(state, val.metrics)}
    ${airDuctHtml}
    ${r19Html}
    <section class="ftc-box" aria-label="Mandatory 16 CFR 460.13(e) Disclosure">
      <h2>${escHtml(STATUTORY_TEXT.c460_13_e_title)}</h2>
      <h3>${escHtml(STATUTORY_TEXT.c460_13_e_subtitle)}</h3>
      ${boxParas}
    </section>
  </main>
</body>
</html>`;
}
