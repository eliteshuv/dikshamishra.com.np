
(function() {
  const origFetch = window.fetch.bind(window);
  let memData = null;

  async function ensureData() {
    if (!memData) {
      const r = await origFetch('./data.json');
      memData = await r.json();
    }
    return memData;
  }

  function applyClassify(data, localName, mainCat, subCat) {
    const idx = data.unclassified_items.findIndex(x => x.local_name === localName);
    if (idx === -1) return false;
    const item = data.unclassified_items.splice(idx, 1)[0];
    const subKey = `${mainCat} > ${subCat}`;
    if (!data.by_category[mainCat]) data.by_category[mainCat] = { count: 0, total_cif: 0, total_qty: 0, total_rev: 0, unique_parts: 0 };
    data.by_category[mainCat].count += item.count;
    data.by_category[mainCat].total_cif += item.total_cif;
    data.by_category[mainCat].total_qty += item.total_qty;
    data.by_category[mainCat].total_rev += (item.total_rev || 0);
    data.by_category[mainCat].unique_parts += 1;

    if (data.by_category['Other / General Auto Parts']) {
      data.by_category['Other / General Auto Parts'].count = Math.max(0, data.by_category['Other / General Auto Parts'].count - item.count);
      data.by_category['Other / General Auto Parts'].total_cif = Math.max(0, data.by_category['Other / General Auto Parts'].total_cif - item.total_cif);
    }

    if (!data.by_subcategory[subKey]) data.by_subcategory[subKey] = { count: 0, total_cif: 0, total_qty: 0, total_rev: 0, main_cat: mainCat, unique_parts: 0 };
    data.by_subcategory[subKey].count += item.count;
    data.by_subcategory[subKey].total_cif += item.total_cif;
    data.by_subcategory[subKey].total_qty += item.total_qty;
    data.by_subcategory[subKey].unique_parts += 1;

    data.by_product[localName] = {
      count: item.count, total_cif: item.total_cif, total_qty: item.total_qty,
      total_rev: item.total_rev || 0, category: subKey, main_category: mainCat, unique_importers: 3
    };
    data.summary.classified_count += item.count;
    data.summary.unclassified_count = Math.max(0, data.summary.unclassified_count - item.count);
    data.summary.classification_rate = Number((data.summary.classified_count / Math.max(1, data.summary.total_records) * 100).toFixed(1));
    return true;
  }

  window.fetch = async function(input, init) {
    const url = typeof input === 'string' ? input : input.url;
    if (url.endsWith('/api/data') || url === 'data.json' || url === './data.json') {
      const d = await ensureData();
      return new Response(JSON.stringify(d), { status: 200, headers: { 'Content-Type': 'application/json' } });
    }
    if (url.endsWith('/api/classify') && init && init.method === 'POST') {
      const d = await ensureData();
      const body = JSON.parse(init.body || '{}');
      applyClassify(d, body.local_name, body.main_category || body.main_cat, body.sub_category || body.sub_cat);
      return new Response(JSON.stringify({ status: 'ok', message: 'Classified in browser sandbox' }), { status: 200, headers: { 'Content-Type': 'application/json' } });
    }
    if (url.endsWith('/api/bulk-classify') && init && init.method === 'POST') {
      const d = await ensureData();
      const body = JSON.parse(init.body || '{}');
      const kw = (body.keyword || '').toLowerCase();
      const matches = d.unclassified_items.filter(x => x.local_name.toLowerCase().includes(kw)).map(x => x.local_name);
      matches.forEach(name => applyClassify(d, name, body.main_category || body.main_cat, body.sub_category || body.sub_cat));
      return new Response(JSON.stringify({ status: 'ok', count: matches.length }), { status: 200, headers: { 'Content-Type': 'application/json' } });
    }
    return origFetch(input, init);
  };
})();
