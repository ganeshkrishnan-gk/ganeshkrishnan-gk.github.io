/*
 * GK | Security Hub
 * GitHub Pages dynamic file discovery.
 *
 * On GitHub Pages: reads the repository's current file tree through GitHub's
 * public REST API. Add/remove files under Report/ or Resource/ and commit;
 * the website discovers them without editing index.html or app.js.
 *
 * When opened as file://: browser security prevents folder discovery.
 * In that case this uses js/catalog.js as a local preview fallback.
 */

const CONFIG = {
  owner: "ganeshkrishnan-gk",
  repo: "ganeshkrishnan-gk.github.io",
  branch: "main",
  reportFolder: "Report",
  resourceFolder: "Resource",
  refreshIntervalMs: 5 * 60 * 1000
};

const $ = (id) => document.getElementById(id);
let reports = [];
let resources = [];
let lastSyncSource = "none";
let isRefreshing = false;

function activateTab(name, updateHash = true) {
  document.querySelectorAll(".tab").forEach((button) => {
    const selected = button.dataset.tab === name;
    button.classList.toggle("active", selected);
    button.setAttribute("aria-selected", String(selected));
  });
  document.querySelectorAll(".tab-panel").forEach((panel) => {
    const selected = panel.id === name;
    panel.classList.toggle("active", selected);
    panel.hidden = !selected;
  });
  if (updateHash) location.hash = name;
}
document.querySelectorAll(".tab").forEach(button =>
  button.addEventListener("click", () => activateTab(button.dataset.tab))
);
const initialTab = location.hash.slice(1);
if (["daily", "reports", "resources", "about"].includes(initialTab)) {
  activateTab(initialTab, false);
}

function safe(value) {
  return String(value).replace(/[&<>"']/g, c => ({
    "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;"
  }[c]));
}
function displayName(path) {
  const name = path.split("/").pop() || path;
  return name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ")
    .replace(/\b\w/g, c => c.toUpperCase());
}
function encodePath(path) {
  return path.split("/").map(encodeURIComponent).join("/");
}
function reportDate(path) {
  const match = path.match(/(20\d{2})[-_]?(\d{2})[-_]?(\d{2})/);
  if (!match) return "";
  return `${match[1]}-${match[2]}-${match[3]}`;
}
function sortReports(items) {
  return [...items].sort((a, b) => {
    const da = reportDate(a.path);
    const db = reportDate(b.path);
    if (da !== db) return db.localeCompare(da);
    return b.name.localeCompare(a.name, undefined, {numeric:true});
  });
}
function fileItem(path) {
  return { path, name: path.split("/").pop() };
}
function setSyncStatus(message, isError = false) {
  const el = $("sync-status");
  if (!el) return;
  el.textContent = message;
  el.classList.toggle("error-text", isError);
}

function renderLatestReport() {
  const ordered = sortReports(reports);
  if (!ordered.length) {
    $("latest-report").innerHTML =
      `<p class="muted">No HTML reports found in the Report folder.</p>`;
    return;
  }
  const latest = ordered[0];
  const href = encodePath(latest.path);
  $("latest-report").innerHTML = `
    <div class="latest-meta">
      <span class="badge">Latest report</span>
      <span class="muted">${safe(latest.name)}</span>
    </div>
    <div class="report-frame-wrap">
      <iframe class="report-frame" title="Latest cyber intelligence report" src="${href}"></iframe>
    </div>
    <p><a class="text-link" href="${href}" target="_blank" rel="noopener noreferrer">Open report in a new tab ↗</a></p>`;
}

function renderReports(query = $("report-search").value || "") {
  const items = sortReports(reports);
  const q = query.trim().toLowerCase();
  const filtered = items.filter(item =>
    `${item.name} ${item.path} ${displayName(item.name)}`.toLowerCase().includes(q)
  );
  $("report-count").textContent = `${filtered.length} of ${items.length} report(s)`;
  $("report-list").innerHTML = filtered.length ? filtered.map(item => {
    const href = encodePath(item.path);
    return `
      <a class="file-row" href="${href}" target="_blank" rel="noopener noreferrer">
        <span class="file-icon" aria-hidden="true">📄</span>
        <span class="file-details">
          <strong>${safe(displayName(item.name))}</strong>
          <small>${safe(item.path)}</small>
        </span>
        <span class="file-action">Open report ↗</span>
      </a>`;
  }).join("") : `<p class="muted">No reports match your search.</p>`;
}

