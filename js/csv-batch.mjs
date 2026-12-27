// Strict Zero-Dependency RFC-4180 Batch CSV Parser & Validator (<= 100 Rows, Attic Cards & Bag Labels)
import { FIELD_LIMITS } from './cfr460-constants.mjs';
import { buildAtticCardLayout } from './layout-attic-receipt.mjs';
import { buildBagLabelLayout } from './layout-bag-factsheet.mjs';
import { createBlankState } from './presets.mjs';
import { findNonWinAnsiChars } from './winansi.mjs';

export const MAX_BATCH_ROWS = 100;

export const ATTIC_CSV_HEADERS = [
  'job_id', 'installer_name', 'installer_address', 'installer_license', 'customer_name',
  'job_address', 'permit_number', 'climate_zone', 'install_date', 'zone_location',
  'insulation_form', 'insulation_type', 'manufacturer', 'product_name',
  'coverage_area_sqft', 'r_value', 'initial_installed_in', 'min_settled_in',
  'bags_used', 'max_coverage_per_bag_sqft', 'installed_thickness_in'
];

export const ALLOWED_ATTIC_HEADERS = new Set([
  ...ATTIC_CSV_HEADERS,
  'num_air_spaces', 'air_space_thickness_in', 'heat_flow_direction'
]);

export const BAG_CSV_HEADERS = [
  'sku_id', 'product_form', 'product_name', 'insulation_type_desc', 'manufacturer_name',
  'manufacturer_address', 'include_instructions', 'bag_width_in', 'bag_height_in',
  'bag_net_weight_lb', 'blowing_machine', 'machine_settings', 'tiers_spec',
  'r_value', 'length_in', 'width_in', 'thickness_in', 'package_sqft',
  'num_sheets', 'num_air_spaces', 'air_space_thickness_in', 'r_up', 'r_down', 'r_horiz'
];

export const ALLOWED_BAG_HEADERS = new Set([
  ...BAG_CSV_HEADERS,
  'logo_text', 'compressed_wall_disclosure', 'single_direction_only', 'single_direction_qualifier',
  'base_material_form', 'show_system_r_value', 'system_r_value', 'system_r_conditions'
]);

export function parseRfc4180Strict(csvText) {
  const clean = String(csvText ?? '').replace(/^\uFEFF/, '');
  if (!clean.trim()) return { ok: false, error: 'CSV input is empty.', rows: [] };
  const rows = [];
  let row = [], field = '', inQuotes = false, i = 0;

  while (i < clean.length) {
    const ch = clean[i];
    if (inQuotes) {
      if (ch === '"') {
        if (clean[i + 1] === '"') { field += '"'; i += 2; continue; }
        inQuotes = false;
        const next = clean[i + 1];
        if (next !== undefined && next !== ',' && next !== '\r' && next !== '\n') {
          return { ok: false, error: `Invalid character "${next}" immediately after closing quote on row ${rows.length + 1}.`, rows: [] };
        }
        i += 1; continue;
      }
      field += ch; i += 1; continue;
    }
    if (ch === '"') {
      if (field.length > 0) return { ok: false, error: `Unexpected quote inside unquoted field on row ${rows.length + 1}.`, rows: [] };
      inQuotes = true; i += 1; continue;
    }
    if (ch === ',') { row.push(field); field = ''; i += 1; continue; }
    if (ch === '\r' || ch === '\n') {
      row.push(field); field = '';
      if (row.some((c) => c.trim() !== '')) rows.push(row);
      row = [];
      if (ch === '\r' && clean[i + 1] === '\n') i += 2;
      else i += 1;
      continue;
    }
    field += ch; i += 1;
  }
  if (inQuotes) return { ok: false, error: 'Unclosed double-quoted CSV field.', rows: [] };
  row.push(field);
  if (row.some((c) => c.trim() !== '')) rows.push(row);
  return { ok: true, error: '', rows };
}

function parseBoolStrict(v, fieldName) {
  const s = String(v ?? '').trim().toLowerCase();
  if (s === 'true') return { ok: true, val: true };
  if (s === 'false') return { ok: true, val: false };
  return { ok: false, error: { code: 'INVALID_BOOLEAN', field: fieldName, message: `${fieldName} must be strict "true" or "false" (got "${v}").` } };
}

