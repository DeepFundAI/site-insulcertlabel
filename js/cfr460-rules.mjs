// US FTC 16 CFR Part 460 Compliance & Physics Validation Engine (Zero Dependencies)
import {
  ANTI_ENDORSEMENT_RE, CONSERVATION_TOLERANCE, FIELD_LIMITS, MANDATORY_LOOSE_FILL_R,
  PROHIBITED_LINEAR_RE, VALID_BASE_FORMS, VALID_FORMS, VALID_HEAT_DIRS, VALID_MODES
} from './cfr460-constants.mjs';
import { findNonWinAnsiChars } from './winansi.mjs';

export function parseStrictPositive(v) {
  if (v === null || v === undefined || typeof v === 'boolean' || typeof v === 'object') return null;
  if (typeof v === 'number' && !Number.isFinite(v)) return null;
  const s = String(v).trim();
  if (!s || !/^(?:\d+(?:\.\d+)?|\.\d+)$/.test(s)) return null;
  const n = Number(s);
  return Number.isFinite(n) && n > 0 ? n : null;
}

export function parseStrictInt(v) {
  if (v === null || v === undefined || typeof v === 'boolean' || typeof v === 'object') return null;
  if (typeof v === 'number' && (!Number.isFinite(v) || !Number.isInteger(v))) return null;
  const s = String(v).trim();
  if (!s || !/^\d+$/.test(s)) return null;
  const n = Number(s);
  return Number.isSafeInteger(n) && n >= 1 ? n : null;
}

function isValidIsoDate(s) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const [y, m, d] = s.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

export function toScaledInt(n, scale = 10000) { return Math.round(n * scale); }

function checkTextField(errors, field, value, maxLen, required = false, label = field) {
  const raw = String(value ?? '');
  const trimmed = raw.trim();
  if (required && !trimmed) {
    errors.push({ code: 'MISSING_REQUIRED_FIELD', field, message: `${label} is required.` });
    return;
  }
  if (!trimmed) return;
  if (trimmed.length > maxLen) {
    errors.push({ code: 'FIELD_TOO_LONG', field, message: `${label} exceeds maximum length (${trimmed.length} > ${maxLen} chars).` });
  }
  const bad = findNonWinAnsiChars(trimmed);
  if (bad.length > 0) {
    errors.push({ code: 'NON_WINANSI_CHAR', field, message: `${label} contains non-WinAnsi characters (${bad.join(' ')}).` });
  }
  for (const re of ANTI_ENDORSEMENT_RE) {
    if (re.test(trimmed)) {
      errors.push({ code: 'PROHIBITED_ENDORSEMENT', field, message: `${label} contains prohibited FTC/agency endorsement phrasing.` });
      break;
    }
  }
  for (const re of PROHIBITED_LINEAR_RE) {
    if (re.test(trimmed)) {
      errors.push({ code: 'PROHIBITED_LINEAR_EXTRAPOLATION', field, message: `${label} references prohibited R/in x thickness multiplication (§460.17).` });
      break;
    }
  }
}

