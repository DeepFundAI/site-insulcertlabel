// Industry-Verified Presets & Strict Whitelist JSON State Importer for InsulCertLabel Local v1.0.1
import { VALID_BASE_FORMS, VALID_FORMS, VALID_HEAT_DIRS, VALID_MODES } from './cfr460-constants.mjs';

export function createBlankState() {
  return {
    mode: 'bag_label',
    productForm: 'loose_fill',
    skuId: '',
    productName: '',
    insulationTypeDesc: '',
    manufacturerName: '',
    manufacturerAddress: '',
    logoText: '',
    includeInstructions: true,
    bagWidthIn: '6.0',
    bagHeightIn: '8.0',
    bagNetWeightLb: '',
    blowingMachine: '',
    machineSettings: '',
    looseFillTiers: [],
    rValue: '',
    lengthIn: '',
    widthIn: '',
    thicknessIn: '',
    packageSqFt: '',
    compressedWallDisclosure: '',
    numSheets: '',
    numAirSpaces: '',
    airSpaceThicknessIn: '',
    rHeatFlowUp: '',
    rHeatFlowDown: '',
    rHeatFlowHoriz: '',
    singleDirectionOnly: false,
    singleDirectionQualifier: '',
    baseMaterialForm: 'boardstock',
    showSystemRValue: false,
    systemRValue: '',
    systemRConditions: '',
    rValueAt35In: '',
    foamExtraTiers: [],
    installerName: '',
    installerAddress: '',
    installerLicense: '',
    customerName: '',
    jobAddress: '',
    permitNumber: '',
    climateZone: '',
    installDate: '',
    zones: []
  };
}

const DEFAULT_CONTRACTOR = {
  installerName: 'Summit Energy & Insulation Contractors LLC',
  installerAddress: '415 Cedar Ridge Ave, Denver, CO 80216',
  installerLicense: 'CO-INS-48291',
  customerName: 'Maple Creek Custom Homes — Lot 14',
  jobAddress: '2840 Alpine Meadow Dr, Boulder, CO 80302',
  permitNumber: 'BLD-2026-09412',
  climateZone: 'IECC Zone 5B',
  installDate: '2026-12-27',
  zones: [
    {
      location: 'Main Attic',
      insulationForm: 'loose_fill',
      insulationType: 'Cellulose Loose-Fill',
      manufacturer: 'NorthStar Thermal LLC',
      productName: 'ThermShield Pro (25 lb bag)',
      coverageAreaSqFt: '1260',
      rValue: '49',
      initialInstalledIn: '15.4',
      minSettledIn: '13.4',
      bagsUsed: '102',
      maxCoveragePerBagSqFt: '12.6'
    },
    {
      location: 'Exterior Sidewalls',
      insulationForm: 'batts_blankets',
      insulationType: 'Fiberglass Batt (2x6 Cavity)',
      manufacturer: 'Heartland Fiber Products',
      productName: 'EcoWool R-19 (compressed R-18)',
      coverageAreaSqFt: '840',
      rValue: '18',
      installedThicknessIn: '5.5'
    }
  ]
};

const DEFAULT_LOOSE_TIERS = [
  { rValue: '13', minSettledIn: '3.5', initialInstalledIn: '4.0', maxCoverageSqFt: '55.6', bagsPer1000SqFt: '18.0', minWeightLbPerSqFt: '0.45' },
  { rValue: '19', minSettledIn: '5.2', initialInstalledIn: '6.0', maxCoverageSqFt: '36.8', bagsPer1000SqFt: '27.2', minWeightLbPerSqFt: '0.68' },
  { rValue: '22', minSettledIn: '6.0', initialInstalledIn: '6.9', maxCoverageSqFt: '31.6', bagsPer1000SqFt: '31.6', minWeightLbPerSqFt: '0.79' },
  { rValue: '30', minSettledIn: '8.2', initialInstalledIn: '9.4', maxCoverageSqFt: '22.3', bagsPer1000SqFt: '44.8', minWeightLbPerSqFt: '1.12' },
  { rValue: '38', minSettledIn: '10.4', initialInstalledIn: '11.9', maxCoverageSqFt: '17.0', bagsPer1000SqFt: '58.8', minWeightLbPerSqFt: '1.47' },
  { rValue: '49', minSettledIn: '13.4', initialInstalledIn: '15.4', maxCoverageSqFt: '12.6', bagsPer1000SqFt: '79.4', minWeightLbPerSqFt: '1.98' },
  { rValue: '60', minSettledIn: '16.4', initialInstalledIn: '18.8', maxCoverageSqFt: '10.0', bagsPer1000SqFt: '100.0', minWeightLbPerSqFt: '2.50' }
];