function buildResourceTree(items) {
  const root = { folders: new Map(), files: [] };
  for (const item of items) {
    const parts = item.path.split("/").filter(Boolean);
    if (parts.length < 2) continue;
    let node = root;
    for (const folder of parts.slice(1, -1)) {
      if (!node.folders.has(folder)) node.folders.set(folder, {folders:new Map(), files:[]});
      node = node.folders.get(folder);
    }
    node.files.push(item);
  }
  return root;
}
function renderResourceNode(node, depth = 0) {
  const folderHtml = [...node.folders.entries()]
    .sort(([a],[b]) => a.localeCompare(b))
    .map(([name, child]) => `
      <details class="folder-node" ${depth === 0 ? "open" : ""}>
        <summary><span class="folder-icon" aria-hidden="true">📁</span>${safe(name)}
          <span class="folder-count">${countTree(child)} items</span>
        </summary>
        <div class="folder-contents">${renderResourceNode(child, depth + 1)}</div>
      </details>`).join("");

  const filesHtml = [...node.files].sort((a,b) => a.name.localeCompare(b.name))
    .map(item => {
      const href = encodePath(item.path);
      const ext = (item.name.split(".").pop() || "").toLowerCase();
      const icon = ext === "pdf" ? "📕" : ["doc","docx"].includes(ext) ? "📝" :
        ["xls","xlsx","csv"].includes(ext) ? "📊" :
        ["ppt","pptx"].includes(ext) ? "📽️" :
        ["png","jpg","jpeg","gif","webp","svg"].includes(ext) ? "🖼️" : "📄";
      return `
        <a class="file-row resource-file-row" href="${href}" target="_blank" rel="noopener noreferrer">
          <span class="file-icon" aria-hidden="true">${icon}</span>
          <span class="file-details">
            <strong>${safe(displayName(item.name))}</strong>
            <small>${safe(item.path)}</small>
          </span>
          <span class="file-action">Open ↗</span>
        </a>`;
    }).join("");
  return folderHtml + filesHtml;
}
function countTree(node) {
  let total = node.files.length;
  for (const child of node.folders.values()) total += countTree(child);
  return total;
}
function renderResources(query = $("resource-search").value || "") {
  const q = query.trim().toLowerCase();
  const filtered = resources.filter(item =>
    `${item.path} ${item.name} ${displayName(item.name)}`.toLowerCase().includes(q)
  );
  $("resource-count").textContent = `${filtered.length} of ${resources.length} document(s)`;
  if (!filtered.length) {
    $("resource-list").innerHTML = `<p class="muted">No resources match your search.</p>`;
    return;
  }
  const tree = buildResourceTree(filtered);
  $("resource-list").innerHTML = renderResourceNode(tree);
}

function renderAll() {
  renderLatestReport();
  renderReports();
  renderResources();
}

function loadLocalCatalog() {
  const catalog = window.GK_SITE_CATALOG || {reports:[], resources:[]};
  reports = (catalog.reports || []).filter(x => /\.html?$/i.test(x.name || x.path));
  resources = (catalog.resources || []).map(x => ({...x}));
  lastSyncSource = "local";
  renderAll();
  setSyncStatus("Local preview: using js/catalog.js. Publish to GitHub Pages for automatic folder discovery.");
}

async function loadGitHubTree() {
  const url = `https://api.github.com/repos/${CONFIG.owner}/${CONFIG.repo}/git/trees/${encodeURIComponent(CONFIG.branch)}?recursive=1`;
  const response = await fetch(url, {
    method: "GET",
    headers: { "Accept": "application/vnd.github+json" },
    cache: "no-store"
  });
  if (!response.ok) {
    let detail = `GitHub API returned ${response.status}.`;
    try {
      const body = await response.json();
      if (body.message) detail += ` ${body.message}`;
    } catch (_) {}
    throw new Error(detail);
  }
  const data = await response.json();
  if (data.truncated) {
    throw new Error("GitHub returned a truncated repository file list. Consider a folder-specific API approach for a very large repository.");
  }
  const tree = data.tree || [];
  const reportPrefix = `${CONFIG.reportFolder}/`;
  const resourcePrefix = `${CONFIG.resourceFolder}/`;
  reports = tree
    .filter(x => x.type === "blob" && x.path.startsWith(reportPrefix) && /\.html?$/i.test(x.path))
    .map(x => fileItem(x.path));
  resources = tree
    .filter(x => x.type === "blob" && x.path.startsWith(resourcePrefix))
    .map(x => fileItem(x.path));
  lastSyncSource = "github";
  renderAll();
  const checked = new Date().toLocaleTimeString([], {hour:"2-digit", minute:"2-digit"});
  setSyncStatus(`Synced from GitHub · ${reports.length} reports · ${resources.length} resources · checked ${checked}`);
}

async function refreshContent() {
  if (isRefreshing) return;
  isRefreshing = true;
  setSyncStatus("Checking GitHub for the latest documents…");
  try {
    await loadGitHubTree();
  } catch (error) {
    console.error("GK Security Hub sync failed:", error);
    if (lastSyncSource !== "github") {
      // In local file:// preview, use the packaged catalogue as a fallback.
      loadLocalCatalog();
      setSyncStatus(`GitHub sync unavailable: ${error.message} Local catalogue shown instead.`, true);
    } else {
      setSyncStatus(`Could not refresh GitHub content: ${error.message}. Showing the last successful listing.`, true);
    }
  } finally {
    isRefreshing = false;
  }
}

$("report-search").addEventListener("input", event => renderReports(event.target.value));
$("resource-search").addEventListener("input", event => renderResources(event.target.value));
$("refresh-reports").addEventListener("click", refreshContent);
$("refresh-resources").addEventListener("click", refreshContent);

// On GitHub Pages, fetch the current repository tree. On file://, API requests
// may be blocked by browser security, so the packaged catalogue is used.
if (location.protocol === "file:") {
  loadLocalCatalog();
} else {
  refreshContent();
  // A five-minute interval stays comfortably below GitHub's unauthenticated
  // REST API rate limit. Users can also press Refresh or reload the page.
  setInterval(() => {
    if (!document.hidden) refreshContent();
  }, CONFIG.refreshIntervalMs);
}
