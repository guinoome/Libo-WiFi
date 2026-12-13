/* ═══════════════════════════════════════════════════════════════
   FDG Solar Visayas — System Design View  (presentation only)
   Reads the core calculator DOM; writes only to #view-design.
   v2.0.1 — canonical yield constants (WS1)
   ═══════════════════════════════════════════════════════════════ */
;(function () {
  'use strict';

  /* ── ensure view-design is inside .main (parser fix) ────── */
  (function fixParent () {
    var d = document.getElementById('view-design');
    var m = document.querySelector('.main');
    if (d && m && !m.contains(d)) m.appendChild(d);
  })();

  /* ── helpers (same pattern as remaster-rev37.js) ─────────── */
  const byId  = id => document.getElementById(id);
  const txt   = (id, fb) => { const e = byId(id); return e ? (e.textContent || '').trim() : fb || ''; };
  const val   = (id, fb) => { const e = byId(id); return e ? (parseFloat(e.value) || fb || 0) : fb || 0; };
  const num   = s  => parseFloat((s || '').replace(/[^0-9.\-]/g, '')) || 0;

  /* ── read engine state ───────────────────────────────────────
     Workflow (v3.9): Sizing → Recommended Configuration (initial basis) → System Design /
     Rooftop layout → Quotation BOM. The Recommended Configuration seeds the quotation through
     syncToQuotation(); after that the Interactive BOM is authoritative, so this view reads the
     BOM first and falls back to the Recommended Configuration. (Until v3.8 it read element ids
     that do not exist and always showed placeholder numbers.)                              */
  const glob = (name, fb) => { try { const v = (0, eval)(name); return (v === undefined || v === null) ? fb : v; } catch (e) { return fb; } };
  const ival = id => { const e = byId(id); return e && 'value' in e ? String(e.value || '').trim() : ''; };

  function readState () {
    const arch      = ival('auto-sys-type') || 'hybrid';
    const isGTI     = arch === 'gridtie';
    const isOff     = arch === 'offgrid';
    const archType  = isGTI ? 'Grid-Tied' : (isOff ? 'Off-Grid' : 'Hybrid (grid-backed)');

    // Recommended Configuration (initial basis)
    const recM      = txt('out-panels').match(/(\d+)\s*[×x]\s*(\d+)\s*W/i);
    const recN      = recM ? parseInt(recM[1], 10) : 0;
    const recW      = recM ? parseInt(recM[2], 10) : glob('FDG_DEFAULT_PANEL_W', 600);

    // Quotation BOM (authoritative once synced / edited)
    const bomW      = typeof window.getBOMPanelW === 'function' ? window.getBOMPanelW() : 0;
    const panelW    = bomW || recW || 600;
    const qtyP      = parseInt(ival('qty-panels'), 10) || 0;
    const panelN    = qtyP || recN || 1;
    const totalWp   = panelN * panelW;

    const invQ      = Math.max(1, parseInt(ival('qty-inverter'), 10) || glob('invQty', 1));
    const invKw     = glob('invSize', 0);
    const battV     = (typeof window.getCurrentBatteryVoltage === 'function' ? window.getCurrentBatteryVoltage() : 0) || glob('invVolts', 48) || 48;
    const invSize   = invKw ? `${invQ > 1 ? invQ + '× ' : ''}${invKw}kW @ ${battV}V` : (txt('out-inverter') || '—');

    const batM      = (ival('desc-battery') || ival('sel-battery')).match(/(\d+(?:\.\d+)?)\s*Ah/i);
    const battAh    = isGTI ? 0 : (batM ? parseFloat(batM[1]) : glob('batSizeAh', 0));
    const battQty   = isGTI ? 0 : (parseInt(ival('qty-battery'), 10) || 0);
    const battChem  = 'LiFePO4';
    const dod       = 80;
    const usableKwh = (battV * battAh * battQty * (dod / 100)) / 1000;

    const grand     = num(ival('sys-grandtotal'));
    const estInv    = grand || num(txt('out-investment'));

    const dailyKwh  = num(txt('mathDailyKwh')) || 0;
    const monthKwh  = glob('clientMonthlyKwh', 0) || dailyKwh * 365 / 12;
    const psh       = glob('FDG_PEAK_SUN_HOURS', 4.5);
    const monthBill = val('flowBill', 0);
    const rate      = val('flowRate', 0) || glob('autoRate', 12.56);

    const ph        = (ival('auto-phase') || '1|230').split('|');
    const phase     = `${ph[0] === '3' ? '3-Phase' : '1-Phase'} · ${ph[1] || 230}V`;

    // Rooftop layout (if a roof design exists)
    let roof = null;
    try { roof = window.FDGRoof && window.FDGRoof.summary ? window.FDGRoof.summary() : null; } catch (e) { roof = null; }

    // Canonical production constants (index.html getBOMSolarProjection): yield factor
    // FDG_SYSTEM_YIELD_FACTOR and an average month of 365/12 days; savings are capped by
    // the client's own consumption. (Was ×30 days × 0.8, uncapped — duplication register K-01.)
    const yieldF     = (typeof FDG_SYSTEM_YIELD_FACTOR !== 'undefined') ? FDG_SYSTEM_YIELD_FACTOR : 0.81;
    const monthSolar = (totalWp / 1000) * psh * yieldF * 365 / 12;
    const offsetPct  = monthKwh > 0 ? Math.min(100, (monthSolar / monthKwh) * 100) : 0;
    const monthSaving = (monthKwh > 0 ? Math.min(monthSolar, monthKwh) : monthSolar) * rate;
    const annualSaving = monthSaving * 12;
    const paybackYrs  = annualSaving > 0 ? estInv / annualSaving : 0;
    const co2Annual   = monthSolar * 12 * 0.7;
    const treesEquiv  = Math.round(co2Annual / 22);

    return {
      arch, isGTI, isOff, recN, recW, qtyP, roof,
      capacity: totalWp / 1000, panelW, panelN, totalWp, invSize, battV, battAh, battQty,
      battChem, dod, usableKwh, estInv, dailyKwh, monthKwh, psh, monthBill,
      rate, phase, archType, monthSolar, offsetPct, monthSaving, annualSaving,
      paybackYrs, co2Annual, treesEquiv
    };
  }

  /* ── format helpers ──────────────────────────────────────── */
  const fmtPeso = n => '₱' + n.toLocaleString('en-PH', { minimumFractionDigits: 0, maximumFractionDigits: 0 });
  const fmtDec  = (n, d) => n.toLocaleString('en-PH', { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 });
  const fmtKg   = n => n >= 1000 ? fmtDec(n / 1000, 1) + ' t' : fmtDec(n, 0) + ' kg';

  /* ── build system architecture SVG ───────────────────────── */
  function buildArchSVG (s) {
    const w = 680, h = 320;
    // Architecture comes from the live selector (auto-sys-type), not from label text: the old
    // /off.?grid/ test matched "Hybrid On/Off-Grid" and hid the grid node in every hybrid design.
    const isGTI     = !!s.isGTI;
    const isOffgrid = !!s.isOff;
    const isHybrid  = !isGTI && !isOffgrid;
    const hasGrid   = !isOffgrid;
    const hasBatt   = !isGTI;
    // Hybrid: the utility is the backup source → power flows grid → inverter (via ATS).
    // Grid-tied: inverter exports surplus / imports the shortfall.
    const gridPath  = isHybrid ? 'M530,260 C460,260 460,160 390,160' : 'M390,160 C460,160 460,260 530,260';

    const gold  = '#f59e0b';
    const cyan  = '#21c7e8';
    const green = '#10b981';
    const red   = '#ef4444';
    const dim   = '#1e293b';

    let svg = `<svg class="sd-arch-svg" viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg">`;
    svg += `<defs>`;
    svg += `<filter id="sd-glow"><feGaussianBlur stdDeviation="3" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>`;
    svg += `<path id="fp-solar" d="M170,80 C240,80 240,160 310,160"/>`;
    svg += `<path id="fp-load"  d="M390,160 C460,160 460,80 530,80"/>`;
    if (hasBatt)  svg += `<path id="fp-batt" d="M350,195 C350,245 350,245 350,270"/>`;
    if (hasGrid)  svg += `<path id="fp-grid" d="${gridPath}"/>`;
    svg += `</defs>`;

    for (let x = 0; x < w; x += 40) svg += `<line x1="${x}" y1="0" x2="${x}" y2="${h}" stroke="${dim}" stroke-width="0.3" opacity="0.4"/>`;
    for (let y = 0; y < h; y += 40) svg += `<line x1="0" y1="${y}" x2="${w}" y2="${y}" stroke="${dim}" stroke-width="0.3" opacity="0.4"/>`;

    svg += `<rect x="40" y="45" width="130" height="70" rx="12" fill="rgba(33,199,232,0.08)" stroke="${cyan}" stroke-width="1.5"/>`;
    svg += `<text x="105" y="72" text-anchor="middle" class="sd-node-label" fill="${cyan}">☀ PV Array</text>`;
    svg += `<text x="105" y="90" text-anchor="middle" class="sd-node-value">${fmtDec(s.totalWp / 1000, 2)} kWp · ${s.panelN} panels</text>`;

    svg += `<rect x="285" y="125" width="130" height="70" rx="12" fill="rgba(245,158,11,0.08)" stroke="${gold}" stroke-width="1.5" filter="url(#sd-glow)"/>`;
    svg += `<text x="350" y="152" text-anchor="middle" class="sd-node-label" fill="${gold}">⚡ Inverter</text>`;
    svg += `<text x="350" y="172" text-anchor="middle" class="sd-node-value">${s.invSize}</text>`;

    svg += `<rect x="500" y="45" width="140" height="70" rx="12" fill="rgba(16,185,129,0.08)" stroke="${green}" stroke-width="1.5"/>`;
    svg += `<text x="570" y="72" text-anchor="middle" class="sd-node-label" fill="${green}">🏠 Load</text>`;
    svg += `<text x="570" y="90" text-anchor="middle" class="sd-node-value">${fmtDec(s.dailyKwh, 1)} kWh/day</text>`;

    if (hasBatt) {
      svg += `<rect x="285" y="260" width="130" height="55" rx="12" fill="rgba(169,109,243,0.08)" stroke="#a96df3" stroke-width="1.5"/>`;
      svg += `<text x="350" y="283" text-anchor="middle" class="sd-node-label" fill="#a96df3">🔋 Battery</text>`;
      svg += `<text x="350" y="300" text-anchor="middle" class="sd-node-value">${fmtDec(s.usableKwh, 1)} kWh usable</text>`;
    }

    if (hasGrid) {
      svg += `<rect x="500" y="230" width="140" height="62" rx="12" fill="rgba(239,68,68,0.06)" stroke="${red}" stroke-width="1" stroke-dasharray="6 3"/>`;
      svg += `<text x="570" y="251" text-anchor="middle" class="sd-node-label" fill="${red}">🔌 ${isHybrid ? 'Grid backup' : 'Utility grid'}</text>`;
      svg += `<text x="570" y="268" text-anchor="middle" class="sd-node-value">${s.phase}</text>`;
      svg += `<text x="570" y="283" text-anchor="middle" class="sd-node-value" style="opacity:.75">${isHybrid ? 'Standby · ATS switch-over' : 'Export / import'}</text>`;
      svg += `<rect x="438" y="200" width="44" height="18" rx="4" fill="#0f172a" stroke="${red}" stroke-width="0.8"/>`;
      svg += `<text x="460" y="213" text-anchor="middle" font-size="9" font-weight="700" fill="${red}">${isHybrid ? 'ATS' : 'NET'}</text>`;
    }

    svg += `<use href="#fp-solar" class="sd-flow-line" stroke="${cyan}" opacity="0.4"/>`;
    svg += `<use href="#fp-load"  class="sd-flow-line" stroke="${green}" opacity="0.4"/>`;
    if (hasBatt) svg += `<use href="#fp-batt" class="sd-flow-line" stroke="#a96df3" opacity="0.4"/>`;
    if (hasGrid) svg += `<use href="#fp-grid" class="sd-flow-line" stroke="${red}" opacity="0.3"/>`;

    for (let i = 0; i < 3; i++) {
      const d = i * 1.2;
      svg += `<circle class="sd-flow-particle" fill="${cyan}" style="offset-path:path('M170,80 C240,80 240,160 310,160');animation:sd-flow-solar 2.5s ${d}s linear infinite;"/>`;
      svg += `<circle class="sd-flow-particle" fill="${green}" style="offset-path:path('M390,160 C460,160 460,80 530,80');animation:sd-flow-load 2.5s ${d + 0.5}s linear infinite;"/>`;
    }
    if (hasBatt) {
      for (let i = 0; i < 2; i++) {
        svg += `<circle class="sd-flow-particle" fill="#a96df3" style="offset-path:path('M350,195 C350,245 350,245 350,270');animation:sd-flow-battery 3s ${i * 1.5}s linear infinite;"/>`;
      }
    }
    if (hasGrid) {
      for (let i = 0; i < 2; i++) {
        svg += `<circle class="sd-flow-particle" fill="${red}" style="offset-path:path('${gridPath}');animation:sd-flow-grid 3.5s ${0.3 + i * 1.75}s linear infinite;"/>`;
      }
    }

    svg += `</svg>`;
    return svg;
  }

  /* ── workflow strip: Recommended → Roof layout → Quotation ── */
  function buildWorkflow (s) {
    const rec = s.recN ? `${s.recN} × ${s.recW} W` : '—';
    const recKwp = s.recN ? fmtDec(s.recN * s.recW / 1000, 2) + ' kWp' : 'run sizing';
    const r = s.roof;
    const hasRoof = !!(r && r.hasDesign && r.panels > 0);
    const roofTxt = hasRoof ? `${r.panels} × ${r.watt} W` : (r && r.hasDesign ? 'roof traced' : 'not designed');
    const roofSub = hasRoof ? `${fmtDec(r.kwp, 2)} kWp · roof holds ${r.capacity}` : 'optional · satellite layout';
    const q = `${s.panelN} × ${s.panelW} W`;
    const qSub = fmtDec(s.totalWp / 1000, 2) + ' kWp · Interactive BOM';
    const recOk = s.recN && s.recN === s.panelN && s.recW === s.panelW;
    const roofOk = hasRoof && r.panels === s.panelN;
    let status, cls;
    if (hasRoof && !roofOk) { status = `Roof layout has ${r.panels} panels, quotation has ${s.panelN}.`; cls = 'warn'; }
    else if (hasRoof && roofOk) { status = 'Recommended configuration, roof layout and quotation are in sync.'; cls = 'ok'; if (!recOk) status = 'Roof layout and quotation are in sync (quotation edited from the recommended basis).'; }
    else if (recOk) { status = 'Quotation follows the recommended configuration. Next: lay the panels on the client’s roof.'; cls = 'ok'; }
    else { status = 'Quotation was edited from the recommended configuration — the BOM is used for the design below.'; cls = 'info'; }
    const step = (n, lbl, val, sub, on, act) => `
      <div class="sd-wf-step ${on ? 'on' : ''}"${act ? ` data-sd-act="${act}" role="button" tabindex="0"` : ''}>
        <div class="sd-wf-num">${n}</div>
        <div><div class="sd-wf-lbl">${lbl}</div><div class="sd-wf-val">${val}</div><div class="sd-wf-sub">${sub}</div></div>
      </div>`;
    return `<div class="sd-workflow">
      <div class="sd-wf-steps">
        ${step(1, 'Recommended configuration', rec, recKwp + ' · initial basis', !!s.recN, 'calc')}
        <div class="sd-wf-arrow">→</div>
        ${step(2, 'Rooftop layout', roofTxt, roofSub, hasRoof, 'roof')}
        <div class="sd-wf-arrow">→</div>
        ${step(3, 'Quotation BOM', q, qSub, true, 'quote')}
      </div>
      <div class="sd-wf-status ${cls}">${status}${hasRoof && !roofOk ? ' <button type="button" class="sd-wf-btn" data-sd-act="use-roof">Use ' + r.panels + ' panels in quotation</button>' : ''}</div>
    </div>`;
  }

  /* ── build panel layout (interactive) ────────────────────── */
  function buildPanelLayout (s) {
    const r = s.roof;
    if (r && r.hasDesign && r.panels > 0 && window.FDGRoof && window.FDGRoof.mount) {
      const synced = r.panels === s.panelN;
      return `<div class="sd-roof-mirror" data-sd-act="roof" role="button" tabindex="0" title="Open the Rooftop Designer"><canvas class="sd-roof-cv"></canvas></div>
        <div class="sd-panel-legend">
          <span>🛰️ Rooftop layout · ${r.faces} roof face${r.faces > 1 ? 's' : ''}${r.site ? ' · ' + r.site.replace(/[<>&"]/g, '') : ''}</span>
          <span style="margin-left:auto;font-family:var(--mono);font-size:10px;color:${synced ? '#10b981' : '#f59e0b'};">${r.panels} placed · quotation ${s.panelN} ${synced ? '✓' : '≠'}</span>
        </div>`;
    }
    return buildPanelGrid(s);
  }
  function buildPanelGrid (s) {
    const cols = Math.ceil(Math.sqrt(s.panelN * 2.1));
    const rows = Math.ceil(s.panelN / cols);
    let html = `<div class="sd-panel-grid" style="grid-template-columns:repeat(${cols}, 1fr);">`;
    const panelsPerString = Math.ceil(s.panelN / 2);
    for (let i = 0; i < s.panelN; i++) {
      const strId = i < panelsPerString ? 'A' : 'B';
      const cls = i < panelsPerString ? 'string-a' : 'string-b';
      const wp = s.panelW;
      const vmp = (wp * 0.078).toFixed(1);
      const imp = (wp / (vmp * 1)).toFixed(2);
      html += `<div class="sd-panel-cell ${cls}" data-panel="${i + 1}" data-string="${strId}" data-watt="${wp}">`;
      html += `<div class="sd-panel-busbar"></div>`;
      html += `<div class="sd-panel-num">${i + 1}</div>`;
      html += `</div>`;
    }
    const total = cols * rows;
    for (let i = s.panelN; i < total; i++) {
      html += `<div style="opacity:0;"></div>`;
    }
    html += `</div>`;
    html += `<div class="sd-panel-legend">`;
    html += `<span class="sd-panel-legend-btn" data-string="A"><span class="sd-panel-legend-dot" style="background:#f59e0b;"></span>String A (${panelsPerString})</span>`;
    html += `<span class="sd-panel-legend-btn" data-string="B"><span class="sd-panel-legend-dot" style="background:#21c7e8;"></span>String B (${s.panelN - panelsPerString})</span>`;
    html += `<span style="margin-left:auto;font-family:var(--mono);font-size:10px;color:#64748b;">${fmtDec(s.totalWp / 1000, 2)} kWp total</span>`;
    html += `</div>`;
    html += `<div class="sd-panel-info" id="sd-panel-info"></div>`;
    return html;
  }

  /* ── build savings chart (with tooltip data) ─────────────── */
  function buildSavingsChart (s) {
    const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
    const pshVar = [0.88, 0.92, 1.0, 1.08, 1.05, 0.95, 0.90, 0.92, 0.98, 1.02, 0.95, 0.85];
    const maxSav = s.monthSaving * 1.1;
    let html = `<div class="sd-bar-chart" id="sd-bar-chart">`;
    months.forEach((m, i) => {
      const saving = s.monthSaving * pshVar[i];
      const kwh = s.monthSolar * pshVar[i];
      const pshMonth = s.psh * pshVar[i];
      const h = maxSav > 0 ? (saving / maxSav) * 100 : 0;
      html += `<div class="sd-bar-col" data-month="${m}" data-saving="${saving.toFixed(0)}" data-kwh="${kwh.toFixed(0)}" data-psh="${pshMonth.toFixed(1)}">`;
      html += `<div class="sd-bar savings" style="height:${h}%;"></div>`;
      html += `<div class="sd-bar-month">${m}</div>`;
      html += `</div>`;
    });
    html += `</div>`;
    html += `<div id="sd-chart-tooltip" class="sd-chart-tooltip"></div>`;
    return html;
  }

  /* ── build 24-hour energy flow chart ─────────────────────── */
  function buildEnergyFlow (s) {
    const w = 600, h = 220, pad = 40;
    const pw = w - pad * 2, ph = h - pad * 2;
    const peakKw = s.totalWp / 1000;
    const dailyLoad = s.dailyKwh;
    const baseLoad = dailyLoad / 24 * 0.6;
    const peakLoad = dailyLoad / 24 * 1.8;
    const maxY = Math.max(peakKw, peakLoad) * 1.15;

    function solarAt (hr) {
      if (hr < 5.5 || hr > 18.5) return 0;
      const mid = 12;
      const spread = 3.2;
      return peakKw * Math.exp(-0.5 * Math.pow((hr - mid) / spread, 2)) * 0.8;
    }

    function loadAt (hr) {
      const base = baseLoad;
      const morningPeak = peakLoad * 0.7 * Math.exp(-0.5 * Math.pow((hr - 7) / 1.2, 2));
      const eveningPeak = peakLoad * Math.exp(-0.5 * Math.pow((hr - 19) / 1.5, 2));
      const midday = baseLoad * 0.3 * Math.exp(-0.5 * Math.pow((hr - 13) / 2, 2));
      return base + morningPeak + eveningPeak + midday;
    }

    function toX (hr) { return pad + (hr / 24) * pw; }
    function toY (kw) { return pad + ph - (kw / maxY) * ph; }

    let solarPath = '';
    let loadPath = '';
    let areaPath = '';
    for (let hr = 0; hr <= 24; hr += 0.5) {
      const sx = toX(hr), sy = toY(solarAt(hr));
      const lx = toX(hr), ly = toY(loadAt(hr));
      solarPath += (hr === 0 ? 'M' : 'L') + sx.toFixed(1) + ',' + sy.toFixed(1);
      loadPath  += (hr === 0 ? 'M' : 'L') + lx.toFixed(1) + ',' + ly.toFixed(1);
      areaPath  += (hr === 0 ? 'M' : 'L') + sx.toFixed(1) + ',' + sy.toFixed(1);
    }
    areaPath += `L${toX(24).toFixed(1)},${toY(0).toFixed(1)}L${toX(0).toFixed(1)},${toY(0).toFixed(1)}Z`;

    let svg = `<svg class="sd-energy-svg" viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg">`;
    svg += `<defs>`;
    svg += `<linearGradient id="sd-solar-fill" x1="0" y1="0" x2="0" y2="1">`;
    svg += `<stop offset="0%" stop-color="#f59e0b" stop-opacity="0.3"/>`;
    svg += `<stop offset="100%" stop-color="#f59e0b" stop-opacity="0.02"/>`;
    svg += `</linearGradient>`;
    svg += `</defs>`;

    // grid lines
    for (let kw = 0; kw <= maxY; kw += Math.ceil(maxY / 4)) {
      const y = toY(kw);
      svg += `<line x1="${pad}" y1="${y}" x2="${w - pad}" y2="${y}" stroke="#1e293b" stroke-width="0.5"/>`;
      svg += `<text x="${pad - 6}" y="${y + 3}" text-anchor="end" font-size="9" fill="#64748b" font-family="var(--mono)">${kw.toFixed(1)}</text>`;
    }

    // hour labels
    for (let hr = 0; hr <= 24; hr += 4) {
      const x = toX(hr);
      svg += `<text x="${x}" y="${h - 8}" text-anchor="middle" font-size="9" fill="#64748b" font-family="var(--mono)">${hr === 0 ? '12am' : hr === 12 ? '12pm' : hr < 12 ? hr + 'am' : (hr - 12) + 'pm'}</text>`;
    }

    // sunrise/sunset zones
    svg += `<rect x="${toX(5.5)}" y="${pad}" width="${toX(18.5) - toX(5.5)}" height="${ph}" fill="rgba(245,158,11,0.03)" rx="4"/>`;

    // solar area fill
    svg += `<path d="${areaPath}" fill="url(#sd-solar-fill)"/>`;

    // solar production curve
    svg += `<path d="${solarPath}" fill="none" stroke="#f59e0b" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>`;

    // consumption curve
    svg += `<path d="${loadPath}" fill="none" stroke="#ef4444" stroke-width="2" stroke-dasharray="6 3" stroke-linecap="round" opacity="0.7"/>`;

    // axis labels
    svg += `<text x="${w / 2}" y="${h}" text-anchor="middle" font-size="10" fill="#64748b">Time of Day</text>`;
    svg += `<text x="10" y="${pad - 8}" font-size="10" fill="#64748b">kW</text>`;

    // animated time cursor
    svg += `<line id="sd-time-cursor" x1="${toX(6)}" y1="${pad}" x2="${toX(6)}" y2="${pad + ph}" stroke="#21c7e8" stroke-width="1.5" opacity="0.6" stroke-dasharray="4 2">`;
    svg += `<animate attributeName="x1" from="${toX(5)}" to="${toX(19)}" dur="8s" repeatCount="indefinite"/>`;
    svg += `<animate attributeName="x2" from="${toX(5)}" to="${toX(19)}" dur="8s" repeatCount="indefinite"/>`;
    svg += `</line>`;
    svg += `<circle r="5" fill="#21c7e8" opacity="0.8">`;
    svg += `<animateMotion dur="8s" repeatCount="indefinite" path="${solarPath.replace(/^M/, 'M')}"/>`;
    svg += `</circle>`;

    svg += `</svg>`;

    // legend
    svg += `<div class="sd-energy-legend">`;
    svg += `<span><span class="sd-legend-line" style="background:#f59e0b;"></span>Solar Production</span>`;
    svg += `<span><span class="sd-legend-line dashed" style="background:#ef4444;"></span>Consumption</span>`;
    svg += `<span><span class="sd-legend-line" style="background:#21c7e8;width:8px;height:8px;border-radius:50%;"></span>Time Cursor</span>`;
    svg += `</div>`;

    return svg;
  }

  /* ── build financial scenario sliders ─────────────────────── */
  function buildScenarioSliders (s) {
    let html = `<div class="sd-scenario-controls">`;
    html += `<div class="sd-slider-group">`;
    html += `<label class="sd-slider-label">Annual Rate Increase <span id="sd-rate-val" class="sd-slider-val">5%</span></label>`;
    html += `<input type="range" class="sd-slider" id="sd-rate-slider" min="0" max="15" value="5" step="1">`;
    html += `<div class="sd-slider-range"><span>0%</span><span>15%</span></div>`;
    html += `</div>`;
    html += `<div class="sd-slider-group">`;
    html += `<label class="sd-slider-label">Panel Degradation <span id="sd-degrade-val" class="sd-slider-val">0.5%/yr</span></label>`;
    html += `<input type="range" class="sd-slider" id="sd-degrade-slider" min="0" max="10" value="5" step="1">`;
    html += `<div class="sd-slider-range"><span>0%</span><span>1%/yr</span></div>`;
    html += `</div>`;
    html += `</div>`;

    html += `<div class="sd-scenario-results" id="sd-scenario-results"></div>`;
    html += `<div class="sd-scenario-chart" id="sd-scenario-chart"></div>`;
    return html;
  }

  function updateScenario (s) {
    const rateSlider = byId('sd-rate-slider');
    const degradeSlider = byId('sd-degrade-slider');
    if (!rateSlider || !degradeSlider) return;

    const rateInc = parseInt(rateSlider.value) / 100;
    const degrade = parseInt(degradeSlider.value) / 1000;

    byId('sd-rate-val').textContent = (rateInc * 100).toFixed(0) + '%';
    byId('sd-degrade-val').textContent = (degrade * 100).toFixed(1) + '%/yr';

    let cumSavings = 0;
    const years = [];
    for (let yr = 1; yr <= 25; yr++) {
      const rateMult = Math.pow(1 + rateInc, yr - 1);
      const degradeMult = Math.pow(1 - degrade, yr - 1);
      const yrSaving = s.annualSaving * rateMult * degradeMult;
      cumSavings += yrSaving;
      years.push({ yr, yrSaving, cumSavings });
    }

    const resultsEl = byId('sd-scenario-results');
    if (resultsEl) {
      const yr10 = years[9];
      const yr25 = years[24];
      const realPayback = years.findIndex(y => y.cumSavings >= s.estInv) + 1;
      resultsEl.innerHTML = `
        <div class="sd-scenario-stat">
          <div class="sd-scenario-stat-label">Adjusted Payback</div>
          <div class="sd-scenario-stat-value green">${realPayback > 0 ? realPayback + ' yrs' : '25+ yrs'}</div>
        </div>
        <div class="sd-scenario-stat">
          <div class="sd-scenario-stat-label">10-Year Savings</div>
          <div class="sd-scenario-stat-value">${fmtPeso(yr10.cumSavings)}</div>
        </div>
        <div class="sd-scenario-stat">
          <div class="sd-scenario-stat-label">25-Year Savings</div>
          <div class="sd-scenario-stat-value gold">${fmtPeso(yr25.cumSavings)}</div>
        </div>
        <div class="sd-scenario-stat">
          <div class="sd-scenario-stat-label">25-Year ROI</div>
          <div class="sd-scenario-stat-value cyan">${fmtDec(((yr25.cumSavings - s.estInv) / s.estInv) * 100, 0)}%</div>
        </div>
      `;
    }

    const chartEl = byId('sd-scenario-chart');
    if (chartEl) {
      const maxCum = years[24].cumSavings;
      let bars = '';
      years.forEach(y => {
        const h = maxCum > 0 ? (y.cumSavings / maxCum) * 100 : 0;
        const isPastPayback = y.cumSavings >= s.estInv;
        bars += `<div class="sd-scenario-bar-col" title="Year ${y.yr}: ${fmtPeso(y.cumSavings)} total">`;
        bars += `<div class="sd-scenario-bar ${isPastPayback ? 'profit' : ''}" style="height:${h}%"></div>`;
        bars += `<div class="sd-scenario-bar-yr">${y.yr % 5 === 0 ? y.yr : ''}</div>`;
        bars += `</div>`;
      });
      const invLine = maxCum > 0 ? (s.estInv / maxCum) * 100 : 50;
      chartEl.innerHTML = `
        <div class="sd-scenario-bars">${bars}</div>
        <div class="sd-scenario-inv-line" style="bottom:${invLine}%;">
          <span>Investment ${fmtPeso(s.estInv)}</span>
        </div>
      `;
    }
  }

  /* ── build bill comparison ───────────────────────────────── */
  function buildBillComparison (s) {
    const withoutSolar = s.monthBill;
    const withSolar = Math.max(0, s.monthBill - s.monthSaving);
    const savingPct = withoutSolar > 0 ? ((withoutSolar - withSolar) / withoutSolar * 100) : 0;

    let html = `<div class="sd-bill-compare">`;
    html += `<div class="sd-bill-toggle">`;
    html += `<button class="sd-bill-btn active" data-bill="compare">Compare</button>`;
    html += `<button class="sd-bill-btn" data-bill="without">Without Solar</button>`;
    html += `<button class="sd-bill-btn" data-bill="with">With Solar</button>`;
    html += `</div>`;

    html += `<div class="sd-bill-bars" id="sd-bill-bars">`;
    html += `<div class="sd-bill-bar-group">`;
    html += `<div class="sd-bill-label">Without Solar</div>`;
    html += `<div class="sd-bill-bar-track">`;
    html += `<div class="sd-bill-bar-fill red" id="sd-bill-without" style="width:100%;"><span>${fmtPeso(withoutSolar)}</span></div>`;
    html += `</div>`;
    html += `</div>`;
    html += `<div class="sd-bill-bar-group">`;
    html += `<div class="sd-bill-label">With Solar</div>`;
    html += `<div class="sd-bill-bar-track">`;
    html += `<div class="sd-bill-bar-fill green" id="sd-bill-with" style="width:${withoutSolar > 0 ? (withSolar / withoutSolar * 100) : 0}%;"><span>${fmtPeso(withSolar)}</span></div>`;
    html += `<div class="sd-bill-savings-tag">-${fmtDec(savingPct, 0)}%</div>`;
    html += `</div>`;
    html += `</div>`;
    html += `</div>`;

    html += `<div class="sd-bill-summary">`;
    html += `<div class="sd-bill-summary-item"><span>Monthly Saving</span><strong style="color:#10b981;">${fmtPeso(s.monthSaving)}</strong></div>`;
    html += `<div class="sd-bill-summary-item"><span>Daily Saving</span><strong style="color:#10b981;">${fmtPeso(s.monthSaving / 30)}</strong></div>`;
    html += `<div class="sd-bill-summary-item"><span>Bill Offset</span><strong style="color:#21c7e8;">${fmtDec(savingPct, 0)}%</strong></div>`;
    html += `</div>`;
    html += `</div>`;
    return html;
  }

  /* ── build SLD preview SVG ───────────────────────────────── */
  function buildSLD (s) {
    const w = 620, h = 280;
    const gold = '#f59e0b', cyan = '#21c7e8', green = '#10b981', violet = '#a96df3', dim = '#1e293b';
    const hasBatt = !s.isGTI;
    const hasGrid = !s.isOff;

    let svg = `<svg class="sd-sld-svg" viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg">`;

    svg += `<text x="50" y="20" class="sd-sld-label" fill="${cyan}" font-size="11">DC SIDE</text>`;
    svg += `<line x1="130" y1="15" x2="${w/2 - 10}" y2="15" stroke="${dim}" stroke-width="0.5" stroke-dasharray="4 2"/>`;

    svg += `<rect x="30" y="40" width="80" height="50" rx="6" fill="none" stroke="${cyan}" stroke-width="1.5"/>`;
    svg += `<text x="70" y="60" text-anchor="middle" font-size="10" fill="${cyan}" font-weight="600">PV ARRAY</text>`;
    svg += `<text x="70" y="78" text-anchor="middle" font-size="9" fill="#64748b">${fmtDec(s.totalWp/1000,2)} kWp</text>`;

    svg += `<line x1="110" y1="65" x2="150" y2="65" stroke="${cyan}" stroke-width="1.5"/>`;
    svg += `<rect x="150" y="55" width="40" height="20" rx="4" fill="none" stroke="${gold}" stroke-width="1"/>`;
    svg += `<text x="170" y="69" text-anchor="middle" font-size="8" fill="${gold}">DC SW</text>`;

    svg += `<line x1="190" y1="65" x2="260" y2="65" stroke="${gold}" stroke-width="1.5"/>`;

    svg += `<rect x="260" y="40" width="100" height="55" rx="8" fill="rgba(245,158,11,0.08)" stroke="${gold}" stroke-width="2"/>`;
    svg += `<text x="310" y="60" text-anchor="middle" font-size="10" fill="${gold}" font-weight="700">INVERTER</text>`;
    svg += `<text x="310" y="78" text-anchor="middle" font-size="9" fill="#94a3b8">${s.invSize}</text>`;

    svg += `<text x="380" y="20" class="sd-sld-label" fill="${green}" font-size="11">AC SIDE</text>`;
    svg += `<line x1="420" y1="15" x2="${w - 20}" y2="15" stroke="${dim}" stroke-width="0.5" stroke-dasharray="4 2"/>`;

    svg += `<line x1="360" y1="65" x2="410" y2="65" stroke="${green}" stroke-width="1.5"/>`;

    svg += `<rect x="410" y="55" width="40" height="20" rx="4" fill="none" stroke="${green}" stroke-width="1"/>`;
    svg += `<text x="430" y="69" text-anchor="middle" font-size="8" fill="${green}">MCB</text>`;

    svg += `<line x1="450" y1="65" x2="500" y2="65" stroke="${green}" stroke-width="1.5"/>`;

    svg += `<rect x="500" y="40" width="90" height="50" rx="6" fill="none" stroke="${green}" stroke-width="1.5"/>`;
    svg += `<text x="545" y="60" text-anchor="middle" font-size="10" fill="${green}" font-weight="600">LOAD</text>`;
    svg += `<text x="545" y="78" text-anchor="middle" font-size="9" fill="#64748b">${fmtDec(s.dailyKwh,1)} kWh/d</text>`;

    if (hasBatt) {
      svg += `<line x1="310" y1="95" x2="310" y2="140" stroke="${violet}" stroke-width="1.5"/>`;
      svg += `<rect x="260" y="140" width="100" height="45" rx="6" fill="none" stroke="${violet}" stroke-width="1.5"/>`;
      svg += `<text x="310" y="158" text-anchor="middle" font-size="10" fill="${violet}" font-weight="600">BATTERY</text>`;
      svg += `<text x="310" y="175" text-anchor="middle" font-size="9" fill="#64748b">${s.battQty}× ${s.battV}V ${s.battAh}Ah</text>`;

      svg += `<rect x="275" y="195" width="70" height="18" rx="3" fill="none" stroke="${violet}" stroke-width="0.8"/>`;
      svg += `<text x="310" y="208" text-anchor="middle" font-size="7" fill="#64748b">BMS</text>`;
    }

    if (hasGrid) {
      svg += `<line x1="545" y1="90" x2="545" y2="140" stroke="#ef4444" stroke-width="1" stroke-dasharray="6 3"/>`;
      svg += `<rect x="500" y="140" width="90" height="40" rx="6" fill="none" stroke="#ef4444" stroke-width="1" stroke-dasharray="4 2"/>`;
      svg += `<text x="545" y="158" text-anchor="middle" font-size="10" fill="#ef4444" font-weight="500">UTILITY</text>`;
      svg += `<text x="545" y="172" text-anchor="middle" font-size="8" fill="#64748b">${s.phase}</text>`;
    }

    svg += `<line x1="308" y1="${hasBatt ? 215 : 95}" x2="308" y2="${hasBatt ? 240 : 120}" stroke="#64748b" stroke-width="1"/>`;
    svg += `<line x1="296" y1="${hasBatt ? 240 : 120}" x2="320" y2="${hasBatt ? 240 : 120}" stroke="#64748b" stroke-width="1.5"/>`;
    svg += `<line x1="300" y1="${hasBatt ? 245 : 125}" x2="316" y2="${hasBatt ? 245 : 125}" stroke="#64748b" stroke-width="1"/>`;
    svg += `<line x1="304" y1="${hasBatt ? 250 : 130}" x2="312" y2="${hasBatt ? 250 : 130}" stroke="#64748b" stroke-width="0.5"/>`;

    svg += `</svg>`;
    return svg;
  }

  /* ── render entire design view ───────────────────────────── */
  function render () {
    const container = byId('view-design');
    if (!container) return;
    const s = readState();

    container.innerHTML = `
      <div class="page-header">
        <div class="page-title">System <span>Design</span></div>
      </div>

      <!-- Hero -->
      <div class="design-hero">
        <div class="design-hero-title">Solar System Design</div>
        <div class="design-hero-sub">Complete system architecture, panel layout, single-line diagram and financial projections — generated from your engineering calculations.</div>
        <div class="design-hero-badge"><span class="pulse"></span>LIVE SYNC</div>
      </div>

      ${buildWorkflow(s)}

      <!-- Stats Row -->
      <div class="sd-stats-row">
        <div class="sd-stat-tile" data-accent="cyan">
          <div class="sd-stat-label">System Capacity</div>
          <div class="sd-stat-value">${fmtDec(s.totalWp / 1000, 2)}<span class="sd-stat-unit">kWp</span></div>
          <div class="sd-stat-detail">${s.panelN} × ${s.panelW}W panels</div>
        </div>
        <div class="sd-stat-tile" data-accent="gold">
          <div class="sd-stat-label">Monthly Savings</div>
          <div class="sd-stat-value">${fmtPeso(s.monthSaving)}</div>
          <div class="sd-stat-detail">${fmtDec(s.offsetPct, 0)}% bill offset</div>
        </div>
        <div class="sd-stat-tile" data-accent="green">
          <div class="sd-stat-label">Payback Period</div>
          <div class="sd-stat-value">${fmtDec(s.paybackYrs, 1)}<span class="sd-stat-unit">years</span></div>
          <div class="sd-stat-detail">${fmtPeso(s.annualSaving)}/yr savings</div>
        </div>
        <div class="sd-stat-tile" data-accent="violet">
          <div class="sd-stat-label">Battery Storage</div>
          <div class="sd-stat-value">${fmtDec(s.usableKwh, 1)}<span class="sd-stat-unit">kWh</span></div>
          <div class="sd-stat-detail">${s.battQty}× ${s.battV}V ${s.battAh}Ah ${s.battChem}</div>
        </div>
      </div>

      <!-- Architecture + Panel Layout -->
      <div class="sd-grid-2">
        <div class="sd-card sd-collapsible">
          <div class="sd-card-header" data-toggle="collapse">
            <div class="sd-card-icon gold">⚡</div>
            <div>
              <div class="sd-card-title">System Architecture</div>
              <div class="sd-card-subtitle">Energy flow between components</div>
            </div>
            <div class="sd-collapse-chevron">▾</div>
          </div>
          <div class="sd-card-body sd-collapsible-body">${buildArchSVG(s)}</div>
        </div>
        <div class="sd-card sd-collapsible">
          <div class="sd-card-header" data-toggle="collapse">
            <div class="sd-card-icon cyan">☀</div>
            <div>
              <div class="sd-card-title">Panel Layout</div>
              <div class="sd-card-subtitle">${s.panelN} panels · ${s.panelW}W each · synced with quotation</div>
            </div>
            <div class="sd-collapse-chevron">▾</div>
          </div>
          <div class="sd-card-body sd-collapsible-body">${buildPanelLayout(s)}</div>
        </div>
      </div>

      <!-- 24hr Energy Flow + Bill Comparison -->
      <div class="sd-grid-2">
        <div class="sd-card sd-collapsible">
          <div class="sd-card-header" data-toggle="collapse">
            <div class="sd-card-icon gold">🌤</div>
            <div>
              <div class="sd-card-title">24-Hour Energy Flow</div>
              <div class="sd-card-subtitle">Daily production vs consumption curve</div>
            </div>
            <div class="sd-collapse-chevron">▾</div>
          </div>
          <div class="sd-card-body sd-collapsible-body">${buildEnergyFlow(s)}</div>
        </div>
        <div class="sd-card sd-collapsible">
          <div class="sd-card-header" data-toggle="collapse">
            <div class="sd-card-icon green">💡</div>
            <div>
              <div class="sd-card-title">Bill Comparison</div>
              <div class="sd-card-subtitle">Monthly electricity cost with and without solar</div>
            </div>
            <div class="sd-collapse-chevron">▾</div>
          </div>
          <div class="sd-card-body sd-collapsible-body">${buildBillComparison(s)}</div>
        </div>
      </div>

      <!-- SLD + Savings Chart -->
      <div class="sd-grid-2">
        <div class="sd-card sd-collapsible">
          <div class="sd-card-header" data-toggle="collapse">
            <div class="sd-card-icon violet">📐</div>
            <div>
              <div class="sd-card-title">Single Line Diagram</div>
              <div class="sd-card-subtitle">${s.archType} · ${s.phase}</div>
            </div>
            <div class="sd-collapse-chevron">▾</div>
          </div>
          <div class="sd-card-body sd-collapsible-body">
            <div class="sd-sld-container">${buildSLD(s)}</div>
          </div>
        </div>
        <div class="sd-card sd-collapsible">
          <div class="sd-card-header" data-toggle="collapse">
            <div class="sd-card-icon green">📊</div>
            <div>
              <div class="sd-card-title">Monthly Savings Projection</div>
              <div class="sd-card-subtitle">Estimated savings with seasonal PSH variation</div>
            </div>
            <div class="sd-collapse-chevron">▾</div>
          </div>
          <div class="sd-card-body sd-collapsible-body">
            ${buildSavingsChart(s)}
            <div style="display:flex;justify-content:space-between;margin-top:20px;padding:12px 16px;background:rgba(16,185,129,0.06);border:1px solid rgba(16,185,129,0.15);border-radius:8px;">
              <div>
                <div style="font-size:10px;color:#64748b;text-transform:uppercase;letter-spacing:0.5px;">Annual Savings</div>
                <div style="font-size:18px;font-weight:800;color:#10b981;font-family:var(--display);">${fmtPeso(s.annualSaving)}</div>
              </div>
              <div style="text-align:right;">
                <div style="font-size:10px;color:#64748b;text-transform:uppercase;letter-spacing:0.5px;">25-Year Value</div>
                <div style="font-size:18px;font-weight:800;color:#f59e0b;font-family:var(--display);">${fmtPeso(s.annualSaving * 25 * 0.85)}</div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Financial Scenario -->
      <div class="sd-card sd-collapsible" style="margin-bottom:20px;">
        <div class="sd-card-header" data-toggle="collapse">
          <div class="sd-card-icon gold">🔮</div>
          <div>
            <div class="sd-card-title">Financial Scenario Projections</div>
            <div class="sd-card-subtitle">Adjust rate increases and panel degradation to see real-world ROI</div>
          </div>
          <div class="sd-collapse-chevron">▾</div>
        </div>
        <div class="sd-card-body sd-collapsible-body">${buildScenarioSliders(s)}</div>
      </div>

      <!-- ROI + Environmental Impact + Specs -->
      <div class="sd-grid-3">
        <div class="sd-card sd-collapsible">
          <div class="sd-card-header" data-toggle="collapse">
            <div class="sd-card-icon gold">💰</div>
            <div>
              <div class="sd-card-title">Return on Investment</div>
              <div class="sd-card-subtitle">Payback timeline</div>
            </div>
            <div class="sd-collapse-chevron">▾</div>
          </div>
          <div class="sd-card-body sd-collapsible-body">
            <div style="text-align:center;margin-bottom:16px;">
              <div style="font-size:36px;font-weight:800;font-family:var(--display);color:#fff;">${fmtDec(s.paybackYrs, 1)}</div>
              <div style="font-size:11px;color:#64748b;text-transform:uppercase;letter-spacing:1px;">Years to Payback</div>
            </div>
            <div class="sd-roi-timeline">
              <div class="sd-roi-track">
                <div class="sd-roi-fill" style="width:${Math.min(100, (s.paybackYrs / 25) * 100)}%;"></div>
              </div>
              <div class="sd-roi-marker" style="left:${Math.min(95, (s.paybackYrs / 25) * 100)}%;"></div>
              <div class="sd-roi-label" style="left:${Math.min(95, (s.paybackYrs / 25) * 100)}%;">Payback</div>
            </div>
            <div style="display:flex;justify-content:space-between;font-size:9px;color:#64748b;padding-top:4px;">
              <span>Year 0</span><span>Year 25</span>
            </div>
            <table class="sd-spec-table" style="margin-top:16px;">
              <tr><td>Investment</td><td>${fmtPeso(s.estInv)}</td></tr>
              <tr><td>Annual Savings</td><td style="color:#10b981;">${fmtPeso(s.annualSaving)}</td></tr>
              <tr><td>ROI (25yr)</td><td style="color:#f59e0b;">${s.annualSaving > 0 ? fmtDec(((s.annualSaving * 25 * 0.85 - s.estInv) / s.estInv) * 100, 0) : '—'}%</td></tr>
            </table>
          </div>
        </div>

        <div class="sd-card sd-collapsible">
          <div class="sd-card-header" data-toggle="collapse">
            <div class="sd-card-icon green">🌍</div>
            <div>
              <div class="sd-card-title">Environmental Impact</div>
              <div class="sd-card-subtitle">25-year lifetime projections</div>
            </div>
            <div class="sd-collapse-chevron">▾</div>
          </div>
          <div class="sd-card-body sd-collapsible-body">
            <div class="sd-eco-grid">
              <div class="sd-eco-item">
                <div class="sd-eco-icon">🌱</div>
                <div class="sd-eco-value">${fmtKg(s.co2Annual * 25)}</div>
                <div class="sd-eco-label">CO₂ Avoided</div>
              </div>
              <div class="sd-eco-item">
                <div class="sd-eco-icon">🌳</div>
                <div class="sd-eco-value">${fmtDec(s.treesEquiv * 25, 0)}</div>
                <div class="sd-eco-label">Trees Equiv.</div>
              </div>
              <div class="sd-eco-item">
                <div class="sd-eco-icon">⚡</div>
                <div class="sd-eco-value">${fmtDec(s.monthSolar * 12 * 25 / 1000, 0)}</div>
                <div class="sd-eco-label">MWh Clean</div>
              </div>
            </div>
            <div style="margin-top:16px;padding:12px;background:rgba(16,185,129,0.04);border:1px solid rgba(16,185,129,0.1);border-radius:8px;font-size:11px;color:#94a3b8;line-height:1.6;">
              Equivalent to driving <strong style="color:#10b981;">${fmtDec(s.co2Annual * 25 / 0.21, 0)} km</strong> less, or powering <strong style="color:#10b981;">${fmtDec(s.monthSolar * 12 * 25 / 3600, 1)}</strong> average PH homes for a year.
            </div>
          </div>
        </div>

        <div class="sd-card sd-collapsible">
          <div class="sd-card-header" data-toggle="collapse">
            <div class="sd-card-icon cyan">📋</div>
            <div>
              <div class="sd-card-title">Design Specifications</div>
              <div class="sd-card-subtitle">System summary</div>
            </div>
            <div class="sd-collapse-chevron">▾</div>
          </div>
          <div class="sd-card-body sd-collapsible-body">
            <table class="sd-spec-table">
              <tr><td>Architecture</td><td>${s.archType}</td></tr>
              <tr><td>Electrical</td><td>${s.phase}</td></tr>
              <tr><td>PV Capacity</td><td>${fmtDec(s.totalWp/1000, 2)} kWp</td></tr>
              <tr><td>Panel Config</td><td>${s.panelN} × ${s.panelW}W</td></tr>
              <tr><td>Inverter</td><td>${s.invSize}</td></tr>
              <tr><td>Battery Bank</td><td>${s.battQty}× ${s.battV}V ${s.battAh}Ah</td></tr>
              <tr><td>Usable Storage</td><td>${fmtDec(s.usableKwh, 1)} kWh</td></tr>
              <tr><td>Chemistry</td><td>${s.battChem}</td></tr>
              <tr><td>DOD</td><td>${s.dod}%</td></tr>
              <tr><td>Peak Sun Hours</td><td>${fmtDec(s.psh, 1)} h/day</td></tr>
              <tr><td>Daily Production</td><td>${fmtDec(s.totalWp/1000 * s.psh * 0.8, 1)} kWh</td></tr>
              <tr><td>Monthly Production</td><td>${fmtDec(s.monthSolar, 0)} kWh</td></tr>
            </table>
          </div>
        </div>
      </div>

      <!-- Proposal Summary -->
      <div class="sd-card" style="margin-bottom:20px;">
        <div class="sd-proposal-header">
          <div class="sd-proposal-company">FDG Solar Visayas</div>
          <div class="sd-proposal-title">Client Proposal Summary</div>
          <div style="font-size:11px;color:#64748b;margin-top:4px;">${s.archType} · ${fmtDec(s.totalWp/1000, 2)} kWp System</div>
        </div>
        <div class="sd-proposal-grid">
          <div class="sd-proposal-cell">
            <div class="sd-proposal-cell-label">System Capacity</div>
            <div class="sd-proposal-cell-value">${fmtDec(s.totalWp/1000, 2)} kWp</div>
          </div>
          <div class="sd-proposal-cell">
            <div class="sd-proposal-cell-label">Total Investment</div>
            <div class="sd-proposal-cell-value accent">${fmtPeso(s.estInv)}</div>
          </div>
          <div class="sd-proposal-cell">
            <div class="sd-proposal-cell-label">Monthly Savings</div>
            <div class="sd-proposal-cell-value green">${fmtPeso(s.monthSaving)}</div>
          </div>
          <div class="sd-proposal-cell">
            <div class="sd-proposal-cell-label">Payback Period</div>
            <div class="sd-proposal-cell-value">${fmtDec(s.paybackYrs, 1)} years</div>
          </div>
          <div class="sd-proposal-cell">
            <div class="sd-proposal-cell-label">Bill Offset</div>
            <div class="sd-proposal-cell-value green">${fmtDec(s.offsetPct, 0)}%</div>
          </div>
          <div class="sd-proposal-cell">
            <div class="sd-proposal-cell-label">CO₂ Avoided / Year</div>
            <div class="sd-proposal-cell-value">${fmtKg(s.co2Annual)}</div>
          </div>
        </div>
        <div style="padding:16px 20px;text-align:center;">
          <div style="font-size:11px;color:#64748b;line-height:1.6;">
            Design generated by <strong style="color:#f59e0b;">FDG Solar Visayas</strong> Engineering Engine · All calculations are estimates based on provided inputs and standard Philippine solar conditions.
          </div>
        </div>
      </div>
    `;

    bindInteractive(s);
  }

  /* ── bind interactive events ─────────────────────────────── */
  function bindInteractive (s) {
    const container = byId('view-design');
    if (!container) return;

    // Rooftop layout mirror + workflow actions
    const roofCv = container.querySelector('.sd-roof-cv');
    if (roofCv && window.FDGRoof && window.FDGRoof.mount) window.FDGRoof.mount(roofCv);
    container.querySelectorAll('[data-sd-act]').forEach(function (el) {
      const go = function (e) {
        e.stopPropagation();
        const act = el.getAttribute('data-sd-act');
        if (act === 'roof' && window.FDGRoof) window.FDGRoof.open();
        else if (act === 'use-roof' && window.FDGRoof) { window.FDGRoof.useInQuote(); setTimeout(render, 60); }
        else if (act === 'quote' && typeof window.switchView === 'function') window.switchView('view-quote', document.querySelector('.nav-item[onclick*=view-quote]'));
        else if (act === 'calc' && typeof window.switchView === 'function') window.switchView('view-calc', document.querySelector('.nav-item[onclick*=view-calc]'));
      };
      el.addEventListener('click', go);
      el.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(e); } });
    });

    // Collapsible cards
    container.querySelectorAll('[data-toggle="collapse"]').forEach(function (hdr) {
      hdr.style.cursor = 'pointer';
      hdr.addEventListener('click', function () {
        var card = this.closest('.sd-collapsible');
        if (card) card.classList.toggle('collapsed');
      });
    });

    // Chart bar tooltips
    var tooltip = byId('sd-chart-tooltip');
    var chart = byId('sd-bar-chart');
    if (chart && tooltip) {
      chart.querySelectorAll('.sd-bar-col').forEach(function (col) {
        col.addEventListener('mouseenter', function (e) {
          var m = this.dataset.month;
          var sv = fmtPeso(parseFloat(this.dataset.saving));
          var kw = fmtDec(parseFloat(this.dataset.kwh), 0);
          var ph = this.dataset.psh;
          tooltip.innerHTML = '<strong>' + m + '</strong><br>Savings: ' + sv + '<br>Production: ' + kw + ' kWh<br>PSH: ' + ph + ' h/day';
          tooltip.classList.add('visible');
        });
        col.addEventListener('mousemove', function (e) {
          var rect = chart.getBoundingClientRect();
          tooltip.style.left = (e.clientX - rect.left + 10) + 'px';
          tooltip.style.top = (e.clientY - rect.top - 60) + 'px';
        });
        col.addEventListener('mouseleave', function () {
          tooltip.classList.remove('visible');
        });
      });
    }

    // Panel click interaction
    container.querySelectorAll('.sd-panel-cell[data-panel]').forEach(function (cell) {
      cell.style.cursor = 'pointer';
      cell.addEventListener('click', function () {
        container.querySelectorAll('.sd-panel-cell').forEach(function (c) { c.classList.remove('sd-panel-active'); });
        this.classList.add('sd-panel-active');
        var info = byId('sd-panel-info');
        if (info) {
          var str = this.dataset.string;
          info.innerHTML = '<span style="color:#' + (str === 'A' ? 'f59e0b' : '21c7e8') + '">Panel ' + this.dataset.panel + '</span> · String ' + str + ' · ' + this.dataset.watt + 'W · Vmp ≈ ' + (this.dataset.watt * 0.078).toFixed(1) + 'V · Imp ≈ ' + (this.dataset.watt / (this.dataset.watt * 0.078)).toFixed(2) + 'A';
          info.classList.add('visible');
        }
      });
    });

    // Panel string legend highlight
    container.querySelectorAll('.sd-panel-legend-btn').forEach(function (btn) {
      btn.style.cursor = 'pointer';
      btn.addEventListener('click', function () {
        var str = this.dataset.string;
        var active = this.classList.toggle('sd-legend-active');
        var cls = str === 'A' ? 'string-a' : 'string-b';
        container.querySelectorAll('.sd-panel-cell').forEach(function (cell) {
          if (active) {
            cell.classList.toggle('sd-panel-dimmed', !cell.classList.contains(cls));
          } else {
            cell.classList.remove('sd-panel-dimmed');
          }
        });
        container.querySelectorAll('.sd-panel-legend-btn').forEach(function (other) {
          if (other !== btn) other.classList.remove('sd-legend-active');
        });
      });
    });

    // Financial scenario sliders
    var rateSlider = byId('sd-rate-slider');
    var degradeSlider = byId('sd-degrade-slider');
    if (rateSlider) {
      rateSlider.addEventListener('input', function () { updateScenario(s); });
      degradeSlider.addEventListener('input', function () { updateScenario(s); });
      updateScenario(s);
    }

    // Bill comparison toggle
    container.querySelectorAll('.sd-bill-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        container.querySelectorAll('.sd-bill-btn').forEach(function (b) { b.classList.remove('active'); });
        this.classList.add('active');
        var mode = this.dataset.bill;
        var withoutBar = byId('sd-bill-without');
        var withBar = byId('sd-bill-with');
        if (!withoutBar || !withBar) return;
        var maxW = s.monthBill;
        var solarBill = Math.max(0, s.monthBill - s.monthSaving);
        if (mode === 'compare') {
          withoutBar.style.width = '100%';
          withBar.style.width = (maxW > 0 ? (solarBill / maxW * 100) : 0) + '%';
          withoutBar.parentElement.parentElement.style.display = '';
          withBar.parentElement.parentElement.style.display = '';
        } else if (mode === 'without') {
          withoutBar.style.width = '100%';
          withoutBar.parentElement.parentElement.style.display = '';
          withBar.parentElement.parentElement.style.display = 'none';
        } else {
          withoutBar.parentElement.parentElement.style.display = 'none';
          withBar.parentElement.parentElement.style.display = '';
          withBar.style.width = '100%';
        }
      });
    });
  }

  /* ── hook into view switching ─────────────────────────────── */
  const origSwitch = window.switchView;
  if (origSwitch) {
    window.switchView = function (viewId, el) {
      origSwitch.call(this, viewId, el);
      if (viewId === 'view-design') render();
    };
  }

  /* ── live refresh while the design view is open ──────────────
     Engine/BOM edits elsewhere (and rooftop layout changes) re-render this view; events that
     start inside the view itself (its own sliders) do not, so their state is kept.          */
  let liveT = null;
  function liveRefresh (e) {
    const d = byId('view-design');
    if (!d || !d.classList.contains('active')) return;
    if (e && e.target && e.target.closest && e.target.closest('#view-design')) return;
    clearTimeout(liveT); liveT = setTimeout(render, 250);
  }
  document.addEventListener('input', liveRefresh, true);
  document.addEventListener('change', liveRefresh, true);
  function hookRoof () { if (window.FDGRoof && window.FDGRoof.onChange) window.FDGRoof.onChange(function () { liveRefresh(null); }); else setTimeout(hookRoof, 500); }
  hookRoof();

  /* ── also refresh when coming back to design from calc ────── */
  const obs = new MutationObserver(function () {
    const d = byId('view-design');
    if (d && d.classList.contains('active') && !d.dataset.rendered) {
      d.dataset.rendered = '1';
      render();
    }
  });
  document.addEventListener('DOMContentLoaded', function () {
    const d = byId('view-design');
    const m = document.querySelector('.main');
    if (d && m && !m.contains(d)) m.appendChild(d);
    if (d) obs.observe(d, { attributes: true, attributeFilter: ['class'] });
  });

})();