function parseTiersSpec(spec) {
  const raw = String(spec ?? '').trim();
  if (!raw) return { ok: false, error: 'tiers_spec is required for loose_fill (format: R|settled|initial|maxCov|bags1000|minWt separated by ;).' };
  const parts = raw.split(';').map((s) => s.trim()).filter(Boolean);
  const tiers = [];
  for (let i = 0; i < parts.length; i += 1) {
    const cols = parts[i].split('|').map((c) => c.trim());
    if (cols.length !== 6) return { ok: false, error: `tiers_spec entry #${i + 1} must have exactly 6 pipe-separated values.` };
    tiers.push({ rValue: cols[0], minSettledIn: cols[1], initialInstalledIn: cols[2], maxCoverageSqFt: cols[3], bagsPer1000SqFt: cols[4], minWeightLbPerSqFt: cols[5] });
  }
  return { ok: true, tiers };
}

export function evaluateBatchCsv(csvText, batchMode = 'attic_cards') {
  if (batchMode !== 'attic_cards' && batchMode !== 'bag_labels') {
    return { ok: false, fatalError: `Unsupported batchMode "${batchMode}" (expected "attic_cards" or "bag_labels").`, batchMode, results: [] };
  }
  const parsed = parseRfc4180Strict(csvText);
  if (!parsed.ok) return { ok: false, fatalError: parsed.error, batchMode, results: [] };
  if (parsed.rows.length < 2) return { ok: false, fatalError: 'CSV must contain a header row and at least 1 data row.', batchMode, results: [] };

  const headers = parsed.rows[0].map((h) => h.trim().toLowerCase());
  const seenHdr = new Set();
  const allowedHdrs = batchMode === 'bag_labels' ? ALLOWED_BAG_HEADERS : ALLOWED_ATTIC_HEADERS;
  const unknownHdrs = [];
  for (const h of headers) {
    if (!h) return { ok: false, fatalError: 'CSV contains an empty column header.', batchMode, results: [] };
    if (seenHdr.has(h)) return { ok: false, fatalError: `Duplicate CSV header "${h}" is prohibited.`, batchMode, results: [] };
    seenHdr.add(h);
    if (!allowedHdrs.has(h)) unknownHdrs.push(h);
  }
  if (unknownHdrs.length > 0) {
    return {
      ok: false,
      fatalError: `Unknown or misspelled CSV column header(s): ${unknownHdrs.join(', ')}. Fix column names to match strict 16 CFR 460 template.`,
      batchMode,
      results: []
    };
  }

  const reqHeaders = batchMode === 'bag_labels'
    ? ['sku_id', 'product_form', 'product_name', 'insulation_type_desc', 'manufacturer_name', 'manufacturer_address', 'include_instructions']
    : ['job_id', 'installer_name', 'installer_address', 'job_address', 'install_date', 'zone_location', 'insulation_form', 'insulation_type', 'manufacturer', 'coverage_area_sqft', 'r_value'];
  const missing = reqHeaders.filter((h) => !seenHdr.has(h));
  if (missing.length > 0) return { ok: false, fatalError: `Missing required CSV header(s): ${missing.join(', ')}.`, batchMode, results: [] };

  const dataRows = parsed.rows.slice(1);
  if (dataRows.length > MAX_BATCH_ROWS) {
    return { ok: false, fatalError: `Batch exceeds maximum limit (${dataRows.length} > ${MAX_BATCH_ROWS} rows). Split CSV into chunks of <= 100 rows.`, batchMode, results: [] };
  }

  const results = [];
  for (let idx = 0; idx < dataRows.length; idx += 1) {
    const cells = dataRows[idx];
    const rowNum = idx + 2;
    if (cells.length !== headers.length) {
      results.push({ rowNum, id: cells[0] || `Row ${rowNum}`, ok: false, errors: [{ code: 'COLUMN_COUNT_MISMATCH', field: 'csv', message: `Row ${rowNum} has ${cells.length} columns; expected ${headers.length}.` }], warnings: [], layout: null });
      continue;
    }
    const rec = {};
    for (let c = 0; c < headers.length; c += 1) rec[headers[c]] = cells[c].trim();

    if (batchMode === 'attic_cards') {
      const extraErrors = [];
      if (!rec.job_id) {
        extraErrors.push({ code: 'MISSING_REQUIRED_FIELD', field: 'job_id', message: 'job_id is required.' });
      } else {
        if (rec.job_id.length > FIELD_LIMITS.skuId) extraErrors.push({ code: 'FIELD_TOO_LONG', field: 'job_id', message: `job_id exceeds ${FIELD_LIMITS.skuId} chars.` });
        const badJob = findNonWinAnsiChars(rec.job_id);
        if (badJob.length > 0) extraErrors.push({ code: 'NON_WINANSI_CHAR', field: 'job_id', message: `job_id contains non-WinAnsi characters (${badJob.join(' ')}).` });
      }
      if (!rec.insulation_form) {
        extraErrors.push({ code: 'MISSING_REQUIRED_FIELD', field: 'insulation_form', message: 'insulation_form is required.' });
      }
      const st = createBlankState();
      st.mode = 'attic_card';
      st.installerName = rec.installer_name || '';
      st.installerAddress = rec.installer_address || '';
      st.installerLicense = rec.installer_license || '';
      st.customerName = rec.customer_name || '';
      st.jobAddress = rec.job_address || '';
      st.permitNumber = rec.permit_number || '';
      st.climateZone = rec.climate_zone || '';
      st.installDate = rec.install_date || '';
      st.zones = [{
        location: rec.zone_location || '',
        insulationForm: rec.insulation_form || '',
        insulationType: rec.insulation_type || '',
        manufacturer: rec.manufacturer || '',
        productName: rec.product_name || '',
        coverageAreaSqFt: rec.coverage_area_sqft || '',
        rValue: rec.r_value || '',
        initialInstalledIn: rec.initial_installed_in || '',
        minSettledIn: rec.min_settled_in || '',
        bagsUsed: rec.bags_used || '',
        maxCoveragePerBagSqFt: rec.max_coverage_per_bag_sqft || '',
        installedThicknessIn: rec.installed_thickness_in || '',
        numAirSpaces: rec.num_air_spaces || '',
        airSpaceThicknessIn: rec.air_space_thickness_in || '',
        heatFlowDirection: rec.heat_flow_direction || ''
      }];
      const lay = buildAtticCardLayout(st);
      const allErr = [...extraErrors, ...lay.errors];
      const ok = allErr.length === 0;
      results.push({ rowNum, id: rec.job_id || `Row ${rowNum}`, summary: `${rec.zone_location} · R-${rec.r_value} · ${rec.coverage_area_sqft} sq ft`, ok, errors: allErr, warnings: lay.warnings, layout: ok ? lay : null });
    } else {
      const extraErrors = [];
      if (!rec.sku_id) {
        extraErrors.push({ code: 'MISSING_REQUIRED_FIELD', field: 'sku_id', message: 'sku_id is required.' });
      }
      const st = createBlankState();
      st.mode = 'bag_label';
      st.skuId = rec.sku_id || '';
      st.productForm = rec.product_form || '';
      st.productName = rec.product_name || '';
      st.insulationTypeDesc = rec.insulation_type_desc || '';
      st.manufacturerName = rec.manufacturer_name || '';
      st.manufacturerAddress = rec.manufacturer_address || '';
      st.logoText = rec.logo_text || '';
      // Never silently fall back to default trim size if bag_width_in / bag_height_in column is explicitly present
      st.bagWidthIn = seenHdr.has('bag_width_in') ? rec.bag_width_in : '6.0';
      st.bagHeightIn = seenHdr.has('bag_height_in') ? rec.bag_height_in : '8.0';
      st.bagNetWeightLb = rec.bag_net_weight_lb || '';
      st.blowingMachine = rec.blowing_machine || '';
      st.machineSettings = rec.machine_settings || '';
      st.rValue = rec.r_value || '';
      st.lengthIn = rec.length_in || '';
      st.widthIn = rec.width_in || '';
      st.thicknessIn = rec.thickness_in || '';
      st.packageSqFt = rec.package_sqft || '';
      st.compressedWallDisclosure = rec.compressed_wall_disclosure || '';
      st.numSheets = rec.num_sheets || '';
      st.numAirSpaces = rec.num_air_spaces || '';
      st.airSpaceThicknessIn = rec.air_space_thickness_in || '';
      st.rHeatFlowUp = rec.r_up || '';
      st.rHeatFlowDown = rec.r_down || '';
      st.rHeatFlowHoriz = rec.r_horiz || '';
      st.singleDirectionQualifier = rec.single_direction_qualifier || '';
      st.baseMaterialForm = seenHdr.has('base_material_form') ? rec.base_material_form : 'boardstock';
      st.systemRValue = rec.system_r_value || '';
      st.systemRConditions = rec.system_r_conditions || '';

      const bIns = parseBoolStrict(rec.include_instructions, 'include_instructions');
      if (!bIns.ok) extraErrors.push(bIns.error);
      else st.includeInstructions = bIns.val;

      if (seenHdr.has('single_direction_only') && rec.single_direction_only !== '') {
        const bSd = parseBoolStrict(rec.single_direction_only, 'single_direction_only');
        if (!bSd.ok) extraErrors.push(bSd.error);
        else st.singleDirectionOnly = bSd.val;
      }
      if (seenHdr.has('show_system_r_value') && rec.show_system_r_value !== '') {
        const bSys = parseBoolStrict(rec.show_system_r_value, 'show_system_r_value');
        if (!bSys.ok) extraErrors.push(bSys.error);
        else st.showSystemRValue = bSys.val;
      }

      if (st.productForm === 'loose_fill') {
        const tp = parseTiersSpec(rec.tiers_spec);
        if (!tp.ok) extraErrors.push({ code: 'INVALID_TIERS_SPEC', field: 'tiers_spec', message: tp.error });
        else st.looseFillTiers = tp.tiers;
      }
      const lay = buildBagLabelLayout(st);
      const allErr = [...extraErrors, ...lay.errors];
      const ok = allErr.length === 0;
      results.push({ rowNum, id: rec.sku_id || `Row ${rowNum}`, summary: `${st.productForm} · ${st.productName}`, ok, errors: allErr, warnings: lay.warnings, layout: ok ? lay : null });
    }
  }

  return { ok: results.every((r) => r.ok), fatalError: '', batchMode, results };
}

