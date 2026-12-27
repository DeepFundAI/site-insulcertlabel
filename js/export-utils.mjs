// Offline Blob Download & DOMParser SVG Helpers for InsulCertLabel Local v1.0.1
export function sanitizeFilename(name) {
  const clean = String(name || 'insulcertlabel').toLowerCase().replace(/[^a-z0-9._-]+/g, '-').replace(/^-+|-+$/g, '');
  return (clean || 'insulcertlabel').slice(0, 48);
}

function triggerBlobDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function downloadPdfBytes(bytes, filename) { triggerBlobDownload(new Blob([bytes], { type: 'application/pdf' }), filename); }
export function downloadSvgFile(svgText, filename) { triggerBlobDownload(new Blob([svgText], { type: 'image/svg+xml;charset=utf-8' }), filename); }
export function downloadHtmlFile(htmlText, filename) { triggerBlobDownload(new Blob([htmlText], { type: 'text/html;charset=utf-8' }), filename); }
export function downloadJsonFile(obj, filename) { triggerBlobDownload(new Blob([JSON.stringify(obj, null, 2)], { type: 'application/json;charset=utf-8' }), filename); }
export function downloadCsvText(csvText, filename) { triggerBlobDownload(new Blob([csvText], { type: 'text/csv;charset=utf-8' }), filename); }

export function mountSvgSafely(containerEl, svgText) {
  if (!containerEl) return;
  const doc = new DOMParser().parseFromString(svgText, 'image/svg+xml');
  if (doc.querySelector('parsererror') || !doc.documentElement) {
    containerEl.textContent = 'SVG preview parse error.';
    return;
  }
  containerEl.replaceChildren(document.importNode(doc.documentElement, true));
}
