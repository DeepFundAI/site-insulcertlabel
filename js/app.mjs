// Main Workbench Controller for InsulCertLabel Local v1.0.1 (Zero Inline Styles, CSP connect-src 'none')
import { STATUTORY_TEXT } from './cfr460-constants.mjs';
import {
  generateAtticCardPdf, generateBagLabelPdf, generateContractorReceiptPdf, generateFactSheetPdf
} from './cmyk-pdf-writer.mjs';
import {
  downloadHtmlFile, downloadJsonFile, downloadPdfBytes, downloadSvgFile, mountSvgSafely, sanitizeFilename
} from './export-utils.mjs';
import { generateFactSheetHtml } from './html-factsheet.mjs';
import { buildAtticCardLayout, buildContractorReceiptLayout } from './layout-attic-receipt.mjs';
import { buildBagLabelLayout, buildFactSheetLayout } from './layout-bag-factsheet.mjs';
import { clonePreset, createBlankState, parseImportedInsulJson } from './presets.mjs';
import { renderLayoutSvg } from './svg-renderer.mjs';

const state = clonePreset('loose_fill_cellulose');
const $ = (id) => document.getElementById(id);

const TEXT_FIELDS = [
  'productForm', 'insulationTypeDesc', 'skuId', 'productName', 'manufacturerName', 'logoText',
  'manufacturerAddress', 'bagWidthIn', 'bagHeightIn', 'bagNetWeightLb', 'blowingMachine', 'machineSettings',
  'rValue', 'thicknessIn', 'packageSqFt', 'widthIn', 'lengthIn', 'rValueAt35In', 'compressedWallDisclosure',
  'numSheets', 'numAirSpaces', 'airSpaceThicknessIn', 'rHeatFlowUp', 'rHeatFlowDown', 'rHeatFlowHoriz',
  'baseMaterialForm', 'singleDirectionQualifier', 'systemRValue', 'systemRConditions',
  'installerName', 'installerLicense', 'installerAddress', 'customerName', 'jobAddress',
  'permitNumber', 'climateZone', 'installDate'
];
const CHECK_FIELDS = ['includeInstructions', 'singleDirectionOnly', 'showSystemRValue'];

function setStatus(msg) { const el = $('export-status'); if (el) el.textContent = msg; }

function syncPanelsVisibility() {
  const f = state.productForm;
  $('panel-loose-fill')?.classList.toggle('hidden', f !== 'loose_fill');
  $('panel-standard-form')?.classList.toggle('hidden', !['batts_blankets', 'boardstock', 'air_duct', 'foamed_in_place', 'reflective_faced'].includes(f));
  $('foam-extra-tiers-wrap')?.classList.toggle('hidden', f !== 'foamed_in_place');
  $('panel-reflective')?.classList.toggle('hidden', !['reflective', 'reflective_faced'].includes(f));
  document.querySelectorAll('.mode-btn').forEach((btn) => {
    const active = btn.dataset.mode === state.mode;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-selected', active ? 'true' : 'false');
  });
}

function renderFoamTiersTable() {
  const tb = $('foam-tiers-tbody');
  if (!tb) return;
  tb.replaceChildren();
  (state.foamExtraTiers || []).forEach((tier, idx) => {
    const tr = document.createElement('tr');
    const mkFoamInput = (field, placeholder, ariaLabel) => {
      const inp = document.createElement('input');
      inp.type = 'text';
      inp.dataset.foamField = field;
      inp.placeholder = placeholder;
      inp.setAttribute('aria-label', ariaLabel);
      inp.value = tier[field] ?? '';
      inp.addEventListener('input', () => { state.foamExtraTiers[idx][field] = inp.value; renderAll(); });
      return inp;
    };
    const tdThk = document.createElement('td');
    tdThk.appendChild(mkFoamInput('thicknessIn', 'e.g. 5.5', `Foam Extra Tier ${idx + 1} Thickness (in)`));
    const tdR = document.createElement('td');
    tdR.appendChild(mkFoamInput('rValue', 'e.g. 38.5', `Foam Extra Tier ${idx + 1} Marked R-Value`));
    const tdDel = document.createElement('td');
    const del = document.createElement('button');
    del.type = 'button';
    del.className = 'btn btn-sm btn-del-foam-tier';
    del.textContent = 'x';
    del.setAttribute('aria-label', `Remove Foam Extra Tier ${idx + 1}`);
    del.addEventListener('click', () => { state.foamExtraTiers.splice(idx, 1); renderFoamTiersTable(); renderAll(); });
    tdDel.appendChild(del);
    tr.append(tdThk, tdR, tdDel);
    tb.appendChild(tr);
  });
}