export function getSampleAtticCsv() {
  return [
    ATTIC_CSV_HEADERS.join(','),
    'JOB-101,"Summit Energy Contractors LLC","415 Cedar Ridge Ave, Denver, CO 80216",CO-INS-48291,"Maple Creek Lot 14","2840 Alpine Meadow Dr, Boulder, CO 80302",BLD-2026-09412,IECC Zone 5B,2026-12-27,Main Attic,loose_fill,Cellulose Loose-Fill,NorthStar Thermal LLC,ThermShield Pro,1260,49,15.4,13.4,102,12.6,',
    'JOB-102,"Summit Energy Contractors LLC","415 Cedar Ridge Ave, Denver, CO 80216",CO-INS-48291,"Pine Valley Lot 08","912 Timberline Way, Golden, CO 80401",BLD-2026-09419,IECC Zone 5B,2026-12-27,Garage Attic,loose_fill,Cellulose Loose-Fill,NorthStar Thermal LLC,ThermShield Pro,680,38,11.9,10.4,41,17.0,',
    'JOB-103,"Summit Energy Contractors LLC","415 Cedar Ridge Ave, Denver, CO 80216",CO-INS-48291,"Ridgeview Custom Lot 03","504 Foothills Rd, Arvada, CO 80004",BLD-2026-09425,IECC Zone 5B,2026-12-27,Exterior Walls,batts_blankets,Fiberglass Batt,Heartland Fiber Products,EcoWool R-19,920,18,,,,,5.5'
  ].join('\n');
}

