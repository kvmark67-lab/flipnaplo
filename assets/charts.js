/* Flipnapló – saját SVG diagramok, külső könyvtár nélkül */
(function () {
  'use strict';

  const fmt = window.fmt;
  let gradientCounter = 0;

  const COLORS = ['#c9f269', '#5ee0a0', '#6fc3ff', '#b79cff', '#f5c451', '#ff8a7a', '#f7a6d8', '#7de3d3', '#a3b1c2', '#9ad46b'];
  const GRID = 'rgba(255,255,255,.07)';
  const AXIS_TEXT = 'rgba(160,173,187,.85)';

  function niceStep(raw) {
    if (!isFinite(raw) || raw <= 0) return 1;
    const mag = Math.pow(10, Math.floor(Math.log10(raw)));
    const f = raw / mag;
    const nf = f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10;
    return nf * mag;
  }

  function esc(v) {
    return String(v == null ? '' : v)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  /* A tooltip szándékosan tartalmaz <strong>/<br> tageket, ezért csak az
     attribútumot lezáró idézőjelet kell escape-elni. */
  function tipAttr(html) {
    return String(html == null ? '' : html).replace(/"/g, '&quot;');
  }

  function moneyAxis(values) {
    const max = Math.max(1, Math.max.apply(null, values));
    const step = niceStep((max * 1.08) / 4);
    const top = step * Math.ceil((max * 1.08) / step);
    return { top: top, step: step };
  }

  function baseChart(series, opts) {
    const W = 780;
    const H = 300;
    const pad = { l: 62, r: 18, t: 22, b: 44 };
    const iw = W - pad.l - pad.r;
    const ih = H - pad.t - pad.b;
    return { W: W, H: H, pad: pad, iw: iw, ih: ih };
  }

  function xLabel(series, i) {
    const b = series[i];
    if (!b) return '';
    if (b.month === 0) return b.year + '. jan.';
    return b.label;
  }

  function moneyChart(series) {
    if (!series || !series.length) return '';
    const g = baseChart(series);
    const pad = g.pad, iw = g.iw, ih = g.ih;

    const revenues = series.map(function (s) { return s.revenue; });
    const profits = series.map(function (s) { return s.profit; });
    const axis = moneyAxis(revenues.concat(profits));
    const profitMin = Math.min(0, Math.min.apply(null, profits));
    const bottom = profitMin < 0 ? -axis.step * Math.ceil((Math.abs(profitMin) * 1.1) / axis.step) : 0;
    const top = axis.top;
    const span = top - bottom || 1;
    const y = function (v) { return pad.t + ((top - v) / span) * ih; };
    const zeroY = y(0);
    const colW = iw / series.length;
    const barW = Math.max(8, Math.min(40, colW * 0.44));
    const showEvery = series.length > 12 ? 2 : 1;
    const uid = 'flipGrad' + (++gradientCounter);

    let grid = '';
    const gridCount = Math.round((top - bottom) / axis.step);
    for (let i = 0; i <= gridCount; i++) {
      const v = bottom + axis.step * i;
      const gy = y(v);
      grid += '<line x1="' + pad.l + '" y1="' + gy.toFixed(1) + '" x2="' + (g.W - pad.r) + '" y2="' + gy.toFixed(1) + '" stroke="' + GRID + '" stroke-width="1" stroke-dasharray="' + (Math.abs(v) < 1 ? '0' : '3 5') + '"/>';
      grid += '<text x="' + (pad.l - 10) + '" y="' + (gy + 4).toFixed(1) + '" text-anchor="end" fill="' + AXIS_TEXT + '" font-size="10.5" font-family="inherit">' + fmt.compact(v) + '</text>';
    }

    let bars = '';
    let line = '';
    let dots = '';
    let labels = '';
    let hover = '';

    series.forEach(function (b, i) {
      const cx = pad.l + colW * i + colW / 2;
      const x = cx - barW / 2;
      const revTop = y(b.revenue);
      const revH = Math.max(b.revenue > 0 ? 3 : 0, zeroY - revTop);
      bars += '<rect x="' + x.toFixed(1) + '" y="' + (zeroY - revH).toFixed(1) + '" width="' + barW.toFixed(1) + '" height="' + revH.toFixed(1) + '" rx="5" fill="url(#' + uid + ')" opacity="0.95"/>';

      const py = y(b.profit);
      if (i === 0) line += 'M' + cx.toFixed(1) + ' ' + py.toFixed(1);
      else line += ' L' + cx.toFixed(1) + ' ' + py.toFixed(1);
      dots += '<circle cx="' + cx.toFixed(1) + '" cy="' + py.toFixed(1) + '" r="3.6" fill="#10151a" stroke="var(--green)" stroke-width="2.2"/>';

      if (i % showEvery === 0) {
        labels += '<text x="' + cx.toFixed(1) + '" y="' + (g.H - 16) + '" text-anchor="middle" fill="' + AXIS_TEXT + '" font-size="10.5" font-family="inherit">' + esc(xLabel(series, i)) + '</text>';
      }

      const tip = '<strong>' + esc(fmt.monthLong(b.key)) + '</strong><br>Bevétel: ' + esc(fmt.ft(b.revenue)) + '<br>Profit: ' + esc(fmt.ftSigned(b.profit)) + '<br>' + b.units + ' eladás';
      hover += '<rect x="' + (pad.l + colW * i).toFixed(1) + '" y="' + pad.t + '" width="' + colW.toFixed(1) + '" height="' + ih + '" fill="transparent" pointer-events="all" data-tip="' + tipAttr(tip) + '"/>';
    });

    return '<svg class="chart-svg" viewBox="0 0 ' + g.W + ' ' + g.H + '" role="img" aria-label="Havi bevétel és profit diagram">' +
      '<defs><linearGradient id="' + uid + '" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0%" stop-color="#c9f269" stop-opacity=".78"/>' +
      '<stop offset="100%" stop-color="#c9f269" stop-opacity=".14"/>' +
      '</linearGradient></defs>' +
      grid +
      '<text x="' + pad.l + '" y="' + (pad.t - 6) + '" fill="rgba(160,173,187,.6)" font-size="9.5" font-family="inherit">Ft</text>' +
      bars +
      '<path d="' + line + '" fill="none" stroke="var(--green)" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/>' +
      dots +
      labels +
      '<line x1="' + pad.l + '" y1="' + zeroY.toFixed(1) + '" x2="' + (g.W - pad.r) + '" y2="' + zeroY.toFixed(1) + '" stroke="rgba(255,255,255,.16)" stroke-width="1"/>' +
      hover +
      '</svg>';
  }

  function unitsChart(series) {
    if (!series || !series.length) return '';
    const g = baseChart(series);
    const pad = g.pad, iw = g.iw, ih = g.ih;
    const maxUnits = Math.max(1, Math.max.apply(null, series.map(function (s) { return s.units; })));
    const stepU = Math.max(1, Math.ceil(maxUnits / 4));
    const top = stepU * 4;
    const y = function (v) { return pad.t + ((top - v) / top) * ih; };
    const colW = iw / series.length;
    const barW = Math.max(8, Math.min(44, colW * 0.5));
    const showEvery = series.length > 12 ? 2 : 1;
    const uid = 'unitGrad' + (++gradientCounter);

    let grid = '';
    for (let i = 0; i <= 4; i++) {
      const v = stepU * i;
      const gy = y(v);
      grid += '<line x1="' + pad.l + '" y1="' + gy.toFixed(1) + '" x2="' + (g.W - pad.r) + '" y2="' + gy.toFixed(1) + '" stroke="' + GRID + '" stroke-width="1" stroke-dasharray="' + (i === 0 ? '0' : '3 5') + '"/>';
      grid += '<text x="' + (pad.l - 10) + '" y="' + (gy + 4).toFixed(1) + '" text-anchor="end" fill="' + AXIS_TEXT + '" font-size="10.5" font-family="inherit">' + v + '</text>';
    }

    let bars = '';
    let labels = '';
    let hover = '';
    series.forEach(function (b, i) {
      const cx = pad.l + colW * i + colW / 2;
      const h = Math.max(b.units > 0 ? 3 : 0, (b.units / top) * ih);
      bars += '<rect x="' + (cx - barW / 2).toFixed(1) + '" y="' + (pad.t + ih - h).toFixed(1) + '" width="' + barW.toFixed(1) + '" height="' + h.toFixed(1) + '" rx="5" fill="url(#' + uid + ')"/>';
      if (b.units > 0) {
        bars += '<text x="' + cx.toFixed(1) + '" y="' + (pad.t + ih - h - 7).toFixed(1) + '" text-anchor="middle" fill="#dfe8ee" font-size="10.5" font-weight="600" font-family="inherit">' + b.units + '</text>';
      }
      if (i % showEvery === 0) {
        labels += '<text x="' + cx.toFixed(1) + '" y="' + (g.H - 16) + '" text-anchor="middle" fill="' + AXIS_TEXT + '" font-size="10.5" font-family="inherit">' + esc(xLabel(series, i)) + '</text>';
      }
      const tip = '<strong>' + esc(fmt.monthLong(b.key)) + '</strong><br>' + b.units + ' eladott tétel<br>Bevétel: ' + esc(fmt.ft(b.revenue));
      hover += '<rect x="' + (pad.l + colW * i).toFixed(1) + '" y="' + pad.t + '" width="' + colW.toFixed(1) + '" height="' + ih + '" fill="transparent" pointer-events="all" data-tip="' + tipAttr(tip) + '"/>';
    });

    return '<svg class="chart-svg" viewBox="0 0 ' + g.W + ' ' + g.H + '" role="img" aria-label="Havi eladási darabszám diagram">' +
      '<defs><linearGradient id="' + uid + '" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0%" stop-color="#6fc3ff" stop-opacity=".9"/>' +
      '<stop offset="100%" stop-color="#6fc3ff" stop-opacity=".16"/>' +
      '</linearGradient></defs>' +
      grid +
      '<text x="' + pad.l + '" y="' + (pad.t - 6) + '" fill="rgba(160,173,187,.6)" font-size="9.5" font-family="inherit">db</text>' +
      bars + labels + hover +
      '</svg>';
  }

  function donut(segments) {
    const size = 184;
    const c = size / 2;
    const r = 67;
    const stroke = 20;
    const circ = 2 * Math.PI * r;
    const total = segments.reduce(function (s, x) { return s + Math.max(0, x.value); }, 0);

    let ring = '<circle cx="' + c + '" cy="' + c + '" r="' + r + '" fill="none" stroke="rgba(255,255,255,.06)" stroke-width="' + stroke + '"/>';
    if (total > 0) {
      let offset = 0;
      segments.forEach(function (seg, i) {
        const part = Math.max(0, seg.value) / total;
        let len = part * circ;
        if (len > 5) len -= 2.5;
        if (len <= 0) return;
        ring += '<circle cx="' + c + '" cy="' + c + '" r="' + r + '" fill="none" stroke="' + (seg.color || COLORS[i % COLORS.length]) + '" stroke-width="' + stroke + '" stroke-dasharray="' + len.toFixed(2) + ' ' + circ.toFixed(2) + '" stroke-dashoffset="' + (-offset).toFixed(2) + '" stroke-linecap="butt" transform="rotate(-90 ' + c + ' ' + c + ')"><title>' + esc(seg.label) + ': ' + esc(fmt.ft(seg.value)) + '</title></circle>';
        offset += part * circ;
      });
    }

    return '<svg class="donut-svg" viewBox="0 0 ' + size + ' ' + size + '" role="img" aria-label="Profit megoszlás kategóriánként">' +
      ring +
      '<text x="' + c + '" y="' + (c - 2) + '" text-anchor="middle" fill="#eef4f8" font-size="17" font-weight="650" font-family="inherit">' + esc(fmt.compact(total)) + '</text>' +
      '<text x="' + c + '" y="' + (c + 16) + '" text-anchor="middle" fill="rgba(160,173,187,.85)" font-size="9.5" letter-spacing=".08em" font-family="inherit">PROFIT</text>' +
      '</svg>';
  }

  function ring(percent, label) {
    const size = 148;
    const c = size / 2;
    const r = 60;
    const stroke = 11;
    const circ = 2 * Math.PI * r;
    const p = Math.max(0, Math.min(1, percent / 100));
    const len = circ * p;
    return '<svg class="ring-svg" viewBox="0 0 ' + size + ' ' + size + '" role="img" aria-label="Havi cél haladás">' +
      '<defs><linearGradient id="ringGrad" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#c9f269"/><stop offset="100%" stop-color="#5ee0a0"/></linearGradient></defs>' +
      '<circle cx="' + c + '" cy="' + c + '" r="' + r + '" fill="none" stroke="rgba(255,255,255,.07)" stroke-width="' + stroke + '"/>' +
      '<circle cx="' + c + '" cy="' + c + '" r="' + r + '" fill="none" stroke="url(#ringGrad)" stroke-width="' + stroke + '" stroke-linecap="round" stroke-dasharray="' + len.toFixed(1) + ' ' + circ.toFixed(1) + '" transform="rotate(-90 ' + c + ' ' + c + ')"/>' +
      '<text x="' + c + '" y="' + (c + 2) + '" text-anchor="middle" fill="#eef4f8" font-size="25" font-weight="650" font-family="inherit">' + Math.round(percent) + '%</text>' +
      '<text x="' + c + '" y="' + (c + 22) + '" text-anchor="middle" fill="rgba(160,173,187,.85)" font-size="10" font-family="inherit">' + esc(label || '') + '</text>' +
      '</svg>';
  }

  function sparkline(values, color) {
    const W = 128;
    const H = 40;
    if (!values || !values.length) values = [0, 0];
    if (values.length === 1) values = [values[0], values[0]];
    const min = Math.min.apply(null, values);
    const max = Math.max.apply(null, values);
    const span = max - min || 1;
    const step = W / (values.length - 1);
    const pts = values.map(function (v, i) {
      const x = i * step;
      const y = H - 4 - ((v - min) / span) * (H - 10);
      return [x, y];
    });
    const line = pts.map(function (p, i) { return (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1); }).join(' ');
    const area = line + ' L' + W + ' ' + H + ' L0 ' + H + ' Z';
    const stroke = color || 'var(--green)';
    return '<svg class="spark-svg" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" aria-hidden="true">' +
      '<path d="' + area + '" fill="' + stroke + '" opacity=".10"/>' +
      '<path d="' + line + '" fill="none" stroke="' + stroke + '" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>' +
      '</svg>';
  }

  window.Charts = {
    moneyChart: moneyChart,
    unitsChart: unitsChart,
    donut: donut,
    ring: ring,
    sparkline: sparkline,
    COLORS: COLORS
  };
})();