function renderTiersTable() {
  const tb = $('coverage-tbody');
  if (!tb) return;
  tb.replaceChildren();
  const cols = ['rValue', 'minSettledIn', 'initialInstalledIn', 'maxCoverageSqFt', 'bagsPer1000SqFt', 'minWeightLbPerSqFt'];
  (state.looseFillTiers || []).forEach((tier, idx) => {
    const tr = document.createElement('tr');
    for (const col of cols) {
      const td = document.createElement('td');
      const inp = document.createElement('input');
      inp.type = 'text';
      inp.value = tier[col] ?? '';
      inp.addEventListener('input', () => { state.looseFillTiers[idx][col] = inp.value; renderAll(); });
      td.appendChild(inp);
      tr.appendChild(td);
    }
    const tdDel = document.createElement('td');
    const del = document.createElement('button');
    del.type = 'button'; del.className = 'btn btn-sm'; del.textContent = 'x';
    del.addEventListener('click', () => { state.looseFillTiers.splice(idx, 1); renderTiersTable(); renderAll(); });
    tdDel.appendChild(del);
    tr.appendChild(tdDel);
    tb.appendChild(tr);
  });
}

function renderZonesTable() {
  const tb = $('zones-tbody');
  if (!tb) return;
  tb.replaceChildren();
  (state.zones || []).forEach((z, idx) => {
    const tr = document.createElement('tr');
    const mkInput = (val, onChange, { field = '', placeholder = '', ariaLabel = '' } = {}) => {
      const inp = document.createElement('input');
      inp.type = 'text'; inp.value = val ?? '';
      if (field) inp.dataset.zoneField = field;
      if (placeholder) inp.placeholder = placeholder;
      if (ariaLabel) inp.setAttribute('aria-label', ariaLabel);
      inp.addEventListener('input', () => { onChange(inp.value); renderAll(); });
      return inp;
    };
    const tdLoc = document.createElement('td');
    tdLoc.appendChild(mkInput(z.location, (v) => { z.location = v; }, { field: 'location', placeholder: 'e.g. Main Attic', ariaLabel: `Zone ${idx + 1} Location` }));
    const tdForm = document.createElement('td');
    const sel = document.createElement('select');
    sel.dataset.zoneField = 'insulationForm';
    sel.setAttribute('aria-label', `Zone ${idx + 1} Insulation Form`);
    for (const optVal of ['loose_fill', 'batts_blankets', 'boardstock', 'reflective', 'reflective_faced', 'air_duct', 'foamed_in_place']) {
      const o = document.createElement('option'); o.value = optVal; o.textContent = optVal; sel.appendChild(o);
    }
    sel.value = z.insulationForm || 'loose_fill';
    sel.addEventListener('change', () => { z.insulationForm = sel.value; renderZonesTable(); renderAll(); });
    tdForm.appendChild(sel);

    const tdType = document.createElement('td');
    tdType.appendChild(mkInput(z.insulationType, (v) => { z.insulationType = v; }, { field: 'insulationType', placeholder: 'Type (e.g. Cellulose)', ariaLabel: `Zone ${idx + 1} Insulation Type` }));
    tdType.appendChild(mkInput(z.manufacturer, (v) => { z.manufacturer = v; }, { field: 'manufacturer', placeholder: 'Manufacturer', ariaLabel: `Zone ${idx + 1} Manufacturer` }));
    tdType.appendChild(mkInput(z.productName, (v) => { z.productName = v; }, { field: 'productName', placeholder: 'Product Name (optional)', ariaLabel: `Zone ${idx + 1} Product Name` }));
    const tdArea = document.createElement('td');
    tdArea.appendChild(mkInput(z.coverageAreaSqFt, (v) => { z.coverageAreaSqFt = v; }, { field: 'coverageAreaSqFt', placeholder: 'sq ft', ariaLabel: `Zone ${idx + 1} Coverage Area` }));
    const tdR = document.createElement('td');
    tdR.appendChild(mkInput(z.rValue, (v) => { z.rValue = v; }, { field: 'rValue', placeholder: 'R-Value', ariaLabel: `Zone ${idx + 1} Marked R-Value` }));
    const tdThk = document.createElement('td');
    if (z.insulationForm === 'loose_fill') {
      tdThk.appendChild(mkInput(z.initialInstalledIn, (v) => { z.initialInstalledIn = v; }, { field: 'initialInstalledIn', placeholder: 'Initial (in)', ariaLabel: `Zone ${idx + 1} Initial Thickness` }));
      tdThk.appendChild(mkInput(z.minSettledIn, (v) => { z.minSettledIn = v; }, { field: 'minSettledIn', placeholder: 'Settled (in)', ariaLabel: `Zone ${idx + 1} Settled Thickness` }));
    } else if (z.insulationForm === 'reflective') {
      tdThk.appendChild(mkInput(z.numAirSpaces, (v) => { z.numAirSpaces = v; }, { field: 'numAirSpaces', placeholder: 'Air spaces', ariaLabel: `Zone ${idx + 1} Air Spaces` }));
      tdThk.appendChild(mkInput(z.airSpaceThicknessIn, (v) => { z.airSpaceThicknessIn = v; }, { field: 'airSpaceThicknessIn', placeholder: 'Space (in)', ariaLabel: `Zone ${idx + 1} Air Space Thickness` }));
    } else {
      tdThk.appendChild(mkInput(z.installedThicknessIn, (v) => { z.installedThicknessIn = v; }, { field: 'installedThicknessIn', placeholder: 'Installed (in)', ariaLabel: `Zone ${idx + 1} Installed Thickness` }));
    }
    const tdBags = document.createElement('td');
    if (z.insulationForm === 'loose_fill') {
      tdBags.appendChild(mkInput(z.bagsUsed, (v) => { z.bagsUsed = v; }, { field: 'bagsUsed', placeholder: 'Bags used', ariaLabel: `Zone ${idx + 1} Bags Used` }));
      tdBags.appendChild(mkInput(z.maxCoveragePerBagSqFt, (v) => { z.maxCoveragePerBagSqFt = v; }, { field: 'maxCoveragePerBagSqFt', placeholder: 'Max sq ft/bag', ariaLabel: `Zone ${idx + 1} Max Coverage per Bag` }));
    } else if (z.insulationForm === 'reflective') {
      const hSel = document.createElement('select');
      hSel.dataset.zoneField = 'heatFlowDirection';
      hSel.setAttribute('aria-label', `Zone ${idx + 1} Heat Flow Direction`);
      const blankOpt = document.createElement('option');
      blankOpt.value = '';
      blankOpt.textContent = '-- Select --';
      hSel.appendChild(blankOpt);
      for (const d of ['Up', 'Down', 'Horizontal']) { const o = document.createElement('option'); o.value = d; o.textContent = d; hSel.appendChild(o); }
      hSel.value = z.heatFlowDirection ?? '';
      hSel.addEventListener('change', () => { z.heatFlowDirection = hSel.value; renderAll(); });
      tdBags.appendChild(hSel);
    } else {
      tdBags.textContent = 'N/A';
    }
    const tdDel = document.createElement('td');
    const del = document.createElement('button');
    del.type = 'button'; del.className = 'btn btn-sm'; del.textContent = 'x';
    del.addEventListener('click', () => { state.zones.splice(idx, 1); renderZonesTable(); renderAll(); });
    tdDel.appendChild(del);

    tr.append(tdLoc, tdForm, tdType, tdArea, tdR, tdThk, tdBags, tdDel);
    tb.appendChild(tr);
  });
}