export function getSampleBagCsv() {
  const tiers = '13|3.5|4.0|55.6|18.0|0.45;19|5.2|6.0|36.8|27.2|0.68;22|6.0|6.9|31.6|31.6|0.79;30|8.2|9.4|22.3|44.8|1.12;38|10.4|11.9|17.0|58.8|1.47;49|13.4|15.4|12.6|79.4|1.98';
  return [
    BAG_CSV_HEADERS.join(','),
    `TS-CELL-25,loose_fill,"ThermShield Pro Cellulose",cellulose loose-fill,"NorthStar Thermal LLC","1420 Industrial Pkwy, Columbus, OH 43228",true,6.0,8.0,25.0,"Krendl Model 450","Slide Gate 40% / 2.2 PSI","${tiers}",,,,,,,,,,,`,
    `EW-R19-BATT,batts_blankets,"EcoWool R-19 Kraft Batt",fiberglass batt,"Heartland Fiber Inc.","880 Mill Creek Rd, Kansas City, KS 66106",true,6.0,7.5,,,,,19,93,15,6.25,77.5,,,,,,`,
    `RS-FOIL-02,reflective,"RadiantShield Double-Bubble",reflective foil,"Apex Thermal Corp.","310 Commerce Blvd, Dallas, TX 75207",false,6.0,7.5,,,,,,,,,,2,2,0.75,3.8,9.6,5.4`
  ].join('\n');
}
