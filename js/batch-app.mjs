// Offline RFC-4180 Batch CSV Controller for InsulCertLabel Local v1.0.1 (CSP connect-src 'none')
import { generateBatchPdf } from './cmyk-pdf-writer.mjs';
import { evaluateBatchCsv, getSampleAtticCsv, getSampleBagCsv } from './csv-batch.mjs';
import { downloadCsvText, downloadPdfBytes } from './export-utils.mjs';

const $ = (id) => document.getElementById(id);
let lastEval = null;

function currentMode() { return $('b-batchMode')?.value === 'bag_labels' ? 'bag_labels' : 'attic_cards'; }
function setStatus(msg) { const el = $('batch-status'); if (el) el.textContent = msg; }

function evaluateAndRender() {
  const mode = currentMode();
  const csv = $('csv-textarea')?.value || '';
  const res = evaluateBatchCsv(csv, mode);
  lastEval = res;

  const total = res.results.length;
  const pass = res.results.filter((r) => r.ok).length;
  const fail = total - pass;

  if ($('b-kpi-total')) $('b-kpi-total').textContent = String(total);
  if ($('b-kpi-pass')) $('b-kpi-pass').textContent = String(pass);
  if ($('b-kpi-fail')) $('b-kpi-fail').textContent = String(fail);
  const gKpi = $('b-kpi-gate');
  if (gKpi) {
    gKpi.textContent = res.ok ? 'READY' : 'BLOCKED';
    gKpi.className = `kpi-val ${res.ok ? 'ok' : 'err'}`;
  }

  const gBox = $('batch-gate-box');
  if (gBox) {
    gBox.className = `gate-box mt-10 ${res.ok ? 'ok' : 'err'}`;
    if (res.fatalError) gBox.textContent = `FATAL CSV ERROR: ${res.fatalError}`;
    else if (res.ok) gBox.textContent = `BATCH COMPLIANT — ${pass}/${total} rows passed 16 CFR Part 460 checks. Ready to export native DeviceCMYK PDF.`;
    else gBox.textContent = `BATCH BLOCKED — ${fail}/${total} row(s) failed compliance/physics gate. Fix every flagged row to unlock PDF export.`;
  }

  const tb = $('batch-tbody');
  if (tb) {
    tb.replaceChildren();
    for (const r of res.results) {
      const tr = document.createElement('tr');
      const cells = [
        String(r.rowNum),
        r.id,
        mode === 'attic_cards' ? '4x6 Attic Card' : 'Bag Label',
        r.summary || '—',
        r.ok ? 'Conservation PASS' : 'Check Failed',
        r.ok ? 'PASS' : 'BLOCKED',
        r.ok ? (r.warnings.map((w) => `[${w.code}] ${w.message}`).join('; ') || 'Clean') : r.errors.map((e) => `[${e.code}] ${e.message}`).join('; ')
      ];
      cells.forEach((txt, ci) => {
        const td = document.createElement('td');
        td.textContent = txt;
        if (ci === 5) td.className = r.ok ? 'ok' : 'err';
        tr.appendChild(td);
      });
      tb.appendChild(tr);
    }
  }

  if ($('btn-export-batch-pdf')) $('btn-export-batch-pdf').disabled = !res.ok;
  if ($('btn-export-batch-2up')) $('btn-export-batch-2up').disabled = !(res.ok && mode === 'attic_cards');
}

function loadSample() {
  const mode = currentMode();
  if ($('csv-textarea')) $('csv-textarea').value = mode === 'bag_labels' ? getSampleBagCsv() : getSampleAtticCsv();
  evaluateAndRender();
  setStatus(`Loaded 3-row ${mode === 'bag_labels' ? 'Bag Coverage' : '4x6 Attic Card'} sample CSV.`);
}

$('b-batchMode')?.addEventListener('change', () => { loadSample(); });
$('csv-textarea')?.addEventListener('input', () => { evaluateAndRender(); });
$('btn-load-sample')?.addEventListener('click', () => { loadSample(); });
$('btn-dl-template')?.addEventListener('click', () => {
  const mode = currentMode();
  const txt = mode === 'bag_labels' ? getSampleBagCsv() : getSampleAtticCsv();
  downloadCsvText(txt, `insulcertlabel-${mode}-template.csv`);
  setStatus(`Downloaded ${mode} RFC-4180 CSV template.`);
});
$('input-csv-file')?.addEventListener('change', async (ev) => {
  const f = ev.target.files?.[0]; ev.target.value = '';
  if (!f) return;
  try {
    if ($('csv-textarea')) $('csv-textarea').value = await f.text();
    evaluateAndRender();
    setStatus(`Loaded local CSV file: ${f.name}`);
  } catch (err) { setStatus(`File read error: ${err.message}`); }
});
$('btn-export-batch-pdf')?.addEventListener('click', () => {
  try {
    if (!lastEval || !lastEval.ok) throw new Error('Batch is not compliant.');
    const bytes = generateBatchPdf(lastEval.results.map((r) => r.layout), { twoUpLetter: false });
    downloadPdfBytes(bytes, `insulcertlabel-batch-${lastEval.batchMode}-${lastEval.results.length}rows-cmyk.pdf`);
    setStatus(`Exported ${lastEval.results.length}-page DeviceCMYK Batch PDF.`);
  } catch (err) { setStatus(`Batch PDF error: ${err.message}`); }
});
$('btn-export-batch-2up')?.addEventListener('click', () => {
  try {
    if (!lastEval || !lastEval.ok || lastEval.batchMode !== 'attic_cards') throw new Error('2-Up export requires compliant attic_cards batch.');
    const bytes = generateBatchPdf(lastEval.results.map((r) => r.layout), { twoUpLetter: true });
    downloadPdfBytes(bytes, `insulcertlabel-batch-attic-2up-letter-cmyk.pdf`);
    setStatus(`Exported 2-Up US Letter 4x6 Attic Cards Batch PDF.`);
  } catch (err) { setStatus(`Batch 2-Up PDF error: ${err.message}`); }
});

loadSample();
