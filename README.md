# InsulCertLabel Local v1.0.1

> **Release Status**: Free local offline preview (`salesEnabled: false`, `checkoutEnabled: false`, `proUnlocked: false`). Zero server uploads, zero cookies, zero external CDNs (`CSP connect-src 'none'`).

100% browser-local, zero-upload **US FTC 16 CFR Part 460** (Home Insulation R-Value Rule) prepress workbench for insulation manufacturers, private-label converters, building-supply distributors, and residential insulation contractors.

## Key Capabilities
- **Bag & Package Labels (`16 CFR §460.12`)**: Supports all 6 material forms (`loose_fill`, `batts_blankets`, `boardstock`, `reflective`, `reflective_faced`, `air_duct`). Enforces the 6 mandatory loose-fill R-Value tiers (`R-13`, `R-19`, `R-22`, `R-30`, `R-38`, `R-49`), prohibits linear `R/in x thickness` extrapolation, validates weight-area physics (`<= 1.5%` tolerance) and strict monotonicity, and renders exact statutory `§460.12(c)-(e)` disclosures.
- **1-Page FTC Fact Sheet (`16 CFR §460.13` & `§460.14`)**: Enforces the statutory `"Do not add anything else"` layout discipline, prints the verbatim `§460.13(e)` `"READ THIS BEFORE YOU BUY"` / `"What You Should Know About R-values"` boxed notice at `>= 12.0 pt` with `100% Tz` horizontal scaling, and exports standalone zero-tracker static HTML for ecommerce near-price disclosures (`§460.14`).
- **Contractor Receipt & 4x6 IECC Attic Certification Card (`16 CFR §460.17` & `§460.16`)**: Isolates house zones (Attic, Sidewalls, Crawlspace, Floor, Cathedral Ceiling) without ever summing cross-zone areas or R-Values, hard-blocks under-bagged installations (`UNDER_BAGGED_DEFICIT` whenever `bags_used * max_coverage_per_bag < coverage_area`), and outputs 1-up 4x6" cards, 2-up US Letter cut sheets, and US Letter contractor receipts.
- **Native Prepress & Batch CSV**: Generates pure vector `DeviceCMYK` PDFs (`0` RGB, `100% Tz`), vector SVGs, and validates up to 100 RFC-4180 CSV rows locally with zero third-party libraries or network calls (`CSP connect-src 'none'`).

## Local Preview & Offline Usage
Serve this directory from any static HTTP server (no build step or external dependencies required):

```bash
npx serve .
# or
python -m http.server 8080
```

Then open `http://localhost:8080/` in a modern desktop or mobile browser. Routes:
- `/` — Interactive Bag Label, Fact Sheet, and 4x6 Attic Card & Receipt Workbench
- `/batch-csv/` — Offline RFC-4180 Multi-Site / Multi-SKU Batch Validator & CMYK PDF Builder
- `/ftc-460-guide/` — Primary-Source `16 CFR Part 460` & `§1.98(d)` Clause Reference Guide

## Regulatory Scope & Disclaimer
InsulCertLabel Local is an independent offline prepress and arithmetic verification utility implementing public-domain **16 CFR Part 460** rules. It is **not** affiliated with, endorsed by, or approved by the U.S. Federal Trade Commission (FTC), ICC/IECC, or any state building code authority, and does not constitute legal advice. It does **not** replace accredited laboratory thermal testing under **ASTM C518 / C177 / C687 / C1363** or on-site municipal building-code (IECC) inspection.

## Copyright & Intellectual Property Notice
© 2026 DeepFundAI · Original Work. All Rights Reserved. Unauthorized mirroring, scraping, or redistribution is prohibited.
