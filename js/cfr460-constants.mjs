// Exact Verbatim US FTC 16 CFR Part 460 Statutory Constants (eCFR verified 2026-12-22)
export const APP_VERSION = '1.0.1';
export const CIVIL_PENALTY_MAX_USD = 53088; // 16 CFR §1.98(d), 90 FR 5581
export const CONSERVATION_TOLERANCE = 0.015; // 1.5% tolerance on mass/bag conservation
export const MANDATORY_LOOSE_FILL_R = [13, 19, 22, 30, 38, 49];

export const COPYRIGHT_NOTICE = '© 2026 DeepFundAI · Original Work. All Rights Reserved. Unauthorized mirroring, scraping, or redistribution is prohibited.';

export const STATUTORY_TEXT = {
  c460_12_c: 'R means resistance to heat flow. The higher the R-value, the greater the insulating power.',
  c460_12_d: 'To get the marked R-value, it is essential that this insulation be installed properly. If you do it yourself, follow the instructions carefully.',
  c460_12_e: 'To get the marked R-value, it is essential that this insulation be installed properly. If you do it yourself, get instructions and follow them carefully. Instructions do not come with this package.',
  c460_13_d_airDuct: 'The R-value of this insulation varies depending on how much it is compressed during installation.',
  c460_13_e_title: 'READ THIS BEFORE YOU BUY',
  c460_13_e_subtitle: 'What You Should Know About R-values',
  c460_13_e_paragraphs: [
    'The chart shows the R-value of this insulation. R means resistance to heat flow. The higher the R-value, the greater the insulating power. Compare insulation R-values before you buy.',
    "There are other factors to consider. The amount of insulation you need depends mainly on the climate you live in. Also, your fuel savings from insulation will depend upon the climate, the type and size of your house, the amount of insulation already in your house, your fuel use patterns and family size, proper installation of your insulation, and how tightly your house is sealed against air leaks. If you buy too much insulation, it will cost you more than what you'll save on fuel.",
    'To get the marked R-value, it is essential that this insulation be installed properly.'
  ],
  c460_17_noAddRule: '16 CFR § 460.17: Coverage areas and R-values for different parts of the house are listed separately and MUST NOT be added together. Do not multiply R-value per inch by installed thickness.'
};

export const PRODUCT_FORMS = [
  { id: 'loose_fill', label: 'Loose-Fill (Cellulose / Fiberglass / Mineral Wool)', cite: '§460.12(b)(2)', headingDefault: 'cellulose loose-fill' },
  { id: 'batts_blankets', label: 'Batts & Blankets (Rolls / Sheets)', cite: '§460.12(b)(1)', headingDefault: 'fiberglass batt' },
  { id: 'boardstock', label: 'Rigid Boardstock (XPS / EPS / Polyiso)', cite: '§460.12(b)(3)', headingDefault: 'rigid foam boardstock' },
  { id: 'reflective', label: 'Reflective Insulation (Foil / Multi-Layer)', cite: '§460.12(b)(4)', headingDefault: 'reflective foil' },
  { id: 'reflective_faced', label: 'Reflective-Faced Composite Material', cite: '§460.12(b)(5)', headingDefault: 'reflective-faced boardstock' },
  { id: 'air_duct', label: 'Air Duct Insulation (Wrap / Board)', cite: '§460.12(b)(6)', headingDefault: 'air duct' },
  { id: 'foamed_in_place', label: 'Foamed-in-Place Spray Foam (Fact Sheet §460.13(c)(1))', cite: '§460.13(c)(1)', headingDefault: 'foamed-in-place polyurethane' }
];

export const VALID_FORMS = new Set(PRODUCT_FORMS.map((p) => p.id));
export const VALID_MODES = new Set(['bag_label', 'fact_sheet', 'attic_card']);
export const VALID_HEAT_DIRS = new Set(['Up', 'Down', 'Horizontal']);
export const VALID_BASE_FORMS = new Set(['batts_blankets', 'boardstock']);

export const FIELD_LIMITS = {
  skuId: 40,
  productName: 80,
  insulationTypeDesc: 64,
  manufacturerName: 80,
  manufacturerAddress: 120,
  logoText: 28,
  blowingMachine: 80,
  machineSettings: 120,
  singleDirectionQualifier: 140,
  systemRConditions: 140,
  compressedWallDisclosure: 140,
  installerName: 80,
  installerAddress: 120,
  installerLicense: 40,
  customerName: 80,
  jobAddress: 120,
  permitNumber: 40,
  climateZone: 24,
  zoneLocation: 40,
  zoneType: 64,
  zoneManufacturer: 64,
  zoneProduct: 64
};

export const ANTI_ENDORSEMENT_RE = [
  /\bFTC[\s\-/]+(?:approved|certified|endorsed|verified|compliant\s+seal)\b/i,
  /\b(?:government|federal|DOE|EPA|IECC|ICC|ASTM)[\s\-/]+(?:approved|certified|endorsed)\b/i,
  /\bapproved[\s\-/]+by[\s\-/]+(?:the\s+)?(?:FTC|DOE|IECC|ICC)\b/i
];

export const PROHIBITED_LINEAR_RE = [
  /\bR[\s\-/]*value\s+per\s+inch\s*(?:x|\*|times|multiplied)/i,
  /\bR\s*\/\s*in(?:ch)?\s*(?:x|\*|×)/i,
  /\bmultiply(?:ing)?\s+(?:the\s+)?R[\s\-]*value\s+(?:for\s+one|per)\s+inch\b/i
];
