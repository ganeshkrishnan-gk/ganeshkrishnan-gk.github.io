/* GK | Security Hub - GitHub Pages
 * Reports are loaded from reports.json and stored under Reports/YYYY/MM.
 * Resource discovery remains on the public GitHub tree API for this reports-only phase.
 */
const CONFIG = {
  owner: "ganeshkrishnan-gk",
  repo: "ganeshkrishnan-gk.github.io",
  branch: "uat",
  refreshIntervalMs: 5 * 60 * 1000
};
const $ = (id) => document.getElementById(id);
let reports = [];
let resources = [];
let refreshing = false;

function activateTab(name, updateHash = true) {
  document.querySelectorAll(".tab").forEach(button => {
    const selected = button.dataset.tab === name;
    button.classList.toggle("active", selected);
    button.setAttribute("aria-selected", String(selected));
  });
  document.querySelectorAll(".tab-panel").forEach(panel => {
    const selected = panel.id === name;
    panel.classList.toggle("active", selected);
    panel.hidden = !selected;
  });
  if (updateHash) location.hash = name;
}
document.querySelectorAll(".tab").forEach(button => button.addEventListener("click", () => activateTab(button.dataset.tab)));
const initialTab = location.hash.slice(1);
if (["daily", "reports", "resources", "about"].includes(initialTab)) activateTab(initialTab, false);

