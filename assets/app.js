/* Flipnapló – felület és interakciók */
(function () {
  'use strict';

  const S = window.Store;
  const fmt = window.fmt;
  const Charts = window.Charts;

  const state = {
    view: 'overview',
    search: '',
    status: 'all',
    category: 'all',
    sort: 'recent',
    chartMode: 'money',
    chartPeriod: 12
  };

  let pendingConfirm = null;

  const VIEW_META = {
    overview: { eyebrow: 'Vezérlőpult', title: 'Áttekintés' },
    items: { eyebrow: 'Készlet & eladások', title: 'Tételek' },
    shipping: { eyebrow: 'Csomagkövetés', title: 'Szállítások' },
    settings: { eyebrow: 'Beállítások', title: 'Beállítások' }
  };

  const ICONS = {
    overview: '<rect x="3" y="3" width="7" height="7" rx="1.6"/><rect x="14" y="3" width="7" height="7" rx="1.6"/><rect x="3" y="14" width="7" height="7" rx="1.6"/><rect x="14" y="14" width="7" height="7" rx="1.6"/>',
    box: '<path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="m3.3 7 8.7 5 8.7-5"/><path d="M12 22V12"/>',
    truck: '<path d="M10 17h4V5H2v12h3"/><path d="M20 17h2v-3.34a4 4 0 0 0-1.17-2.83L19 9h-5v8h1"/><circle cx="7.5" cy="17.5" r="2.5"/><circle cx="17.5" cy="17.5" r="2.5"/>',
    sliders: '<path d="M4 6h16M4 12h16M4 18h16"/><circle cx="9" cy="6" r="2" fill="currentColor" stroke="none"/><circle cx="15" cy="12" r="2" fill="currentColor" stroke="none"/><circle cx="8" cy="18" r="2" fill="currentColor" stroke="none"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
    trash: '<path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="m19 6-1 14H6L5 6"/><path d="M10 11v5M14 11v5"/>',
    copy: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1"/>',
    download: '<path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M4 21h16"/>',
    upload: '<path d="M12 21V9"/><path d="m7 14 5-5 5 5"/><path d="M4 3h16"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    x: '<path d="M18 6 6 18M6 6l12 12"/>',
    arrow: '<path d="M5 12h14"/><path d="m13 6 6 6-6 6"/>',
    alert: '<path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z"/><path d="M12 9v4M12 17h.01"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    pin: '<path d="M21 10c0 7-9 12-9 12s-9-5-9-12a9 9 0 0 1 18 0Z"/><circle cx="12" cy="10" r="3"/>',
    wallet: '<path d="M20 7H4a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2Z"/><path d="M16 3H4a2 2 0 0 0-2 2v2"/><circle cx="16" cy="13" r="2"/>',
    trend: '<path d="M3 17l6-6 4 4 8-8"/><path d="M17 7h4v4"/>',
    chart: '<path d="M3 3v18h18"/><path d="m7 15 3-4 3 2 4-6"/>',
    tag: '<path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8Z"/><circle cx="7.5" cy="7.5" r="1.5"/>',
    external: '<path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>'
  };

  function icon(name, cls) {
    return '<svg class="icon ' + (cls || '') + '" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICONS[name] || '') + '</svg>';
  }

  function esc(v) {
    return String(v == null ? '' : v)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function attr(v) {
    return esc(v).replace(/\n/g, '&#10;');
  }

  /* ---------- általános UI segédek ---------- */

  function statusBadge(statusKey) {
    const s = S.STATUSES[statusKey] || { label: statusKey, tone: 'slate' };
    return '<span class="status status-' + s.tone + '"><span class="status-dot"></span>' + esc(s.label) + '</span>';
  }

  function moneyInputValue(v) {
    return v ? String(v) : '';
  }

  function toast(message, type) {
    const rootEl = document.getElementById('toastRoot');
    const el = document.createElement('div');
    el.className = 'toast' + (type === 'error' ? ' toast-error' : '');
    el.innerHTML = '<span class="toast-icon">' + icon(type === 'error' ? 'alert' : 'check') + '</span><span>' + esc(message) + '</span>';
    rootEl.appendChild(el);
    setTimeout(function () { el.classList.add('is-out'); }, 2900);
    setTimeout(function () { el.remove(); }, 3400);
  }

  function download(filename, content, mime) {
    const blob = new Blob([content], { type: mime || 'application/octet-stream' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
  }

  function copyText(text, label) {
    if (!text || !text.trim()) {
      toast('Nincs mit másolni ehhez a tételhez.', 'error');
      return;
    }
    function fallback() {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy');
        toast(label + ' a vágólapra másolva');
      } catch (err) {
        toast('Nem sikerült a másolás.', 'error');
      }
      ta.remove();
    }
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(function () {
        toast(label + ' a vágólapra másolva');
      }).catch(fallback);
    } else {
      fallback();
    }
  }

  function closeModal() {
    document.getElementById('modalRoot').innerHTML = '';
    if (!pendingConfirm) document.body.classList.remove('modal-open');
  }

  function closeConfirm() {
    document.getElementById('confirmRoot').innerHTML = '';
    pendingConfirm = null;
    if (!document.querySelector('#modalRoot .modal')) document.body.classList.remove('modal-open');
  }

  function confirmAction(opts) {
    pendingConfirm = opts.onConfirm || null;
    document.body.classList.add('modal-open');
    const rootEl = document.getElementById('confirmRoot');
    rootEl.innerHTML =
      '<div class="modal-overlay confirm-overlay">' +
        '<div class="confirm-box" role="alertdialog" aria-modal="true">' +
          '<div class="confirm-icon ' + (opts.danger ? 'is-danger' : '') + '">' + icon(opts.danger ? 'alert' : 'check') + '</div>' +
          '<h3>' + esc(opts.title || 'Biztos?') + '</h3>' +
          '<p>' + esc(opts.message || '') + '</p>' +
          '<div class="confirm-actions">' +
            '<button type="button" class="btn" data-confirm-cancel>Mégse</button>' +
            '<button type="button" class="btn ' + (opts.danger ? 'btn-danger' : 'btn-primary') + '" data-confirm-ok>' + esc(opts.confirmLabel || 'Megerősítés') + '</button>' +
          '</div>' +
        '</div>' +
      '</div>';
  }

  function hideTip() {
    const tip = document.getElementById('chartTip');
    if (tip) tip.hidden = true;
  }

  /* ---------- navigáció ---------- */

  function navigate(view) {
    if (!VIEW_META[view]) return;
    state.view = view;
    if (view !== 'items') state.search = '';
    render();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function render() {
    const meta = VIEW_META[state.view];
    const pageTitle = document.getElementById('pageTitle');
    const eyebrow = document.getElementById('eyebrow');
    pageTitle.textContent = meta.title;
    eyebrow.textContent = state.view === 'overview' ? meta.eyebrow + ' · ' + fmt.todayLong() : meta.eyebrow;

    document.querySelectorAll('[data-view]').forEach(function (el) {
      el.classList.toggle('is-active', el.getAttribute('data-view') === state.view);
    });

    const searchEl = document.getElementById('globalSearch');
    if (document.activeElement !== searchEl) searchEl.value = state.search;

    const countEl = document.getElementById('navItemsCount');
    if (countEl) {
      const n = S.items().length;
      countEl.textContent = n ? String(n) : '';
      countEl.hidden = !n;
    }

    const root = document.getElementById('viewRoot');
    if (state.view === 'overview') root.innerHTML = overviewView();
    else if (state.view === 'items') root.innerHTML = itemsView();
    else if (state.view === 'shipping') root.innerHTML = shippingView();
    else root.innerHTML = settingsView();

    hideTip();
  }

  /* ---------- áttekintés ---------- */

  function kpiCard(opts) {
    return '<article class="kpi-card">' +
      '<div class="kpi-top"><span class="kpi-label">' + esc(opts.label) + '</span><span class="kpi-icon tone-' + opts.tone + '">' + icon(opts.iconName) + '</span></div>' +
      '<div class="kpi-value">' + opts.value + '</div>' +
      '<div class="kpi-sub">' + (opts.sub || '') + '</div>' +
      (opts.spark ? '<div class="kpi-spark">' + opts.spark + '</div>' : '') +
      '</article>';
  }

  function overviewView() {
    const items = S.items();
    const st = S.stats(items);
    const series = S.monthlySeries(state.chartPeriod);
    const sparkSeries = S.monthlySeries(12);
    const settings = S.settings();
    const goal = Number(settings.monthlyGoal) || 0;
    const pct = goal > 0 ? Math.max(0, Math.min(100, (st.monthProfit / goal) * 100)) : 0;
    const currentKey = S.monthlySeries(1)[0].key;
    const monthName = fmt.monthLong(currentKey);
    const periodRevenue = series.reduce(function (s, b) { return s + b.revenue; }, 0);
    const periodProfit = series.reduce(function (s, b) { return s + b.profit; }, 0);
    const periodUnits = series.reduce(function (s, b) { return s + b.units; }, 0);
    const hasPeriodSales = periodUnits > 0;
    const cats = S.categoryStats().filter(function (c) { return c.profit > 0; }).slice(0, 5);
    const catSegments = cats.map(function (c, i) {
      return { label: c.category, value: c.profit, color: Charts.COLORS[i % Charts.COLORS.length] };
    });

    const welcome = items.length === 0
      ? '<section class="welcome panel">' +
          '<div class="welcome-copy"><span class="badge">Első lépések</span><h2>Kövesd a flipeket egy helyen</h2><p>Rögzítsd a beszerzést, az eladást és a vevőt — a profitot, az árrést és a szállítási állapotot a napló számolja. Az első tétellel minden diagram életre kel.</p></div>' +
          '<div class="welcome-actions"><button type="button" class="btn" data-demo>' + icon('box') + ' Demó adatok</button><button type="button" class="btn btn-primary" data-new>' + icon('plus') + ' Első tétel</button></div>' +
        '</section>'
      : '';

    const chartHtml = hasPeriodSales
      ? (state.chartMode === 'money' ? Charts.moneyChart(series) : Charts.unitsChart(series))
      : '<div class="chart-empty"><span class="chart-empty-icon">' + icon('chart') + '</span><p>Ebben az időszakban még nincs eladás.</p><button type="button" class="btn btn-small" data-new>Első eladás rögzítése</button></div>';

    const legend = state.chartMode === 'money'
      ? '<div class="chart-legend"><span class="legend-item"><i class="legend-swatch swatch-revenue"></i>Bevétel</span><span class="legend-item"><i class="legend-line"></i>Profit</span></div>'
      : '<div class="chart-legend"><span class="legend-item"><i class="legend-swatch swatch-units"></i>Eladott darab / hónap</span></div>';

    const latest = items.filter(S.isSale)
      .slice()
      .sort(function (a, b) { return String(b.saleDate || b.updatedAt).localeCompare(String(a.saleDate || a.updatedAt)); })
      .slice(0, 5);

    const recentHtml = latest.length
      ? '<div class="table-scroll"><table class="table mini-table"><thead><tr><th>Tétel</th><th>Eladás</th><th class="num">Profit</th><th>Vevő</th></tr></thead><tbody>' +
          latest.map(function (it) {
            return '<tr>' +
              '<td><button type="button" class="row-link" data-edit="' + attr(it.id) + '">' + esc(it.title) + '</button><div class="cell-sub">' + esc(it.category) + '</div></td>' +
              '<td><div>' + fmt.dateShort(it.saleDate) + '</div><div class="cell-sub">' + statusBadge(it.status) + '</div></td>' +
              '<td class="num"><span class="money-pos">' + fmt.ftSigned(S.profitOf(it)) + '</span><div class="cell-sub">' + fmt.pct(S.marginOf(it)) + ' árrés</div></td>' +
              '<td>' + (it.buyerName ? esc(it.buyerName) : '<span class="muted">—</span>') + '<div class="cell-sub">' + esc(it.city || '') + '</div></td>' +
            '</tr>';
          }).join('') +
        '</tbody></table></div>'
      : '<div class="mini-empty"><p>Még nincs eladás a naplóban.</p><button type="button" class="btn btn-small" data-new>Új tétel rögzítése</button></div>';

    const attentionItems = [];
    const alertCount = Math.min(2, st.stale.length) + (st.inTransit.length ? 1 : 0) + (st.reserved.length ? 1 : 0);
    st.stale.slice(0, 2).forEach(function (s) {
      attentionItems.push('<button type="button" class="attention-item" data-edit="' + attr(s.item.id) + '">' +
        '<span class="attention-icon tone-amber">' + icon('clock') + '</span>' +
        '<span class="attention-text"><strong>' + esc(s.item.title) + '</strong><small>' + s.days + ' napja hirdetve — árazd át?</small></span>' +
        '<span class="attention-arrow">' + icon('arrow') + '</span></button>');
    });
    if (st.inTransit.length) {
      attentionItems.push('<button type="button" class="attention-item" data-view="shipping">' +
        '<span class="attention-icon tone-violet">' + icon('truck') + '</span>' +
        '<span class="attention-text"><strong>' + st.inTransit.length + ' csomag van úton</strong><small>Nézd meg a követési számokat</small></span>' +
        '<span class="attention-arrow">' + icon('arrow') + '</span></button>');
    }
    if (st.reserved.length) {
      attentionItems.push('<button type="button" class="attention-item" data-view="shipping">' +
        '<span class="attention-icon tone-amber">' + icon('tag') + '</span>' +
        '<span class="attention-text"><strong>' + st.reserved.length + ' foglalt tétel vár fizetésre</strong><small>Vevő és cím a szállításoknál</small></span>' +
        '<span class="attention-arrow">' + icon('arrow') + '</span></button>');
    }
    if (!attentionItems.length) {
      attentionItems.push('<div class="attention-empty"><span class="ok-icon">' + icon('check') + '</span><div><strong>Minden rendben</strong><small>Nincs álló készlet, minden csomag lezárva.</small></div></div>');
    }

    return welcome +
      '<div class="kpi-grid">' +
        kpiCard({
          label: 'Összes bevétel', value: fmt.ft(st.revenue), tone: 'lime', iconName: 'wallet',
          sub: '<strong>' + st.soldCount + '</strong> eladás · ' + fmt.ft(st.cost) + ' költség',
          spark: Charts.sparkline(sparkSeries.map(function (s) { return s.revenue; }), 'var(--accent)')
        }) +
        kpiCard({
          label: 'Nettó profit', value: '<span class="' + (st.profit < 0 ? 'money-neg' : 'money-pos') + '">' + fmt.ftSigned(st.profit) + '</span>', tone: 'green', iconName: 'trend',
          sub: 'Árrés <strong>' + fmt.pct(st.avgMargin) + '</strong> · ROI <strong>' + fmt.pct(st.avgRoi) + '</strong>',
          spark: Charts.sparkline(sparkSeries.map(function (s) { return s.profit; }), 'var(--green)')
        }) +
        kpiCard({
          label: 'Eladott tételek', value: st.soldCount + ' <span class="unit">db</span>', tone: 'blue', iconName: 'box',
          sub: 'Átlag <strong>' + fmt.ft(st.avgProfit) + '</strong> profit / tétel'
        }) +
        kpiCard({
          label: 'Készletérték', value: fmt.ft(st.inventoryValue), tone: 'violet', iconName: 'tag',
          sub: '<strong>' + st.inventoryCount + '</strong> nyitott tétel · összbeszerzés ' + fmt.ft(st.totalPurchase)
        }) +
      '</div>' +

      '<div class="overview-grid">' +
        '<section class="panel chart-panel">' +
          '<div class="panel-head">' +
            '<div class="panel-heading"><h2 class="panel-title">Pénzforgalom</h2><p class="panel-sub">' + fmt.monthLabel(series[0].key) + ' – ' + fmt.monthLabel(series[series.length - 1].key) + '</p></div>' +
            '<div class="panel-tools">' +
              '<div class="segmented" role="group" aria-label="Diagram típusa">' +
                '<button type="button" class="seg-btn' + (state.chartMode === 'money' ? ' is-active' : '') + '" data-chart-mode="money">Bevétel & profit</button>' +
                '<button type="button" class="seg-btn' + (state.chartMode === 'units' ? ' is-active' : '') + '" data-chart-mode="units">Darabszám</button>' +
              '</div>' +
              '<select class="select select-sm" id="periodSelect" aria-label="Időszak">' +
                [6, 12, 24].map(function (n) { return '<option value="' + n + '"' + (state.chartPeriod === n ? ' selected' : '') + '>' + n + ' hónap</option>'; }).join('') +
              '</select>' +
            '</div>' +
          '</div>' +
          '<div class="chart-box">' + chartHtml + '</div>' +
          legend +
          '<div class="chart-foot">' +
            '<div><span>Bevétel az időszakban</span><strong>' + fmt.ft(periodRevenue) + '</strong></div>' +
            '<div><span>Profit az időszakban</span><strong class="' + (periodProfit < 0 ? 'money-neg' : 'money-pos') + '">' + fmt.ftSigned(periodProfit) + '</strong></div>' +
            '<div><span>Eladás</span><strong>' + periodUnits + ' db</strong></div>' +
          '</div>' +
        '</section>' +

        '<div class="side-stack">' +
          '<section class="panel goal-panel">' +
            '<div class="panel-head"><div class="panel-heading"><h2 class="panel-title">Havi profitcél</h2><p class="panel-sub">' + monthName + '</p></div><button type="button" class="icon-btn" data-view="settings" title="Cél szerkesztése">' + icon('edit') + '</button></div>' +
            '<div class="goal-body">' +
              '<div class="goal-ring">' + Charts.ring(pct, goal > 0 ? 'teljesítve' : 'nincs cél') + '</div>' +
              '<div class="goal-info">' +
                '<div class="goal-row"><span>Ebben a hónapban</span><strong>' + fmt.ft(st.monthProfit) + '</strong></div>' +
                '<div class="goal-row"><span>Havi cél</span><strong>' + (goal > 0 ? fmt.ft(goal) : '—') + '</strong></div>' +
                '<div class="goal-row"><span>Hátralévő</span><strong>' + (goal > 0 ? fmt.ft(Math.max(0, goal - st.monthProfit)) : '—') + '</strong></div>' +
                '<p class="goal-note">' + (goal > 0 ? fmt.daysLeftInMonth() + ' nap van hátra a hónapból' : 'Állíts be célt a beállításokban') + '</p>' +
              '</div>' +
            '</div>' +
            '<div class="mini-stats">' +
              '<div><span>Átlagos eladási idő</span><strong>' + (st.avgDays !== null ? Math.round(st.avgDays) + ' nap' : '—') + '</strong></div>' +
              '<div><span>Legjobb hónap</span><strong>' + (st.bestMonth ? fmt.monthLabel(st.bestMonth.key) : '—') + '</strong><small>' + (st.bestMonth ? fmt.ft(st.bestMonth.profit) : '') + '</small></div>' +
            '</div>' +
          '</section>' +

          '<section class="panel category-panel">' +
            '<div class="panel-head"><div class="panel-heading"><h2 class="panel-title">Kategóriák</h2><p class="panel-sub">Profit megoszlás</p></div></div>' +
            (catSegments.length
              ? '<div class="category-body"><div class="donut-wrap">' + Charts.donut(catSegments) + '</div><div class="category-legend">' +
                  cats.map(function (c, i) {
                    return '<div class="cat-row"><i class="legend-dot" style="background:' + Charts.COLORS[i % Charts.COLORS.length] + '"></i><span class="cat-name">' + esc(c.category) + '</span><span class="cat-value">' + fmt.ft(c.profit) + '</span></div>';
                  }).join('') +
                '</div></div>'
              : '<div class="mini-empty"><p>Az eladások után itt látszik, melyik kategória hozza a legtöbb profitot.</p></div>') +
          '</section>' +
        '</div>' +
      '</div>' +

      '<div class="bottom-grid">' +
        '<section class="panel recent-panel">' +
          '<div class="panel-head"><div class="panel-heading"><h2 class="panel-title">Legutóbbi eladások</h2><p class="panel-sub">A legfrissebb öt tranzakció</p></div><button type="button" class="link-btn" data-view="items">Összes tétel ' + icon('arrow') + '</button></div>' +
          recentHtml +
        '</section>' +
        '<section class="panel attention-panel">' +
          '<div class="panel-head"><div class="panel-heading"><h2 class="panel-title">Figyelmet kér</h2><p class="panel-sub">Álló készlet és csomagok</p></div><span class="count-badge">' + alertCount + '</span></div>' +
          '<div class="attention-list">' + attentionItems.join('') + '</div>' +
          (st.bestFlip ? '<div class="best-flip"><span>Legjobb flip</span><strong>' + esc(st.bestFlip.title) + '</strong><em>' + fmt.ftSigned(S.profitOf(st.bestFlip)) + '</em></div>' : '') +
        '</section>' +
      '</div>';
  }

  /* ---------- tételek ---------- */

  function sortItems(list) {
    const arr = list.slice();
    const sortKey = function (i) { return i.saleDate || i.purchaseDate || (i.createdAt || '').slice(0, 10); };
    if (state.sort === 'profit') {
      arr.sort(function (a, b) { return (S.isSale(b) ? S.profitOf(b) : -Infinity) - (S.isSale(a) ? S.profitOf(a) : -Infinity); });
    } else if (state.sort === 'roi') {
      arr.sort(function (a, b) { return (S.isSale(b) ? S.roiOf(b) : -Infinity) - (S.isSale(a) ? S.roiOf(a) : -Infinity); });
    } else if (state.sort === 'title') {
      arr.sort(function (a, b) { return a.title.localeCompare(b.title, 'hu'); });
    } else if (state.sort === 'purchase') {
      arr.sort(function (a, b) { return String(b.purchaseDate).localeCompare(String(a.purchaseDate)); });
    } else if (state.sort === 'oldest') {
      arr.sort(function (a, b) { return sortKey(a).localeCompare(sortKey(b)); });
    } else {
      arr.sort(function (a, b) { return sortKey(b).localeCompare(sortKey(a)); });
    }
    return arr;
  }

  function filterItems() {
    let list = S.items().slice();
    if (state.status !== 'all') list = list.filter(function (i) { return i.status === state.status; });
    if (state.category !== 'all') list = list.filter(function (i) { return i.category === state.category; });
    const q = state.search.trim().toLowerCase();
    if (q) {
      list = list.filter(function (i) {
        return [i.title, i.category, i.condition, i.buyerName, i.city, i.tracking, i.notes, i.status].join(' ').toLowerCase().indexOf(q) >= 0;
      });
    }
    return sortItems(list);
  }

  function profitCell(it) {
    if (S.isSale(it)) {
      const p = S.profitOf(it);
      return '<span class="' + (p < 0 ? 'money-neg' : 'money-pos') + '">' + fmt.ftSigned(p) + '</span><div class="cell-sub">' + fmt.pct(S.marginOf(it)) + ' árrés</div>';
    }
    if (Number(it.salePrice) > 0) {
      const p = S.profitOf(it);
      return '<span class="money-muted">' + fmt.ftSigned(p) + '</span><div class="cell-sub">várható</div>';
    }
    return '<span class="muted">—</span>';
  }

  function itemRow(it) {
    return '<tr>' +
      '<td class="cell-item"><button type="button" class="row-link" data-edit="' + attr(it.id) + '">' + esc(it.title) + '</button><div class="cell-sub">' + esc(it.category) + ' · ' + esc(it.condition) + '</div></td>' +
      '<td>' + statusBadge(it.status) + '</td>' +
      '<td class="num"><div>' + fmt.ft(it.purchasePrice) + '</div><div class="cell-sub">' + fmt.dateShort(it.purchaseDate) + '</div></td>' +
      '<td class="num">' + (it.salePrice ? '<div>' + fmt.ft(it.salePrice) + '</div><div class="cell-sub">' + fmt.dateShort(it.saleDate) + '</div>' : '<span class="muted">—</span>') + '</td>' +
      '<td class="num">' + profitCell(it) + '</td>' +
      '<td>' + (it.buyerName ? '<div>' + esc(it.buyerName) + '</div><div class="cell-sub">' + esc(it.city || '') + '</div>' : '<span class="muted">—</span>') + '</td>' +
      '<td class="cell-actions"><button type="button" class="icon-btn" data-edit="' + attr(it.id) + '" title="Szerkesztés">' + icon('edit') + '</button><button type="button" class="icon-btn danger" data-delete="' + attr(it.id) + '" title="Törlés">' + icon('trash') + '</button></td>' +
    '</tr>';
  }

  function itemCard(it) {
    return '<article class="item-card">' +
      '<div class="item-card-top"><div><button type="button" class="row-link" data-edit="' + attr(it.id) + '">' + esc(it.title) + '</button><div class="cell-sub">' + esc(it.category) + ' · ' + esc(it.condition) + '</div></div>' + statusBadge(it.status) + '</div>' +
      '<div class="item-card-grid">' +
        '<div><span>Beszerzés</span><strong>' + fmt.ft(it.purchasePrice) + '</strong><small>' + fmt.dateShort(it.purchaseDate) + '</small></div>' +
        '<div><span>Eladás</span><strong>' + (it.salePrice ? fmt.ft(it.salePrice) : '—') + '</strong><small>' + (it.salePrice ? fmt.dateShort(it.saleDate) : 'még nincs') + '</small></div>' +
        '<div><span>Profit</span>' + profitCell(it) + '</div>' +
      '</div>' +
      (it.buyerName ? '<div class="item-card-buyer">' + icon('pin') + '<span>' + esc(it.buyerName) + (it.city ? ' · ' + esc(it.city) : '') + '</span></div>' : '') +
      '<div class="item-card-actions"><button type="button" class="btn btn-small" data-edit="' + attr(it.id) + '">' + icon('edit') + ' Szerkesztés</button><button type="button" class="icon-btn danger" data-delete="' + attr(it.id) + '" title="Törlés">' + icon('trash') + '</button></div>' +
    '</article>';
  }

  function itemsView() {
    const all = S.items();
    const counts = { all: all.length };
    Object.keys(S.STATUSES).forEach(function (k) { counts[k] = 0; });
    all.forEach(function (i) { if (counts[i.status] !== undefined) counts[i.status]++; });

    const filtered = filterItems();
    const sumRevenue = filtered.filter(S.isSale).reduce(function (s, i) { return s + S.revenueOf(i); }, 0);
    const sumProfit = filtered.filter(S.isSale).reduce(function (s, i) { return s + S.profitOf(i); }, 0);
    const activeFilters = state.status !== 'all' || state.category !== 'all' || state.search.trim();

    const chips = ['all'].concat(Object.keys(S.STATUSES)).map(function (key) {
      const label = key === 'all' ? 'Mind' : S.STATUSES[key].label;
      const count = counts[key] || 0;
      if (key !== 'all' && count === 0 && state.status !== key) return '';
      return '<button type="button" class="chip' + (state.status === key ? ' is-active' : '') + '" data-filter-status="' + key + '">' + label + ' <span>' + count + '</span></button>';
    }).join('');

    const categoryOptions = ['<option value="all">Minden kategória</option>'].concat(S.CATEGORIES.map(function (c) {
      return '<option value="' + attr(c) + '"' + (state.category === c ? ' selected' : '') + '>' + esc(c) + '</option>';
    })).join('');

    const sortOptions = [
      ['recent', 'Legutóbbi eladás'],
      ['purchase', 'Legutóbbi beszerzés'],
      ['profit', 'Legnagyobb haszon'],
      ['roi', 'Legjobb ROI'],
      ['title', 'Név szerint A–Z'],
      ['oldest', 'Legrégebbi']
    ].map(function (o) {
      return '<option value="' + o[0] + '"' + (state.sort === o[0] ? ' selected' : '') + '>' + o[1] + '</option>';
    }).join('');

    const empty = !all.length
      ? '<div class="empty"><div class="empty-icon">' + icon('box') + '</div><h3>Még nincs tétel a naplóban</h3><p>Add hozzá az első beszerzést, és a profit minden eladásnál automatikusan kiszámolódik.</p><div class="empty-actions"><button type="button" class="btn btn-primary" data-new>' + icon('plus') + ' Új tétel</button><button type="button" class="btn" data-demo>Demó adatok betöltése</button></div></div>'
      : '<div class="empty"><div class="empty-icon">' + icon('search') + '</div><h3>Nincs találat</h3><p>Próbálj más keresést vagy szűrést.</p><div class="empty-actions"><button type="button" class="btn" data-clear-filters>Szűrők törlése</button></div></div>';

    return '<section class="panel items-toolbar">' +
        '<div class="filter-row"><div class="chips">' + chips + '</div>' +
        '<div class="toolbar-right"><select class="select select-sm" id="categoryFilter" aria-label="Kategória">' + categoryOptions + '</select><select class="select select-sm" id="sortSelect" aria-label="Rendezés">' + sortOptions + '</select></div></div>' +
      '</section>' +
      '<section class="panel table-panel">' +
        (filtered.length
          ? '<div class="table-scroll desktop-table"><table class="table"><thead><tr><th>Tétel</th><th>Állapot</th><th class="num">Beszerzés</th><th class="num">Eladás</th><th class="num">Profit</th><th>Vevő</th><th></th></tr></thead><tbody>' + filtered.map(itemRow).join('') + '</tbody></table></div>' +
            '<div class="item-cards">' + filtered.map(itemCard).join('') + '</div>'
          : empty) +
        (filtered.length
          ? '<div class="table-foot"><span><strong>' + filtered.length + '</strong> tétel' + (activeFilters ? ' a szűrésben' : '') + '</span><span>Bevétel <strong>' + fmt.ft(sumRevenue) + '</strong></span><span>Profit <strong class="' + (sumProfit < 0 ? 'money-neg' : 'money-pos') + '">' + fmt.ftSigned(sumProfit) + '</strong></span>' + (activeFilters ? '<button type="button" class="link-btn" data-clear-filters>Szűrők törlése</button>' : '') + '</div>'
          : '') +
      '</section>';
  }

  /* ---------- szállítások ---------- */

  function shippingCard(it) {
    const nextMap = { reserved: { s: 'sold', label: 'Eladva' }, sold: { s: 'shipped', label: 'Feladva' }, shipped: { s: 'delivered', label: 'Átadva' } };
    const next = nextMap[it.status];
    const addressText = [it.buyerName, [it.zip, it.city].filter(Boolean).join(' ') + (it.address ? (it.city ? ', ' : '') + it.address : '')].filter(Boolean).join('\n');
    const url = /^https?:\/\//i.test(it.listingUrl || '') ? it.listingUrl : '';
    return '<article class="ship-card">' +
      '<div class="ship-card-top"><div class="ship-title">' + esc(it.title) + '</div><button type="button" class="icon-btn" data-edit="' + attr(it.id) + '" title="Szerkesztés">' + icon('edit') + '</button></div>' +
      '<div class="ship-buyer">' + (it.buyerName ? esc(it.buyerName) : '<span class="muted">Nincs vevőadat</span>') + '</div>' +
      (it.city || it.address
        ? '<div class="ship-address">' + (it.zip ? esc(it.zip) + ' ' : '') + esc(it.city || '') + (it.address ? ', ' + esc(it.address) : '') + '</div>'
        : '') +
      (it.buyerPhone || it.buyerEmail ? '<div class="ship-contact">' + [it.buyerPhone, it.buyerEmail].filter(Boolean).map(esc).join(' · ') + '</div>' : '') +
      '<div class="ship-meta"><span class="pill">' + esc(it.shippingMethod) + '</span>' + (it.tracking ? '<span class="tracking">' + esc(it.tracking) + '</span>' : '') + (Number(it.salePrice) > 0 ? '<span class="ship-profit">' + fmt.ftSigned(S.profitOf(it)) + '</span>' : '') + '</div>' +
      '<div class="ship-actions">' +
        (addressText ? '<button type="button" class="chip-action" data-copy-address="' + attr(it.id) + '">' + icon('copy') + ' Cím</button>' : '') +
        (it.tracking ? '<button type="button" class="chip-action" data-copy-tracking="' + attr(it.id) + '">' + icon('copy') + ' Tracking</button>' : '') +
        (url ? '<a class="chip-action" href="' + attr(url) + '" target="_blank" rel="noopener noreferrer">' + icon('external') + ' Hirdetés</a>' : '') +
      '</div>' +
      (next
        ? '<button type="button" class="btn btn-small ship-next" data-advance="' + attr(it.id) + '">' + next.label + ' ' + icon('arrow') + '</button>'
        : '') +
    '</article>';
  }

  function shippingView() {
    const columns = [
      { key: 'reserved', title: 'Foglalva', hint: 'Fizetésre vár', tone: 'amber' },
      { key: 'sold', title: 'Feladásra vár', hint: 'Eladva, még nincs úton', tone: 'green' },
      { key: 'shipped', title: 'Úton', hint: 'Feladva, követés alatt', tone: 'violet' },
      { key: 'delivered', title: 'Átadva', hint: 'Lezárt csomagok', tone: 'teal' }
    ];
    const all = S.items();
    const totalActive = all.filter(function (i) { return ['reserved', 'sold', 'shipped'].indexOf(i.status) >= 0; }).length;
    const hasAny = all.some(function (i) { return ['reserved', 'sold', 'shipped', 'delivered'].indexOf(i.status) >= 0; });

    if (!hasAny) {
      return '<section class="panel empty shipping-empty"><div class="empty-icon">' + icon('truck') + '</div><h3>Még nincs csomag</h3><p>Amint egy tétel foglalt vagy eladott lesz, itt jelenik meg a vevő címe, a szállítási mód és a tracking szám.</p><button type="button" class="btn btn-primary" data-new>' + icon('plus') + ' Új tétel</button></section>';
    }

    const board = columns.map(function (col) {
      let list = all.filter(function (i) { return i.status === col.key; });
      list.sort(function (a, b) { return String(b.saleDate || b.updatedAt).localeCompare(String(a.saleDate || a.updatedAt)); });
      const shown = col.key === 'delivered' ? list.slice(0, 6) : list;
      return '<section class="ship-column">' +
        '<div class="ship-column-head"><span class="status status-' + col.tone + '"><span class="status-dot"></span>' + col.title + '</span><span class="ship-count">' + list.length + '</span><p>' + col.hint + '</p></div>' +
        '<div class="ship-column-body">' +
          (shown.length ? shown.map(shippingCard).join('') : '<div class="ship-column-empty">Nincs csomag</div>') +
          (list.length > shown.length ? '<div class="ship-more">+' + (list.length - shown.length) + ' korábbi csomag</div>' : '') +
        '</div>' +
      '</section>';
    }).join('');

    return '<div class="shipping-summary"><span><strong>' + totalActive + '</strong> aktív csomag</span><span><strong>' + S.stats().inTransit.length + '</strong> úton</span><span><strong>' + S.stats().monthUnits + '</strong> eladás ebben a hónapban</span></div>' +
      '<div class="shipping-board">' + board + '</div>';
  }

  /* ---------- beállítások ---------- */

  function settingsView() {
    const settings = S.settings();
    const conn = S.connection();
    return '<div class="settings-grid">' +
      '<section class="panel settings-card">' +
        '<div class="panel-head"><div class="panel-heading"><h2 class="panel-title">Havi profitcél</h2><p class="panel-sub">Az áttekintésen gyűrű mutatja a haladást</p></div><span class="kpi-icon tone-lime">' + icon('trend') + '</span></div>' +
        '<form id="goalForm" class="settings-form">' +
          '<label class="field"><span>Havi cél (Ft)</span><input id="goalInput" type="number" min="0" step="1000" inputmode="numeric" value="' + (Number(settings.monthlyGoal) || 0) + '"></label>' +
          '<button type="submit" class="btn btn-primary">Mentés</button>' +
        '</form>' +
      '</section>' +
      '<section class="panel settings-card">' +
        '<div class="panel-head"><div class="panel-heading"><h2 class="panel-title">Alapértelmezések</h2><p class="panel-sub">Új tételnél automatikusan kitöltjük</p></div><span class="kpi-icon tone-blue">' + icon('truck') + '</span></div>' +
        '<form id="defaultsForm" class="settings-form">' +
          '<label class="field"><span>Alap szállítási költség (Ft)</span><input id="defaultShippingInput" type="number" min="0" step="10" inputmode="numeric" value="' + (Number(settings.defaultShippingCost) || 0) + '"></label>' +
          '<button type="submit" class="btn">Mentés</button>' +
        '</form>' +
      '</section>' +
      '<section class="panel settings-card settings-data">' +
        '<div class="panel-head"><div class="panel-heading"><h2 class="panel-title">Adatok</h2><p class="panel-sub">Mentés, visszaállítás, költöztetés</p></div><span class="kpi-icon tone-violet">' + icon('download') + '</span></div>' +
        '<div class="data-row"><div><strong>JSON biztonsági mentés</strong><small>Minden tétel és beállítás egy fájlban.</small></div><button type="button" class="btn btn-small" data-export-json>' + icon('download') + ' Letöltés</button></div>' +
        '<div class="data-row"><div><strong>CSV export</strong><small>Excelben is nyitható, pontosvesszős formátum.</small></div><button type="button" class="btn btn-small" data-export-csv>' + icon('download') + ' Letöltés</button></div>' +
        '<div class="data-row"><div><strong>Mentés visszatöltése</strong><small>JSON fájl importálása; az azonos ID-jű tételek frissülnek.</small></div><label class="btn btn-small file-btn">' + icon('upload') + ' Fájl kiválasztása<input id="importFile" type="file" accept="application/json,.json" hidden></label></div>' +
        '<div class="data-row"><div><strong>Demó adatok</strong><small>21 minta tétel, hogy kipróbálhasd a diagramokat.</small></div><button type="button" class="btn btn-small" data-demo>Betöltés</button></div>' +
        '<div class="data-row"><div><strong>Elérés otthoni hálózatról</strong><small>Bekapcsolva másik gépről is megnyitható ezen a Wi-Fi-n. Kikapcsolva csak ezen a gépen érhető el a napló.</small></div><label class="switch"><input id="lanToggle" type="checkbox"' + (conn.lan ? ' checked' : '') + '><span class="switch-track" aria-hidden="true"></span></label></div>' +
        '<div class="data-row danger-row"><div><strong>Minden tétel törlése</strong><small>A beállítások megmaradnak, a tételek nem.</small></div><button type="button" class="btn btn-small btn-danger-ghost" data-clear>Törlés</button></div>' +
      '</section>' +
      '<section class="panel settings-card info-card">' +
        '<div class="panel-head"><div class="panel-heading"><h2 class="panel-title">Hol vannak az adatok?</h2><p class="panel-sub">Szerveroldali adatbázis</p></div><span class="kpi-icon tone-green">' + icon('check') + '</span></div>' +
        '<p class="info-text">A naplót a helyi szerver menti a pendrive-on lévő adatbázisfájlba (<code>' + esc(conn.dataFile) + '</code>). Minden böngésző és minden gép ugyanazt a naplót látja, internet nélkül is. Írás előtt automatikus biztonsági másolat készül a <code>data/backups</code> mappába.</p>' +
        '<div class="storage-line"><span>' + S.items().length + ' tétel · ' + (conn.online ? 'szerver adatbázis' : 'helyi másolat') + '</span><span class="storage-state' + (conn.online ? '' : ' is-offline') + '">' + icon(conn.online ? 'check' : 'alert') + ' ' + (conn.online ? 'mentve a szerverre' : 'offline – helyi másolat') + '</span></div>' +
        (!conn.lan
          ? '<div class="lan-box"><strong>Elérés másik gépről</strong><small>A hálózati elérés ki van kapcsolva. Kapcsold be az Adatok kártyán a kapcsolóval, ha másik gépről is meg akarod nyitni.</small></div>'
          : conn.urls.length
          ? '<div class="lan-box"><strong>Elérés másik gépről</strong>' + conn.urls.map(function (u) { return '<span class="lan-url">' + esc(u) + '/</span>'; }).join('') + '<small>Ugyanazon a Wi-Fi-n vagy kábelen, amíg ez a szerverablak fut. Ha a másik gépen nem nyílik meg, futtasd a Tuzfal-engedelyezes.bat fájlt.</small></div>'
          : '<div class="lan-box"><strong>Elérés másik gépről</strong><small>Nincs hálózati cím (nincs LAN-kapcsolat). Csatlakozz Wi-Fi-hez vagy kábelhez, majd indítsd újra a szervert.</small></div>') +
        '<div class="shortcut-list"><div><kbd>N</kbd> új tétel</div><div><kbd>/</kbd> keresés</div><div><kbd>Esc</kbd> bezárás</div></div>' +
      '</section>' +
    '</div>';
  }

  /* ---------- tétel űrlap ---------- */

  function blankItem() {
    const settings = S.settings();
    return {
      id: '', title: '', category: 'Videokártya', condition: 'Használt – jó', status: 'listed',
      purchasePrice: 0, purchaseDate: fmt.todayISO(), purchaseSource: 'Hardverapró',
      listedPrice: 0, listedDate: fmt.todayISO(), listingUrl: '',
      salePrice: 0, saleDate: '',
      feeHap: 0, feeOther: 0, packagingCost: 0,
      shippingCost: Number(settings.defaultShippingCost) || 0,
      shippingCharged: Number(settings.defaultShippingCost) || 0,
      shippingMethod: 'Foxpost', tracking: '',
      buyerName: '', buyerPhone: '', buyerEmail: '', zip: '', city: '', address: '',
      notes: ''
    };
  }

  function field(label, inner, cls) {
    return '<label class="field ' + (cls || '') + '"><span>' + label + '</span>' + inner + '</label>';
  }

  function itemModal(item, isNew) {
    const statusOptions = Object.keys(S.STATUSES).map(function (k) {
      return '<option value="' + k + '"' + (item.status === k ? ' selected' : '') + '>' + S.STATUSES[k].label + '</option>';
    }).join('');
    const categoryOptions = S.CATEGORIES.map(function (c) {
      return '<option value="' + attr(c) + '"' + (item.category === c ? ' selected' : '') + '>' + esc(c) + '</option>';
    }).join('');
    const conditionOptions = S.CONDITIONS.map(function (c) {
      return '<option value="' + attr(c) + '"' + (item.condition === c ? ' selected' : '') + '>' + esc(c) + '</option>';
    }).join('');
    const sourceOptions = S.SOURCES.map(function (c) {
      return '<option value="' + attr(c) + '"' + (item.purchaseSource === c ? ' selected' : '') + '>' + esc(c) + '</option>';
    }).join('');
    const methodOptions = S.SHIPPING_METHODS.map(function (c) {
      return '<option value="' + attr(c) + '"' + (item.shippingMethod === c ? ' selected' : '') + '>' + esc(c) + '</option>';
    }).join('');

    return '<div class="modal-overlay">' +
      '<div class="modal" role="dialog" aria-modal="true" aria-labelledby="modalTitle">' +
        '<div class="modal-head">' +
          '<div class="modal-title-wrap"><span class="modal-icon">' + icon(isNew ? 'plus' : 'edit') + '</span><div><p class="eyebrow">' + (isNew ? 'Új beszerzés' : 'Tétel szerkesztése') + '</p><h2 id="modalTitle">' + (isNew ? 'Új tétel rögzítése' : esc(item.title || 'Tétel')) + '</h2></div></div>' +
          '<button type="button" class="icon-btn" data-close-modal aria-label="Bezárás">' + icon('x') + '</button>' +
        '</div>' +
        '<form id="itemForm" novalidate>' +
          '<input type="hidden" id="f-id" value="' + attr(item.id) + '">' +
          '<div class="modal-body">' +
            '<div class="form-main">' +
              '<section class="form-section">' +
                '<h3>Termék</h3>' +
                '<div class="fields">' +
                  field('Tétel neve *', '<input id="f-title" type="text" value="' + attr(item.title) + '" placeholder="pl. MSI RTX 3070 Gaming X Trio" autocomplete="off" required>', 'span-2') +
                  field('Kategória', '<select id="f-category">' + categoryOptions + '</select>') +
                  field('Állapot', '<select id="f-status">' + statusOptions + '</select>') +
                  field('Termék állapota', '<select id="f-condition">' + conditionOptions + '</select>') +
                  field('Hardverapró hirdetés linkje', '<input id="f-listingUrl" type="url" value="' + attr(item.listingUrl) + '" placeholder="https://hardverapro.hu/...">') +
                '</div>' +
              '</section>' +
              '<section class="form-section">' +
                '<h3>Beszerzés</h3>' +
                '<div class="fields">' +
                  field('Beszerzési ár (Ft)', '<input id="f-purchasePrice" type="number" min="0" step="100" inputmode="numeric" value="' + moneyInputValue(item.purchasePrice) + '">') +
                  field('Beszerzés dátuma', '<input id="f-purchaseDate" type="date" value="' + attr(item.purchaseDate) + '">') +
                  field('Beszerzés helye', '<select id="f-purchaseSource">' + sourceOptions + '</select>') +
                '</div>' +
              '</section>' +
              '<section class="form-section">' +
                '<h3>Eladás</h3>' +
                '<div class="fields">' +
                  field('Hirdetési ár (Ft)', '<input id="f-listedPrice" type="number" min="0" step="100" inputmode="numeric" value="' + moneyInputValue(item.listedPrice) + '">') +
                  field('Hirdetés dátuma', '<input id="f-listedDate" type="date" value="' + attr(item.listedDate) + '">') +
                  field('Eladási ár (Ft)', '<input id="f-salePrice" type="number" min="0" step="100" inputmode="numeric" value="' + moneyInputValue(item.salePrice) + '">') +
                  field('Eladás dátuma', '<input id="f-saleDate" type="date" value="' + attr(item.saleDate) + '">') +
                '</div>' +
                '<p class="hint">Ha megadod az eladási árat, a tétel automatikusan „Eladva” állapotba kerül.</p>' +
              '</section>' +
              '<section class="form-section">' +
                '<h3>Vevő & szállítás</h3>' +
                '<div class="fields">' +
                  field('Vevő neve', '<input id="f-buyerName" type="text" value="' + attr(item.buyerName) + '" placeholder="pl. Kovács Dániel" autocomplete="off">') +
                  field('Telefon', '<input id="f-buyerPhone" type="tel" value="' + attr(item.buyerPhone) + '" placeholder="+36 30 123 4567">') +
                  field('E-mail', '<input id="f-buyerEmail" type="email" value="' + attr(item.buyerEmail) + '" placeholder="vevo@example.com">') +
                  field('Irányítószám', '<input id="f-zip" type="text" value="' + attr(item.zip) + '" placeholder="1052" inputmode="numeric">') +
                  field('Város', '<input id="f-city" type="text" value="' + attr(item.city) + '" placeholder="Budapest">') +
                  field('Utca, házszám', '<input id="f-address" type="text" value="' + attr(item.address) + '" placeholder="Váci utca 12.">', 'span-2') +
                  field('Szállítási mód', '<select id="f-shippingMethod">' + methodOptions + '</select>') +
                  field('Tracking szám', '<input id="f-tracking" type="text" value="' + attr(item.tracking) + '" placeholder="FOX-4H8K2L" autocomplete="off">') +
                  field('Szállítási költség (Ft)', '<input id="f-shippingCost" type="number" min="0" step="10" inputmode="numeric" value="' + moneyInputValue(item.shippingCost) + '">') +
                  field('Vevő fizet szállítást (Ft)', '<input id="f-shippingCharged" type="number" min="0" step="10" inputmode="numeric" value="' + moneyInputValue(item.shippingCharged) + '">') +
                '</div>' +
              '</section>' +
              '<section class="form-section">' +
                '<h3>Költségek & jegyzet</h3>' +
                '<div class="fields">' +
                  field('Hardverapró jutalék (Ft)', '<input id="f-feeHap" type="number" min="0" step="10" inputmode="numeric" value="' + moneyInputValue(item.feeHap) + '">') +
                  field('Egyéb költség (Ft)', '<input id="f-feeOther" type="number" min="0" step="10" inputmode="numeric" value="' + moneyInputValue(item.feeOther) + '">') +
                  field('Csomagolás (Ft)', '<input id="f-packagingCost" type="number" min="0" step="10" inputmode="numeric" value="' + moneyInputValue(item.packagingCost) + '">') +
                  field('Megjegyzés', '<textarea id="f-notes" rows="3" placeholder="Garancia, hibák, alkudozás...">' + esc(item.notes) + '</textarea>', 'span-2') +
                '</div>' +
              '</section>' +
            '</div>' +
            '<aside class="form-side">' +
              '<div class="calc-card">' +
                '<p class="calc-label">Nettó profit</p>' +
                '<p class="calc-value" id="calcProfit">—</p>' +
                '<div class="profit-bar"><span id="calcBar"></span></div>' +
                '<div class="calc-rows">' +
                  '<div><span>Árrés</span><b id="calcMargin">—</b></div>' +
                  '<div><span>ROI</span><b id="calcRoi">—</b></div>' +
                  '<div><span>Napszám</span><b id="calcDays">—</b></div>' +
                '</div>' +
                '<hr>' +
                '<div class="calc-rows">' +
                  '<div><span>Nullszaldós eladási ár</span><b id="calcBreakEven">—</b></div>' +
                  '<div><span>20% haszonhoz</span><b id="calcSuggested">—</b></div>' +
                '</div>' +
                '<p class="hint">Profit = eladási ár + vevő által fizetett szállítás − beszerzés − jutalék − szállítás − csomagolás.</p>' +
              '</div>' +
            '</aside>' +
          '</div>' +
          '<div class="modal-foot">' +
            '<div>' + (isNew ? '' : '<button type="button" class="btn btn-danger-ghost" data-delete="' + attr(item.id) + '">' + icon('trash') + ' Törlés</button>') + '</div>' +
            '<div class="modal-foot-right"><button type="button" class="btn" data-close-modal>Mégse</button><button type="submit" class="btn btn-primary">' + icon('check') + ' Mentés</button></div>' +
          '</div>' +
        '</form>' +
      '</div>' +
    '</div>';
  }

  function openItemModal(id) {
    const item = id ? S.get(id) : null;
    if (id && !item) return;
    const isNew = !id;
    document.getElementById('modalRoot').innerHTML = itemModal(item || blankItem(), isNew);
    document.body.classList.add('modal-open');
    if (isNew) {
      const t = document.getElementById('f-title');
      if (t) { t.focus(); }
    }
    updateCalc();
  }

  function valueOf(id) {
    const el = document.getElementById(id);
    return el ? el.value : '';
  }

  function moneyOf(id) {
    const n = Number(valueOf(id));
    return Number.isFinite(n) ? Math.max(0, Math.round(n)) : 0;
  }

  function updateCalc() {
    const profitEl = document.getElementById('calcProfit');
    if (!profitEl) return;

    const purchase = moneyOf('f-purchasePrice');
    const sale = moneyOf('f-salePrice');
    const charged = moneyOf('f-shippingCharged');
    const shipping = moneyOf('f-shippingCost');
    const packaging = moneyOf('f-packagingCost');
    const feeHap = moneyOf('f-feeHap');
    const feeOther = moneyOf('f-feeOther');
    const revenue = sale + charged;
    const cost = purchase + shipping + packaging + feeHap + feeOther;
    const profit = revenue - cost;
    const hasSale = sale > 0;

    profitEl.textContent = hasSale ? fmt.ftSigned(profit) : '—';
    profitEl.classList.toggle('is-loss', hasSale && profit < 0);

    const marginEl = document.getElementById('calcMargin');
    const roiEl = document.getElementById('calcRoi');
    marginEl.textContent = hasSale && revenue > 0 ? fmt.pctSigned(profit / revenue) : '—';
    roiEl.textContent = hasSale && cost > 0 ? fmt.pctSigned(profit / cost) : '—';

    const pDate = valueOf('f-purchaseDate');
    const sDate = valueOf('f-saleDate') || fmt.todayISO();
    let days = '—';
    if (pDate) {
      const d = Math.round((new Date(sDate + 'T00:00:00') - new Date(pDate + 'T00:00:00')) / 86400000);
      if (Number.isFinite(d)) days = Math.max(0, d) + ' nap';
    }
    document.getElementById('calcDays').textContent = days;

    const breakEven = Math.max(0, cost - charged);
    const suggested = Math.max(0, Math.round((cost * 1.2 - charged) / 100) * 100);
    document.getElementById('calcBreakEven').textContent = cost > 0 ? fmt.ft(breakEven) : '—';
    document.getElementById('calcSuggested').textContent = cost > 0 ? fmt.ft(suggested) : '—';

    const bar = document.getElementById('calcBar');
    if (bar) {
      const width = hasSale && revenue > 0 ? Math.max(0, Math.min(100, (profit / revenue) * 100)) : 0;
      bar.style.width = width + '%';
      bar.classList.toggle('is-loss', hasSale && profit < 0);
    }
  }

  function readItemForm() {
    return {
      id: valueOf('f-id') || undefined,
      title: valueOf('f-title').trim(),
      category: valueOf('f-category'),
      condition: valueOf('f-condition'),
      status: valueOf('f-status'),
      purchasePrice: moneyOf('f-purchasePrice'),
      purchaseDate: valueOf('f-purchaseDate'),
      purchaseSource: valueOf('f-purchaseSource'),
      listedPrice: moneyOf('f-listedPrice'),
      listedDate: valueOf('f-listedDate'),
      listingUrl: valueOf('f-listingUrl').trim(),
      salePrice: moneyOf('f-salePrice'),
      saleDate: valueOf('f-saleDate'),
      feeHap: moneyOf('f-feeHap'),
      feeOther: moneyOf('f-feeOther'),
      packagingCost: moneyOf('f-packagingCost'),
      shippingCost: moneyOf('f-shippingCost'),
      shippingCharged: moneyOf('f-shippingCharged'),
      shippingMethod: valueOf('f-shippingMethod'),
      tracking: valueOf('f-tracking').trim(),
      buyerName: valueOf('f-buyerName').trim(),
      buyerPhone: valueOf('f-buyerPhone').trim(),
      buyerEmail: valueOf('f-buyerEmail').trim(),
      zip: valueOf('f-zip').trim(),
      city: valueOf('f-city').trim(),
      address: valueOf('f-address').trim(),
      notes: valueOf('f-notes').trim()
    };
  }

  function saveItemForm(form) {
    const raw = readItemForm();
    if (!raw.title) {
      toast('Adj nevet a tételnek.', 'error');
      const t = document.getElementById('f-title');
      if (t) { t.focus(); t.classList.add('shake'); setTimeout(function () { t.classList.remove('shake'); }, 500); }
      return;
    }
    const isNew = !raw.id;
    const existing = raw.id ? S.get(raw.id) : null;
    if (raw.salePrice > 0 && !raw.saleDate) raw.saleDate = fmt.todayISO();
    if (raw.salePrice > 0 && ['stock', 'listed'].indexOf(raw.status) >= 0) raw.status = 'sold';
    if (raw.status === 'listed' && !raw.listedDate) raw.listedDate = fmt.todayISO();
    if (!raw.purchaseDate) raw.purchaseDate = fmt.todayISO();

    const saved = S.upsert(Object.assign({}, existing || {}, raw));
    closeModal();
    render();
    const extra = S.isSale(saved) ? ' · ' + fmt.ftSigned(S.profitOf(saved)) : '';
    toast((isNew ? 'Tétel hozzáadva a naplóhoz' : 'Módosítások mentve') + extra);
  }

  function deleteItemFlow(id) {
    const item = S.get(id);
    if (!item) return;
    confirmAction({
      title: 'Tétel törlése',
      message: '„' + item.title + '” véglegesen törlődik a naplóból. Ez nem vonható vissza.',
      confirmLabel: 'Törlés',
      danger: true,
      onConfirm: function () {
        S.remove(id);
        closeModal();
        render();
        toast('Tétel törölve');
      }
    });
  }

  function advanceStatus(id) {
    const item = S.get(id);
    if (!item) return;
    const nextMap = { reserved: 'sold', sold: 'shipped', shipped: 'delivered' };
    const next = nextMap[item.status];
    if (!next) return;
    S.upsert(Object.assign({}, item, {
      status: next,
      saleDate: item.saleDate || fmt.todayISO(),
      listedDate: item.listedDate || fmt.todayISO()
    }));
    render();
    toast('Állapot frissítve: ' + S.STATUSES[next].label);
  }

  function demoFlow() {
    if (S.items().length) {
      confirmAction({
        title: 'Demó adatok betöltése',
        message: 'A 21 minta tétel hozzáadódik a meglévő naplóhoz. Az azonos azonosítójú demó tételek frissülnek, a saját tételeid érintetlenek maradnak.',
        confirmLabel: 'Betöltés',
        onConfirm: function () {
          const r = S.loadDemo();
          render();
          toast('Demó adatok betöltve · ' + r.added + ' új tétel');
        }
      });
    } else {
      const r = S.loadDemo();
      render();
      toast('Demó adatok betöltve · ' + r.added + ' minta tétel');
    }
  }

  /* ---------- események ---------- */

  function onDocumentClick(e) {
    const confirmOk = e.target.closest('[data-confirm-ok]');
    if (confirmOk) {
      const fn = pendingConfirm;
      closeConfirm();
      if (fn) fn();
      return;
    }
    if (e.target.closest('[data-confirm-cancel]')) {
      closeConfirm();
      return;
    }
    if (e.target.classList && e.target.classList.contains('confirm-overlay')) {
      closeConfirm();
      return;
    }

    const viewBtn = e.target.closest('[data-view]');
    if (viewBtn) {
      navigate(viewBtn.getAttribute('data-view'));
      return;
    }

    if (e.target.closest('[data-new]')) { openItemModal(); return; }
    if (e.target.closest('[data-demo]')) { demoFlow(); return; }

    const editBtn = e.target.closest('[data-edit]');
    if (editBtn) { openItemModal(editBtn.getAttribute('data-edit')); return; }

    const deleteBtn = e.target.closest('[data-delete]');
    if (deleteBtn) { deleteItemFlow(deleteBtn.getAttribute('data-delete')); return; }

    if (e.target.closest('[data-close-modal]')) { closeModal(); return; }

    const advanceBtn = e.target.closest('[data-advance]');
    if (advanceBtn) { advanceStatus(advanceBtn.getAttribute('data-advance')); return; }

    const copyAddress = e.target.closest('[data-copy-address]');
    if (copyAddress) {
      const it = S.get(copyAddress.getAttribute('data-copy-address'));
      if (it) {
        const text = [it.buyerName, [it.zip, it.city].filter(Boolean).join(' ') + (it.address ? (it.city ? ', ' : '') + it.address : '')].filter(Boolean).join('\n');
        copyText(text, 'Cím');
      }
      return;
    }

    const copyTracking = e.target.closest('[data-copy-tracking]');
    if (copyTracking) {
      const it = S.get(copyTracking.getAttribute('data-copy-tracking'));
      if (it) copyText(it.tracking, 'Tracking szám');
      return;
    }

    if (e.target.closest('[data-export-json]')) {
      download('flipnaplo-backup-' + fmt.fileDate() + '.json', S.exportJSON(), 'application/json');
      toast('JSON biztonsági mentés letöltve');
      return;
    }
    if (e.target.closest('[data-export-csv]')) {
      download('flipnaplo-export-' + fmt.fileDate() + '.csv', '\uFEFF' + S.exportCSV(), 'text/csv;charset=utf-8');
      toast('CSV export letöltve');
      return;
    }

    if (e.target.closest('[data-clear]')) {
      confirmAction({
        title: 'Minden tétel törlése',
        message: 'A napló összes tétele törlődik a szerver adatbázisából, tehát minden gépen. Előtte érdemes JSON biztonsági mentést letölteni.',
        confirmLabel: 'Minden törlése',
        danger: true,
        onConfirm: function () {
          S.clearAll();
          render();
          toast('Minden tétel törölve');
        }
      });
      return;
    }

    const filterBtn = e.target.closest('[data-filter-status]');
    if (filterBtn) {
      state.status = filterBtn.getAttribute('data-filter-status');
      render();
      return;
    }
    if (e.target.closest('[data-clear-filters]')) {
      state.status = 'all';
      state.category = 'all';
      state.search = '';
      document.getElementById('globalSearch').value = '';
      render();
      return;
    }

    const modeBtn = e.target.closest('[data-chart-mode]');
    if (modeBtn) {
      state.chartMode = modeBtn.getAttribute('data-chart-mode');
      render();
      return;
    }

    if (e.target.classList && e.target.classList.contains('modal-overlay') && e.target.closest('#modalRoot')) {
      closeModal();
    }
  }

  function onDocumentSubmit(e) {
    if (e.target.id === 'itemForm') {
      e.preventDefault();
      saveItemForm(e.target);
    } else if (e.target.id === 'goalForm') {
      e.preventDefault();
      const goal = Math.max(0, Math.round(Number(document.getElementById('goalInput').value) || 0));
      S.updateSettings({ monthlyGoal: goal });
      render();
      toast(goal > 0 ? 'Havi cél mentve: ' + fmt.ft(goal) : 'Havi cél törölve');
    } else if (e.target.id === 'defaultsForm') {
      e.preventDefault();
      const cost = Math.max(0, Math.round(Number(document.getElementById('defaultShippingInput').value) || 0));
      S.updateSettings({ defaultShippingCost: cost });
      render();
      toast('Alap szállítási költség mentve');
    }
  }

  function onDocumentChange(e) {
    if (e.target.id === 'lanToggle') {
      const box = e.target;
      box.disabled = true;
      S.setLan(box.checked).then(function (on) {
        box.disabled = false;
        render();
        toast(on ? 'Hálózati elérés bekapcsolva' : 'Hálózati elérés kikapcsolva');
      }).catch(function (err) {
        box.disabled = false;
        box.checked = !box.checked;
        toast('Nem sikerült átállítani: ' + (err && err.message ? err.message : err));
      });
      return;
    }
    if (e.target.id === 'periodSelect') {
      state.chartPeriod = Number(e.target.value) || 12;
      render();
      return;
    }
    if (e.target.id === 'categoryFilter') {
      state.category = e.target.value;
      render();
      return;
    }
    if (e.target.id === 'sortSelect') {
      state.sort = e.target.value;
      render();
      return;
    }
    if (e.target.id === 'importFile') {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      file.text().then(function (text) {
        try {
          const result = S.importJSON(text);
          render();
          toast('Importálva · ' + result.added + ' új, ' + result.updated + ' frissített tétel');
        } catch (err) {
          toast('Érvénytelen mentésfájl.', 'error');
        }
      }).catch(function () { toast('Nem sikerült beolvasni a fájlt.', 'error'); });
      e.target.value = '';
    }
  }

  function onDocumentInput(e) {
    if (e.target.closest('#itemForm')) updateCalc();
  }

  function onDocumentKeydown(e) {
    if (e.key === 'Escape') {
      if (pendingConfirm) { closeConfirm(); return; }
      closeModal();
      hideTip();
      return;
    }
    if (e.target.matches('input, textarea, select') || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'n' || e.key === 'N') {
      e.preventDefault();
      openItemModal();
    } else if (e.key === '/') {
      e.preventDefault();
      document.getElementById('globalSearch').focus();
    }
  }

  function onChartMove(e) {
    const tip = document.getElementById('chartTip');
    const target = e.target.closest('[data-tip]');
    if (!target) {
      tip.hidden = true;
      return;
    }
    const html = target.getAttribute('data-tip');
    if (!html) {
      tip.hidden = true;
      return;
    }
    tip.innerHTML = html;
    tip.hidden = false;
    const pad = 14;
    const rect = tip.getBoundingClientRect();
    let x = e.clientX + pad;
    let y = e.clientY + pad;
    if (x + rect.width > window.innerWidth - 10) x = e.clientX - rect.width - pad;
    if (y + rect.height > window.innerHeight - 10) y = e.clientY - rect.height - pad;
    tip.style.transform = 'translate(' + Math.max(8, x) + 'px, ' + Math.max(8, y) + 'px)';
  }

  function bind() {
    document.getElementById('newItemBtn').addEventListener('click', function () { openItemModal(); });
    document.getElementById('quickExport').addEventListener('click', function () {
      download('flipnaplo-backup-' + fmt.fileDate() + '.json', S.exportJSON(), 'application/json');
      toast('JSON biztonsági mentés letöltve');
    });
    document.getElementById('globalSearch').addEventListener('input', function (e) {
      state.search = e.target.value;
      if (state.view !== 'items') state.view = 'items';
      render();
    });
    document.addEventListener('click', onDocumentClick);
    document.addEventListener('submit', onDocumentSubmit);
    document.addEventListener('change', onDocumentChange);
    document.addEventListener('input', onDocumentInput);
    document.addEventListener('keydown', onDocumentKeydown);
    document.getElementById('viewRoot').addEventListener('mousemove', onChartMove);
    document.getElementById('viewRoot').addEventListener('mouseleave', hideTip);
    window.addEventListener('scroll', hideTip, { passive: true });
  }

  function updateConnectionChip() {
    const chip = document.getElementById('storageChip');
    const note = document.getElementById('storageNote');
    const conn = S.connection();
    if (chip) {
      chip.innerHTML = '<span class="dot' + (conn.online ? '' : ' is-off') + '"></span> ' + (conn.online ? 'Szerver adatbázis' : 'Helyi másolat');
      chip.setAttribute('title', conn.online
        ? 'Az adatok a szerveren, a pendrive-on lévő adatbázisban vannak.'
        : 'A szerver nem érhető el, ezért a böngésző helyi másolata van használatban.');
    }
    if (note) {
      note.textContent = conn.online
        ? 'Az adatok a szerver adatbázisában vannak: minden gépről ugyanaz a napló. A JSON export külön biztonsági mentés.'
        : 'A szerver nem érhető el, ezért a böngésző helyi másolata van használatban.';
    }
  }

  function start() {
    bind();
    render();
    updateConnectionChip();
    S.on('change', function () {
      if (!document.querySelector('#modalRoot .modal')) render();
      updateConnectionChip();
    });
    S.on('error', function (message) { toast(message, 'error'); });
    setInterval(function () {
      S.poll().then(updateConnectionChip);
    }, 5000);
  }

  S.boot().then(start).catch(start);
})();
