// Exact 1:1 Inch Vector SVG Renderer for InsulCertLabel Local v1.0.1
// Consumes the exact same panel geometry as cmyk-pdf-writer.mjs (100% WYSIWYG parity, DOMParser safe)

const SVG_COLORS = {
  black: '#000000',
  white: '#FFFFFF',
  navy: '#0F294A',
  amber: '#B45309',
  slate: '#475569',
  rule: '#94A3B8',
  softBg: '#F1F5F9',
  headerBg: '#0F294A',
  tintWarm: '#FFFBEB'
};

function escXml(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');
}

function n(v) { return Number(v).toFixed(2); }

export function renderLayoutSvg(layout) {
  const { widthPt, heightPt, widthIn, heightIn } = layout.metrics;
  const p = layout.panel;
  const parts = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${widthIn}in" height="${heightIn}in" viewBox="0 0 ${n(widthPt)} ${n(heightPt)}">`
  ];

  for (const r of p.rects) {
    const fill = r.fill ? (SVG_COLORS[r.fill] || '#000000') : 'none';
    const stroke = r.stroke ? (SVG_COLORS[r.stroke] || '#000000') : 'none';
    const dash = r.dash ? ` stroke-dasharray="${escXml(r.dash)}"` : '';
    parts.push(`<rect x="${n(r.x)}" y="${n(r.y)}" width="${n(r.w)}" height="${n(r.h)}" fill="${fill}" stroke="${stroke}" stroke-width="${n(r.sw || 0.65)}"${dash}/>`);
  }
  for (const l of p.lines) {
    const stroke = SVG_COLORS[l.color] || '#000000';
    const dash = l.dash ? ` stroke-dasharray="${escXml(l.dash)}"` : '';
    parts.push(`<line x1="${n(l.x1)}" y1="${n(l.y1)}" x2="${n(l.x2)}" y2="${n(l.y2)}" stroke="${stroke}" stroke-width="${n(l.sw || 0.5)}"${dash}/>`);
  }
  for (const t of p.texts) {
    const anchor = t.align === 'center' ? 'middle' : t.align === 'right' ? 'end' : 'start';
    const fill = SVG_COLORS[t.color] || '#000000';
    const weight = t.bold ? '700' : '400';
    parts.push(`<text x="${n(t.x)}" y="${n(t.y)}" font-family="Helvetica,Arial,sans-serif" font-size="${n(t.fs)}" font-weight="${weight}" fill="${fill}" text-anchor="${anchor}">${escXml(t.text)}</text>`);
  }

  parts.push('</svg>');
  return parts.join('\n');
}