export const PRESETS = {
  loose_fill_cellulose: {
    ...createBlankState(),
    ...DEFAULT_CONTRACTOR,
    mode: 'bag_label',
    productForm: 'loose_fill',
    skuId: 'TS-CELL-25LB',
    productName: 'ThermShield Pro Stabilized Cellulose',
    insulationTypeDesc: 'cellulose loose-fill',
    manufacturerName: 'NorthStar Thermal Manufacturing LLC',
    manufacturerAddress: '1420 Industrial Pkwy, Columbus, OH 43228',
    logoText: 'NORTHSTAR',
    includeInstructions: true,
    bagWidthIn: '6.0',
    bagHeightIn: '8.0',
    bagNetWeightLb: '25.0',
    blowingMachine: 'Krendl Model 450 / Force-2 Commercial Blower',
    machineSettings: 'Slide Gate 40% | Air Pressure 2.2 PSI | 100 ft x 3 in. Hose',
    looseFillTiers: DEFAULT_LOOSE_TIERS
  },
  r19_fiberglass_batt: {
    ...createBlankState(),
    ...DEFAULT_CONTRACTOR,
    mode: 'fact_sheet',
    productForm: 'batts_blankets',
    skuId: 'EW-R19-15X93',
    productName: 'EcoWool Kraft-Faced R-19 Batts',
    insulationTypeDesc: 'fiberglass batt',
    manufacturerName: 'Heartland Fiber Products Inc.',
    manufacturerAddress: '880 Mill Creek Rd, Kansas City, KS 66106',
    logoText: 'ECOWOOL',
    includeInstructions: true,
    bagWidthIn: '6.0',
    bagHeightIn: '7.5',
    rValue: '19',
    lengthIn: '93',
    widthIn: '15',
    thicknessIn: '6.25',
    packageSqFt: '77.5',
    compressedWallDisclosure: 'When installed in a 5-1/2 in. (2x6) wall cavity, this R-19 batt is compressed and provides an R-value of R-18.'
  },
  reflective_foil_barrier: {
    ...createBlankState(),
    ...DEFAULT_CONTRACTOR,
    mode: 'bag_label',
    productForm: 'reflective',
    skuId: 'RS-DB48-100',
    productName: 'RadiantShield Double-Bubble Foil Roll',
    insulationTypeDesc: 'reflective foil',
    manufacturerName: 'Apex Thermal Barrier Corp.',
    manufacturerAddress: '310 Commerce Blvd, Dallas, TX 75207',
    logoText: 'APEX',
    includeInstructions: false,
    bagWidthIn: '6.0',
    bagHeightIn: '7.5',
    numSheets: '2',
    numAirSpaces: '2',
    airSpaceThicknessIn: '0.75',
    rHeatFlowUp: '3.8',
    rHeatFlowDown: '9.6',
    rHeatFlowHoriz: '5.4'
  },
  attic_cert_multi_zone: {
    ...createBlankState(),
    ...DEFAULT_CONTRACTOR,
    mode: 'attic_card',
    productForm: 'loose_fill',
    skuId: 'TS-CELL-25LB',
    productName: 'ThermShield Pro Stabilized Cellulose',
    insulationTypeDesc: 'cellulose loose-fill',
    manufacturerName: 'NorthStar Thermal Manufacturing LLC',
    manufacturerAddress: '1420 Industrial Pkwy, Columbus, OH 43228',
    logoText: 'NORTHSTAR',
    includeInstructions: true,
    bagWidthIn: '6.0',
    bagHeightIn: '8.0',
    bagNetWeightLb: '25.0',
    blowingMachine: 'Krendl Model 450 / Force-2 Commercial Blower',
    machineSettings: 'Slide Gate 40% | Air Pressure 2.2 PSI | 100 ft x 3 in. Hose',
    looseFillTiers: DEFAULT_LOOSE_TIERS
  }
};

