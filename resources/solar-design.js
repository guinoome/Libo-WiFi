/* ═══════════════════════════════════════════════════════════════
   FDG Solar Visayas — System Design View  (presentation only)
   Reads the core calculator DOM; writes only to #view-design.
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

  /* ── read calculator state ───────────────────────────────── */
  function readState () {
    const capacity  = num(txt('flowCapacity', '10'));
    const panelW    = val('pvPanelWatt', 550);
    const panelN    = Math.ceil((capacity * 1000) / panelW) || 19;
    const totalWp   = panelN * panelW;
    const invSize   = txt('flowInverterSize', '10kW @ 48V');
    const battV     = val('battVoltage', 48) || val('pvBattVoltage', 48) || 48;
    const battAh    = val('battAh', 300) || val('pvBattAh', 300) || 300;
    const battQty   = num(txt('flowBattQty', '2'));
    const battChem  = txt('battChemDisplay', 'LiFePO4');
    const dod       = val('battDod', 70) || 70;
    const usableKwh = (battV * battAh * battQty * (dod / 100)) / 1000;
    const estInv    = num(txt('flowEstInvestment', '580000'));

    const dailyKwh  = num(txt('dailyEquivalent', '21.23'));
    const monthKwh  = num(txt('monthlyKwhDisplay', '636.9'));
    const psh       = val('flowPeakSun', 4.5) || 4.5;
    const monthBill = val('flowBill', 8000);
    const rate      = val('flowRate', 12.56);

    const phase     = txt('flowPhaseDisplay', '1-Phase · 230V');
    const archType  = txt('flowArchDisplay', 'Hybrid / On-Off Grid');

    const monthSolar = (totalWp / 1000) * psh * 30 * 0.8;
    const offsetPct  = monthKwh > 0 ? Math.min(100, (monthSolar / monthKwh) * 100) : 0;
    const monthSaving = monthSolar * rate;
    const annualSaving = monthSaving * 12;
    const paybackYrs  = annualSaving > 0 ? estInv / annualSaving : 0;
    const co2Annual   = monthSolar * 12 * 0.7;
    const treesEquiv  = Math.round(co2Annual / 22);

    return {
      capacity, panelW, panelN, totalWp, invSize, battV, battAh, battQty,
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
    const isHybrid  = /hybrid/i.test(s.archType);
    const isOffgrid = /off.?grid/i.test(s.archType);
    const hasGrid   = !isOffgrid;
    const hasBatt   = isHybrid || isOffgrid;

    const gold  = '#f59e0b';
    const cyan  = '#21c7e8';
    const green = '#10b981';
    const red   = '#ef4444';
    const dim   = '#1e293b';

    let svg = `<svg class="sd-arch-svg" viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg">`;
    svg += `<defs>`;
    svg += `<filter id="sd-glow"><feGaussianBlur stdDeviation="3" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>`;
    // flow path definitions
    svg += `<path id="fp-solar" d="M170,80 C240,80 240,160 310,160"/>`;
    svg += `<path id="fp-load"  d="M390,160 C460,160 460,80 530,80"/>`;
    if (hasBatt)  svg += `<path id="fp-batt" d="M350,195 C350,245 350,245 350,270"/>`;
    if (hasGrid)  svg += `<path id="fp-grid" d="M390,160 C460,160 460,260 530,260"/>`;
    svg += `</defs>`;

    // background grid
    for (let x = 0; x < w; x += 40) svg += `<line x1="${x}" y1="0" x2="${x}" y2="${h}" stroke="${dim}" stroke-width="0.3" opacity="0.4"/>`;
    for (let y = 0; y < h; y += 40) svg += `<line x1="0" y1="${y}" x2="${w}" y2="${y}" stroke="${dim}" stroke-width="0.3" opacity="0.4"/>`;

    // solar panels node
    svg += `<rect x="40" y="45" width="130" height="70" rx="12" fill="rgba(33,199,232,0.08)" stroke="${cyan}" stroke-width="1.5"/>`;
    svg += `<text x="105" y="72" text-anchor="middle" class="sd-node-label" fill="${cyan}">☀ PV Array</text>`;
    svg += `<text x="105" y="90" text-anchor="middle" class="sd-node-value">${fmtDec(s.totalWp / 1000, 2)} kWp · ${s.panelN} panels</text>`;

    // inverter node
    svg += `<rect x="285" y="125" width="130" height="70" rx="12" fill="rgba(245,158,11,0.08)" stroke="${gold}" stroke-width="1.5" filter="url(#sd-glow)"/>`;
    svg += `<text x="350" y="152" text-anchor="middle" class="sd-node-label" fill="${gold}">⚡ Inverter</text>`;
    svg += `<text x="350" y="172" text-anchor="middle" class="sd-node-value">${s.invSize}</text>`;

    // load node
    svg += `<rect x="500" y="45" width="140" height="70" rx="12" fill="rgba(16,185,129,0.08)" stroke="${green}" stroke-width="1.5"/>`;
    svg += `<text x="570" y="72" text-anchor="middle" class="sd-node-label" fill="${green}">🏠 Load</text>`;
    svg += `<text x="570" y="90" text-anchor="middle" class="sd-node-value">${fmtDec(s.dailyKwh, 1)} kWh/day</text>`;

    // battery node
    if (hasBatt) {
      svg += `<rect x="285" y="260" width="130" height="55" rx="12" fill="rgba(169,109,243,0.08)" stroke="#a96df3" stroke-width="1.5"/>`;
      svg += `<text x="350" y="283" text-anchor="middle" class="sd-node-label" fill="#a96df3">🔋 Battery</text>`;
      svg += `<text x="350" y="300" text-anchor="middle" class="sd-node-value">${fmtDec(s.usableKwh, 1)} kWh usable</text>`;
    }

    // grid node
    if (hasGrid) {
      svg += `<rect x="500" y="230" width="140" height="55" rx="12" fill="rgba(239,68,68,0.06)" stroke="${red}" stroke-width="1" stroke-dasharray="6 3"/>`;
      svg += `<text x="570" y="253" text-anchor="middle" class="sd-node-label" fill="${red}">🔌 Grid</text>`;
      svg += `<text x="570" y="270" text-anchor="middle" class="sd-node-value">${s.phase}</text>`;
    }

    // flow lines
    svg += `<use href="#fp-solar" class="sd-flow-line" stroke="${cyan}" opacity="0.4"/>`;
    svg += `<use href="#fp-load"  class="sd-flow-line" stroke="${green}" opacity="0.4"/>`;
    if (hasBatt) svg += `<use href="#fp-batt" class="sd-flow-line" stroke="#a96df3" opacity="0.4"/>`;
    if (hasGrid) svg += `<use href="#fp-grid" class="sd-flow-line" stroke="${red}" opacity="0.3"/>`;

    // animated particles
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
      svg += `<circle class="sd-flow-particle" fill="${red}" style="offset-path:path('M390,160 C460,160 460,260 530,260');animation:sd-flow-grid 3.5s 0.3s linear infinite;"/>`;
    }

    svg += `</svg>`;
    return svg;
  }

  /* ── build panel layout SVG ──────────────────────────────── */
  function buildPanelLayout (s) {
    const cols = Math.ceil(Math.sqrt(s.panelN * 2.1));
    const rows = Math.ceil(s.panelN / cols);
    let html = `<div class="sd-panel-grid" style="grid-template-columns:repeat(${cols}, 1fr);">`;
    const panelsPerString = Math.ceil(s.panelN / 2);
    for (let i = 0; i < s.panelN; i++) {
      const cls = i < panelsPerString ? 'string-a' : 'string-b';
      html += `<div class="sd-panel-cell ${cls}" title="Panel ${i + 1} · String ${i < panelsPerString ? 'A' : 'B'} · ${s.panelW}W"><div class="sd-panel-busbar"></div></div>`;
    }
    // empty cells
    const total = cols * rows;
    for (let i = s.panelN; i < total; i++) {
      html += `<div style="opacity:0;"></div>`;
    }
    html += `</div>`;
    html += `<div class="sd-panel-legend">`;
    html += `<span><span class="sd-panel-legend-dot" style="background:#f59e0b;"></span>String A (${panelsPerString} panels)</span>`;
    html += `<span><span class="sd-panel-legend-dot" style="background:#21c7e8;"></span>String B (${s.panelN - panelsPerString} panels)</span>`;
    html += `<span style="margin-left:auto;font-family:var(--mono);font-size:10px;color:#64748b;">${fmtDec(s.totalWp / 1000, 2)} kWp total</span>`;
    html += `</div>`;
    return html;
  }

  /* ── build savings chart ─────────────────────────────────── */
  function buildSavingsChart (s) {
    const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
    const pshVar = [0.88, 0.92, 1.0, 1.08, 1.05, 0.95, 0.90, 0.92, 0.98, 1.02, 0.95, 0.85];
    const maxSav = s.monthSaving * 1.1;
    let html = `<div class="sd-bar-chart">`;
    months.forEach((m, i) => {
      const saving = s.monthSaving * pshVar[i];
      const h = maxSav > 0 ? (saving / maxSav) * 100 : 0;
      const cost = s.monthBill - saving;
      const hCost = maxSav > 0 ? (Math.max(0, cost) / (s.monthBill || 1)) * 40 : 0;
      html += `<div style="flex:1;display:flex;flex-direction:column;align-items:stretch;gap:2px;height:100%;justify-content:flex-end;">`;
      html += `<div class="sd-bar savings" style="height:${h}%;" title="${m}: ${fmtPeso(saving)} saved"></div>`;
      html += `<div style="font-size:8px;text-align:center;color:#64748b;margin-top:4px;">${m}</div>`;
      html += `</div>`;
    });
    html += `</div>`;
    return html;
  }

  /* ── build SLD preview SVG ───────────────────────────────── */
  function buildSLD (s) {
    const w = 620, h = 280;
    const gold = '#f59e0b', cyan = '#21c7e8', green = '#10b981', violet = '#a96df3', dim = '#1e293b';
    const hasBatt = !/grid.?tie/i.test(s.archType);
    const hasGrid = !/off.?grid/i.test(s.archType);

    let svg = `<svg class="sd-sld-svg" viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg">`;

    // DC side
    svg += `<text x="50" y="20" class="sd-sld-label" fill="${cyan}" font-size="11">DC SIDE</text>`;
    svg += `<line x1="130" y1="15" x2="${w/2 - 10}" y2="15" stroke="${dim}" stroke-width="0.5" stroke-dasharray="4 2"/>`;

    // PV array symbol
    svg += `<rect x="30" y="40" width="80" height="50" rx="6" fill="none" stroke="${cyan}" stroke-width="1.5"/>`;
    svg += `<text x="70" y="60" text-anchor="middle" font-size="10" fill="${cyan}" font-weight="600">PV ARRAY</text>`;
    svg += `<text x="70" y="78" text-anchor="middle" font-size="9" fill="#64748b">${fmtDec(s.totalWp/1000,2)} kWp</text>`;

    // DC disconnect
    svg += `<line x1="110" y1="65" x2="150" y2="65" stroke="${cyan}" stroke-width="1.5"/>`;
    svg += `<rect x="150" y="55" width="40" height="20" rx="4" fill="none" stroke="${gold}" stroke-width="1"/>`;
    svg += `<text x="170" y="69" text-anchor="middle" font-size="8" fill="${gold}">DC SW</text>`;

    // DC bus to inverter
    svg += `<line x1="190" y1="65" x2="260" y2="65" stroke="${gold}" stroke-width="1.5"/>`;

    // Inverter
    svg += `<rect x="260" y="40" width="100" height="55" rx="8" fill="rgba(245,158,11,0.08)" stroke="${gold}" stroke-width="2"/>`;
    svg += `<text x="310" y="60" text-anchor="middle" font-size="10" fill="${gold}" font-weight="700">INVERTER</text>`;
    svg += `<text x="310" y="78" text-anchor="middle" font-size="9" fill="#94a3b8">${s.invSize}</text>`;

    // AC side label
    svg += `<text x="380" y="20" class="sd-sld-label" fill="${green}" font-size="11">AC SIDE</text>`;
    svg += `<line x1="420" y1="15" x2="${w - 20}" y2="15" stroke="${dim}" stroke-width="0.5" stroke-dasharray="4 2"/>`;

    // AC output from inverter
    svg += `<line x1="360" y1="65" x2="410" y2="65" stroke="${green}" stroke-width="1.5"/>`;

    // AC breaker
    svg += `<rect x="410" y="55" width="40" height="20" rx="4" fill="none" stroke="${green}" stroke-width="1"/>`;
    svg += `<text x="430" y="69" text-anchor="middle" font-size="8" fill="${green}">MCB</text>`;

    // AC bus
    svg += `<line x1="450" y1="65" x2="500" y2="65" stroke="${green}" stroke-width="1.5"/>`;

    // Load panel
    svg += `<rect x="500" y="40" width="90" height="50" rx="6" fill="none" stroke="${green}" stroke-width="1.5"/>`;
    svg += `<text x="545" y="60" text-anchor="middle" font-size="10" fill="${green}" font-weight="600">LOAD</text>`;
    svg += `<text x="545" y="78" text-anchor="middle" font-size="9" fill="#64748b">${fmtDec(s.dailyKwh,1)} kWh/d</text>`;

    // Battery branch
    if (hasBatt) {
      svg += `<line x1="310" y1="95" x2="310" y2="140" stroke="${violet}" stroke-width="1.5"/>`;
      svg += `<rect x="260" y="140" width="100" height="45" rx="6" fill="none" stroke="${violet}" stroke-width="1.5"/>`;
      svg += `<text x="310" y="158" text-anchor="middle" font-size="10" fill="${violet}" font-weight="600">BATTERY</text>`;
      svg += `<text x="310" y="175" text-anchor="middle" font-size="9" fill="#64748b">${s.battQty}× ${s.battV}V ${s.battAh}Ah</text>`;

      // BMS
      svg += `<rect x="275" y="195" width="70" height="18" rx="3" fill="none" stroke="${violet}" stroke-width="0.8"/>`;
      svg += `<text x="310" y="208" text-anchor="middle" font-size="7" fill="#64748b">BMS</text>`;
    }

    // Grid connection
    if (hasGrid) {
      svg += `<line x1="545" y1="90" x2="545" y2="140" stroke="#ef4444" stroke-width="1" stroke-dasharray="6 3"/>`;
      svg += `<rect x="500" y="140" width="90" height="40" rx="6" fill="none" stroke="#ef4444" stroke-width="1" stroke-dasharray="4 2"/>`;
      svg += `<text x="545" y="158" text-anchor="middle" font-size="10" fill="#ef4444" font-weight="500">UTILITY</text>`;
      svg += `<text x="545" y="172" text-anchor="middle" font-size="8" fill="#64748b">${s.phase}</text>`;
    }

    // Ground symbol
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
        <div class="sd-card">
          <div class="sd-card-header">
            <div class="sd-card-icon gold">⚡</div>
            <div>
              <div class="sd-card-title">System Architecture</div>
              <div class="sd-card-subtitle">Energy flow between components</div>
            </div>
          </div>
          <div class="sd-card-body">${buildArchSVG(s)}</div>
        </div>
        <div class="sd-card">
          <div class="sd-card-header">
            <div class="sd-card-icon cyan">☀</div>
            <div>
              <div class="sd-card-title">Panel Layout</div>
              <div class="sd-card-subtitle">${s.panelN} panels · ${s.panelW}W each · 2 strings</div>
            </div>
          </div>
          <div class="sd-card-body">${buildPanelLayout(s)}</div>
        </div>
      </div>

      <!-- SLD + Savings Chart -->
      <div class="sd-grid-2">
        <div class="sd-card">
          <div class="sd-card-header">
            <div class="sd-card-icon violet">📐</div>
            <div>
              <div class="sd-card-title">Single Line Diagram</div>
              <div class="sd-card-subtitle">${s.archType} · ${s.phase}</div>
            </div>
          </div>
          <div class="sd-card-body">
            <div class="sd-sld-container">${buildSLD(s)}</div>
          </div>
        </div>
        <div class="sd-card">
          <div class="sd-card-header">
            <div class="sd-card-icon green">📊</div>
            <div>
              <div class="sd-card-title">Monthly Savings Projection</div>
              <div class="sd-card-subtitle">Estimated savings with seasonal PSH variation</div>
            </div>
          </div>
          <div class="sd-card-body">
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

      <!-- ROI + Environmental Impact + Proposal -->
      <div class="sd-grid-3">
        <div class="sd-card">
          <div class="sd-card-header">
            <div class="sd-card-icon gold">💰</div>
            <div>
              <div class="sd-card-title">Return on Investment</div>
              <div class="sd-card-subtitle">Payback timeline</div>
            </div>
          </div>
          <div class="sd-card-body">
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

        <div class="sd-card">
          <div class="sd-card-header">
            <div class="sd-card-icon green">🌍</div>
            <div>
              <div class="sd-card-title">Environmental Impact</div>
              <div class="sd-card-subtitle">25-year lifetime projections</div>
            </div>
          </div>
          <div class="sd-card-body">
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

        <div class="sd-card">
          <div class="sd-card-header">
            <div class="sd-card-icon cyan">📋</div>
            <div>
              <div class="sd-card-title">Design Specifications</div>
              <div class="sd-card-subtitle">System summary</div>
            </div>
          </div>
          <div class="sd-card-body">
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
  }

  /* ── hook into view switching ─────────────────────────────── */
  const origSwitch = window.switchView;
  if (origSwitch) {
    window.switchView = function (viewId, el) {
      origSwitch.call(this, viewId, el);
      if (viewId === 'view-design') render();
    };
  }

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