function validateLooseFillTiers(state, errors, metrics) {
  const bagWt = parseStrictPositive(state.bagNetWeightLb);
  if (bagWt === null) errors.push({ code: 'MISSING_BAG_WEIGHT', field: 'bagNetWeightLb', message: 'Minimum net weight per package (lb) must be > 0 (§460.12(b)(2)).' });
  checkTextField(errors, 'blowingMachine', state.blowingMachine, FIELD_LIMITS.blowingMachine, true, 'Blowing Machine');
  checkTextField(errors, 'machineSettings', state.machineSettings, FIELD_LIMITS.machineSettings, true, 'Machine Settings');

  const rawTiers = Array.isArray(state.looseFillTiers) ? state.looseFillTiers : [];
  if (rawTiers.length === 0) {
    errors.push({ code: 'MISSING_MANDATORY_R_TIER', field: 'looseFillTiers', message: 'Loose-fill chart must include R-13, R-19, R-22, R-30, R-38, and R-49 (§460.12(b)(2)).' });
    return;
  }

  const parsed = [];
  const seenR = new Set();
  for (let i = 0; i < rawTiers.length; i += 1) {
    const t = rawTiers[i] || {};
    const prefix = `looseFillTiers[${i}]`;
    const rVal = parseStrictPositive(t.rValue);
    const settled = parseStrictPositive(t.minSettledIn);
    const initial = parseStrictPositive(t.initialInstalledIn);
    const maxCov = parseStrictPositive(t.maxCoverageSqFt);
    const bags1k = parseStrictPositive(t.bagsPer1000SqFt);
    const minWt = parseStrictPositive(t.minWeightLbPerSqFt);

    if ([rVal, settled, initial, maxCov, bags1k, minWt].some((x) => x === null)) {
      errors.push({ code: 'INVALID_TIER_NUMBER', field: prefix, message: `Tier #${i + 1} requires positive numeric values in all 6 columns.` });
      continue;
    }
    const rKey = toScaledInt(rVal, 100);
    if (seenR.has(rKey)) {
      errors.push({ code: 'DUPLICATE_R_TIER', field: `${prefix}.rValue`, message: `Duplicate R-${rVal} tier in coverage chart.` });
      continue;
    }
    seenR.add(rKey);

    if (toScaledInt(initial) < toScaledInt(settled)) {
      errors.push({ code: 'INITIAL_LT_SETTLED', field: `${prefix}.initialInstalledIn`, message: `R-${rVal}: Initial thickness (${initial}") cannot be less than minimum settled thickness (${settled}").` });
    }
    if (bagWt !== null) {
      const expCov = bagWt / minWt;
      const covErr = Math.abs(maxCov - expCov) / expCov;
      if (covErr > CONSERVATION_TOLERANCE + 1e-12) {
        errors.push({ code: 'COVERAGE_MASS_CONSERVATION_FAIL', field: `${prefix}.maxCoverageSqFt`, message: `R-${rVal}: Max coverage (${maxCov} sq ft/bag) deviates ${(covErr * 100).toFixed(3)}% from bag_weight/min_weight (${expCov.toFixed(2)} sq ft/bag; limit 1.5%).` });
      }
      const expBags = 1000 / maxCov;
      const bagsErr = Math.abs(bags1k - expBags) / expBags;
      if (bagsErr > CONSERVATION_TOLERANCE + 1e-12) {
        errors.push({ code: 'BAGS_PER_1000_CONSERVATION_FAIL', field: `${prefix}.bagsPer1000SqFt`, message: `R-${rVal}: Bags/1,000 sq ft (${bags1k}) deviates ${(bagsErr * 100).toFixed(3)}% from 1000/max_coverage (${expBags.toFixed(2)}; limit 1.5%).` });
      }
      metrics.maxConservationDriftPct = Math.max(metrics.maxConservationDriftPct, covErr * 100, bagsErr * 100);
    }
    parsed.push({ rVal, settled, initial, maxCov, bags1k, minWt, idx: i });
  }

  for (const reqR of MANDATORY_LOOSE_FILL_R) {
    if (!seenR.has(toScaledInt(reqR, 100))) {
      errors.push({ code: 'MISSING_MANDATORY_R_TIER', field: 'looseFillTiers', message: `Missing mandatory 16 CFR §460.12(b)(2) benchmark tier R-${reqR}.` });
    }
  }

  const sorted = [...parsed].sort((a, b) => a.rVal - b.rVal);
  for (let i = 1; i < sorted.length; i += 1) {
    const prev = sorted[i - 1], cur = sorted[i];
    if (toScaledInt(cur.settled) <= toScaledInt(prev.settled) || toScaledInt(cur.initial) <= toScaledInt(prev.initial) ||
        toScaledInt(cur.bags1k) <= toScaledInt(prev.bags1k) || toScaledInt(cur.minWt) <= toScaledInt(prev.minWt) ||
        toScaledInt(cur.maxCov) >= toScaledInt(prev.maxCov)) {
      errors.push({ code: 'NON_MONOTONIC_COVERAGE_CHART', field: `looseFillTiers[${cur.idx}]`, message: `Monotonicity broken between R-${prev.rVal} and R-${cur.rVal} (thickness/bags/weight must strictly rise; max coverage must strictly fall).` });
    }
  }
  metrics.sortedTiers = sorted;
}

