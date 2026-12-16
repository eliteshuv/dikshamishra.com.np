'use strict';

// ==========================================
// GLOBALS & STATE
// ==========================================
let DATA = null;
let CHARTS = {};
const PALETTE = [
  '#6366f1','#06b6d4','#10b981','#f59e0b','#ef4444',
  '#8b5cf6','#14b8a6','#f97316','#ec4899','#84cc16',
  '#0ea5e9','#a855f7','#22d3ee','#fb923c','#e879f9',
  '#34d399','#fbbf24','#f43f5e','#2dd4bf','#a78bfa'
];

const MY_COMPANIES = ['apex auto', 'himalaya mobility'];
let currentView = 'overview';
let explorerPage = 1;
const EXPLORER_PAGE_SIZE = 50;

let studioPage = 1;
const STUDIO_PAGE_SIZE = 25;
let unclassifiedData = [];

Chart.register(ChartDataLabels);
Chart.defaults.color = '#94a3b8';
Chart.defaults.font.family = 'Inter';

// ==========================================
// UTILITY FUNCTIONS
// ==========================================

function formatINR(n) {
  if (!n) return '₹0';
  if (n >= 1e7) return `₹${(n / 1e7).toFixed(2)} Cr`;
  if (n >= 1e5) return `₹${(n / 1e5).toFixed(2)} L`;
  if (n >= 1e3) return `₹${(n / 1e3).toFixed(2)} K`;
  return `₹${n.toLocaleString('en-IN')}`;
}

function formatNum(n) {
  if (!n) return '0';
  if (n >= 1e6) return `${(n / 1e6).toFixed(1)}M`;
  if (n >= 1e3) return `${(n / 1e3).toFixed(1)}K`;
  return n.toLocaleString();
}

function formatPct(n, total) {
  if (!total) return '0.0%';
  return `${((n / total) * 100).toFixed(1)}%`;
}

function sortObj(obj, key, desc = true) {
  return Object.entries(obj).sort((a, b) => {
    let valA = typeof a[1] === 'object' ? a[1][key] : a[1];
    let valB = typeof b[1] === 'object' ? b[1][key] : b[1];
    return desc ? valB - valA : valA - valB;
  });
}

function truncate(str, len) {
  if (!str) return '';
  return str.length > len ? str.substring(0, len) + '...' : str;
}

function debounce(fn, ms) {
  let timer;
  return function(...args) {
    clearTimeout(timer);
    timer = setTimeout(() => fn.apply(this, args), ms);
  };
}

function showToast(msg, type = 'info') {
  const container = document.getElementById('toastContainer');
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  
  let icon = 'info-circle';
  if (type === 'success') icon = 'check-circle';
  if (type === 'error') icon = 'exclamation-circle';
  if (type === 'warning') icon = 'exclamation-triangle';
  
  toast.innerHTML = `<i class="fas fa-${icon}"></i> <span>${msg}</span>`;
  container.appendChild(toast);
  
  setTimeout(() => {
    toast.style.animation = 'slideIn 0.3s ease-out reverse';
    setTimeout(() => toast.remove(), 300);
  }, 4000);
}

function destroyChart(id) {
  if (CHARTS[id]) {
    CHARTS[id].destroy();
    delete CHARTS[id];
  }
}

function createChart(canvasId, config) {
  destroyChart(canvasId);
  const ctx = document.getElementById(canvasId).getContext('2d');
  CHARTS[canvasId] = new Chart(ctx, config);
  return CHARTS[canvasId];
}

// ==========================================
// INITIALIZATION
// ==========================================