export function clonePreset(presetId) {
  const src = PRESETS[presetId] || PRESETS.loose_fill_cellulose;
  return JSON.parse(JSON.stringify(src));
}

const SCALAR_KEYS = Object.keys(createBlankState()).filter((k) => !['looseFillTiers', 'foamExtraTiers', 'zones', 'includeInstructions', 'singleDirectionOnly', 'showSystemRValue'].includes(k));
const BOOL_KEYS = ['includeInstructions', 'singleDirectionOnly', 'showSystemRValue'];
const TIER_KEYS = ['rValue', 'minSettledIn', 'initialInstalledIn', 'maxCoverageSqFt', 'bagsPer1000SqFt', 'minWeightLbPerSqFt'];
const FOAM_TIER_KEYS = ['thicknessIn', 'rValue'];
const ZONE_KEYS = ['location', 'insulationForm', 'insulationType', 'manufacturer', 'productName', 'coverageAreaSqFt', 'rValue', 'initialInstalledIn', 'minSettledIn', 'bagsUsed', 'maxCoveragePerBagSqFt', 'installedThicknessIn', 'numAirSpaces', 'airSpaceThicknessIn', 'heatFlowDirection'];
const MAX_IMPORT_ARRAY_LEN = 50;

function coerceScalarStrict(val, fieldPath) {
  if (typeof val === 'string') return val;
  if (typeof val === 'number') {
    if (!Number.isFinite(val)) throw new Error(`Field "${fieldPath}" must be a finite number.`);
    return String(val);
  }
  throw new Error(`Field "${fieldPath}" must be a string or finite number.`);
}