function validateNonLooseForm(state, mode, errors, warnings) {
  const form = state.productForm;
  if (form === 'batts_blankets' || form === 'boardstock' || form === 'air_duct' || form === 'reflective_faced') {
    const rv = parseStrictPositive(state.rValue);
    const len = parseStrictPositive(state.lengthIn);
    const wid = parseStrictPositive(state.widthIn);
    const thk = parseStrictPositive(state.thicknessIn);
    const sqf = parseStrictPositive(state.packageSqFt);
    if (rv === null) errors.push({ code: 'INVALID_R_VALUE', field: 'rValue', message: 'R-Value must be a positive number.' });
    if (len === null) errors.push({ code: 'INVALID_DIMENSION', field: 'lengthIn', message: 'Length (in) must be > 0.' });
    if (wid === null) errors.push({ code: 'INVALID_DIMENSION', field: 'widthIn', message: 'Width (in) must be > 0.' });
    if (thk === null) errors.push({ code: 'INVALID_DIMENSION', field: 'thicknessIn', message: 'Thickness (in) must be > 0.' });
    if (sqf === null) errors.push({ code: 'INVALID_COVERAGE', field: 'packageSqFt', message: 'Package coverage (sq ft) must be > 0.' });

    if (form === 'batts_blankets') {
      const isR19 = rv !== null && Math.abs(rv - 19) < 0.01;
      checkTextField(errors, 'compressedWallDisclosure', state.compressedWallDisclosure, FIELD_LIMITS.compressedWallDisclosure, isR19 && mode === 'fact_sheet', 'R-19 Compressed Cavity Disclosure (§460.13(f))');
      if (isR19 && mode === 'bag_label' && !String(state.compressedWallDisclosure || '').trim()) {
        warnings.push({ code: 'R19_FACT_SHEET_REMINDER', field: 'compressedWallDisclosure', message: 'R-19 batts require compressed wall-cavity R-value disclosure on Fact Sheets (§460.13(f)).' });
      }
    }
    if (form === 'reflective_faced') {
      if (!VALID_BASE_FORMS.has(state.baseMaterialForm)) {
        errors.push({ code: 'INVALID_BASE_FORM', field: 'baseMaterialForm', message: 'Reflective-faced base material must be batts_blankets or boardstock (§460.12(b)(5)).' });
      }
      if (state.showSystemRValue === true) {
        const sysR = parseStrictPositive(state.systemRValue);
        if (sysR === null || (rv !== null && sysR <= rv)) {
          errors.push({ code: 'INVALID_SYSTEM_R', field: 'systemRValue', message: 'System R-value must be > core material R-value.' });
        }
        checkTextField(errors, 'systemRConditions', state.systemRConditions, FIELD_LIMITS.systemRConditions, true, 'System R-Value Conditions (§460.12(b)(5))');
      } else {
        checkTextField(errors, 'systemRConditions', state.systemRConditions, FIELD_LIMITS.systemRConditions, false, 'System R-Value Conditions (§460.12(b)(5))');
      }
    }
  } else if (form === 'reflective') {
    if (parseStrictInt(state.numSheets) === null) errors.push({ code: 'INVALID_SHEETS', field: 'numSheets', message: 'Number of reflective sheets must be an integer >= 1.' });
    if (parseStrictInt(state.numAirSpaces) === null) errors.push({ code: 'INVALID_AIR_SPACES', field: 'numAirSpaces', message: 'Number of air spaces must be an integer >= 1.' });
    if (parseStrictPositive(state.airSpaceThicknessIn) === null) errors.push({ code: 'INVALID_AIR_SPACE_THK', field: 'airSpaceThicknessIn', message: 'Air space thickness (in) must be > 0.' });
    const up = parseStrictPositive(state.rHeatFlowUp);
    const down = parseStrictPositive(state.rHeatFlowDown);
    const hor = parseStrictPositive(state.rHeatFlowHoriz);
    if (state.singleDirectionOnly === true) {
      const dirs = [
        { field: 'rHeatFlowUp', raw: state.rHeatFlowUp, val: up },
        { field: 'rHeatFlowDown', raw: state.rHeatFlowDown, val: down },
        { field: 'rHeatFlowHoriz', raw: state.rHeatFlowHoriz, val: hor }
      ];
      const nonEmpty = dirs.filter((d) => String(d.raw ?? '') !== '');
      const invalidDirs = nonEmpty.filter((d) => d.val === null);
      if (invalidDirs.length > 0) {
        for (const bad of invalidDirs) {
          errors.push({
            code: 'INVALID_REFLECTIVE_DIRECTION',
            field: bad.field,
            message: `Single-direction reflective mode rejects invalid value in ${bad.field}; clear unused directions and enter exactly one positive R-value.`
          });
        }
      } else if (nonEmpty.length === 0) {
        errors.push({
          code: 'MISSING_REFLECTIVE_DIRECTION',
          field: 'rHeatFlowDown',
          message: 'Single-direction reflective mode requires exactly one heat-flow R-value.'
        });
      } else if (nonEmpty.length > 1) {
        errors.push({
          code: 'INVALID_REFLECTIVE_DIRECTION',
          field: nonEmpty[1].field,
          message: `Single-direction reflective mode allows only one heat-flow direction (found ${nonEmpty.length} populated directions).`
        });
      }
      checkTextField(errors, 'singleDirectionQualifier', state.singleDirectionQualifier, FIELD_LIMITS.singleDirectionQualifier, true, 'Single-Direction Limitation Statement (§460.12(b)(4))');
    } else {
      if (up === null || down === null || hor === null) {
        errors.push({ code: 'MISSING_REFLECTIVE_DIRECTION', field: 'rHeatFlowUp', message: 'Reflective insulation must specify Up, Down, and Horizontal R-values unless single-direction qualifier is enabled (§460.12(b)(4)).' });
      }
      checkTextField(errors, 'singleDirectionQualifier', state.singleDirectionQualifier, FIELD_LIMITS.singleDirectionQualifier, false, 'Single-Direction Limitation Statement (§460.12(b)(4))');
    }
  } else if (form === 'foamed_in_place') {
    if (mode === 'bag_label') {
      errors.push({ code: 'FOAM_FACT_SHEET_ONLY', field: 'productForm', message: 'Foamed-in-place insulation uses the 1-Page FTC Fact Sheet (§460.13(c)(1)) rather than a retail package bag label.' });
    }
    const r35 = parseStrictPositive(state.rValueAt35In);
    if (r35 === null) {
      errors.push({ code: 'MISSING_FOAM_3_5_IN', field: 'rValueAt35In', message: 'Foamed-in-place Fact Sheet MUST disclose R-value at 3 1/2 inches (§460.13(c)(1)).' });
    }
    const extras = Array.isArray(state.foamExtraTiers) ? state.foamExtraTiers : [];
    const seenThk = new Set([toScaledInt(3.5, 100)]);
    const foamPoints = r35 !== null ? [{ thk: 3.5, rVal: r35, idx: -1 }] : [];
    for (let i = 0; i < extras.length; i += 1) {
      const ex = extras[i] || {};
      const thkRaw = String(ex.thicknessIn ?? '').trim();
      const rRaw = String(ex.rValue ?? '').trim();
      if (!thkRaw && !rRaw) continue;
      const thk = parseStrictPositive(thkRaw);
      const rv = parseStrictPositive(rRaw);
      if (thk === null || rv === null) {
        errors.push({ code: 'INVALID_FOAM_TIER', field: `foamExtraTiers[${i}]`, message: `Foam extra tier #${i + 1} requires positive thickness and R-value.` });
        continue;
      }
      const key = toScaledInt(thk, 100);
      if (seenThk.has(key)) {
        errors.push({ code: 'DUPLICATE_FOAM_THICKNESS', field: `foamExtraTiers[${i}].thicknessIn`, message: `Duplicate foamed-in-place thickness ${thk} in. (3.5 in. is already mandatory).` });
        continue;
      }
      seenThk.add(key);
      foamPoints.push({ thk, rVal: rv, idx: i });
    }
    foamPoints.sort((a, b) => a.thk - b.thk);
    for (let i = 1; i < foamPoints.length; i += 1) {
      if (toScaledInt(foamPoints[i].rVal) <= toScaledInt(foamPoints[i - 1].rVal)) {
        errors.push({ code: 'NON_MONOTONIC_FOAM_CHART', field: 'foamExtraTiers', message: `Foamed-in-place R-value must strictly rise with thickness (${foamPoints[i - 1].thk}" R-${foamPoints[i - 1].rVal} vs ${foamPoints[i].thk}" R-${foamPoints[i].rVal}).` });
      }
    }
  }
}