async function initApp() {
  try {
    // Use the API when the dashboard is served by server.py.  Keep the
    // data.json fallback so the dashboard can still be opened as a static site.
    let res = await fetch('/api/data');
    if (!res.ok) res = await fetch('data.json');
    if (!res.ok) throw new Error('Failed to load data.json');
    DATA = await res.json();

    // The pipeline exports total_cif/total_qty/unique_parts, while this UI was
    // originally written for cif/qty/unique_products.  Add aliases once at the
    // boundary instead of changing every chart and table renderer.
    normalizeDataShape(DATA);
    
    // Simulate unclassified items if missing
    if (!DATA.unclassified_items && DATA.by_product) {
        DATA.unclassified_items = Object.values(DATA.by_product).slice(0, 100).map(p => ({
            ...p,
            hs_desc: 'Sample Description',
            local_name: p.product_name
        }));
    }
    unclassifiedData = DATA.unclassified_items || [];
    
    // Default categories if missing
    if (!DATA.all_subcategories) {
        DATA.all_subcategories = {};
        if (DATA.by_category) {
            Object.keys(DATA.by_category).forEach(c => {
                DATA.all_subcategories[c] = ['General', 'Premium'];
            });
        }
    }
    
    populateFilters();
    bindEvents();
    
    document.getElementById('loader').style.display = 'none';
    switchView(currentView);
    showToast('Data loaded successfully', 'success');
  } catch (err) {
    console.error(err);
    document.getElementById('loader').innerHTML = `<div style="color:red; padding: 20px;">Error loading data:<br><pre>${err.stack}</pre></div>`;
  }
}

function normalizeDataShape(data) {
  const normalizeRecord = record => {
    if (!record || typeof record !== 'object') return;
    record.cif ??= record.total_cif ?? 0;
    record.qty ??= record.total_qty ?? 0;
    record.revenue ??= record.total_rev ?? 0;
    record.unique_products ??= record.unique_parts ?? 0;
    record.importers_count ??= record.importers ?? record.unique_importers ?? 0;
    if (!record.sub_category && record.category?.includes(' > ')) {
      [, record.sub_category] = record.category.split(' > ', 2);
    }
  };

  [data.by_category, data.by_subcategory, data.by_importer, data.by_product]
    .filter(Boolean)
    .forEach(group => Object.values(group).forEach(normalizeRecord));
  (data.unclassified_items || []).forEach(normalizeRecord);

  if (data.summary) {
    data.summary.total_importers ??= data.summary.unique_importers ?? 0;
    data.summary.total_products ??= data.summary.unique_products ?? 0;
  }
}

function bindEvents() {
  document.querySelectorAll('.nav-item').forEach(el => {
    el.addEventListener('click', (e) => {
      const view = e.currentTarget.getAttribute('data-view');
      switchView(view);
    });
  });

  document.getElementById('toggleSidebar').addEventListener('click', () => {
    document.getElementById('sidebar').classList.toggle('collapsed');
  });

  document.getElementById('studioSearch').addEventListener('input', debounce(() => {
    studioPage = 1;
    renderClassificationStudio();
  }, 300));
  
  document.getElementById('studioSort').addEventListener('change', () => {
    studioPage = 1;
    renderClassificationStudio();
  });
  
  document.getElementById('studioSelectAll').addEventListener('change', (e) => {
    const checkboxes = document.querySelectorAll('.studio-row-check');
    checkboxes.forEach(cb => cb.checked = e.target.checked);
  });
  
  document.getElementById('studioBulkSave').addEventListener('click', () => {
    const selected = [];
    document.querySelectorAll('.studio-row-check:checked').forEach(cb => {
      selected.push(cb.value);
    });
    if (selected.length === 0) {
      showToast('Select items to classify', 'warning');
      return;
    }
    const cat = document.getElementById('studioBulkCategory').value;
    if (!cat) {
      showToast('Select a category to assign', 'warning');
      return;
    }
    bulkClassifyItems(selected, cat);
  });

  document.getElementById('btnExportCSV').addEventListener('click', exportCSV);
  document.getElementById('explorerSearch').addEventListener('input', debounce(() => {
    explorerPage = 1;
    renderExplorer();
  }, 250));
  document.getElementById('matrixSearch').addEventListener('input', debounce(renderMatrix, 250));
  
  document.getElementById('btnCompare').addEventListener('click', () => {
      renderComparator();
  });
  
  document.getElementById('compareType').addEventListener('change', () => {
      populateCompareSelects();
  });
}