function safe(value) {
  return String(value).replace(/[&<>"']/g, c => ({"&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;"}[c]));
}
function displayName(path) {
  return path.split("/").pop().replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").replace(/\b\w/g, c => c.toUpperCase());
}
function encodePath(path) { return path.split("/").map(encodeURIComponent).join("/"); }
function dateKey(path) {
  const m = path.match(/(20\d{2})[-_]?([01]\d)[-_]?([0-3]\d)/);
  return m ? `${m[1]}-${m[2]}-${m[3]}` : "";
}
function sortReports(items) {
  return [...items].sort((a,b) => dateKey(b.path).localeCompare(dateKey(a.path)) || b.name.localeCompare(a.name, undefined, {numeric:true}));
}
function setStatus(message, isError=false) {
  const el = $("sync-status");
  if (el) { el.textContent = message; el.classList.toggle("error-text", isError); }
}
function renderLatestReport() {
  const host = $("latest-report");
  if (!host) return;
  const latest = sortReports(reports)[0];
  if (!latest) { host.innerHTML = '<p class="muted">No HTML reports found in the Reports archive.</p>'; return; }
  const href = encodePath(latest.path);
host.innerHTML = `
  <div class="report-frame-wrap">
    <iframe
      class="report-frame"
      title="Latest cyber intelligence report"
      src="${href}">
    </iframe>
  </div>
  <p>
    <a class="text-link" href="${href}" target="_blank"
       rel="noopener noreferrer">
       Open report in a new tab ↗
    </a>
  </p>
`;
}
function renderReports() {
  const list = $("report-list"), count = $("report-count");
  if (!list || !count) return;
  const all = sortReports(reports);
  count.textContent = `${all.length} report(s) across ${new Set(all.map(x => x.path.split("/")[1])).size} year(s)`;
  if (!all.length) {
    list.innerHTML = '<p class="muted">No reports are available.</p>';
    return;
  }

  const years = new Map();
  for (const item of all) {
    const parts = item.path.split("/");
    const year = parts[1] || "Unknown year";
    const month = parts[2] || "Unknown month";
    if (!years.has(year)) years.set(year, new Map());
    const months = years.get(year);
    if (!months.has(month)) months.set(month, []);
    months.get(month).push(item);
  }

  const monthName = value => {
    const n = Number(value);
    return n >= 1 && n <= 12
      ? new Date(Date.UTC(2020, n - 1, 1)).toLocaleString("en", {month:"long", timeZone:"UTC"})
      : value;
  };
  const html = [...years.entries()].sort(([a], [b]) => b.localeCompare(a)).map(([year, months]) => {
    const yearCount = [...months.values()].reduce((sum, files) => sum + files.length, 0);
    const monthHtml = [...months.entries()].sort(([a], [b]) => b.localeCompare(a)).map(([month, files]) => {
      const rows = sortReports(files).map(item => {
        const href = encodePath(item.path);
        return `<a class="file-row" href="${href}" target="_blank" rel="noopener noreferrer"><span class="file-icon" aria-hidden="true">📄</span><span class="file-details"><strong>${safe(displayName(item.name))}</strong><small>${safe(item.path)}</small></span><span class="file-action">Open report ↗</span></a>`;
      }).join("");
      return `<details class="folder-node report-month"><summary><span class="folder-icon" aria-hidden="true">📁</span>${safe(monthName(month))}<span class="folder-count">${files.length} report(s)</span></summary><div class="folder-contents">${rows}</div></details>`;
    }).join("");
    return `<details class="folder-node report-year" open><summary><span class="folder-icon" aria-hidden="true">📁</span>${safe(year)}<span class="folder-count">${yearCount} report(s)</span></summary><div class="folder-contents">${monthHtml}</div></details>`;
  }).join("");
  list.innerHTML = html;
}
function renderResourceTree(items) {
  const root = {folders:new Map(), files:[]};
  for (const item of items) {
    const parts = item.path.split("/").filter(Boolean);
    if (parts.length < 2) continue;
    let node = root;
    for (const folder of parts.slice(1,-1)) {
      if (!node.folders.has(folder)) node.folders.set(folder,{folders:new Map(),files:[]});
      node = node.folders.get(folder);
    }
    node.files.push(item);
  }
  const countTree = node => [...node.folders.values()].reduce((n,c)=>n+countTree(c),node.files.length);
  const render = (node, depth=0) => {
    const folders = [...node.folders.entries()].sort(([a],[b])=>a.localeCompare(b)).map(([name,child])=>`<details class="folder-node" ${depth===0?'open':''}><summary><span class="folder-icon" aria-hidden="true">📁</span>${safe(name)} <span class="folder-count">${countTree(child)} items</span></summary><div class="folder-contents">${render(child,depth+1)}</div></details>`).join("");
    const files = [...node.files].sort((a,b)=>a.name.localeCompare(b.name)).map(item=>{
      const ext=item.name.split('.').pop().toLowerCase();
      const icon=ext==='pdf'?'📕':['doc','docx'].includes(ext)?'📝':['xls','xlsx','csv'].includes(ext)?'📊':['ppt','pptx'].includes(ext)?'📽️':['png','jpg','jpeg','gif','webp','svg'].includes(ext)?'🖼️':'📄';
      const href=encodePath(item.path);
      return `<a class="file-row resource-file-row" href="${href}" target="_blank" rel="noopener noreferrer"><span class="file-icon" aria-hidden="true">${icon}</span><span class="file-details"><strong>${safe(displayName(item.name))}</strong><small>${safe(item.path)}</small></span><span class="file-action">Open ↗</span></a>`;
    }).join("");
    return folders+files;
  };
  return render(root);
}
function renderResources(query=$("resource-search")?.value||"") {
  const list=$("resource-list"), count=$("resource-count"); if(!list||!count)return;
  const q=query.trim().toLowerCase();
  const filtered=resources.filter(x=>`${x.path} ${x.name} ${displayName(x.name)}`.toLowerCase().includes(q));
  count.textContent=`${filtered.length} of ${resources.length} document(s)`;
  list.innerHTML=filtered.length?renderResourceTree(filtered):'<p class="muted">No resources found.</p>';
}
async function loadReports() {
  const url = new URL("reports.json", document.baseURI);
  url.searchParams.set("_", String(Date.now()));
  const response = await fetch(url, {cache:"no-store", headers:{"Accept":"application/json"}});
  if (!response.ok) throw new Error(`reports.json returned HTTP ${response.status}`);
  const data = await response.json();
  const paths = Array.isArray(data) ? data : (Array.isArray(data.reports) ? data.reports : []);
  reports = paths.filter(p => typeof p === "string" && /^Reports\/20\d{2}\/(0[1-9]|1[0-2])\/.+\.html?$/i.test(p)).map(path=>({path,name:path.split("/").pop()}));
  reports = sortReports(reports);
  renderLatestReport(); renderReports();
  return reports.length;
}
async function loadResources() {
  const url=`https://api.github.com/repos/${CONFIG.owner}/${CONFIG.repo}/git/trees/${encodeURIComponent(CONFIG.branch)}?recursive=1`;
  const response=await fetch(url,{headers:{"Accept":"application/vnd.github+json"},cache:"no-store"});
  if(!response.ok) throw new Error(`GitHub resource listing returned HTTP ${response.status}`);
  const data=await response.json();
  if(data.truncated) throw new Error("GitHub repository tree response was truncated");
  resources=(data.tree||[]).filter(x=>x.type==="blob"&&x.path.startsWith("Resource/")).map(x=>({path:x.path,name:x.path.split("/").pop()}));
  renderResources(); return resources.length;
}
async function refreshContent() {
  if(refreshing)return; refreshing=true; setStatus("Loading latest reports…");
  const results=await Promise.allSettled([loadReports(),loadResources()]);
  const reportResult=results[0], resourceResult=results[1];
  if(reportResult.status==="fulfilled") setStatus(`Reports loaded: ${reportResult.value}. ${resourceResult.status==="fulfilled"?`Resources listed: ${resourceResult.value}.`:`Resource listing unavailable: ${resourceResult.reason.message}`}` , resourceResult.status!=="fulfilled");
  else setStatus(`Could not load reports: ${reportResult.reason.message}`,true);
  if(resourceResult.status==="rejected") console.error("Resource listing failed:",resourceResult.reason);
  refreshing=false;
}
$("resource-search")?.addEventListener("input",e=>renderResources(e.target.value));
// Reports are organised and catalogued by the Dropbox sync workflow on branch uat.
// Resource API discovery is retained for the next implementation phase.
refreshContent();
setInterval(()=>{if(!document.hidden)refreshContent();},5*60*1000);
