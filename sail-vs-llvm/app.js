// Sail vs LLVM: data/machines.json lists each machine's data file (written by bench_md.py --json); a family filter,
// a search, a sortable table and an SVG chart a family, with the values on hover or tap
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var state = { data: null, family: 'all', q: '', key: 'ratio', dir: 1 };
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]; }); };
  var fmt = function (x, d) { return x == null || isNaN(x) ? '' : x.toFixed(d); };
  function median(a) { a = a.slice().sort(function (x, y) { return x - y; }); var m = a.length >> 1; return a.length ? (a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2) : NaN; }
  function rows() {
    var q = state.q.toLowerCase();
    return state.data.rows.filter(function (r) {
      return (state.family === 'all' || r.family === state.family) &&
             (!q || r.op.toLowerCase().indexOf(q) >= 0 || r.insn.toLowerCase().indexOf(q) >= 0);
    });
  }
  function summary() {
    var rs = state.data.rows.filter(function (r) { return state.family === 'all' || r.family === state.family; });
    var win = rs.filter(function (r) { return r.ratio < 0.95; }).length, lose = rs.filter(function (r) { return r.ratio > 1.05; }).length;
    $('summary').innerHTML = '<div class="stats">' +
      '<div class="stat"><b>' + rs.length + '</b>ops</div>' +
      '<div class="stat"><b style="color:var(--win)">' + win + '</b>native faster (ratio &lt; 0.95)</div>' +
      '<div class="stat"><b>' + (rs.length - win - lose) + '</b>tie (within 5%)</div>' +
      '<div class="stat"><b style="color:var(--lose)">' + lose + '</b>LLVM faster (ratio &gt; 1.05)</div>' +
      '<div class="stat"><b>' + fmt(median(rs.map(function (r) { return r.ratio; })), 3) + '</b>median ratio (below 1: native faster)</div></div>' +
      '<p class="muted">' + esc(state.data.machine) + ' &middot; commit ' + esc(state.data.commit) + ' &middot; ' + esc(state.data.date) + '</p>';
  }
  function table() {
    var rs = rows(), k = state.key, dir = state.dir;
    rs.sort(function (a, b) { var x = a[k], y = b[k]; if (x == null) return 1; if (y == null) return -1;
      return (typeof x === 'string' ? x.localeCompare(y) : x - y) * dir; });
    $('count').textContent = rs.length + ' shown';
    $('rows').innerHTML = rs.map(function (r) {
      var c = r.ratio < 0.95 ? 'win' : r.ratio > 1.05 ? 'lose' : '';
      return '<tr><td>' + esc(r.op) + '</td><td><code>' + esc(r.insn) + '</code></td><td>' + fmt(r.native_ns, 3) +
        '</td><td>' + fmt(r.llvm_ns, 3) + (r.llvm_avx512 ? ' <span class="muted" title="LLVM\'s code for it uses AVX-512">*</span>' : '') +
        '</td><td class="' + c + '">' + fmt(r.ratio, 2) + '</td><td>' + (r.native_density == null ? '' : r.native_density) +
        '</td><td>' + (r.llvm_density == null ? '' : r.llvm_density) + '</td></tr>';
    }).join('');
    document.querySelectorAll('th[data-k]').forEach(function (th) {
      th.setAttribute('aria-sort', th.dataset.k === k ? (dir > 0 ? 'ascending' : 'descending') : 'none');
    });
  }
  // one family's chart: both sides' ns (log) of its ops sorted by the ratio
  function chart(fam, name) {
    var rs = state.data.rows.filter(function (r) { return r.family === fam; }).sort(function (a, b) { return a.ratio - b.ratio; });
    if (!rs.length) return '';
    var W = Math.max(320, Math.round($('charts').clientWidth || 1000)), H = 260, L = 52, R = 10, T = 22, B = 30, vals = [];
    rs.forEach(function (r) { vals.push(r.native_ns, r.llvm_ns); });
    var lo = Math.log10(Math.max(1e-3, Math.min.apply(null, vals))), hi = Math.log10(Math.max.apply(null, vals));
    lo = Math.floor(lo * 2) / 2; hi = Math.ceil(hi * 2) / 2; if (hi <= lo) hi = lo + 1;
    var x = function (i) { return L + (rs.length === 1 ? (W - L - R) / 2 : i * (W - L - R) / (rs.length - 1)); };
    var y = function (v) { return T + (hi - Math.log10(Math.max(v, 1e-3))) * (H - T - B) / (hi - lo); };
    var s = '<svg class="chart" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(name) + '">';
    s += '<text x="' + L + '" y="14">' + esc(name) + ': ' + rs.length + ' ops (ns, log scale, lower is better)</text>';
    for (var e = Math.ceil(lo); e <= Math.floor(hi); ++e) {
      var yy = y(Math.pow(10, e));
      s += '<line class="grid" x1="' + L + '" x2="' + (W - R) + '" y1="' + yy + '" y2="' + yy + '"/><text x="4" y="' + (yy + 4) + '">' + Math.pow(10, e) + ' ns</text>';
    }
    var k = rs.filter(function (r) { return r.ratio < 1; }).length;
    if (k > 0 && k < rs.length) { var xx = (x(k - 1) + x(k)) / 2; s += '<line class="grid" x1="' + xx + '" x2="' + xx + '" y1="' + T + '" y2="' + (H - B) + '"/>'; }
    s += '<text x="' + L + '" y="' + (H - 8) + '">native faster</text><text x="' + (W - R) + '" y="' + (H - 8) + '" text-anchor="end">LLVM faster</text>';
    rs.forEach(function (r, i) {
      var d = ' data-op="' + esc(r.op) + '"';
      s += '<circle class="l" r="3" cx="' + x(i).toFixed(1) + '" cy="' + y(r.llvm_ns).toFixed(1) + '"' + d + '/>';
      s += '<circle class="n" r="3" cx="' + x(i).toFixed(1) + '" cy="' + y(r.native_ns).toFixed(1) + '"' + d + '/>';
    });
    return s + '</svg>';
  }
  function charts() {
    var fams = state.data.families.filter(function (f) { return state.family === 'all' || f.id === state.family; });
    $('charts').innerHTML = fams.map(function (f) { return chart(f.id, f.name); }).join('');
  }
  function tip(ev) {
    var t = ev.target, op = t && t.getAttribute && t.getAttribute('data-op'), el = $('tip');
    if (!op) { el.style.display = 'none'; return; }
    var r = state.data.rows.find(function (z) { return z.op === op; });
    el.innerHTML = '<b>' + esc(r.op) + '</b> <code>' + esc(r.insn) + '</code><br>native ' + fmt(r.native_ns, 3) + ' ns, LLVM ' +
      fmt(r.llvm_ns, 3) + ' ns (lower is better)<br>ratio ' + fmt(r.ratio, 2) + (r.llvm_avx512 ? '<br>LLVM uses AVX-512' : '');
    el.style.display = 'block';
    el.style.left = Math.min(ev.clientX + 12, window.innerWidth - el.offsetWidth - 8) + 'px';
    el.style.top = Math.min(ev.clientY + 12, window.innerHeight - el.offsetHeight - 8) + 'px';
  }
  function families() {
    var list = [{id: 'all', name: 'All'}].concat(state.data.families);
    $('families').innerHTML = list.map(function (f) {
      return '<button type="button" data-f="' + f.id + '" aria-pressed="' + (f.id === state.family) + '">' + esc(f.name) + '</button>';
    }).join(' ');
  }
  function render() { families(); summary(); charts(); table(); $('method').innerHTML = state.data.method; }
  function load(file) {
    fetch('data/' + file).then(function (r) { if (!r.ok) throw new Error(file + ': ' + r.status); return r.json(); })
      .then(function (d) { state.data = d; if (state.family !== 'all' && !d.families.some(function (f) { return f.id === state.family; })) state.family = 'all'; render(); })
      .catch(function (e) { $('summary').textContent = 'The data did not load: ' + e.message; });
  }
  $('families').addEventListener('click', function (e) { var f = e.target.getAttribute('data-f'); if (f) { state.family = f; render(); } });
  $('search').addEventListener('input', function (e) { state.q = e.target.value; table(); });
  document.querySelector('thead').addEventListener('click', function (e) {
    var th = e.target.closest('th'); if (!th) return;
    var k = th.dataset.k; state.dir = state.key === k ? -state.dir : 1; state.key = k; table();
  });
  $('charts').addEventListener('pointermove', tip);
  $('charts').addEventListener('pointerdown', tip);
  $('charts').addEventListener('pointerleave', function () { $('tip').style.display = 'none'; });
  var lastW = 0;
  window.addEventListener('resize', function () {
    var w = $('charts').clientWidth; if (state.data && Math.abs(w - lastW) > 40) { lastW = w; charts(); }
  });
  document.querySelector('thead').addEventListener('keydown', function (e) {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.target.click(); }
  });
  fetch('data/machines.json').then(function (r) { return r.json(); }).then(function (ms) {
    $('machine').innerHTML = ms.map(function (m) { return '<option value="' + esc(m.file) + '">' + esc(m.label) + '</option>'; }).join('');
    $('machine').addEventListener('change', function (e) { load(e.target.value); });
    load(ms[0].file);
  });
})();
