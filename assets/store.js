/* Flipnapló – adatmodell, számítások, helyi tárolás */
(function () {
  'use strict';

  const STORAGE_KEY = 'flipnaplo.v1';
  const STALE_DAYS = 30;

  const STATUSES = {
    stock:     { label: 'Készleten',    tone: 'slate' },
    listed:    { label: 'Hirdetve',     tone: 'blue' },
    reserved:  { label: 'Foglalva',     tone: 'amber' },
    sold:      { label: 'Eladva',       tone: 'green' },
    shipped:   { label: 'Feladva',      tone: 'violet' },
    delivered: { label: 'Átadva',       tone: 'teal' },
    returned:  { label: 'Visszaküldve', tone: 'red' }
  };

  const CATEGORIES = [
    'Videokártya', 'Processzor', 'Alaplap', 'Memória', 'Tároló', 'Monitor',
    'Laptop', 'Periféria', 'Konzol', 'Ház / Táp / Hűtés', 'Egyéb'
  ];

  const CONDITIONS = ['Új', 'Használt – jó', 'Használt – hibás', 'Felújított'];
  const SOURCES = ['Hardverapró', 'Marketplace', 'Bolt', 'Ismerős', 'Egyéb'];
  const SHIPPING_METHODS = ['Foxpost', 'GLS', 'MPL', 'Packeta', 'Posta', 'Személyes átvétel', 'Egyéb'];

  const MONTHS_SHORT = ['jan.', 'febr.', 'márc.', 'ápr.', 'máj.', 'jún.', 'júl.', 'aug.', 'szept.', 'okt.', 'nov.', 'dec.'];
  const MONTHS_LONG = ['január', 'február', 'március', 'április', 'május', 'június', 'július', 'augusztus', 'szeptember', 'október', 'november', 'december'];

  const DEFAULT_SETTINGS = { monthlyGoal: 150000, defaultShippingCost: 1590 };

  /* ---------- segédek ---------- */

  function num(v) {
    const n = Number(v);
    return Number.isFinite(n) ? n : 0;
  }

  function uid() {
    if (window.crypto && typeof window.crypto.randomUUID === 'function') return window.crypto.randomUUID();
    return 'it_' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
  }

  function isoDate(d) {
    const x = d instanceof Date ? d : new Date(d);
    if (isNaN(x.getTime())) return '';
    const y = x.getFullYear();
    const m = String(x.getMonth() + 1).padStart(2, '0');
    const day = String(x.getDate()).padStart(2, '0');
    return y + '-' + m + '-' + day;
  }

  function dateOr(v) {
    if (!v) return '';
    const s = String(v);
    if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
    const d = new Date(s);
    return isNaN(d.getTime()) ? '' : isoDate(d);
  }

  function dateVal(s) {
    if (!s || !/^\d{4}-\d{2}-\d{2}/.test(s)) return null;
    const parts = s.slice(0, 10).split('-').map(Number);
    if (!parts[0] || !parts[1] || !parts[2]) return null;
    return new Date(parts[0], parts[1] - 1, parts[2]).getTime();
  }

  function todayStart() {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  }

  function daysBetween(a, b) {
    const av = dateVal(a), bv = dateVal(b);
    if (av === null || bv === null) return null;
    return Math.max(0, Math.round((bv - av) / 86400000));
  }

  function daysSince(dateStr) {
    const v = dateVal(dateStr);
    if (v === null) return null;
    return Math.max(0, Math.round((todayStart() - v) / 86400000));
  }

  function monthKeyOf(dateStr) {
    return (dateStr || '').slice(0, 7);
  }

  function currentMonthKey() {
    const d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
  }

  function prevMonthKey() {
    const d = new Date();
    const p = new Date(d.getFullYear(), d.getMonth() - 1, 1);
    return p.getFullYear() + '-' + String(p.getMonth() + 1).padStart(2, '0');
  }

  /* ---------- formázás ---------- */

  const fmt = {
    ft: function (v) {
      const n = Math.round(num(v));
      return n.toLocaleString('hu-HU').replace(/\u00A0/g, '\u00A0') + '\u00A0Ft';
    },
    ftSigned: function (v) {
      const n = Math.round(num(v));
      const sign = n > 0 ? '+' : n < 0 ? '\u2212' : '';
      return sign + Math.abs(n).toLocaleString('hu-HU').replace(/\u00A0/g, '\u00A0') + '\u00A0Ft';
    },
    compact: function (v) {
      const n = Math.round(num(v));
      const a = Math.abs(n);
      if (a >= 1000000) {
        const val = n / 1000000;
        return (Number.isInteger(val) ? String(val) : val.toFixed(1).replace('.', ',')).replace('-', '\u2212') + '\u00A0M';
      }
      if (a >= 1000) return Math.round(n / 1000) + '\u00A0e';
      return String(n);
    },
    pct: function (v, digits) {
      const d = digits === undefined ? 1 : digits;
      const n = num(v) * 100;
      return n.toLocaleString('hu-HU', { minimumFractionDigits: d, maximumFractionDigits: d }) + '\u00A0%';
    },
    pctSigned: function (v, digits) {
      const d = digits === undefined ? 1 : digits;
      const n = num(v) * 100;
      const sign = n > 0 ? '+' : n < 0 ? '\u2212' : '';
      return sign + Math.abs(n).toLocaleString('hu-HU', { minimumFractionDigits: d, maximumFractionDigits: d }) + '\u00A0%';
    },
    date: function (iso) {
      if (!iso) return '—';
      const p = iso.slice(0, 10).split('-');
      if (p.length !== 3) return '—';
      return p[0] + '. ' + p[1] + '. ' + p[2] + '.';
    },
    dateShort: function (iso) {
      if (!iso) return '—';
      const p = iso.slice(0, 10).split('-');
      if (p.length !== 3) return '—';
      return MONTHS_SHORT[Number(p[1]) - 1] + ' ' + Number(p[2]) + '.';
    },
    monthLabel: function (key) {
      if (!key || key.length < 7) return '—';
      return key.slice(0, 4) + '. ' + MONTHS_SHORT[Number(key.slice(5, 7)) - 1];
    },
    monthLong: function (key) {
      if (!key || key.length < 7) return '—';
      return key.slice(0, 4) + '. ' + MONTHS_LONG[Number(key.slice(5, 7)) - 1];
    },
    todayLong: function () {
      return new Date().toLocaleDateString('hu-HU', { year: 'numeric', month: 'long', day: 'numeric', weekday: 'long' });
    },
    fileDate: function () {
      return isoDate(new Date());
    },
    daysLeftInMonth: function () {
      const now = new Date();
      const last = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
      return last - now.getDate();
    },
    todayISO: function () {
      return isoDate(new Date());
    }
  };

  /* ---------- állapot ---------- */

  let state = {
    items: [],
    settings: Object.assign({}, DEFAULT_SETTINGS)
  };

  function normalize(raw) {
    const r = raw || {};
    return {
      id: String(r.id || uid()),
      title: String(r.title || 'Névtelen tétel').slice(0, 200),
      category: CATEGORIES.indexOf(r.category) >= 0 ? r.category : (r.category ? String(r.category) : 'Egyéb'),
      condition: CONDITIONS.indexOf(r.condition) >= 0 ? r.condition : 'Használt – jó',
      status: STATUSES[r.status] ? r.status : 'stock',
      purchasePrice: Math.round(num(r.purchasePrice)),
      purchaseDate: dateOr(r.purchaseDate),
      purchaseSource: SOURCES.indexOf(r.purchaseSource) >= 0 ? r.purchaseSource : (r.purchaseSource ? String(r.purchaseSource) : 'Hardverapró'),
      listedPrice: Math.round(num(r.listedPrice)),
      listedDate: dateOr(r.listedDate),
      listingUrl: String(r.listingUrl || ''),
      salePrice: Math.round(num(r.salePrice)),
      saleDate: dateOr(r.saleDate),
      feeHap: Math.round(num(r.feeHap)),
      feeOther: Math.round(num(r.feeOther)),
      packagingCost: Math.round(num(r.packagingCost)),
      shippingCost: Math.round(num(r.shippingCost)),
      shippingCharged: Math.round(num(r.shippingCharged)),
      shippingMethod: SHIPPING_METHODS.indexOf(r.shippingMethod) >= 0 ? r.shippingMethod : (r.shippingMethod ? String(r.shippingMethod) : 'Foxpost'),
      tracking: String(r.tracking || ''),
      buyerName: String(r.buyerName || ''),
      buyerPhone: String(r.buyerPhone || ''),
      buyerEmail: String(r.buyerEmail || ''),
      zip: String(r.zip || ''),
      city: String(r.city || ''),
      address: String(r.address || ''),
      notes: String(r.notes || ''),
      createdAt: r.createdAt || new Date().toISOString(),
      updatedAt: r.updatedAt || new Date().toISOString()
    };
  }

  /* ---------- szerveroldali adatbázis + helyi gyorsítótár ---------- */

  const connection = {
    mode: 'loading',          // loading | server | offline
    rev: 0,
    savedAt: '',
    dataFile: 'data/flipnaplo.json',
    urls: [],
    lan: true,
    error: ''
  };

  const listeners = { change: [], error: [] };

  function on(event, fn) {
    if (listeners[event] && typeof fn === 'function') listeners[event].push(fn);
  }

  function emit(event, payload) {
    (listeners[event] || []).slice().forEach(function (fn) {
      try { fn(payload); } catch (err) { console.error(err); }
    });
  }

  function connectionInfo() {
    return {
      mode: connection.mode,
      online: connection.mode === 'server',
      rev: connection.rev,
      savedAt: connection.savedAt,
      dataFile: connection.dataFile,
      urls: connection.urls.slice(),
      lan: connection.lan,
      error: connection.error
    };
  }

  function cacheWrite() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        version: 1,
        savedAt: new Date().toISOString(),
        settings: state.settings,
        items: state.items
      }));
      return true;
    } catch (err) {
      console.warn('A helyi gyorsítótár nem írható:', err);
      return false;
    }
  }

  function readCache() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return null;
      return {
        items: Array.isArray(parsed.items) ? parsed.items : [],
        settings: parsed.settings && typeof parsed.settings === 'object' ? parsed.settings : {}
      };
    } catch (err) {
      return null;
    }
  }

  function save() {
    return cacheWrite();
  }

  function api(method, path, body) {
    return fetch(path, {
      method: method,
      cache: 'no-store',
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined
    }).then(function (res) {
      if (!res.ok) {
        return res.text().then(function (text) {
          let message = 'HTTP ' + res.status;
          try {
            const parsed = JSON.parse(text);
            if (parsed && parsed.error) message = parsed.error;
          } catch (e) { /* nem JSON válasz */ }
          throw new Error(message);
        });
      }
      return res.json();
    });
  }

  function applySnapshot(data, options) {
    state.items = (Array.isArray(data.items) ? data.items : []).map(normalize);
    state.settings = Object.assign({}, DEFAULT_SETTINGS, data.settings || {});
    connection.rev = Number(data.rev) || 0;
    connection.savedAt = data.savedAt || '';
    connection.mode = 'server';
    connection.error = '';
    cacheWrite();
    if (options && options.fresh) emit('change');
  }

  let queue = Promise.resolve();

  function enqueue(task) {
    queue = queue.then(task).then(function (data) {
      if (data && Array.isArray(data.items)) applySnapshot(data, { fresh: true });
      return data;
    }).catch(function (err) {
      connection.mode = 'offline';
      connection.error = err && err.message ? err.message : String(err);
      emit('error', 'Nem sikerült menteni a szerverre: ' + connection.error);
      return null;
    });
    return queue;
  }

  function pushAll() {
    if (connection.mode !== 'server') return;
    enqueue(function () {
      return api('PUT', '/api/state', { items: state.items, settings: state.settings });
    });
  }

  function loadInfo() {
    return api('GET', '/api/info').then(function (data) {
      if (data) {
        connection.urls = Array.isArray(data.urls) ? data.urls : [];
        connection.lan = data.lan !== false;
        connection.dataFile = data.dataFile || connection.dataFile;
        connection.savedAt = data.savedAt || connection.savedAt;
      }
      return data;
    }).catch(function () { return null; });
  }

  function setLan(on) {
    return api('POST', '/api/lan', { on: !!on }).then(function (data) {
      connection.lan = !!(data && data.lan);
      connection.urls = Array.isArray(data && data.urls) ? data.urls : [];
      emit('change');
      return connection.lan;
    });
  }

  function boot() {
    const cached = readCache();
    if (cached) {
      state.items = cached.items.map(normalize);
      state.settings = Object.assign({}, DEFAULT_SETTINGS, cached.settings);
    }
    return api('GET', '/api/state').then(function (data) {
      const serverEmpty = !Array.isArray(data.items) || data.items.length === 0;
      const localCount = cached ? cached.items.length : 0;
      if (serverEmpty && localCount > 0) {
        /* Egyszeri átköltöztetés: a böngészőben maradt napló felkerül a szerverre. */
        return api('PUT', '/api/state', { items: state.items, settings: state.settings }).then(function (migrated) {
          applySnapshot(migrated, { fresh: true });
          return loadInfo();
        });
      }
      applySnapshot(data, { fresh: true });
      return loadInfo();
    }).catch(function (err) {
      connection.mode = 'offline';
      connection.error = err && err.message ? err.message : String(err);
      return null;
    });
  }

  function poll() {
    if (document.hidden) return Promise.resolve(null);
    return api('GET', '/api/state').then(function (data) {
      connection.mode = 'server';
      connection.error = '';
      if ((Number(data.rev) || 0) !== connection.rev) applySnapshot(data, { fresh: true });
      return data;
    }).catch(function () {
      connection.mode = 'offline';
      return null;
    });
  }

  function items() {
    return state.items;
  }

  function settings() {
    return state.settings;
  }

  function updateSettings(patch) {
    state.settings = Object.assign({}, state.settings, patch || {});
    save();
    if (connection.mode === 'server') {
      enqueue(function () { return api('PUT', '/api/settings', { settings: state.settings }); });
    }
    return state.settings;
  }

  function get(id) {
    return state.items.find(function (i) { return i.id === id; }) || null;
  }

  function upsert(raw) {
    const now = new Date().toISOString();
    const existing = raw && raw.id ? get(raw.id) : null;
    const normalized = normalize(Object.assign({}, existing || {}, raw, { updatedAt: now }));
    if (existing) {
      Object.assign(existing, normalized);
    } else {
      state.items.push(normalized);
    }
    save();
    if (connection.mode === 'server') {
      enqueue(function () { return api('POST', '/api/items', { item: normalized }); });
    }
    return normalized;
  }

  function remove(id) {
    const idx = state.items.findIndex(function (i) { return i.id === id; });
    if (idx >= 0) {
      state.items.splice(idx, 1);
      save();
      if (connection.mode === 'server') {
        enqueue(function () {
          return api('DELETE', '/api/items?id=' + encodeURIComponent(id));
        });
      }
      return true;
    }
    return false;
  }

  function clearAll() {
    state.items = [];
    save();
    if (connection.mode === 'server') {
      enqueue(function () {
        return api('PUT', '/api/state', { items: [], settings: state.settings });
      });
    }
  }

  function storageBytes() {
    try {
      return new Blob([localStorage.getItem(STORAGE_KEY) || '']).size;
    } catch (e) {
      return 0;
    }
  }

  /* ---------- számítások ---------- */

  function revenueOf(it) {
    return num(it.salePrice) + num(it.shippingCharged);
  }

  function costOf(it) {
    return num(it.purchasePrice) + num(it.feeHap) + num(it.feeOther) + num(it.shippingCost) + num(it.packagingCost);
  }

  function profitOf(it) {
    return revenueOf(it) - costOf(it);
  }

  function isSale(it) {
    return ['sold', 'shipped', 'delivered'].indexOf(it.status) >= 0 && num(it.salePrice) > 0;
  }

  function marginOf(it) {
    const rev = revenueOf(it);
    return rev > 0 ? profitOf(it) / rev : 0;
  }

  function roiOf(it) {
    const cost = costOf(it);
    return cost > 0 ? profitOf(it) / cost : 0;
  }

  function daysToSell(it) {
    return daysBetween(it.purchaseDate, it.saleDate);
  }

  function stats(list) {
    const all = list || state.items;
    const sold = all.filter(isSale);
    const revenue = sold.reduce(function (s, i) { return s + revenueOf(i); }, 0);
    const cost = sold.reduce(function (s, i) { return s + costOf(i); }, 0);
    const profit = revenue - cost;
    const avgProfit = sold.length ? profit / sold.length : 0;
    const avgMargin = revenue > 0 ? profit / revenue : 0;
    const avgRoi = cost > 0 ? profit / cost : 0;

    const sellDays = sold.map(daysToSell).filter(function (v) { return v !== null; });
    const avgDays = sellDays.length ? sellDays.reduce(function (a, b) { return a + b; }, 0) / sellDays.length : null;

    const inventory = all.filter(function (i) { return ['stock', 'listed', 'reserved', 'returned'].indexOf(i.status) >= 0; });
    const inventoryValue = inventory.reduce(function (s, i) { return s + num(i.purchasePrice); }, 0);
    const totalPurchase = all.reduce(function (s, i) { return s + num(i.purchasePrice); }, 0);

    const cur = currentMonthKey();
    const prev = prevMonthKey();
    const monthSold = sold.filter(function (i) { return monthKeyOf(i.saleDate) === cur; });
    const prevSold = sold.filter(function (i) { return monthKeyOf(i.saleDate) === prev; });
    const monthProfit = monthSold.reduce(function (s, i) { return s + profitOf(i); }, 0);
    const prevMonthProfit = prevSold.reduce(function (s, i) { return s + profitOf(i); }, 0);

    const stale = all
      .filter(function (i) {
        if (i.status !== 'listed') return false;
        const d = daysSince(i.listedDate || i.purchaseDate || (i.createdAt || '').slice(0, 10));
        return d !== null && d >= STALE_DAYS;
      })
      .map(function (i) {
        return { item: i, days: daysSince(i.listedDate || i.purchaseDate || (i.createdAt || '').slice(0, 10)) || 0 };
      })
      .sort(function (a, b) { return b.days - a.days; });

    const bestFlip = sold.slice().sort(function (a, b) { return profitOf(b) - profitOf(a); })[0] || null;

    const monthTotals = {};
    sold.forEach(function (i) {
      const key = monthKeyOf(i.saleDate);
      if (!key) return;
      if (!monthTotals[key]) monthTotals[key] = 0;
      monthTotals[key] += profitOf(i);
    });
    let bestMonth = null;
    Object.keys(monthTotals).forEach(function (key) {
      if (!bestMonth || monthTotals[key] > bestMonth.profit) bestMonth = { key: key, profit: monthTotals[key] };
    });

    return {
      totalItems: all.length,
      soldCount: sold.length,
      revenue: revenue,
      cost: cost,
      profit: profit,
      avgProfit: avgProfit,
      avgMargin: avgMargin,
      avgRoi: avgRoi,
      avgDays: avgDays,
      inventoryCount: inventory.length,
      inventoryValue: inventoryValue,
      totalPurchase: totalPurchase,
      monthProfit: monthProfit,
      monthUnits: monthSold.length,
      prevMonthProfit: prevMonthProfit,
      prevMonthUnits: prevSold.length,
      stale: stale,
      bestFlip: bestFlip,
      bestMonth: bestMonth,
      inTransit: all.filter(function (i) { return i.status === 'shipped'; }),
      awaitingShip: all.filter(function (i) { return i.status === 'sold'; }),
      reserved: all.filter(function (i) { return i.status === 'reserved'; }),
      listed: all.filter(function (i) { return i.status === 'listed'; }),
      delivered: all.filter(function (i) { return i.status === 'delivered'; })
    };
  }

  function monthlySeries(months) {
    const n = Math.max(1, Number(months) || 12);
    const now = new Date();
    const buckets = [];
    for (let i = n - 1; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
      buckets.push({
        key: key,
        year: d.getFullYear(),
        month: d.getMonth(),
        label: MONTHS_SHORT[d.getMonth()],
        revenue: 0,
        profit: 0,
        units: 0
      });
    }
    const map = {};
    buckets.forEach(function (b) { map[b.key] = b; });
    state.items.filter(isSale).forEach(function (it) {
      const key = monthKeyOf(it.saleDate);
      const b = map[key];
      if (!b) return;
      b.revenue += revenueOf(it);
      b.profit += profitOf(it);
      b.units += 1;
    });
    return buckets;
  }

  function categoryStats(list) {
    const sold = (list || state.items).filter(isSale);
    const map = {};
    sold.forEach(function (it) {
      const cat = it.category || 'Egyéb';
      if (!map[cat]) map[cat] = { category: cat, profit: 0, revenue: 0, units: 0 };
      map[cat].profit += profitOf(it);
      map[cat].revenue += revenueOf(it);
      map[cat].units += 1;
    });
    return Object.keys(map).map(function (k) { return map[k]; }).sort(function (a, b) { return b.profit - a.profit; });
  }

  /* ---------- export / import ---------- */

  function exportObject() {
    return {
      app: 'flipnaplo',
      version: 1,
      exportedAt: new Date().toISOString(),
      settings: state.settings,
      items: state.items
    };
  }

  function exportJSON() {
    return JSON.stringify(exportObject(), null, 2);
  }

  function csvCell(v) {
    const s = v === null || v === undefined ? '' : String(v);
    return /[";\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }

  function exportCSV() {
    const head = [
      'Tétel', 'Kategória', 'Állapot', 'Beszerzési ár', 'Beszerzés dátuma', 'Beszerzés helye',
      'Hirdetési ár', 'Eladási ár', 'Eladás dátuma', 'Hardverapró jutalék', 'Egyéb költség',
      'Szállítási költség', 'Csomagolás', 'Vevő által fizetett szállítás', 'Profit', 'Árrés %', 'ROI %',
      'Vevő', 'Telefon', 'E-mail', 'Irányítószám', 'Város', 'Cím', 'Szállítási mód', 'Tracking', 'Megjegyzés'
    ];
    const rows = state.items.map(function (it) {
      return [
        it.title, it.category, (STATUSES[it.status] || {}).label || it.status,
        it.purchasePrice, it.purchaseDate, it.purchaseSource,
        it.listedPrice, it.salePrice, it.saleDate, it.feeHap, it.feeOther,
        it.shippingCost, it.packagingCost, it.shippingCharged,
        isSale(it) ? profitOf(it) : '', isSale(it) ? Math.round(marginOf(it) * 1000) / 10 : '',
        isSale(it) ? Math.round(roiOf(it) * 1000) / 10 : '',
        it.buyerName, it.buyerPhone, it.buyerEmail, it.zip, it.city, it.address,
        it.shippingMethod, it.tracking, it.notes
      ];
    });
    return [head].concat(rows).map(function (r) {
      return r.map(csvCell).join(';');
    }).join('\r\n');
  }

  function importJSON(text) {
    const data = JSON.parse(text);
    const arr = Array.isArray(data) ? data : (data && Array.isArray(data.items) ? data.items : null);
    if (!arr) throw new Error('Érvénytelen mentésfájl.');
    const now = new Date().toISOString();
    let added = 0;
    let updated = 0;
    arr.forEach(function (raw) {
      if (!raw || typeof raw !== 'object' || !raw.title) return;
      const exists = raw.id ? get(String(raw.id)) : null;
      if (exists) {
        updated++;
        Object.assign(exists, normalize(Object.assign({}, exists, raw, { id: exists.id, updatedAt: now })));
      } else {
        added++;
        state.items.push(normalize(raw));
      }
    });
    if (data && data.settings && typeof data.settings === 'object') {
      state.settings = Object.assign({}, state.settings, {
        monthlyGoal: Math.round(num(data.settings.monthlyGoal)),
        defaultShippingCost: Math.round(num(data.settings.defaultShippingCost))
      });
    }
    save();
    pushAll();
    return { added: added, updated: updated };
  }

  /* ---------- demó adatok ---------- */

  function demoItems() {
    const today = new Date();
    function day(offset) {
      return isoDate(new Date(today.getFullYear(), today.getMonth(), today.getDate() - offset));
    }
    const rows = [
      { title: 'MSI GeForce RTX 3070 Gaming X Trio 8GB', category: 'Videokártya', purchasePrice: 95000, purchaseDate: day(172), purchaseSource: 'Hardverapró', listedPrice: 138000, listedDate: day(166), salePrice: 128000, saleDate: day(150), status: 'delivered', buyerName: 'Kovács Dániel', buyerPhone: '+36 30 555 0142', buyerEmail: 'kovacs.daniel@example.com', zip: '1052', city: 'Budapest', address: 'Váci utca 12.', shippingMethod: 'Foxpost', shippingCost: 1590, shippingCharged: 1590, packagingCost: 500, feeHap: 1280, tracking: 'FOX-4H8K2L', notes: 'Garancia nem volt, hibátlanul működött.' },
      { title: 'AMD Ryzen 5 5600 (AM4)', category: 'Processzor', purchasePrice: 32000, purchaseDate: day(140), purchaseSource: 'Hardverapró', listedPrice: 49000, listedDate: day(136), salePrice: 44900, saleDate: day(120), status: 'delivered', buyerName: 'Nagy Réka', buyerPhone: '+36 20 441 7788', zip: '4024', city: 'Debrecen', address: 'Piac utca 45.', shippingMethod: 'GLS', shippingCost: 1990, shippingCharged: 1990, packagingCost: 400, feeHap: 900, tracking: 'GLS-88231145' },
      { title: 'MSI MAG B550 Tomahawk alaplap', category: 'Alaplap', purchasePrice: 28000, purchaseDate: day(128), listedPrice: 42000, listedDate: day(124), salePrice: 39500, saleDate: day(108), status: 'sold', buyerName: 'Szabó Bence', buyerPhone: '+36 70 220 9134', zip: '6720', city: 'Szeged', address: 'Kárász utca 9.', shippingMethod: 'Foxpost', shippingCost: 1590, shippingCharged: 1590, packagingCost: 400, feeHap: 800, tracking: '', notes: 'Fizetve, csomagolásra vár.' },
      { title: 'Samsung 970 EVO Plus 1TB NVMe', category: 'Tároló', purchasePrice: 22000, purchaseDate: day(115), listedPrice: 32000, listedDate: day(112), salePrice: 29500, saleDate: day(95), status: 'delivered', buyerName: 'Tóth Anna', buyerPhone: '+36 30 018 2244', zip: '9022', city: 'Győr', address: 'Baross Gábor út 21.', shippingMethod: 'MPL', shippingCost: 1850, shippingCharged: 1850, packagingCost: 300, feeHap: 600, tracking: 'MPL-77120934' },
      { title: 'Dell UltraSharp U2419H monitor', category: 'Monitor', purchasePrice: 35000, purchaseDate: day(100), listedPrice: 52000, listedDate: day(96), salePrice: 47000, saleDate: day(78), status: 'delivered', buyerName: 'Horváth Márk', buyerPhone: '+36 20 765 3321', zip: '7621', city: 'Pécs', address: 'Király utca 33.', shippingMethod: 'Személyes átvétel', shippingCost: 0, shippingCharged: 0, packagingCost: 0, feeHap: 500, tracking: '' },
      { title: 'Logitech G502 Hero egér', category: 'Periféria', purchasePrice: 9000, purchaseDate: day(90), listedPrice: 16000, listedDate: day(86), salePrice: 14500, saleDate: day(70), status: 'delivered', buyerName: 'Kiss Nóra', buyerPhone: '+36 30 991 5501', zip: '1117', city: 'Budapest', address: 'Fehérvári út 44.', shippingMethod: 'Foxpost', shippingCost: 1590, shippingCharged: 1590, packagingCost: 300, feeHap: 300, tracking: 'FOX-9K3P7Q' },
      { title: 'Xbox Series S 512GB + controller', category: 'Konzol', purchasePrice: 65000, purchaseDate: day(82), listedPrice: 88000, listedDate: day(79), salePrice: 82000, saleDate: day(55), status: 'delivered', buyerName: 'Varga Levente', buyerPhone: '+36 70 340 1189', zip: '8000', city: 'Székesfehérvár', address: 'Fő utca 8.', shippingMethod: 'Packeta', shippingCost: 1990, shippingCharged: 1990, packagingCost: 600, feeHap: 1500, tracking: 'PKT-55201873' },
      { title: 'Fractal Design Meshify C ház', category: 'Ház / Táp / Hűtés', purchasePrice: 15000, purchaseDate: day(75), listedPrice: 24000, listedDate: day(72), salePrice: 22000, saleDate: day(48), status: 'delivered', buyerName: 'Fekete Gábor', buyerPhone: '+36 30 777 2120', zip: '5000', city: 'Szolnok', address: 'Kossuth tér 3.', shippingMethod: 'Személyes átvétel', shippingCost: 0, shippingCharged: 0, packagingCost: 0, feeHap: 300, tracking: '' },
      { title: 'Intel Core i5-12400F', category: 'Processzor', purchasePrice: 38000, purchaseDate: day(66), listedPrice: 52000, listedDate: day(62), salePrice: 49000, saleDate: day(40), status: 'delivered', buyerName: 'Balogh Eszter', buyerPhone: '+36 20 512 8890', zip: '6000', city: 'Kecskemét', address: 'Rákóczi út 17.', shippingMethod: 'Foxpost', shippingCost: 1590, shippingCharged: 1590, packagingCost: 400, feeHap: 1000, tracking: 'FOX-2M6T1V' },
      { title: 'be quiet! Pure Power 11 600W', category: 'Ház / Táp / Hűtés', purchasePrice: 14000, purchaseDate: day(58), listedPrice: 22000, listedDate: day(54), salePrice: 19500, saleDate: day(26), status: 'shipped', buyerName: 'Molnár Ádám', buyerPhone: '+36 70 884 0012', zip: '8200', city: 'Veszprém', address: 'Óváros tér 11.', shippingMethod: 'GLS', shippingCost: 1990, shippingCharged: 1990, packagingCost: 300, feeHap: 500, tracking: 'GLS-99182330', notes: 'Úton, átvétel várható.' },
      { title: 'LG 27GL850-B 144Hz IPS monitor', category: 'Monitor', purchasePrice: 70000, purchaseDate: day(52), listedPrice: 105000, listedDate: day(49), salePrice: 93000, saleDate: day(6), status: 'delivered', buyerName: 'Takács Zsófia', buyerPhone: '+36 30 662 3390', zip: '1094', city: 'Budapest', address: 'Üllői út 121.', shippingMethod: 'MPL', shippingCost: 2490, shippingCharged: 2490, packagingCost: 500, feeHap: 900, tracking: 'MPL-66204871' },
      { title: 'Corsair RM750x 750W táp', category: 'Ház / Táp / Hűtés', purchasePrice: 18000, purchaseDate: day(45), listedPrice: 29000, listedDate: day(40), salePrice: 26500, saleDate: day(1), status: 'delivered', buyerName: 'Simon Bálint', buyerPhone: '+36 20 118 6644', zip: '4032', city: 'Debrecen', address: 'Böszörményi út 66.', shippingMethod: 'Foxpost', shippingCost: 1590, shippingCharged: 1590, packagingCost: 400, feeHap: 500, tracking: 'FOX-7Q1C8N' },
      { title: 'NZXT Kraken X63 280mm AIO', category: 'Ház / Táp / Hűtés', purchasePrice: 30000, purchaseDate: day(38), listedPrice: 45000, listedDate: day(33), salePrice: 42000, saleDate: day(3), status: 'reserved', buyerName: 'Hegedűs Máté', buyerPhone: '+36 70 901 2287', zip: '3525', city: 'Miskolc', address: 'Széchenyi út 24.', shippingMethod: 'Foxpost', shippingCost: 1590, shippingCharged: 1590, packagingCost: 500, feeHap: 800, notes: 'Foglalva, fizetés holnap.' },
      { title: 'MSI RTX 3060 Ti Ventus 2X 8GB', category: 'Videokártya', purchasePrice: 105000, purchaseDate: day(34), listedPrice: 139000, listedDate: day(32), status: 'listed', notes: 'Bányászat után, új hűtőpasztával.' },
      { title: 'Kingston A2000 500GB NVMe', category: 'Tároló', purchasePrice: 9000, purchaseDate: day(28), listedPrice: 14500, listedDate: day(25), status: 'listed' },
      { title: 'Corsair Vengeance LPX 2x8GB 3200MHz', category: 'Memória', purchasePrice: 12000, purchaseDate: day(22), status: 'stock', notes: 'Még tesztelés alatt.' },
      { title: 'Keychron K8 mechanikus billentyűzet', category: 'Periféria', purchasePrice: 18000, purchaseDate: day(16), listedPrice: 26500, listedDate: day(12), status: 'listed' },
      { title: 'AMD Ryzen 7 5800X3D', category: 'Processzor', purchasePrice: 88000, purchaseDate: day(10), status: 'stock' },
      { title: 'Seasonic Focus GX-650 650W', category: 'Ház / Táp / Hűtés', purchasePrice: 20000, purchaseDate: day(6), listedPrice: 28000, listedDate: day(4), status: 'listed' },
      { title: 'GTX 1660 Super Gaming OC 6GB', category: 'Videokártya', purchasePrice: 55000, purchaseDate: day(230), listedPrice: 85000, listedDate: day(222), salePrice: 72000, saleDate: day(205), status: 'delivered', buyerName: 'Lakatos Péter', buyerPhone: '+36 30 333 2211', zip: '4400', city: 'Nyíregyháza', address: 'Dózsa György út 5.', shippingMethod: 'Foxpost', shippingCost: 1590, shippingCharged: 1590, packagingCost: 400, feeHap: 700, tracking: 'FOX-1A2B3C' },
      { title: 'Intel Core i7-9700K', category: 'Processzor', purchasePrice: 42000, purchaseDate: day(220), listedPrice: 68000, listedDate: day(214), salePrice: 58000, saleDate: day(195), status: 'delivered', buyerName: 'Papp Dóra', buyerPhone: '+36 20 887 5566', zip: '9021', city: 'Győr', address: 'Szenterzsébet utca 2.', shippingMethod: 'Személyes átvétel', shippingCost: 0, shippingCharged: 0, packagingCost: 0, feeHap: 500 }
    ];
    return rows.map(function (row, idx) {
      return normalize(Object.assign({
        id: 'demo-' + (idx + 1),
        condition: 'Használt – jó',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      }, row));
    });
  }

  function loadDemo() {
    const demo = demoItems();
    let added = 0;
    let updated = 0;
    demo.forEach(function (item) {
      const exists = get(item.id);
      if (exists) {
        updated++;
        Object.assign(exists, item);
      } else {
        added++;
        state.items.push(item);
      }
    });
    if (!state.settings.monthlyGoal) state.settings.monthlyGoal = 150000;
    save();
    pushAll();
    return { added: added, updated: updated };
  }

  /* ---------- publikus API ---------- */

  window.fmt = fmt;
  window.Store = {
    STORAGE_KEY: STORAGE_KEY,
    STALE_DAYS: STALE_DAYS,
    STATUSES: STATUSES,
    CATEGORIES: CATEGORIES,
    CONDITIONS: CONDITIONS,
    SOURCES: SOURCES,
    SHIPPING_METHODS: SHIPPING_METHODS,
    MONTHS_SHORT: MONTHS_SHORT,
    MONTHS_LONG: MONTHS_LONG,
    DEFAULT_SETTINGS: DEFAULT_SETTINGS,
    boot: boot,
    poll: poll,
    info: loadInfo,
    setLan: setLan,
    on: on,
    connection: connectionInfo,
    save: save,
    items: items,
    settings: settings,
    updateSettings: updateSettings,
    get: get,
    upsert: upsert,
    remove: remove,
    clearAll: clearAll,
    storageBytes: storageBytes,
    revenueOf: revenueOf,
    costOf: costOf,
    profitOf: profitOf,
    marginOf: marginOf,
    roiOf: roiOf,
    isSale: isSale,
    daysToSell: daysToSell,
    daysSince: daysSince,
    stats: stats,
    monthlySeries: monthlySeries,
    categoryStats: categoryStats,
    exportJSON: exportJSON,
    exportCSV: exportCSV,
    importJSON: importJSON,
    loadDemo: loadDemo,
    demoItems: demoItems
  };
})();