function hydrateFormFromState() {
  for (const k of TEXT_FIELDS) { const el = $(`f-${k}`); if (el) el.value = state[k] ?? ''; }
  for (const k of CHECK_FIELDS) { const el = $(`f-${k}`); if (el) el.checked = Boolean(state[k]); }
  syncPanelsVisibility();
  renderTiersTable();
  renderFoamTiersTable();
  renderZonesTable();
}

let cached = {};
function renderAll() {
  syncPanelsVisibility();
  const bagLay = buildBagLabelLayout(state);
  const factLay = buildFactSheetLayout(state);
  const atticLay = buildAtticCardLayout(state);
  const receiptLay = buildContractorReceiptLayout(state);
  const activeLay = state.mode === 'fact_sheet' ? factLay : state.mode === 'attic_card' ? atticLay : bagLay;
  cached = { bagLay, factLay, atticLay, receiptLay, activeLay };

  const gate = $('kpi-gate');
  if (gate) { gate.textContent = activeLay.ok ? 'READY' : `BLOCKED (${activeLay.errors.length})`; gate.className = `kpi-val ${activeLay.ok ? 'ok' : 'err'}`; }
  const modeKpi = $('kpi-mode');
  if (modeKpi) modeKpi.textContent = state.mode === 'fact_sheet' ? '§460.13 12pt Fact Sheet' : state.mode === 'attic_card' ? '§460.17 4x6 Attic Card' : '§460.12 Bag Label';
  const physKpi = $('kpi-physics');
  if (physKpi) {
    if (state.mode === 'attic_card') physKpi.textContent = `${state.zones.length} Zone(s) · Never Summed`;
    else if (state.productForm === 'loose_fill') physKpi.textContent = `${bagLay.metrics.sortedTiers.length} Tiers · Drift ${bagLay.metrics.maxConservationDriftPct.toFixed(2)}%`;
    else physKpi.textContent = `${state.productForm} · 16 CFR 460`;
  }

  const gBox = $('gate-box');
  if (gBox) {
    gBox.className = `gate-box ${activeLay.ok ? 'ok' : 'err'}`;
    gBox.textContent = activeLay.ok
      ? `COMPLIANT — 16 CFR Part 460 (${state.mode}) verified with zero errors. Native DeviceCMYK & 100% Tz ready.`
      : `BLOCKED (${activeLay.errors.length} issue${activeLay.errors.length > 1 ? 's' : ''}): ${activeLay.errors.map((e) => `[${e.code}] ${e.message}`).join(' | ')}`;
  }
  const wBox = $('warn-box');
  if (wBox) {
    wBox.classList.toggle('hidden', !activeLay.warnings.length);
    wBox.textContent = activeLay.warnings.map((w) => `[${w.code}] ${w.message}`).join(' | ');
  }

  mountSvgSafely($('preview-stage'), renderLayoutSvg(activeLay));
  const txtPre = $('preview-text');
  if (txtPre) {
    if (state.mode === 'fact_sheet' && factLay.ok) txtPre.textContent = generateFactSheetHtml(state);
    else if (state.mode === 'attic_card') txtPre.textContent = `${STATUTORY_TEXT.c460_17_noAddRule}\n\nZones (${state.zones.length}, strictly isolated):\n` + state.zones.map((z, i) => `  ${i + 1}. ${z.location}: ${z.coverageAreaSqFt} sq ft @ R-${z.rValue}`).join('\n');
    else txtPre.textContent = `${STATUTORY_TEXT.c460_12_c}\n\n${state.includeInstructions ? STATUTORY_TEXT.c460_12_d : STATUTORY_TEXT.c460_12_e}`;
  }

  if ($('btn-pdf-bag')) $('btn-pdf-bag').disabled = !bagLay.ok;
  if ($('btn-pdf-factsheet')) $('btn-pdf-factsheet').disabled = !factLay.ok;
  if ($('btn-html-factsheet')) $('btn-html-factsheet').disabled = !factLay.ok;
  if ($('btn-pdf-attic-4x6')) $('btn-pdf-attic-4x6').disabled = !atticLay.ok;
  if ($('btn-pdf-attic-2up')) $('btn-pdf-attic-2up').disabled = !atticLay.ok;
  if ($('btn-pdf-receipt')) $('btn-pdf-receipt').disabled = !receiptLay.ok;
  if ($('btn-svg-current')) $('btn-svg-current').disabled = !activeLay.ok;
}