function validateAtticZones(state, errors, metrics) {
  checkTextField(errors, 'installerName', state.installerName, FIELD_LIMITS.installerName, true, 'Contractor / Installer Name');
  checkTextField(errors, 'installerAddress', state.installerAddress, FIELD_LIMITS.installerAddress, true, 'Contractor Address');
  checkTextField(errors, 'installerLicense', state.installerLicense, FIELD_LIMITS.installerLicense, false, 'Contractor License #');
  checkTextField(errors, 'customerName', state.customerName, FIELD_LIMITS.customerName, false, 'Customer / Builder Name');
  checkTextField(errors, 'jobAddress', state.jobAddress, FIELD_LIMITS.jobAddress, true, 'Jobsite / Property Address');
  checkTextField(errors, 'permitNumber', state.permitNumber, FIELD_LIMITS.permitNumber, false, 'Permit / Lot #');
  checkTextField(errors, 'climateZone', state.climateZone, FIELD_LIMITS.climateZone, false, 'IECC Climate Zone');

  const dt = String(state.installDate || '').trim();
  if (!isValidIsoDate(dt)) {
    errors.push({ code: 'INVALID_INSTALL_DATE', field: 'installDate', message: 'Installation date must be a valid calendar date in YYYY-MM-DD format (§460.17).' });
  }

  const zones = Array.isArray(state.zones) ? state.zones : [];
  if (zones.length === 0) {
    errors.push({ code: 'MISSING_ZONES', field: 'zones', message: 'At least one insulated area (e.g., Attic) is required (§460.17).' });
    return;
  }

  for (let i = 0; i < zones.length; i += 1) {
    const z = zones[i] || {};
    const p = `zones[${i}]`;
    checkTextField(errors, `${p}.location`, z.location, FIELD_LIMITS.zoneLocation, true, `Area #${i + 1} Location`);
    checkTextField(errors, `${p}.insulationType`, z.insulationType, FIELD_LIMITS.zoneType, true, `Area #${i + 1} Type`);
    checkTextField(errors, `${p}.manufacturer`, z.manufacturer, FIELD_LIMITS.zoneManufacturer, true, `Area #${i + 1} Manufacturer`);
    checkTextField(errors, `${p}.productName`, z.productName, FIELD_LIMITS.zoneProduct, false, `Area #${i + 1} Product`);

    const area = parseStrictPositive(z.coverageAreaSqFt);
    const rv = parseStrictPositive(z.rValue);
    if (area === null) errors.push({ code: 'INVALID_ZONE_AREA', field: `${p}.coverageAreaSqFt`, message: `Area #${i + 1} coverage area (sq ft) must be > 0.` });
    if (rv === null) errors.push({ code: 'INVALID_ZONE_RVALUE', field: `${p}.rValue`, message: `Area #${i + 1} marked R-value must be > 0.` });

    const zForm = z.insulationForm || 'loose_fill';
    if (!VALID_FORMS.has(zForm)) {
      errors.push({ code: 'INVALID_ZONE_FORM', field: `${p}.insulationForm`, message: `Area #${i + 1} has unsupported insulation form "${zForm}".` });
      continue;
    }

    if (zForm === 'loose_fill') {
      const initIn = parseStrictPositive(z.initialInstalledIn);
      const setIn = parseStrictPositive(z.minSettledIn);
      const bags = parseStrictInt(z.bagsUsed);
      const maxCov = parseStrictPositive(z.maxCoveragePerBagSqFt);
      if (initIn === null) errors.push({ code: 'INVALID_ZONE_THICKNESS', field: `${p}.initialInstalledIn`, message: `Area #${i + 1}: Initial installed thickness (in) required for loose-fill (§460.17).` });
      if (setIn === null) errors.push({ code: 'INVALID_ZONE_THICKNESS', field: `${p}.minSettledIn`, message: `Area #${i + 1}: Minimum settled thickness (in) required for loose-fill (§460.17).` });
      if (initIn !== null && setIn !== null && toScaledInt(initIn) < toScaledInt(setIn)) {
        errors.push({ code: 'INITIAL_LT_SETTLED', field: `${p}.initialInstalledIn`, message: `Area #${i + 1}: Initial thickness (${initIn}") < settled thickness (${setIn}").` });
      }
      if (bags === null) errors.push({ code: 'INVALID_BAGS_USED', field: `${p}.bagsUsed`, message: `Area #${i + 1}: Number of bags used must be a positive whole integer >= 1 (§460.17; fractional/zero bags prohibited).` });
      if (maxCov === null) errors.push({ code: 'INVALID_MAX_COV_BAG', field: `${p}.maxCoveragePerBagSqFt`, message: `Area #${i + 1}: Manufacturer max coverage per bag (sq ft/bag) must be > 0.` });
      if (bags !== null && maxCov !== null && area !== null) {
        const capacity = bags * maxCov;
        const minBagsNeeded = Math.ceil((area / maxCov) - 1e-9);
        metrics.zoneChecks.push({ index: i, location: z.location, capacitySqFt: Number(capacity.toFixed(1)), areaSqFt: area, minBagsNeeded, ok: capacity + 1e-9 >= area });
        if (capacity + 1e-9 < area) {
          errors.push({
            code: 'UNDER_BAGGED_DEFICIT',
            field: `${p}.bagsUsed`,
            message: `Area #${i + 1} (${z.location}): Under-bagged deficit! ${bags} bags x ${maxCov} sq ft/bag covers max ${capacity.toFixed(1)} sq ft < ${area} sq ft installed (need >= ${minBagsNeeded} bags).`
          });
        }
      }
    } else if (zForm === 'reflective') {
      if (parseStrictInt(z.numAirSpaces) === null) errors.push({ code: 'INVALID_AIR_SPACES', field: `${p}.numAirSpaces`, message: `Area #${i + 1}: Number of air spaces required for reflective insulation (§460.17).` });
      if (parseStrictPositive(z.airSpaceThicknessIn) === null) errors.push({ code: 'INVALID_AIR_SPACE_THK', field: `${p}.airSpaceThicknessIn`, message: `Area #${i + 1}: Air space thickness (in) required for reflective insulation.` });
      if (!VALID_HEAT_DIRS.has(z.heatFlowDirection)) errors.push({ code: 'INVALID_HEAT_DIR', field: `${p}.heatFlowDirection`, message: `Area #${i + 1}: Heat flow direction must be Up, Down, or Horizontal (§460.17).` });
    } else {
      if (parseStrictPositive(z.installedThicknessIn) === null) errors.push({ code: 'INVALID_ZONE_THICKNESS', field: `${p}.installedThicknessIn`, message: `Area #${i + 1}: Installed thickness (in) required (§460.17).` });
    }
  }
}