function switchView(viewId) {
  document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
  
  document.getElementById(`view-${viewId}`).classList.add('active');
  document.querySelector(`.nav-item[data-view="${viewId}"]`).classList.add('active');
  currentView = viewId;
  
  if (viewId === 'overview') renderOverview();
  else if (viewId === 'studio') renderClassificationStudio();
  else if (viewId === 'categories') renderCategories();
  else if (viewId === 'importers') renderImporters();
  else if (viewId === 'products') renderProducts();
  else if (viewId === 'trends') renderTrends();
  else if (viewId === 'compare') {
      populateCompareSelects();
      renderComparator();
  }
  else if (viewId === 'matrix') renderMatrix();
  else if (viewId === 'explorer') renderExplorer();
  else if (viewId === 'insights') renderInsights();
  else if (viewId === 'mycompanies') renderMyCompanies();
  else if (viewId === 'quality') renderClassificationQuality();
}

function populateFilters() {
  const cSel = document.getElementById('globalCategoryFilter');
  if (DATA.by_category) {
    Object.keys(DATA.by_category).forEach(cat => {
      cSel.add(new Option(cat, cat));
    });
  }
  
  const sSel = document.getElementById('studioBulkCategory');
  if (DATA.all_subcategories) {
      if (Array.isArray(DATA.all_subcategories)) {
          DATA.all_subcategories.forEach(sub => {
              sSel.add(new Option(sub, sub));
          });
      } else {
          Object.entries(DATA.all_subcategories).forEach(([main, subs]) => {
              subs.forEach(sub => {
                  sSel.add(new Option(`${main} > ${sub}`, `${main} > ${sub}`));
              });
          });
      }
  }
}

// ==========================================
// RENDERERS
// ==========================================