function wireEvents() {
  for (const k of TEXT_FIELDS) {
    const el = $(`f-${k}`);
    if (el) el.addEventListener(el.tagName === 'SELECT' ? 'change' : 'input', () => { state[k] = el.value; renderAll(); });
  }
  for (const k of CHECK_FIELDS) {
    const el = $(`f-${k}`);
    if (el) el.addEventListener('change', () => { state[k] = el.checked; renderAll(); });
  }
  document.querySelectorAll('.mode-btn').forEach((btn) => btn.addEventListener('click', () => { state.mode = btn.dataset.mode; renderAll(); }));
  document.querySelectorAll('[data-preset]').forEach((btn) => btn.addEventListener('click', () => {
    Object.assign(state, createBlankState(), clonePreset(btn.dataset.preset));
    hydrateFormFromState(); renderAll(); setStatus(`Loaded preset: ${btn.textContent}`);
  }));
  document.querySelectorAll('.tab-btn').forEach((btn) => btn.addEventListener('click', () => {
    document.querySelectorAll('.tab-btn').forEach((b) => b.classList.toggle('active', b === btn));
    $('tab-svg')?.classList.toggle('hidden', btn.dataset.tab !== 'svg');
    $('tab-text')?.classList.toggle('hidden', btn.dataset.tab !== 'text');
  }));

  $('btn-add-tier')?.addEventListener('click', () => {
    state.looseFillTiers.push({ rValue: '', minSettledIn: '', initialInstalledIn: '', maxCoverageSqFt: '', bagsPer1000SqFt: '', minWeightLbPerSqFt: '' });
    renderTiersTable(); renderAll();
  });
  $('btn-add-foam-tier')?.addEventListener('click', () => {
    if (!Array.isArray(state.foamExtraTiers)) state.foamExtraTiers = [];
    state.foamExtraTiers.push({ thicknessIn: '', rValue: '' });
    renderFoamTiersTable(); renderAll();
  });
  $('btn-add-zone')?.addEventListener('click', () => {
    state.zones.push({ location: 'Crawlspace', insulationForm: 'batts_blankets', insulationType: 'Fiberglass Batt', manufacturer: 'Heartland Fiber', productName: '', coverageAreaSqFt: '420', rValue: '19', installedThicknessIn: '6.25' });
    renderZonesTable(); renderAll();
  });

  const safeRun = (fn) => { try { fn(); } catch (e) { setStatus(`Export error: ${e.message}`); } };
  const slug = () => sanitizeFilename(state.skuId || state.productName || 'insulcertlabel');
  $('btn-pdf-bag')?.addEventListener('click', () => safeRun(() => { downloadPdfBytes(generateBagLabelPdf(cached.bagLay), `${slug()}-bag-label-cmyk.pdf`); setStatus('Exported 16 CFR §460.12 Bag Label CMYK PDF.'); }));
  $('btn-pdf-factsheet')?.addEventListener('click', () => safeRun(() => { downloadPdfBytes(generateFactSheetPdf(cached.factLay), `${slug()}-factsheet-12pt-cmyk.pdf`); setStatus('Exported 16 CFR §460.13 12pt Boxed Fact Sheet CMYK PDF.'); }));
  $('btn-html-factsheet')?.addEventListener('click', () => safeRun(() => { downloadHtmlFile(generateFactSheetHtml(state), `${slug()}-factsheet-460-14.html`); setStatus('Exported 16 CFR §460.14 standalone e-commerce HTML Fact Sheet.'); }));
  $('btn-pdf-attic-4x6')?.addEventListener('click', () => safeRun(() => { downloadPdfBytes(generateAtticCardPdf(cached.atticLay, { twoUpLetter: false }), `${slug()}-attic-card-4x6-cmyk.pdf`); setStatus('Exported 4x6 in. IECC Attic Card CMYK PDF.'); }));
  $('btn-pdf-attic-2up')?.addEventListener('click', () => safeRun(() => { downloadPdfBytes(generateAtticCardPdf(cached.atticLay, { twoUpLetter: true }), `${slug()}-attic-card-2up-letter-cmyk.pdf`); setStatus('Exported US Letter 2-Up 4x6 Attic Cards CMYK PDF.'); }));
  $('btn-pdf-receipt')?.addEventListener('click', () => safeRun(() => { downloadPdfBytes(generateContractorReceiptPdf(cached.receiptLay), `${slug()}-contractor-receipt-460-17-cmyk.pdf`); setStatus('Exported US Letter 16 CFR §460.17 Contractor Receipt CMYK PDF.'); }));
  $('btn-svg-current')?.addEventListener('click', () => safeRun(() => { downloadSvgFile(renderLayoutSvg(cached.activeLay), `${slug()}-${state.mode}.svg`); setStatus(`Exported ${state.mode} 1:1 Vector SVG.`); }));
  $('btn-export-json')?.addEventListener('click', () => safeRun(() => { downloadJsonFile({ format: 'insulcertlabel-local-v1', version: '1.0.1', state }, `${slug()}-state.json`); setStatus('Exported strict JSON state.'); }));
  $('input-import-json')?.addEventListener('change', async (ev) => {
    const file = ev.target.files?.[0]; ev.target.value = '';
    if (!file) return;
    try {
      const next = parseImportedInsulJson(await file.text());
      Object.assign(state, createBlankState(), next);
      hydrateFormFromState(); renderAll(); setStatus(`Imported state from ${file.name}.`);
    } catch (err) { setStatus(`IMPORT REJECTED (current state preserved): ${err.message}`); }
  });
}

hydrateFormFromState();
wireEvents();
renderAll();