export function validateInsulState(state) {
  const errors = [];
  const warnings = [];
  const metrics = {
    mode: state?.mode || 'bag_label',
    productForm: state?.productForm || 'loose_fill',
    maxConservationDriftPct: 0,
    sortedTiers: [],
    zoneChecks: [],
    zoneCount: Array.isArray(state?.zones) ? state.zones.length : 0
  };

  if (!state || typeof state !== 'object') {
    return { ok: false, errors: [{ code: 'INVALID_STATE', field: 'state', message: 'Missing state object.' }], warnings, metrics };
  }
  if (!VALID_MODES.has(state.mode)) {
    errors.push({ code: 'INVALID_MODE', field: 'mode', message: `Unsupported mode "${state.mode}".` });
  }

  if (state.mode === 'bag_label' || state.mode === 'fact_sheet') {
    if (!VALID_FORMS.has(state.productForm)) {
      errors.push({ code: 'INVALID_FORM', field: 'productForm', message: `Unsupported insulation form "${state.productForm}".` });
    }
    checkTextField(errors, 'skuId', state.skuId, FIELD_LIMITS.skuId, false, 'SKU / Catalog ID');
    checkTextField(errors, 'productName', state.productName, FIELD_LIMITS.productName, true, 'Product Name');
    checkTextField(errors, 'insulationTypeDesc', state.insulationTypeDesc, FIELD_LIMITS.insulationTypeDesc, true, 'Insulation Type & Form');
    checkTextField(errors, 'manufacturerName', state.manufacturerName, FIELD_LIMITS.manufacturerName, true, 'Manufacturer Name');
    checkTextField(errors, 'manufacturerAddress', state.manufacturerAddress, FIELD_LIMITS.manufacturerAddress, true, 'Manufacturer Address');
    checkTextField(errors, 'logoText', state.logoText, FIELD_LIMITS.logoText, false, 'Manufacturer Mark');

    if (state.mode === 'bag_label') {
      const wIn = parseStrictPositive(state.bagWidthIn);
      const hIn = parseStrictPositive(state.bagHeightIn);
      if (wIn === null || wIn < 4.0 || wIn > 8.5) errors.push({ code: 'INVALID_TRIM_SIZE', field: 'bagWidthIn', message: 'Bag label width must be between 4.0 and 8.5 in.' });
      if (hIn === null || hIn < 5.0 || hIn > 11.0) errors.push({ code: 'INVALID_TRIM_SIZE', field: 'bagHeightIn', message: 'Bag label height must be between 5.0 and 11.0 in.' });
    }
    if (state.productForm === 'loose_fill') validateLooseFillTiers(state, errors, metrics);
    else validateNonLooseForm(state, state.mode, errors, warnings);
  } else if (state.mode === 'attic_card') {
    validateAtticZones(state, errors, metrics);
  }

  return { ok: errors.length === 0, errors, warnings, metrics };
}
