import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Footer, PageNumber } from 'docx';
import { Document, Packer, Paragraph, TextRun, AlignmentType, SectionType, FONT, blocksToDocx, blocksToHtml, numberingConfig, esc } from './lib.mjs';
import { meta, body, appendix, references } from './content.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.resolve(HERE, '..');
const A4 = { width: 11906, height: 16838 };
const M = { top: 1300, bottom: 1300, left: 1300, right: 1300 };
const CW = A4.width - M.left - M.right;
const heads = [...body, ...appendix].filter((b) => b.t === 'h1').map((b) => b.text);
const toc = [{ t: 'h1', text: 'Contents' }, { t: 'ul', items: [...heads.slice(0, body.filter((b) => b.t === 'h1').length), 'References', ...heads.slice(body.filter((b) => b.t === 'h1').length)] }];
const all = [...toc, ...body, { t: 'h1', text: 'References' }, { t: 'refs', items: references }, ...appendix];

const opt = { bodySize: 22, tableSize: 18, contentWidth: CW, headingStyle: 'report', figDir: HERE };
const footer = new Footer({ children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: 'PS Laser Web Platform — SDG Report · page ', font: FONT, size: 16 }), new TextRun({ children: [PageNumber.CURRENT], font: FONT, size: 16 })] })] });
const P = (text, o = {}) => new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: o.before || 0, after: o.after ?? 80 }, children: [new TextRun({ text, font: FONT, size: o.size || 22, bold: o.bold, italics: o.italics, color: o.color })] });
const cover = [
  P(meta.institute, { before: 1800, size: 24 }), P(meta.course, { size: 21, italics: true, after: 600 }),
  P(meta.title, { size: 50, bold: true, after: 120 }), P(meta.subtitle, { size: 28, color: 'B35900', after: 600 }),
  P('Prepared by', { italics: true }), ...meta.team.map((t) => P(t, { size: 24, after: 20 })),
  P(meta.guide, { before: 300, size: 22 }), P(meta.date, { before: 300, size: 22 }),
];
const doc = new Document({
  creator: 'PS Laser project team', title: meta.title, numbering: numberingConfig(22),
  styles: { default: { document: { run: { font: FONT, size: 22 } } } },
  sections: [
    { properties: { page: { size: A4, margin: M } }, footers: { default: footer }, children: cover },
    { properties: { type: SectionType.NEXT_PAGE, page: { size: A4, margin: M } }, footers: { default: footer }, children: blocksToDocx(all, opt) },
  ],
});
fs.writeFileSync(path.join(OUT, 'PSLaser_SDG_Report.docx'), await Packer.toBuffer(doc));

const html = `<!doctype html><html><head><meta charset="utf-8"><title>SDG Report</title><style>
@page{size:A4;margin:.9in;@bottom-center{content:"PS Laser Web Platform — SDG Report · page " counter(page);font:8pt 'Times New Roman'}}
body{font-family:'Times New Roman',serif;font-size:11pt;text-align:justify}
.cover{text-align:center;padding-top:110pt;break-after:page}.cover .t{font-size:26pt;font-weight:bold;margin:14pt 0 6pt}.cover .s{font-size:15pt;color:#b35900;margin-bottom:30pt}
h1{font-size:15pt;margin:16pt 0 6pt;break-after:avoid}h2{font-size:12pt;margin:10pt 0 3pt;break-after:avoid}p{margin:0 0 6pt;line-height:1.25}.note{background:#fff4e0;padding:3pt 5pt;font-style:italic}
ul,ol{margin:0 0 6pt;padding-left:18pt}li{margin-bottom:2pt}code{font-family:'Courier New',monospace;font-size:9pt}.tbl{margin:6pt 0 10pt}.cap{text-align:center;font-size:9.5pt;margin-bottom:2pt}
table{border-collapse:collapse;width:100%;font-size:9pt;text-align:left}th,td{border:.5pt solid #808080;padding:2pt 4pt;vertical-align:top}th{background:#e7e7e7}tr{break-inside:avoid}.refs{font-size:9.5pt}
</style></head><body><div class="cover"><div>${esc(meta.institute)}</div><div><i>${esc(meta.course)}</i></div><div class="t">${esc(meta.title)}</div><div class="s">${esc(meta.subtitle)}</div><div><i>Prepared by</i></div>${meta.team.map((t) => `<div>${esc(t)}</div>`).join('')}<div style="margin-top:16pt">${esc(meta.guide)}</div><div style="margin-top:10pt">${esc(meta.date)}</div></div>${blocksToHtml(all, { figDir: HERE })}</body></html>`;
fs.writeFileSync(path.join(HERE, 'sdg.html'), html);
console.log('built');
