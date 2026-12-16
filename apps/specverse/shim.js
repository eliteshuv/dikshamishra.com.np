
(function() {
  const origFetch = window.fetch.bind(window);
  let dbPromise = null;

  function loadDB() {
    if (!dbPromise) {
      dbPromise = origFetch('./phones_database.json').then(r => r.json()).then(raw => {
        if (Array.isArray(raw)) return raw;
        if (raw && Array.isArray(raw.phones)) return raw.phones;
        return Object.values(raw || {});
      });
    }
    return dbPromise;
  }

  function enrichAIG(p) {
    const clone = JSON.parse(JSON.stringify(p));
    if (!clone.specs) clone.specs = {};
    if (!clone.specs['SpecVerse AI Insights (AIG)']) {
      const bat = JSON.stringify(clone.specs.Battery || '');
      const chip = JSON.stringify(clone.specs.Platform || '');
      const cam = JSON.stringify(clone.specs['Main Camera'] || '');
      const disp = JSON.stringify(clone.specs.Display || '');
      clone.specs['SpecVerse AI Insights (AIG)'] = {
        'Performance Tier': /Snapdragon 8|A1[789]|Dimensity 9[34]|Tensor G[45]/i.test(chip) ? 'Flagship Tier S' : 'Upper Mid-Range Tier A',
        'Battery Endurance': /5[5-9]\d\d|6\d\d\d/.test(bat) ? '2-Day Heavy Endurance' : 'Full-Day All-Rounder',
        'Camera Verdict': /200 MP|Periscope|Leica|Hasselblad|Zeiss/i.test(cam) ? 'Pro Telephoto & Low-Light Leader' : 'Balanced Multi-Lens System',
        'Display Rating': /120Hz|144Hz|LTPO/i.test(disp) ? 'LTPO High-Refresh Flagship Panel' : 'Crisp OLED / High-Brightness Panel',
        'AI Summary': `${clone.name || clone.id} delivers competitive value with verified specs from the local 55-device SpecVerse database.`
      };
    }
    return clone;
  }

  window.fetch = async function(input, init) {
    const url = typeof input === 'string' ? input : input.url;
    if (url.startsWith('http://localhost:5000/api')) {
      const db = await loadDB();
      const u = new URL(url);
      if (u.pathname === '/api/search') {
        const q = (u.searchParams.get('q') || '').toLowerCase().trim();
        const results = db.filter(p =>
          !q ||
          (p.name || '').toLowerCase().includes(q) ||
          (p.brand || '').toLowerCase().includes(q) ||
          (p.id || '').toLowerCase().includes(q)
        ).slice(0, 20).map(p => ({
          id: p.id, name: p.name, brand: p.brand || '', img: p.img || p.image || '',
          description: p.description || (p.specs && p.specs.Platform && p.specs.Platform.Chipset) || ''
        }));
        return new Response(JSON.stringify({ results, count: results.length }), { status: 200, headers: { 'Content-Type': 'application/json' } });
      }
      if (u.pathname.startsWith('/api/phone/')) {
        const id = decodeURIComponent(u.pathname.replace('/api/phone/', ''));
        const found = db.find(p => p.id === id || (p.name || '').toLowerCase() === id.toLowerCase()) || db[0];
        return new Response(JSON.stringify(enrichAIG(found)), { status: 200, headers: { 'Content-Type': 'application/json' } });
      }
      if (u.pathname === '/api/popular') {
        return new Response(JSON.stringify({ results: db.slice(0, 12) }), { status: 200, headers: { 'Content-Type': 'application/json' } });
      }
      return new Response(JSON.stringify({ status: 'ok', mode: 'browser-sandbox', total_phones: db.length }), { status: 200, headers: { 'Content-Type': 'application/json' } });
    }
    return origFetch(input, init);
  };
})();
