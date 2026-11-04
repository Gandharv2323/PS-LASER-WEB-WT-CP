// Builds docs/guide/PSLaser_Unit_Guide.html (single-file page for the Artifact tool).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { units, overview, overrides } from './content.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.resolve(HERE, '..', 'PSLaser_Unit_Guide.html');
const SYL = path.resolve(HERE, '..', '..', 'syllabus');
const files = JSON.parse(fs.readFileSync(path.join(HERE, 'files.json'), 'utf8'));

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const md = (s) => esc(s).replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1');

// ---- parse markdown tables of a unit doc -------------------------------------------------------------------------
function tables(file) {
  const lines = fs.readFileSync(path.join(SYL, file), 'utf8').split(/\r?\n/);
  const out = []; let heading = ''; let cur = null;
  for (const l of lines) {
    if (/^#{2,3} /.test(l)) heading = l.replace(/^#+\s*/, '');
    if (l.startsWith('|')) {
      if (!cur) { cur = { heading, rows: [] }; out.push(cur); }
      const cells = l.replace(/\\\|/g, '\u0001').replace(/^\||\|\s*$/g, '').split('|').map((c) => c.replace(/\u0001/g, '|').trim());
      if (cells.every((c) => /^:?-{2,}:?$/.test(c))) continue;
      cur.rows.push(cells);
    } else cur = null;
  }
  return out;
}
const docs = {
  'u1-php': ['unit-1-php.md'], 'u1-laravel': ['unit-1-laravel.md'], 'u2': ['unit-2-react.md'],
  'u3': ['unit-3-servlet-jsp.md'], 'u4': ['unit-4-spring-boot.md'], 'u5': ['unit-5-advanced-react.md'], 'u6': ['unit-6-node.md'],
};
const skipHeading = /Verification|Verified|Endpoints \(|^Tests/i;

function tableHtml(t) {
  const [head, ...rows] = t.rows;
  return `<div class="tw"><table class="topics"><thead><tr>${head.map((h) => `<th>${md(h)}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr data-s="${esc(r.join(' ').toLowerCase())}">${r.map((c) => `<td>${md(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}

// ---- file index --------------------------------------------------------------------------------------------------
function kind(p) {
  const f = p.toLowerCase();
  if (/\.(png|jpe?g|gif|ico|svg|webp|jar|war|mp4|woff2?)$/.test(f)) return 'asset';
  if (/(^|\/)(tests?|__tests__)\//.test(f) || /test\.(java|js|php|tsx?)$/.test(f) || /\.test\./.test(f)) return 'test';
  if (/\.blade\.php$|\.jsp$|\.jspf$|\.html$|\.tsx$|\.jsx$|\/templates\/|\/views\//.test(f)) return 'view';
  if (/controller|servlet|\/routes\/|route\.ts|\/web\//.test(f)) return 'route';
  if (/\/models?\/|\/domain\/|entity|slice|store/.test(f)) return 'model';
  if (/\.(json|ya?ml|xml|properties|tld|env\.example|toml)$|config|\.env|dockerfile|\.bat$|\.sh$|artisan|mvnw|\.gitignore|\.gitattributes|\.editorconfig|\.dockerignore|\.htaccess/.test(f)) return 'config';
  if (/\.md$/.test(f)) return 'doc';
  if (/\.sql$/.test(f)) return 'data';
  if (/\.css$/.test(f)) return 'style';
  return 'code';
}
const KIND_LABEL = { asset: 'asset', test: 'test', view: 'view', route: 'controller', model: 'model/state', config: 'config', doc: 'doc', data: 'sql', style: 'style', code: 'code' };

function fileIndex(scope, folderPrefix) {
  const list = files[scope];
  const ov = overrides[scope] || {};
  const rel = (p) => (scope === 'u5' || scope === 'shared') ? p : p.replace(folderPrefix + '/', '');
  const groups = new Map();
  for (const f of list) {
    const r = rel(f.path);
    const dir = r.includes('/') ? r.slice(0, r.lastIndexOf('/')) : '(root)';
    if (!groups.has(dir)) groups.set(dir, []);
    groups.get(dir).push({ ...f, r });
  }
  let html = ''; let count = 0;
  for (const [dir, arr] of [...groups.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
    const bins = arr.filter((x) => x.bin && !/\.(jar|war)$/.test(x.r));
    const rest = arr.filter((x) => !bins.includes(x));
    html += `<tr class="dirrow" data-dir="1"><td colspan="4">${esc(dir)}/</td></tr>`;
    for (const x of rest.sort((a, b) => a.r.localeCompare(b.r))) {
      const base = x.r.slice(x.r.lastIndexOf('/') + 1);
      let purpose = ov[x.r] ?? ov[base] ?? x.purpose;
      if (!purpose) purpose = /\.jar$/.test(x.r) ? 'Library jar needed at build or run time.' : 'Supporting file.';
      const k = kind(x.r);
      count += 1;
      html += `<tr data-s="${esc((x.r + ' ' + purpose).toLowerCase())}"><td class="fn"><span class="p">${esc(base)}</span></td><td><span class="k k-${k}">${KIND_LABEL[k]}</span></td><td class="ln">${x.lines || ''}</td><td>${md(purpose)}</td></tr>`;
    }
    if (bins.length) {
      count += bins.length;
      html += `<tr data-s="${esc((dir + ' ' + bins.map((b) => b.r).join(' ')).toLowerCase())}"><td class="fn"><span class="p">${bins.length} file${bins.length > 1 ? 's' : ''}</span></td><td><span class="k k-asset">asset</span></td><td class="ln"></td><td>Image or binary assets: <span class="muted">${esc(bins.map((b) => b.r.slice(b.r.lastIndexOf('/') + 1)).join(', '))}</span></td></tr>`;
    }
  }
  return { html: `<div class="tw"><table class="files"><thead><tr><th>File</th><th>Kind</th><th class="ln">Lines</th><th>What it does</th></tr></thead><tbody>${html}</tbody></table></div>`, count };
}

// ---- sections ----------------------------------------------------------------------------------------------------
let navHtml = `<a href="#overview" data-t="overview">Overview</a>`;
let sections = '';
const unitRows = [];

for (const u of units) {
  const fi = fileIndex(u.scope, u.folder);
  const tbls = (docs[u.id] || []).flatMap(tables).filter((t) => !skipHeading.test(t.heading) && t.rows.length > 2);
  const label = u.id === 'u1-php' ? 'I · PHP' : u.id === 'u1-laravel' ? 'I · Laravel' : u.tag.replace('Unit ', '') + ' · ' + u.part;
  navHtml += `<a href="#${u.id}" data-t="${u.id}">${esc(label)}</a>`;
  unitRows.push({ u, count: fi.count });
  sections += `
<section id="${u.id}" class="sec" hidden>
  <header class="unithead">
    <div class="tag">${esc(u.tag)} <span>${esc(u.hours)}</span></div>
    <h2>${esc(u.title)}</h2>
    <div class="meta"><span>Folder <code>${esc(u.folder)}</code></span><span>Port <code>${esc(u.port)}</code></span><span>${fi.count} files</span></div>
  </header>
  <blockquote class="syl"><b>Syllabus</b> ${esc(u.syllabus)}</blockquote>
  <h3>What we built</h3><p class="lead">${esc(u.built)}</p>
  <h3>How a request flows</h3>
  <ol class="flow">${u.flow.map((s) => `<li>${esc(s)}</li>`).join('')}</ol>
  <h3>Concepts to explain</h3>
  <div class="cards">${u.concepts.map((c) => `<article class="card"><h4>${esc(c.t)}</h4><p>${esc(c.d)}</p><div class="where">${esc(c.f)}</div></article>`).join('')}</div>
  <h3>Syllabus topic → code <span class="hint">file:line from the build notes; lines can shift by a few</span></h3>
  ${tbls.map((t) => `<h5>${md(t.heading)}</h5>${tableHtml(t)}`).join('') || '<p class="muted">See the concept cards above.</p>'}
  <h3>Every file</h3>
  ${fi.html}
  <h3>Run it</h3>
  <pre class="run"><code>${esc(u.run.join('\n'))}</code></pre>
  <h3>Say it in 90 seconds</h3><p class="say">${esc(u.script)}</p>
  <h3>Viva questions</h3>
  <div class="qa">${u.viva.map(([q, a]) => `<details data-s="${esc((q + ' ' + a).toLowerCase())}"><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}</div>
</section>`;
}

// shared section
{
  const fi = fileIndex('shared', '');
  navHtml += `<a href="#shared" data-t="shared">DB + contract</a><a href="#viva" data-t="viva">Viva bank</a>`;
  sections += `
<section id="shared" class="sec" hidden>
  <header class="unithead"><div class="tag">All units</div><h2>Shared database and contract</h2>
  <div class="meta"><span>Folder <code>services/</code></span><span>${fi.count} files</span></div></header>
  <p class="lead">Every unit reads the same MySQL database <code>pslaser</code> and obeys one written contract. This is why the same input gives the same price in PHP, Java, TypeScript and Node.js. The contract fixes the 11 tables, the JWT (HS256, 8 hours, claims sub, email, role), the estimate formula, the REST endpoints and the allowed CORS origins.</p>
  ${fi.html}
</section>
<section id="viva" class="sec" hidden>
  <header class="unithead"><div class="tag">Preparation</div><h2>Viva bank</h2><div class="meta"><span>Short answers for every unit. Use the search box to filter.</span></div></header>
  ${units.map((u) => `<h3>${esc(u.tag)} · ${esc(u.part)}</h3><div class="qa">${u.viva.map(([q, a]) => `<details data-s="${esc((q + ' ' + a + ' ' + u.part).toLowerCase())}"><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}</div>`).join('')}
</section>`;
}

// overview
const overviewHtml = `
<section id="overview" class="sec">
  <header class="hero"><div class="tag">CS3111 Web Technologies · AY 2026-27</div><h1>${esc(overview.title)}</h1><p class="sub">${esc(overview.sub)}</p></header>
  <p class="lead">${esc(overview.pitch)}</p>
  <h3>The six units and where they live</h3>
  <div class="tw"><table class="units"><thead><tr><th>Unit</th><th>Technology</th><th>What it does in PS Laser</th><th>Port</th><th>Folder</th><th>Files</th></tr></thead><tbody>
  ${unitRows.map(({ u, count }) => `<tr data-s="${esc((u.tag + u.part + u.built).toLowerCase())}"><td><a href="#${u.id}">${esc(u.tag)}</a></td><td>${esc(u.part)}</td><td>${esc(u.built.split('. ')[0])}.</td><td><code>${esc(u.port)}</code></td><td><code>${esc(u.folder)}</code></td><td class="ln">${count}</td></tr>`).join('')}
  </tbody></table></div>
  <h3>How the pieces connect</h3>
  <pre class="mermaid">${esc(overview.flowMermaid)}</pre>
  <h3>Saturday plan: two minutes per unit</h3>
  <ol class="plan">${units.map((u) => `<li><b>${esc(u.tag)} · ${esc(u.part)}.</b> ${esc(u.script)}</li>`).join('')}</ol>
  <h3>Words you will use</h3>
  <dl class="gl">${overview.glossary.map(([t, d]) => `<div><dt>${esc(t)}</dt><dd>${esc(d)}</dd></div>`).join('')}</dl>
  <h3>Say these plainly if asked</h3>
  <ul class="honest">${overview.honest.map((h) => `<li>${esc(h)}</li>`).join('')}</ul>
  <p class="muted foot">Source: this repository (docs/syllabus, service READMEs, the code itself). Lab practicals are not covered here. File descriptions come from each file's own header comment, with short notes added where a file has none.</p>
</section>`;

// ---- page ---------------------------------------------------------------------------------------------------------
const css = `
/* Layout concept: an engineering title block. Steel-blue ink on cool paper, PS Laser orange used only for marks that matter. */
:root{--bg:#f1f4f6;--surface:#ffffff;--ink:#14232b;--muted:#586a75;--line:#d5dce1;--steel:#1f4a60;--accent:#c25a00;--accent-soft:#fdeedd;--code:#e9eef2;--chip:#e3eaef;--shadow:0 1px 0 rgba(20,35,43,.06);--head-bg:#14303f;--head-ink:#f2f6f8}
@media (prefers-color-scheme:dark){:root:not([data-theme="light"]){--bg:#0e1a21;--surface:#15252e;--ink:#e5edf1;--muted:#97aab5;--line:#29404c;--steel:#8cc0d8;--accent:#ff9a3d;--accent-soft:#2c2316;--code:#1b303b;--chip:#1f3541;--shadow:none;--head-bg:#0b141a;--head-ink:#e5edf1;color-scheme:dark}}
:root[data-theme="dark"]{--bg:#0e1a21;--surface:#15252e;--ink:#e5edf1;--muted:#97aab5;--line:#29404c;--steel:#8cc0d8;--accent:#ff9a3d;--accent-soft:#2c2316;--code:#1b303b;--chip:#1f3541;--shadow:none;--head-bg:#0b141a;--head-ink:#e5edf1;color-scheme:dark}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.55 'Barlow',system-ui,'Segoe UI',Arial,sans-serif;padding-left:max(16px,env(safe-area-inset-left,0px));padding-right:max(16px,env(safe-area-inset-right,0px))}
code,pre,.p{font-family:'JetBrains Mono',ui-monospace,Consolas,monospace}
code{background:var(--code);padding:1px 5px;border-radius:4px;font-size:.86em;overflow-wrap:anywhere}
a{color:var(--steel)}
.wrap{max-width:1100px;margin:0 auto;padding-block:0 56px}
.bar{position:sticky;top:env(safe-area-inset-top,0px);z-index:20;background:var(--head-bg);margin-inline:calc(-1 * max(16px,env(safe-area-inset-left,0px)));padding:10px max(16px,env(safe-area-inset-left,0px)) 0;border-bottom:3px solid var(--accent)}
body::before{content:"";position:fixed;inset:0 0 auto;height:env(safe-area-inset-top,0px);background:var(--head-bg);z-index:30}
.bar .row{max-width:1100px;margin:0 auto;display:flex;gap:12px;align-items:center;flex-wrap:wrap;padding-bottom:8px}
.brand{font:600 17px/1 'Barlow Semi Condensed','Barlow',sans-serif;letter-spacing:.06em;text-transform:uppercase;color:var(--head-ink)}
.brand b{color:#ff9a3d}
.search{flex:1 1 220px;min-width:0}
.search input{width:100%;padding:8px 12px;border-radius:6px;border:1px solid #35566a;background:#0e2230;color:var(--head-ink);font:inherit}
.search input::placeholder{color:#8fa9b8}
.tabs{max-width:1100px;margin:0 auto;display:flex;gap:2px;overflow-x:auto;scrollbar-width:thin}
.tabs a{white-space:nowrap;padding:9px 13px;color:#b9cbd6;text-decoration:none;font-weight:500;font-size:14.5px;border-bottom:3px solid transparent;margin-bottom:-3px}
.tabs a:hover{color:#fff}
.tabs a.on{color:#fff;border-bottom-color:#ff9a3d}
.sec{padding-top:26px}
.hero{padding:10px 0 4px}
.tag{font:600 12.5px/1 'Barlow Semi Condensed','Barlow',sans-serif;text-transform:uppercase;letter-spacing:.12em;color:var(--accent)}
.tag span{color:var(--muted);margin-left:8px;letter-spacing:.06em}
h1{font:700 clamp(30px,5vw,46px)/1.05 'Barlow Semi Condensed','Barlow',sans-serif;margin:8px 0 8px;text-wrap:balance}
h2{font:700 clamp(25px,3.6vw,34px)/1.1 'Barlow Semi Condensed','Barlow',sans-serif;margin:6px 0 8px;text-wrap:balance}
h3{font:600 20px/1.2 'Barlow Semi Condensed','Barlow',sans-serif;margin:34px 0 10px;padding-top:12px;border-top:1px solid var(--line);display:flex;gap:10px;align-items:baseline;flex-wrap:wrap}
h3 .hint{font:400 13px/1.3 'Barlow',sans-serif;color:var(--muted)}
h4{margin:0 0 6px;font:600 17px/1.25 'Barlow Semi Condensed','Barlow',sans-serif}
h5{margin:18px 0 6px;font:600 14px/1.3 'Barlow',sans-serif;color:var(--muted);text-transform:uppercase;letter-spacing:.06em}
.sub{color:var(--muted);font-size:18px;margin:0 0 12px;max-width:62ch}
.lead{font-size:17.5px;max-width:72ch;margin:6px 0 8px}
.meta{display:flex;gap:6px 18px;flex-wrap:wrap;color:var(--muted);font-size:14.5px}
.syl{margin:16px 0 0;padding:10px 14px;background:var(--accent-soft);border-left:4px solid var(--accent);border-radius:0 6px 6px 0;font-size:15px;max-width:80ch}
.syl b{color:var(--accent);text-transform:uppercase;letter-spacing:.08em;font-size:12px;margin-right:8px}
ol.flow{margin:0;padding-left:0;list-style:none;counter-reset:s;display:grid;gap:8px;max-width:80ch}
ol.flow li{counter-increment:s;position:relative;padding:8px 12px 8px 44px;background:var(--surface);border:1px solid var(--line);border-radius:6px}
ol.flow li::before{content:counter(s);position:absolute;left:10px;top:8px;width:24px;height:24px;border-radius:50%;background:var(--steel);color:var(--surface);display:grid;place-items:center;font:600 13px/1 'Barlow',sans-serif}
.cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,320px),1fr));gap:14px}
.card{background:var(--surface);border:1px solid var(--line);border-radius:8px;padding:14px 16px;min-width:0;box-shadow:var(--shadow)}
.card p{margin:0 0 10px;font-size:15.5px}
.where{font:12.5px/1.45 'JetBrains Mono',monospace;color:var(--steel);overflow-wrap:anywhere}
.tw{overflow-x:auto;background:var(--surface);border:1px solid var(--line);border-radius:8px}
table{border-collapse:collapse;width:100%;font-size:14.5px}
th{position:sticky;top:0;background:var(--chip);text-align:left;font:600 12.5px/1.2 'Barlow',sans-serif;text-transform:uppercase;letter-spacing:.06em;color:var(--muted);padding:9px 12px;white-space:nowrap}
td{padding:8px 12px;border-top:1px solid var(--line);vertical-align:top;min-width:0}
table.topics td:first-child{font-weight:500}
table.units td code{white-space:nowrap}
table.units td:first-child{white-space:nowrap}
table.topics td{overflow-wrap:anywhere}
table.files td.fn{white-space:nowrap;font-size:13px}
table.files td.fn .p{font-weight:600;color:var(--ink)}
td.ln,th.ln{text-align:right;color:var(--muted);font-variant-numeric:tabular-nums;white-space:nowrap}
tr.dirrow td{background:var(--chip);font:600 12.5px/1.3 'JetBrains Mono',monospace;color:var(--steel);border-top:1px solid var(--line);padding:6px 12px}
.k{display:inline-block;padding:1px 8px;border-radius:99px;font:600 11.5px/1.6 'Barlow',sans-serif;text-transform:uppercase;letter-spacing:.05em;background:var(--chip);color:var(--muted)}
.k-controller,.k-route{background:#dbeaf3;color:#164a66}.k-view{background:#e5ecdc;color:#3b5420}.k-test{background:#f3e2e9;color:#7a2b48}.k-config{background:#ece6f3;color:#52397a}.k-model\\/state{background:#f6ead2;color:#775010}
@media (prefers-color-scheme:dark){:root:not([data-theme="light"]) .k-controller,:root:not([data-theme="light"]) .k-route{background:#1c3c4d;color:#a9d6ec}:root:not([data-theme="light"]) .k-view{background:#2a3a1f;color:#bfe0a0}:root:not([data-theme="light"]) .k-test{background:#442033;color:#f0b3cb}:root:not([data-theme="light"]) .k-config{background:#33284a;color:#cdb8f0}:root:not([data-theme="light"]) .k-model\\/state{background:#3e3017;color:#f0cf8d}}
:root[data-theme="dark"] .k-controller,:root[data-theme="dark"] .k-route{background:#1c3c4d;color:#a9d6ec}:root[data-theme="dark"] .k-view{background:#2a3a1f;color:#bfe0a0}:root[data-theme="dark"] .k-test{background:#442033;color:#f0b3cb}:root[data-theme="dark"] .k-config{background:#33284a;color:#cdb8f0}:root[data-theme="dark"] .k-model\\/state{background:#3e3017;color:#f0cf8d}
.k-model{background:#f6ead2;color:#775010}
@media (prefers-color-scheme:dark){:root:not([data-theme="light"]) .k-model{background:#3e3017;color:#f0cf8d}}
:root[data-theme="dark"] .k-model{background:#3e3017;color:#f0cf8d}
.muted{color:var(--muted)}
pre.run{background:#0f2430;color:#d8e8f0;padding:14px 16px;border-radius:8px;overflow-x:auto;font-size:13.5px;line-height:1.6;margin:0}
pre.run code{background:none;padding:0;color:inherit}
.say{max-width:76ch;background:var(--surface);border:1px solid var(--line);border-left:4px solid var(--steel);padding:12px 16px;border-radius:0 8px 8px 0;margin:0}
.qa{display:grid;gap:8px;max-width:84ch}
details{background:var(--surface);border:1px solid var(--line);border-radius:8px;padding:0}
summary{cursor:pointer;padding:10px 14px;font-weight:600;list-style:none}
summary::-webkit-details-marker{display:none}
summary::before{content:"+";display:inline-block;width:20px;color:var(--accent);font-weight:700}
details[open] summary::before{content:"\\2212"}
details p{margin:0;padding:0 14px 12px 34px;color:var(--ink)}
ol.plan{margin:0;padding-left:22px;display:grid;gap:10px;max-width:84ch}
dl.gl{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,300px),1fr));gap:12px;margin:0}
dl.gl div{background:var(--surface);border:1px solid var(--line);border-radius:8px;padding:10px 14px}
dl.gl dt{font-weight:600;color:var(--steel)}dl.gl dd{margin:2px 0 0;font-size:15px}
ul.honest{max-width:80ch;padding-left:20px}
.foot{font-size:14px;margin-top:30px}
pre.mermaid{background:var(--surface);border:1px solid var(--line);border-radius:8px;padding:12px;overflow-x:auto;text-align:center}
.nores{display:none;margin:14px 0;color:var(--muted)}
tr[hidden],details[hidden]{display:none!important}
:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
@media (max-width:640px){.hero h1{font-size:30px}th{position:static}}
@media (prefers-reduced-motion:reduce){*{scroll-behavior:auto!important}}
`;

const js = `
(function(){
  var tabs=[].slice.call(document.querySelectorAll('.tabs a'));
  var secs=[].slice.call(document.querySelectorAll('.sec'));
  function show(id){
    if(!document.getElementById(id)) id='overview';
    secs.forEach(function(s){s.hidden=(s.id!==id)});
    tabs.forEach(function(a){a.classList.toggle('on',a.getAttribute('data-t')===id)});
    window.scrollTo(0,0); applyFilter();
  }
  function current(){ var h=(location.hash||'').replace('#',''); return h||'overview'; }
  window.addEventListener('hashchange',function(){show(current())});
  document.querySelectorAll('a[href^="#"]').forEach(function(a){a.addEventListener('click',function(){setTimeout(function(){show(current())},0)})});
  var input=document.getElementById('q');
  function applyFilter(){
    var q=(input.value||'').trim().toLowerCase();
    secs.forEach(function(s){
      if(s.hidden) return;
      var rows=s.querySelectorAll('tr[data-s],details[data-s]');
      rows.forEach(function(r){ r.hidden = q && r.getAttribute('data-s').indexOf(q)<0; });
      s.querySelectorAll('tr.dirrow').forEach(function(d){
        var n=d.nextElementSibling, any=false;
        while(n && !n.classList.contains('dirrow')){ if(!n.hidden) any=true; n=n.nextElementSibling; }
        d.hidden = !!q && !any;
      });
      if(q) s.querySelectorAll('details[data-s]:not([hidden])').forEach(function(d){d.open=true});
    });
  }
  input.addEventListener('input',applyFilter);
  show(current());
})();
`;

const html = `<title>PS Laser Unit Guide</title>
<meta name="claude:viewport-fit-sides" content="cover">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Barlow:wght@400;500;600&family=Barlow+Semi+Condensed:wght@600;700&family=JetBrains+Mono:wght@400;600&display=swap">
<style>${css}</style>
<div class="wrap">
  <div class="bar">
    <div class="row"><div class="brand">PS <b>Laser</b> · Unit Guide</div><div class="search"><input id="q" type="search" placeholder="Search files, topics, questions…" aria-label="Search this page"></div></div>
    <nav class="tabs" aria-label="Units">${navHtml}</nav>
  </div>
  ${overviewHtml}
  ${sections}
</div>
<script>${js}</script>`;
fs.writeFileSync(OUT, html);
console.log('wrote', OUT, Math.round(html.length / 1024) + ' KB');