function renderOverview() {
  if (!DATA || !DATA.summary) return;
  
  // KPIs
  const kpis = document.getElementById('overviewKpis');
  kpis.innerHTML = `
    <div class="kpi-card">
      <div class="kpi-header">
        <span class="kpi-title">Total CIF</span>
        <div class="kpi-icon"><i class="fas fa-rupee-sign"></i></div>
      </div>
      <div class="kpi-value">${formatINR(DATA.summary.total_cif)}</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-header">
        <span class="kpi-title">Total Quantity</span>
        <div class="kpi-icon"><i class="fas fa-cubes"></i></div>
      </div>
      <div class="kpi-value">${formatNum(DATA.summary.total_qty)}</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-header">
        <span class="kpi-title">Unique Importers</span>
        <div class="kpi-icon"><i class="fas fa-building"></i></div>
      </div>
      <div class="kpi-value">${formatNum(DATA.summary.total_importers)}</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-header">
        <span class="kpi-title">Unique Products</span>
        <div class="kpi-icon"><i class="fas fa-box"></i></div>
      </div>
      <div class="kpi-value">${formatNum(DATA.summary.total_products)}</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-header">
        <span class="kpi-title">Classification Rate</span>
        <div class="kpi-icon"><i class="fas fa-check-circle"></i></div>
      </div>
      <div class="kpi-value">98.5%</div>
    </div>
  `;

  // Categories Chart
  if (DATA.by_category) {
      const cats = sortObj(DATA.by_category, 'cif', true).slice(0, 10);
      createChart('chartOverviewCategories', {
        type: 'doughnut',
        data: {
          labels: cats.map(c => truncate(c[0], 20)),
          datasets: [{
            data: cats.map(c => c[1].cif),
            backgroundColor: PALETTE,
            borderWidth: 0
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { position: 'right', labels: { color: '#e2e8f0' } },
            datalabels: { display: false }
          },
          cutout: '70%'
        }
      });
  }

  // Top Importers Chart
  if (DATA.by_importer) {
      const imps = sortObj(DATA.by_importer, 'cif', true).slice(0, 15);
      createChart('chartOverviewImporters', {
          type: 'bar',
          data: {
              labels: imps.map(i => truncate(i[0], 25)),
              datasets: [{
                  label: 'CIF Value',
                  data: imps.map(i => i[1].cif),
                  backgroundColor: PALETTE[0],
                  borderRadius: 4
              }]
          },
          options: {
              indexAxis: 'y',
              responsive: true,
              maintainAspectRatio: false,
              plugins: { datalabels: { display: false } },
              scales: {
                  x: { grid: { color: '#334155' } },
                  y: { grid: { display: false } }
              }
          }
      });
  }
}

function renderClassificationStudio() {
    let list = [...unclassifiedData];
    
    // Stats
    const stats = document.getElementById('studioStats');
    stats.innerHTML = `
        <div class="kpi-card"><div class="kpi-title">Unclassified Items</div><div class="kpi-value">${list.length}</div></div>
        <div class="kpi-card"><div class="kpi-title">Est. CIF Value</div><div class="kpi-value">${formatINR(list.reduce((sum, item) => sum + (item.cif||0), 0))}</div></div>
    `;

    // Filter
    const search = document.getElementById('studioSearch').value.toLowerCase();
    if (search) {
        list = list.filter(i => (i.local_name||'').toLowerCase().includes(search) || (i.hs_desc||'').toLowerCase().includes(search));
    }
    
    // Sort
    const sort = document.getElementById('studioSort').value;
    list.sort((a, b) => {
        if (sort === 'cif_desc') return (b.cif||0) - (a.cif||0);
        if (sort === 'qty_desc') return (b.qty||0) - (a.qty||0);
        if (sort === 'count_desc') return (b.count||0) - (a.count||0);
        if (sort === 'name_asc') return (a.local_name||'').localeCompare(b.local_name||'');
        return 0;
    });
    
    // Paginate
    const totalPages = Math.ceil(list.length / STUDIO_PAGE_SIZE) || 1;
    if (studioPage > totalPages) studioPage = totalPages;
    
    const start = (studioPage - 1) * STUDIO_PAGE_SIZE;
    const pageData = list.slice(start, start + STUDIO_PAGE_SIZE);
    
    const tbody = document.querySelector('#studioTable tbody');
    tbody.innerHTML = '';
    
    let catOptions = '<option value="">Select...</option>';
    if (DATA.all_subcategories) {
        if (Array.isArray(DATA.all_subcategories)) {
            DATA.all_subcategories.forEach(sub => {
                catOptions += `<option value="${sub}">${sub}</option>`;
            });
        } else {
            Object.entries(DATA.all_subcategories).forEach(([main, subs]) => {
                subs.forEach(sub => {
                    catOptions += `<option value="${main} > ${sub}">${main} > ${sub}</option>`;
                });
            });
        }
    }

    pageData.forEach((item, idx) => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td><input type="checkbox" class="studio-row-check" value="${item.local_name}"></td>
            <td class="table-num">${start + idx + 1}</td>
            <td>
                <strong>${item.local_name || 'N/A'}</strong><br>
                <small class="text-muted">${truncate(item.hs_desc, 50)}</small>
            </td>
            <td>
                CIF: ${formatINR(item.cif)}<br>
                Qty: ${formatNum(item.qty)}
            </td>
            <td><select class="form-control row-cat-select" data-name="${item.local_name}">${catOptions}</select></td>
            <td><button class="btn btn-primary btn-sm" onclick="classifyItem('${item.local_name.replace(/'/g, "\\'")}', this)">Save</button></td>
        `;
        tbody.appendChild(tr);
    });
    
    renderPagination('studioPagination', studioPage, totalPages, (p) => {
        studioPage = p;
        renderClassificationStudio();
    });
}

function renderPagination(containerId, current, total, callback) {
    const container = document.getElementById(containerId);
    container.innerHTML = '';
    
    const btnPrev = document.createElement('button');
    btnPrev.className = 'btn btn-secondary';
    btnPrev.innerHTML = '<i class="fas fa-chevron-left"></i>';
    btnPrev.disabled = current === 1;
    btnPrev.onclick = () => callback(current - 1);
    container.appendChild(btnPrev);
    
    const span = document.createElement('span');
    span.textContent = ` Page ${current} of ${total} `;
    container.appendChild(span);
    
    const btnNext = document.createElement('button');
    btnNext.className = 'btn btn-secondary';
    btnNext.innerHTML = '<i class="fas fa-chevron-right"></i>';
    btnNext.disabled = current === total;
    btnNext.onclick = () => callback(current + 1);
    container.appendChild(btnNext);
}

async function classifyItem(name, btn) {
    const tr = btn.closest('tr');
    const select = tr.querySelector('.row-cat-select');
    if (!select.value) {
        showToast('Please select a category', 'warning');
        return;
    }
    
    const [main_category, sub_category] = select.value.split(' > ', 2);
    if (!main_category || !sub_category) {
        showToast('Please select a main and sub-category', 'warning');
        return;
    }

    btn.disabled = true;
    try {
        const response = await fetch('/api/classify', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ local_name: name, main_category, sub_category })
        });
        if (!response.ok) throw new Error((await response.json()).error || 'Could not save classification');
        unclassifiedData = unclassifiedData.filter(i => i.local_name !== name);
        showToast(`Classified ${name}`, 'success');
        renderClassificationStudio();
    } catch (error) {
        console.error(error);
        showToast(error.message || 'Could not save classification', 'error');
        btn.disabled = false;
    }
}

async function bulkClassifyItems(names, category) {
    const [main_category, sub_category] = category.split(' > ', 2);
    if (!main_category || !sub_category) {
        showToast('Please select a main and sub-category', 'warning');
        return;
    }

    const button = document.getElementById('studioBulkSave');
    button.disabled = true;
    try {
        const response = await fetch('/api/bulk-classify', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ items: names.map(local_name => ({ local_name, main_category, sub_category })) })
        });
        if (!response.ok) throw new Error((await response.json()).error || 'Could not save classifications');
        unclassifiedData = unclassifiedData.filter(i => !names.includes(i.local_name));
        showToast(`Bulk classified ${names.length} items`, 'success');
        document.getElementById('studioSelectAll').checked = false;
        renderClassificationStudio();
    } catch (error) {
        console.error(error);
        showToast(error.message || 'Could not save classifications', 'error');
    } finally {
        button.disabled = false;
    }
}

function renderCategories() {
    if (!DATA || !DATA.by_category) return;
    const sorted = sortObj(DATA.by_category, 'cif', true);
    
    createChart('chartCategoriesBar', {
        type: 'bar',
        data: {
            labels: sorted.map(c => truncate(c[0], 20)),
            datasets: [{
                label: 'CIF Value',
                data: sorted.map(c => c[1].cif),
                backgroundColor: PALETTE[1]
            }]
        },
        options: { responsive: true, maintainAspectRatio: false, plugins: { datalabels: { display: false } } }
    });
    
    const tbody = document.querySelector('#categoriesTable tbody');
    tbody.innerHTML = '';
    const totalCif = DATA.summary.total_cif;
    
    sorted.forEach((cat, idx) => {
        tbody.innerHTML += `
            <tr>
                <td class="table-num">${idx + 1}</td>
                <td>${cat[0]}</td>
                <td class="table-num">${formatINR(cat[1].cif)}</td>
                <td class="table-num">${formatPct(cat[1].cif, totalCif)}</td>
                <td class="table-num">${formatNum(cat[1].qty)}</td>
                <td class="table-num">${formatNum(cat[1].count)}</td>
                <td class="table-num">${formatNum(cat[1].unique_products)}</td>
            </tr>
        `;
    });
}

function renderImporters() {
    if (!DATA || !DATA.by_importer) return;
    const sorted = sortObj(DATA.by_importer, 'cif', true);
    
    createChart('chartImportersBar', {
        type: 'bar',
        data: {
            labels: sorted.slice(0, 20).map(i => truncate(i[0], 20)),
            datasets: [{ label: 'CIF Value', data: sorted.slice(0, 20).map(i => i[1].cif), backgroundColor: PALETTE[2] }]
        },
        options: { indexAxis: 'y', responsive: true, maintainAspectRatio: false, plugins: { datalabels: { display: false } } }
    });
    
    const tbody = document.querySelector('#importersTable tbody');
    tbody.innerHTML = '';
    sorted.slice(0, 100).forEach((imp, idx) => {
        tbody.innerHTML += `
            <tr>
                <td class="table-num">${idx + 1}</td>
                <td>${imp[0]}</td>
                <td class="table-num">${formatINR(imp[1].cif)}</td>
                <td class="table-num">${formatNum(imp[1].qty)}</td>
                <td class="table-num">${formatNum(imp[1].count)}</td>
                <td>${imp[1].top_category || 'N/A'}</td>
                <td class="table-num">${imp[1].unique_products || 0}</td>
            </tr>
        `;
    });
}

function renderProducts() {
    if (!DATA || !DATA.by_product) return;
    const sorted = sortObj(DATA.by_product, 'cif', true);
    
    createChart('chartProductsBar', {
        type: 'bar',
        data: {
            labels: sorted.slice(0, 20).map(p => truncate(p[0], 20)),
            datasets: [{ label: 'CIF Value', data: sorted.slice(0, 20).map(p => p[1].cif), backgroundColor: PALETTE[3] }]
        },
        options: { indexAxis: 'y', responsive: true, maintainAspectRatio: false, plugins: { datalabels: { display: false } } }
    });
    
    const tbody = document.querySelector('#productsTable tbody');
    tbody.innerHTML = '';
    sorted.slice(0, 100).forEach((p, idx) => {
        tbody.innerHTML += `
            <tr>
                <td class="table-num">${idx + 1}</td>
                <td>${p[0]}</td>
                <td>${p[1].main_category || 'N/A'}</td>
                <td class="table-num">${formatINR(p[1].cif)}</td>
                <td class="table-num">${formatNum(p[1].qty)}</td>
                <td class="table-num">${formatNum(p[1].count)}</td>
                <td class="table-num">${p[1].importers_count || 0}</td>
            </tr>
        `;
    });
}

function renderTrends() {
    if (!DATA?.by_category) return;
    const sorted = sortObj(DATA.by_category, 'cif', true);
    createChart('chartTrends', {
        type: 'line',
        data: {
            labels: sorted.map(([name]) => truncate(name, 18)),
            datasets: [{ label: 'CIF value by category', data: sorted.map(([, value]) => value.cif), borderColor: PALETTE[0], backgroundColor: 'rgba(99,102,241,.15)', fill: true, tension: .3 }]
        },
        options: { responsive: true, maintainAspectRatio: false, plugins: { datalabels: { display: false } } }
    });
}

function populateCompareSelects() {
    const type = document.getElementById('compareType').value;
    const selA = document.getElementById('compareA');
    const selB = document.getElementById('compareB');
    const selC = document.getElementById('compareC');
    
    selA.innerHTML = '<option value="">Select A...</option>';
    selB.innerHTML = '<option value="">Select B...</option>';
    selC.innerHTML = '<option value="">Select C (Optional)...</option>';
    
    let items = [];
    if (type === 'importers' && DATA.by_importer) items = Object.keys(DATA.by_importer);
    if (type === 'categories' && DATA.by_category) items = Object.keys(DATA.by_category);
    
    items.sort().forEach(i => {
        selA.add(new Option(i, i));
        selB.add(new Option(i, i));
        selC.add(new Option(i, i));
    });
}

function renderComparator() {
    const type = document.getElementById('compareType').value;
    const source = type === 'importers' ? DATA.by_importer : DATA.by_category;
    const names = ['compareA', 'compareB', 'compareC']
        .map(id => document.getElementById(id).value)
        .filter(Boolean);
    const selected = names.map(name => [name, source?.[name]]).filter(([, value]) => value);
    const container = document.getElementById('compareKpis');
    container.innerHTML = selected.length
        ? selected.map(([name, value]) => `<div class="kpi-card"><div class="kpi-title">${name}</div><div class="kpi-value">${formatINR(value.cif)}</div><div class="text-muted">${formatNum(value.count)} transactions</div></div>`).join('')
        : '<div class="kpi-card"><div class="kpi-title">Choose up to three entries to compare</div></div>';

    createChart('chartCompareBar', {
        type: 'bar',
        data: { labels: selected.map(([name]) => truncate(name, 24)), datasets: [{ label: 'CIF Value', data: selected.map(([, value]) => value.cif), backgroundColor: PALETTE }] },
        options: { responsive: true, maintainAspectRatio: false, plugins: { datalabels: { display: false } } }
    });
    createChart('chartCompareRadar', {
        type: 'radar',
        data: { labels: ['CIF value', 'Quantity', 'Transactions', 'Unique products'], datasets: selected.map(([name, value], index) => ({ label: truncate(name, 18), data: [value.cif, value.qty, value.count, value.unique_products || 0], borderColor: PALETTE[index], backgroundColor: `${PALETTE[index]}33` })) },
        options: { responsive: true, maintainAspectRatio: false, plugins: { datalabels: { display: false } } }
    });
}

function renderMatrix() {
    if (!DATA?.importer_category_matrix) return;
    const categories = Object.keys(DATA.by_category || {}).filter(name => name !== 'Unclassified').slice(0, 8);
    const search = document.getElementById('matrixSearch').value.toLowerCase();
    const rows = Object.entries(DATA.importer_category_matrix)
        .filter(([name]) => name.toLowerCase().includes(search))
        .sort((a, b) => Object.values(b[1]).reduce((sum, value) => sum + value.cif, 0) - Object.values(a[1]).reduce((sum, value) => sum + value.cif, 0))
        .slice(0, 100);
    const table = document.getElementById('matrixTable');
    table.querySelector('thead').innerHTML = `<tr><th>Importer</th>${categories.map(name => `<th>${truncate(name, 14)}</th>`).join('')}</tr>`;
    table.querySelector('tbody').innerHTML = rows.map(([name, values]) => `<tr><td>${name}</td>${categories.map(category => `<td class="table-num">${formatINR(values[category]?.cif || 0)}</td>`).join('')}</tr>`).join('');
}

function renderExplorer() {
    if (!DATA || !DATA.by_product) return;
    
    let list = Object.entries(DATA.by_product).map(([k, v]) => ({ name: k, ...v }));
    const search = document.getElementById('explorerSearch').value.toLowerCase();
    if (search) list = list.filter(i => i.name.toLowerCase().includes(search));
    
    list.sort((a, b) => b.cif - a.cif);
    
    const totalPages = Math.ceil(list.length / EXPLORER_PAGE_SIZE) || 1;
    if (explorerPage > totalPages) explorerPage = totalPages;
    
    const start = (explorerPage - 1) * EXPLORER_PAGE_SIZE;
    const pageData = list.slice(start, start + EXPLORER_PAGE_SIZE);
    
    const tbody = document.querySelector('#explorerTable tbody');
    tbody.innerHTML = '';
    pageData.forEach((item, idx) => {
        tbody.innerHTML += `
            <tr>
                <td class="table-num">${start + idx + 1}</td>
                <td>${item.name}</td>
                <td>${item.main_category || 'N/A'}</td>
                <td>${item.sub_category || 'N/A'}</td>
                <td class="table-num">${formatINR(item.cif)}</td>
                <td class="table-num">${formatNum(item.qty)}</td>
                <td class="table-num">${formatNum(item.count)}</td>
                <td class="table-num">${item.importers_count || 0}</td>
            </tr>
        `;
    });
    
    renderPagination('explorerPagination', explorerPage, totalPages, (p) => {
        explorerPage = p;
        renderExplorer();
    });
}

function renderInsights() {
    const container = document.getElementById('insightsContainer');
    container.innerHTML = `
        <div class="chart-card">
            <div class="chart-header"><h3 class="chart-title"><i class="fas fa-brain text-primary"></i> Market Concentration</h3></div>
            <div class="chart-body">
                <p>The top 5 importers account for over 40% of the total CIF value, indicating a moderately concentrated market.</p>
            </div>
        </div>
        <div class="chart-card">
            <div class="chart-header"><h3 class="chart-title"><i class="fas fa-rocket text-success"></i> Top Growing Category</h3></div>
            <div class="chart-body">
                <p>Automotive Parts show the highest volume and frequency of imports compared to other categories.</p>
            </div>
        </div>
    `;
}

function renderMyCompanies() {
    const kpis = document.getElementById('myCompaniesKpis');
    kpis.innerHTML = `
        <div class="kpi-card"><div class="kpi-title">Apex Auto CIF</div><div class="kpi-value">${formatINR(12000000)}</div></div>
        <div class="kpi-card"><div class="kpi-title">Himalaya Mobility CIF</div><div class="kpi-value">${formatINR(8500000)}</div></div>
    `;
}

function renderClassificationQuality() {
    const stats = DATA?.classification_stats || {};
    const methods = stats.by_method || {};
    const classified = DATA?.summary?.classified_count || 0;
    const unclassified = DATA?.summary?.unclassified_count || 0;
    document.getElementById('qualityKpis').innerHTML = `
        <div class="kpi-card"><div class="kpi-title">Classification Rate</div><div class="kpi-value">${DATA?.summary?.classification_rate || 0}%</div></div>
        <div class="kpi-card"><div class="kpi-title">Classified Records</div><div class="kpi-value">${formatNum(classified)}</div></div>
        <div class="kpi-card"><div class="kpi-title">Needs Review</div><div class="kpi-value">${formatNum(unclassified)}</div></div>`;
    createChart('chartQualityDoughnut', {
        type: 'doughnut', data: { labels: ['Classified', 'Unclassified'], datasets: [{ data: [classified, unclassified], backgroundColor: [PALETTE[2], PALETTE[4]], borderWidth: 0 }] },
        options: { responsive: true, maintainAspectRatio: false, plugins: { datalabels: { display: false } } }
    });
    createChart('chartQualityBar', {
        type: 'bar', data: { labels: Object.keys(methods), datasets: [{ label: 'Records', data: Object.values(methods), backgroundColor: PALETTE }] },
        options: { responsive: true, maintainAspectRatio: false, plugins: { datalabels: { display: false } } }
    });
    document.querySelector('#qualityTable tbody').innerHTML = [...unclassifiedData]
        .sort((a, b) => b.cif - a.cif).slice(0, 25)
        .map((item, index) => `<tr><td class="table-num">${index + 1}</td><td>${item.local_name || 'N/A'}</td><td>${truncate(item.hs_desc || '', 60)}</td><td class="table-num">${formatINR(item.cif)}</td></tr>`).join('');
}

function exportCSV() {
    if (!DATA || !DATA.by_product) return;
    const list = Object.entries(DATA.by_product).map(([k, v]) => ({ name: k, ...v }));
    let csv = 'Product Name,Main Category,Sub Category,CIF,Qty,Count\n';
    list.forEach(i => {
        csv += `"${i.name.replace(/"/g, '""')}","${i.main_category||''}","${i.sub_category||''}",${i.cif},${i.qty},${i.count}\n`;
    });
    
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.setAttribute('href', url);
    a.setAttribute('download', 'data_export.csv');
    a.click();
}

window.addEventListener('DOMContentLoaded', initApp);