export function parseImportedInsulJson(rawText) {
  let doc;
  try { doc = JSON.parse(rawText); } catch { throw new Error('Invalid JSON syntax.'); }
  if (!doc || typeof doc !== 'object' || Array.isArray(doc) || Object.keys(doc).length === 0) throw new Error('Empty or non-object JSON rejected.');
  if (doc.format !== 'insulcertlabel-local-v1') throw new Error('Unsupported JSON format (expected "insulcertlabel-local-v1").');
  if (!doc.state || typeof doc.state !== 'object' || Array.isArray(doc.state) || Object.keys(doc.state).length === 0) throw new Error('Missing or empty "state" object.');

  const allowed = new Set([...SCALAR_KEYS, ...BOOL_KEYS, 'looseFillTiers', 'foamExtraTiers', 'zones']);
  for (const k of Object.keys(doc.state)) if (!allowed.has(k)) throw new Error(`Unknown state property "${k}".`);

  const out = createBlankState();
  for (const k of SCALAR_KEYS) {
    if (doc.state[k] !== undefined) {
      out[k] = coerceScalarStrict(doc.state[k], k);
    }
  }
  for (const k of BOOL_KEYS) {
    if (doc.state[k] !== undefined) {
      if (typeof doc.state[k] !== 'boolean') throw new Error(`Field "${k}" must be boolean.`);
      out[k] = doc.state[k];
    }
  }

  // Strict enum whitelist enforcement (never contaminate current workbench state)
  if (!VALID_MODES.has(out.mode)) throw new Error(`Invalid mode "${out.mode}" (allowed: ${[...VALID_MODES].join(', ')}).`);
  if (!VALID_FORMS.has(out.productForm)) throw new Error(`Invalid productForm "${out.productForm}" (allowed: ${[...VALID_FORMS].join(', ')}).`);
  if (out.baseMaterialForm && !VALID_BASE_FORMS.has(out.baseMaterialForm)) {
    throw new Error(`Invalid baseMaterialForm "${out.baseMaterialForm}" (allowed: ${[...VALID_BASE_FORMS].join(', ')}).`);
  }

  if (doc.state.looseFillTiers !== undefined) {
    if (!Array.isArray(doc.state.looseFillTiers)) throw new Error('"looseFillTiers" must be an array.');
    if (doc.state.looseFillTiers.length > MAX_IMPORT_ARRAY_LEN) throw new Error(`"looseFillTiers" exceeds max ${MAX_IMPORT_ARRAY_LEN} rows.`);
    out.looseFillTiers = doc.state.looseFillTiers.map((row, idx) => {
      if (!row || typeof row !== 'object' || Array.isArray(row)) throw new Error(`Tier #${idx + 1} must be an object.`);
      for (const rk of Object.keys(row)) if (!TIER_KEYS.includes(rk)) throw new Error(`Unknown tier key "${rk}".`);
      const c = {};
      for (const rk of TIER_KEYS) c[rk] = row[rk] === undefined ? '' : coerceScalarStrict(row[rk], `looseFillTiers[${idx}].${rk}`);
      return c;
    });
  }
  if (doc.state.foamExtraTiers !== undefined) {
    if (!Array.isArray(doc.state.foamExtraTiers)) throw new Error('"foamExtraTiers" must be an array.');
    if (doc.state.foamExtraTiers.length > MAX_IMPORT_ARRAY_LEN) throw new Error(`"foamExtraTiers" exceeds max ${MAX_IMPORT_ARRAY_LEN} rows.`);
    out.foamExtraTiers = doc.state.foamExtraTiers.map((row, idx) => {
      if (!row || typeof row !== 'object' || Array.isArray(row)) throw new Error(`Foam tier #${idx + 1} must be an object.`);
      for (const fk of Object.keys(row)) if (!FOAM_TIER_KEYS.includes(fk)) throw new Error(`Unknown foamExtraTiers key "${fk}".`);
      const c = {};
      for (const fk of FOAM_TIER_KEYS) c[fk] = row[fk] === undefined ? '' : coerceScalarStrict(row[fk], `foamExtraTiers[${idx}].${fk}`);
      return c;
    });
  }
  if (doc.state.zones !== undefined) {
    if (!Array.isArray(doc.state.zones)) throw new Error('"zones" must be an array.');
    if (doc.state.zones.length > MAX_IMPORT_ARRAY_LEN) throw new Error(`"zones" exceeds max ${MAX_IMPORT_ARRAY_LEN} rows.`);
    out.zones = doc.state.zones.map((row, idx) => {
      if (!row || typeof row !== 'object' || Array.isArray(row)) throw new Error(`Zone #${idx + 1} must be an object.`);
      for (const zk of Object.keys(row)) if (!ZONE_KEYS.includes(zk)) throw new Error(`Unknown zone key "${zk}".`);
      const c = {};
      for (const zk of ZONE_KEYS) c[zk] = row[zk] === undefined ? '' : coerceScalarStrict(row[zk], `zones[${idx}].${zk}`);
      const zf = c.insulationForm || 'loose_fill';
      if (!VALID_FORMS.has(zf)) throw new Error(`Zone #${idx + 1} invalid insulationForm "${zf}".`);
      c.insulationForm = zf;
      if (c.heatFlowDirection && !VALID_HEAT_DIRS.has(c.heatFlowDirection)) {
        throw new Error(`Zone #${idx + 1} invalid heatFlowDirection "${c.heatFlowDirection}".`);
      }
      return c;
    });
  }
  return out;
}
