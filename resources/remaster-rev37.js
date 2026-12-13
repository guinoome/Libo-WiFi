/* FDG Solar Rev 3.7.3 — Reference Alignment
   PRESENTATION-ONLY ENHANCER.
   Reads existing DOM values; never replaces authoritative engineering logic. */
(function(){
  'use strict';

  function byId(id){ return document.getElementById(id); }
  function txt(id,fallback){
    var el=byId(id);
    if(!el) return fallback || '—';
    var v=(el.textContent || '').replace(/\s+/g,' ').trim();
    return v || fallback || '—';
  }
  function val(id,fallback){
    var el=byId(id);
    if(!el) return fallback || '';
    return (el.value == null ? '' : String(el.value)).trim() || fallback || '';
  }
  function setText(id,value){
    var el=byId(id);
    if(el) el.textContent=value || '—';
  }
  function setHtml(id,value){
    var el=byId(id);
    if(el) el.innerHTML=value || '';
  }
  function numberFromText(s){
    var m=String(s||'').replace(/,/g,'').match(/-?\d+(?:\.\d+)?/);
    return m ? parseFloat(m[0]) : 0;
  }
  function calcRoot(){ return byId('view-calc'); }

  function getCoreSizer(){
    var root=calcRoot();
    if(!root) return null;
    for(var i=0;i<root.children.length;i++){
      var n=root.children[i];
      if(n.classList && n.classList.contains('card')) return n;
    }
    return null;
  }

  function focusCoreInputs(){
    var card=getCoreSizer();
    if(!card) return;
    card.scrollIntoView({behavior:'smooth',block:'start'});
    card.classList.remove('fdg-r37-focus-flash');
    void card.offsetWidth;
    card.classList.add('fdg-r37-focus-flash');
    window.setTimeout(function(){ card.classList.remove('fdg-r37-focus-flash'); },1500);
  }

  function openView(viewId){
    if(typeof window.switchView==='function') window.switchView(viewId,null);
  }

  function setupShell(){
    var sidebar=document.querySelector('.sidebar');
    if(!sidebar) return;

    // UI badge only; generated documents are deliberately untouched.
    var nodes=sidebar.querySelectorAll('.sidebar-logo > div');
    Array.prototype.forEach.call(nodes,function(node){
      if(/^REV\s+/i.test((node.textContent||'').trim())) node.textContent=(window.fdgRev?window.fdgRev():node.textContent);
    });

    if(document.querySelector('.fdg-r37-sidebar-handle')) return;

    var handle=document.createElement('button');
    handle.type='button';
    handle.className='fdg-r37-sidebar-handle';
    handle.setAttribute('aria-label','Open navigation');
    handle.setAttribute('aria-expanded','false');
    handle.innerHTML='<span>Navigation</span>';

    var backdrop=document.createElement('div');
    backdrop.className='fdg-r37-nav-backdrop';

    document.body.appendChild(handle);
    document.body.appendChild(backdrop);

    var timer=null;
    function openNav(lock){
      if(timer) window.clearTimeout(timer);
      sidebar.classList.add('fdg-r37-open');
      if(lock) document.body.classList.add('fdg-r37-nav-open');
      handle.setAttribute('aria-expanded','true');
    }
    function closeNav(){
      sidebar.classList.remove('fdg-r37-open');
      document.body.classList.remove('fdg-r37-nav-open');
      handle.setAttribute('aria-expanded','false');
    }
    function toggleNav(){
      if(document.body.classList.contains('fdg-r37-nav-open')) closeNav();
      else openNav(true);
    }

    handle.addEventListener('click',toggleNav);
    backdrop.addEventListener('click',closeNav);
    document.addEventListener('keydown',function(e){ if(e.key==='Escape') closeNav(); });

    handle.addEventListener('mouseenter',function(){
      if(window.matchMedia('(hover:hover)').matches) openNav(false);
    });
    handle.addEventListener('mouseleave',function(){
      if(window.matchMedia('(hover:hover)').matches && !document.body.classList.contains('fdg-r37-nav-open')){
        timer=window.setTimeout(function(){ sidebar.classList.remove('fdg-r37-open'); },260);
      }
    });
    sidebar.addEventListener('mouseenter',function(){
      if(window.matchMedia('(hover:hover)').matches) openNav(false);
    });
    sidebar.addEventListener('mouseleave',function(){
      if(window.matchMedia('(hover:hover)').matches && !document.body.classList.contains('fdg-r37-nav-open')){
        timer=window.setTimeout(function(){ sidebar.classList.remove('fdg-r37-open'); },220);
      }
    });
    sidebar.addEventListener('click',function(e){
      if(e.target.closest('.nav-item') && window.innerWidth<=980) window.setTimeout(closeNav,80);
    });
  }

  function buildHero(){
    var root=calcRoot();
    if(!root || root.querySelector('.fdg-r37-hero')) return;

    var hero=document.createElement('section');
    hero.className='fdg-r37-hero';
    hero.setAttribute('aria-label','FDG Solar engineering dashboard hero');
    hero.innerHTML=
      '<div class="fdg-r37-hero-inner">'+
        '<div class="fdg-r37-hero-copy">'+
          '<div class="fdg-r37-eyebrow">Engineering a brighter tomorrow</div>'+
          '<h1>Design the system.<br>Prove the energy.<em>Build with confidence.</em></h1>'+
          '<p>Accurate solar design, real-world inputs, battery autonomy, protection checks, economics, and synchronized client quotation — using the existing FDG engineering engine.</p>'+
          '<div class="fdg-r37-actions">'+
            '<button type="button" class="fdg-r37-action primary" data-r37-action="quote">Open Quotation&nbsp; →</button>'+
            '<button type="button" class="fdg-r37-action secondary" data-r37-action="sizing">▥&nbsp; Start System Sizing</button>'+
          '</div>'+
          '<div class="fdg-r37-trust-row">'+
            '<span><i>✓</i>Accurate Engineering<br>Real-world assumptions</span>'+
            '<span><i>▤</i>Client-Ready Outputs<br>Professional quotations</span>'+
            '<span><i>⚡</i>Built for the Philippines<br>Local data. Local expertise.</span>'+
          '</div>'+
        '</div>'+
        '<aside class="fdg-r37-live-card">'+
          '<div class="fdg-r37-live-head"><strong>Recommended Configuration</strong><span class="fdg-r37-live-state" id="r37HeroState">Checking</span></div>'+
          '<div class="fdg-r37-live-grid">'+
            '<div class="fdg-r37-live-metric" data-icon="▣"><div><label>Inverter</label><strong id="r37HeroInv">—</strong></div></div>'+
            '<div class="fdg-r37-live-metric" data-icon="▦"><div><label>PV Array</label><strong id="r37HeroPV">—</strong></div></div>'+
            '<div class="fdg-r37-live-metric battery" data-icon="▤"><div><label>Battery</label><strong id="r37HeroBat">—</strong></div></div>'+
            '<div class="fdg-r37-live-metric investment" data-icon="₱"><div><label>Investment</label><strong id="r37HeroCost">—</strong></div></div>'+
          '</div>'+
        '</aside>'+
      '</div>';

    var header=root.querySelector('.page-header');
    if(header) header.insertAdjacentElement('afterend',hero);
    else root.insertBefore(hero,root.firstChild);

    hero.addEventListener('click',function(e){
      var action=e.target.closest('[data-r37-action]');
      if(!action) return;
      var key=action.getAttribute('data-r37-action');
      if(key==='quote') openView('view-quote');
      if(key==='sizing') focusCoreInputs();
    });
  }

  function particles(pathId,flowKey,color,dur){
    var html='<g class="r37-particles" data-for="'+pathId+'" data-flow="'+flowKey+'">';
    for(var i=0;i<3;i++){
      html+='<circle r="3.2" fill="'+color+'"><animateMotion dur="'+dur+'s" begin="-'+(dur*i/3).toFixed(2)+'s" repeatCount="indefinite"><mpath href="#'+pathId+'"/></animateMotion></circle>';
    }
    return html+'</g>';
  }

  function hit(x,y,w,h){
    return '<rect class="r37-hit" x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="12"/>';
  }

  function flowSvg(){
    return ''+
    '<svg class="fdg-r37-flow-svg" viewBox="0 0 760 215" role="group" aria-label="Interactive solar energy flow. Select a component for details.">'+
      '<defs>'+
        '<filter id="r37Glow" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="2" result="blur"/><feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge></filter>'+
        '<marker id="r37ArrowGold" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto"><path d="M0,0 L7,3.5 L0,7 z" fill="#f4c34f"/></marker>'+
        '<marker id="r37ArrowCyan" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto"><path d="M0,0 L7,3.5 L0,7 z" fill="#23d7df"/></marker>'+
        '<marker id="r37ArrowViolet" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto"><path d="M0,0 L7,3.5 L0,7 z" fill="#c76bf0"/></marker>'+
        '<marker id="r37ArrowSlate" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto"><path d="M0,0 L7,3.5 L0,7 z" fill="#7fa4c7"/></marker>'+
      '</defs>'+
      '<g opacity=".7">'+
        '<line class="r37-grid-line" x1="0" y1="38" x2="760" y2="38"/><line class="r37-grid-line" x1="0" y1="106" x2="760" y2="106"/><line class="r37-grid-line" x1="0" y1="174" x2="760" y2="174"/>'+
      '</g>'+
      '<path id="r37PSolar" class="r37-path r37-solar-path" data-flow="solar" d="M112 78 H188" marker-end="url(#r37ArrowGold)"/>'+
      '<path id="r37PDirect" class="r37-path r37-direct-path" data-flow="direct" d="M270 104 H330" marker-end="url(#r37ArrowCyan)"/>'+
      '<path id="r37PCharge" class="r37-path r37-batt-path" data-flow="battery" d="M430 88 H508" marker-end="url(#r37ArrowViolet)"/>'+
      '<path id="r37PDischarge" class="r37-path r37-batt-path" data-flow="battery" d="M508 119 H430" marker-end="url(#r37ArrowViolet)"/>'+
      '<path id="r37PGrid" class="r37-path r37-grid-path" data-flow="grid" d="M635 104 H570" marker-end="url(#r37ArrowSlate)"/>'+
      particles('r37PSolar','solar','#ffd76a',1.5)+
      particles('r37PDirect','direct','#6cf0f5',1.3)+
      particles('r37PCharge','battery','#e3a2ff',1.5)+
      particles('r37PDischarge','battery','#e3a2ff',1.5)+
      particles('r37PGrid','grid','#b9d3ea',1.5)+
      '<g class="r37-node" data-node="sun" tabindex="0" role="button" aria-label="Solar resource details">'+hit(22,40,92,116)+
        '<g class="r37-sun-icon" transform="translate(48,58)">'+
          '<circle cx="20" cy="20" r="14" fill="#f4c34f"/>'+
          '<g stroke="#f4c34f" stroke-width="3" stroke-linecap="round"><line x1="20" y1="-2" x2="20" y2="-12"/><line x1="20" y1="42" x2="20" y2="52"/><line x1="-2" y1="20" x2="-12" y2="20"/><line x1="42" y1="20" x2="52" y2="20"/><line x1="4" y1="4" x2="-3" y2="-3"/><line x1="36" y1="36" x2="43" y2="43"/><line x1="36" y1="4" x2="43" y2="-3"/><line x1="4" y1="36" x2="-3" y2="43"/></g>'+
        '</g>'+
        '<path class="r37-moon-icon" d="M76 62 a17 17 0 1 0 12 28 a13 13 0 1 1 -12 -28z" fill="#c9d8ea" opacity="0"/>'+
        '<text id="r37SvgSolar" class="r37-value" x="68" y="135" text-anchor="middle">—</text>'+
        '<text class="r37-label" x="68" y="150" text-anchor="middle">Daytime solar</text>'+
      '</g>'+
      '<g class="r37-node" data-node="pv" tabindex="0" role="button" aria-label="PV array details">'+hit(190,95,88,102)+
        '<g transform="translate(199,55)">'+
          '<polygon points="0,55 54,47 66,90 12,98" fill="#0b4777" stroke="#4eb4ff" stroke-width="2"/>'+
          '<g stroke="#4eb4ff" stroke-width="1"><line x1="13" y1="56" x2="25" y2="95"/><line x1="28" y1="53" x2="40" y2="92"/><line x1="43" y1="51" x2="55" y2="90"/><line x1="5" y1="68" x2="59" y2="60"/><line x1="8" y1="80" x2="62" y2="72"/></g>'+
        '</g>'+
        '<text id="r37SvgPV" class="r37-value" x="232" y="175" text-anchor="middle">—</text>'+
        '<text class="r37-label" x="232" y="190" text-anchor="middle">PV array</text>'+
      '</g>'+
      '<g class="r37-node" data-node="load" tabindex="0" role="button" aria-label="Load and inverter hub details">'+hit(318,40,130,156)+
        '<g transform="translate(337,47)" stroke="#8ee9ff" stroke-width="3" fill="none" filter="url(#r37Glow)">'+
          '<path d="M0 58 L46 18 L92 58 V112 H0 Z"/><path d="M20 112 V76 H72 V112"/>'+
          '<rect x="34" y="63" width="24" height="22" fill="#f6c64d" stroke="#f6c64d"/>'+
        '</g>'+
        '<text id="r37SvgLoad" class="r37-value" x="383" y="175" text-anchor="middle">—</text>'+
        '<text class="r37-label" x="383" y="190" text-anchor="middle">Direct daytime load</text>'+
      '</g>'+
      '<g class="r37-node" data-node="battery" tabindex="0" role="button" aria-label="Battery bank details">'+hit(503,48,78,132)+
        '<g transform="translate(521,63)">'+
          '<rect x="0" y="0" width="43" height="72" rx="8" fill="#0c3853" stroke="#67e4ff" stroke-width="2"/>'+
          '<rect x="13" y="-7" width="17" height="8" rx="3" fill="#67e4ff"/>'+
          '<rect class="r37-batt-fill" x="7" y="9" width="29" height="54" rx="4" fill="#2ad88d"/>'+
          '<path d="M21 20 l-7 15 h7 l-4 12 12-17 h-7 l5-10z" fill="#f8fafc"/>'+
        '</g>'+
        '<text id="r37SvgBattery" class="r37-value" x="542" y="158" text-anchor="middle">—</text>'+
        '<text class="r37-label" x="542" y="173" text-anchor="middle">Battery bank</text>'+
      '</g>'+
      '<g class="r37-node" data-node="grid" tabindex="0" role="button" aria-label="Grid and system mode details">'+hit(622,42,100,150)+
        '<g transform="translate(647,50)" stroke="#d3e0ec" stroke-width="2" fill="none">'+
          '<line x1="24" y1="0" x2="4" y2="100"/><line x1="24" y1="0" x2="44" y2="100"/><line x1="9" y1="72" x2="39" y2="72"/><line x1="13" y1="50" x2="35" y2="50"/><line x1="17" y1="28" x2="31" y2="28"/><line x1="4" y1="100" x2="44" y2="100"/><line x1="17" y1="28" x2="9" y2="50"/><line x1="31" y1="28" x2="39" y2="50"/>'+
        '</g>'+
        '<g class="r37-grid-x" stroke="#ef4444" stroke-width="5" stroke-linecap="round"><line x1="652" y1="70" x2="690" y2="120"/><line x1="690" y1="70" x2="652" y2="120"/></g>'+
        '<text id="r37SvgGrid" class="r37-value" x="671" y="170" text-anchor="middle">—</text>'+
        '<text class="r37-label" x="671" y="185" text-anchor="middle">Grid / system mode</text>'+
      '</g>'+
    '</svg>';
  }

  function buildDashboard(){
    var root=calcRoot();
    if(!root || root.querySelector('.fdg-r37-dashboard')) return;

    var dash=document.createElement('section');
    dash.className='fdg-r37-dashboard';
    dash.setAttribute('aria-label','Live solar engineering overview');
    dash.innerHTML=
      '<div class="fdg-r37-panel inputs-panel">'+
        '<div class="fdg-r37-panel-head"><div><div class="fdg-r37-panel-title"><i>⚙</i>System Input</div><div class="fdg-r37-panel-sub">Current project parameters from the original engine</div></div><span class="fdg-r37-source">Live mirror</span></div>'+
        '<div class="fdg-r37-inputs">'+
          '<div class="fdg-r37-input-grid">'+
            '<div class="fdg-r37-input-item wide"><label>Load Profile</label><strong id="r37InputProfile">—</strong></div>'+
            '<div class="fdg-r37-input-item"><label>Energy Basis</label><strong id="r37InputEnergy">—</strong></div>'+
            '<div class="fdg-r37-input-item"><label>Daily Equivalent</label><strong id="r37InputDaily">—</strong></div>'+
            '<div class="fdg-r37-input-item"><label>Electrical</label><strong id="r37InputPhase">—</strong></div>'+
            '<div class="fdg-r37-input-item"><label>Architecture</label><strong id="r37InputArch">—</strong></div>'+
          '</div>'+
          '<button type="button" class="fdg-r37-open-inputs" data-r37-open-core>Open Detailed Inputs&nbsp; →</button>'+
        '</div>'+
      '</div>'+
      '<div class="fdg-r37-panel flow-panel">'+
        '<div class="fdg-r37-panel-head"><div><div class="fdg-r37-panel-title"><i>⌘</i>Energy Flow (<span data-r37-scen-title>Typical Day</span>)</div><div class="fdg-r37-panel-sub">Calculated system state + normalized load-profile visualization</div></div><span class="fdg-r37-source">Engine values</span></div>'+
        '<div class="fdg-r37-scen" role="group" aria-label="Day scenario">'+
          '<button type="button" data-r37-scen="typical" aria-pressed="true">☀ Typical day</button>'+
          '<button type="button" data-r37-scen="cloudy" aria-pressed="false" title="Second of two cloudy days (35 % of typical solar)">☁ Cloudy spell</button>'+
          '<button type="button" data-r37-scen="outage" aria-pressed="false">⚡ Brownout</button>'+
          '<span class="fdg-r37-scen-note" data-r37-scen-note></span>'+
        '</div>'+
        '<div class="fdg-r37-flow-wrap">'+flowSvg()+
          '<div class="fdg-r37-node-card" hidden role="dialog" aria-live="polite"></div>'+
        '</div>'+
        '<div class="fdg-r37-timeline">'+
          '<button type="button" class="fdg-r37-play" data-r37-play aria-pressed="false" aria-label="Play the typical day">▶</button>'+
          '<div class="fdg-r37-scrub">'+
            '<input type="range" class="fdg-r37-hour-range" min="0" max="23" step="1" value="12" aria-label="Hour of the typical day">'+
            '<div class="fdg-r37-scrub-ticks"><span>12AM</span><span>6AM</span><span>12PM</span><span>6PM</span><span>11PM</span></div>'+
          '</div>'+
          '<div class="fdg-r37-hour-readout"><strong data-r37-hour-label>12:00 PM</strong><span data-r37-hour-phase>—</span></div>'+
        '</div>'+
        '<div class="fdg-r37-hour-stats">'+
          '<div class="fdg-r37-hour-stat solar"><small>Solar this hour</small><strong data-r37-stat="solar">—</strong></div>'+
          '<div class="fdg-r37-hour-stat load"><small>Load this hour</small><strong data-r37-stat="load">—</strong></div>'+
          '<div class="fdg-r37-hour-stat battery"><small>Battery</small><strong data-r37-stat="battery">—</strong></div>'+
          '<div class="fdg-r37-hour-stat grid"><small>Grid</small><strong data-r37-stat="grid">—</strong></div>'+
        '</div>'+
        '<div class="fdg-r37-flow-legend" role="group" aria-label="Highlight one energy flow">'+
          '<button type="button" data-r37-iso="solar" aria-pressed="false"><i class="fdg-r37-dot" style="background:#f4c34f"></i>Solar</button>'+
          '<button type="button" data-r37-iso="direct" aria-pressed="false"><i class="fdg-r37-dot" style="background:#23d7df"></i>Direct daytime load</button>'+
          '<button type="button" data-r37-iso="battery" aria-pressed="false"><i class="fdg-r37-dot" style="background:#c76bf0"></i>Battery charging / discharge</button>'+
          '<button type="button" data-r37-iso="grid" aria-pressed="false"><i class="fdg-r37-dot" style="background:#7fa4c7"></i>Grid backup</button>'+
        '</div>'+
        '<div class="fdg-r37-allocation">'+
          '<div class="fdg-r37-allocation-head">'+
            '<div><strong>Solar Window Allocation</strong><small>Installed PV during 4.5 peak-sun-hours, after the current 20% design-loss allowance</small></div>'+
            '<div class="fdg-r37-coverage" id="r37SolarCoverage">—</div>'+
          '</div>'+
          '<div class="fdg-r37-allocation-bar" aria-label="Solar energy allocation">'+
            '<div class="fdg-r37-alloc-load" id="r37AllocLoad"></div>'+
            '<div class="fdg-r37-alloc-charge" id="r37AllocCharge"></div>'+
            '<div class="fdg-r37-alloc-shortfall" id="r37AllocShortfall"></div>'+
          '</div>'+
          '<div class="fdg-r37-allocation-stats">'+
            '<div class="fdg-r37-allocation-stat load"><small>Direct Daytime Load</small><strong id="r37AllocLoadText">—</strong></div>'+
            '<div class="fdg-r37-allocation-stat charge"><small>Battery Charging</small><strong id="r37AllocChargeText">—</strong></div>'+
            '<div class="fdg-r37-allocation-stat solar"><small>Design-Useful Solar</small><strong id="r37AllocSolarText">—</strong></div>'+
          '</div>'+
          '<div class="fdg-r37-allocation-note" id="r37AllocNote">No export/surplus path is modeled in this view. The bar only shows how the available solar window is assigned to direct daytime load and battery charging.</div>'+
        '</div>'+
        '<div class="fdg-r37-chart-box">'+
          '<div class="fdg-r37-chart-head"><strong>Typical Day Profile</strong><span>Engine daily totals spread hour by hour (4.5 h PSH bell curve, selected day/night split) — presentation only, not a second calculation engine</span></div>'+
          '<div class="fdg-r37-bars-wrap">'+
            '<div class="fdg-r37-bars" id="r37Bars"></div>'+
            '<div class="fdg-r37-hour-cursor" aria-hidden="true"></div>'+
            '<div class="fdg-r37-bar-tip" hidden></div>'+
          '</div>'+
          '<div class="fdg-r37-time-axis"><span>12AM</span><span>6AM</span><span>12PM</span><span>6PM</span><span>12AM</span></div>'+
        '</div>'+
      '</div>'+
      '<div class="fdg-r37-panel outputs-panel">'+
        '<div class="fdg-r37-panel-head"><div><div class="fdg-r37-panel-title"><i>▥</i>System Outputs</div><div class="fdg-r37-panel-sub">Key results from the authoritative calculator · select a row for details</div></div><button type="button" class="fdg-r37-copy" data-r37-copy>Copy summary</button></div>'+
        '<div class="fdg-r37-outputs">'+
          outputRow('pv','gold','☀','PV Array Size','r37OutPV')+
          outputRow('inv','','▣','Inverter Size','r37OutInv')+
          outputRow('bat','green','▤','Battery Bank','r37OutBat')+
          outputRow('daily','gold','⌁','Daily Equivalent','r37OutDaily')+
          outputRow('offset','green','↗','Monthly Solar Offset','r37OutSavings')+
          outputRow('cost','gold','₱','Estimated Investment','r37OutCost')+
        '</div>'+
      '</div>';

    var hero=root.querySelector('.fdg-r37-hero');
    if(hero) hero.insertAdjacentElement('afterend',dash);
    else root.insertBefore(dash,root.firstChild);

    dash.addEventListener('click',function(e){
      if(e.target.closest('[data-r37-open-core]')) focusCoreInputs();
    });
    bindFlowInteractions(dash.querySelector('.flow-panel'));
    bindOutputs(dash.querySelector('.outputs-panel'));
  }

  function outputRow(key,tone,icon,label,valueId){
    return '<div class="fdg-r37-output-item" data-r37-out="'+key+'">'+
      '<button type="button" class="fdg-r37-output-row '+tone+'" aria-expanded="false" aria-controls="r37OutDetail-'+key+'">'+
        '<i>'+icon+'</i><div><small>'+label+'</small></div><strong id="'+valueId+'">—</strong><b class="fdg-r37-chev" aria-hidden="true">›</b>'+
      '</button>'+
      '<div class="fdg-r37-output-detail" id="r37OutDetail-'+key+'" hidden></div>'+
    '</div>';
  }

  function buildBottomCards(){
    var root=calcRoot();
    if(!root || root.querySelector('.fdg-r37-bottom')) return;
    var bottom=document.createElement('section');
    bottom.className='fdg-r37-bottom';
    bottom.innerHTML=
      '<div class="fdg-r37-bottom-card fin-card">'+
        '<h4>◉ Financial Snapshot</h4>'+
        '<div class="fdg-r37-bottom-value" id="r37FinCost">—</div>'+
        '<div class="fdg-r37-bottom-sub">Current estimated system investment</div>'+
        '<div class="fdg-r37-period" role="group" aria-label="Savings period">'+
          '<button type="button" data-r37-period="1" aria-pressed="true">Month</button>'+
          '<button type="button" data-r37-period="12" aria-pressed="false">Year</button>'+
          '<button type="button" data-r37-period="120" aria-pressed="false">10 years</button>'+
        '</div>'+
        '<div class="fdg-r37-mini-row">'+
          '<div class="fdg-r37-mini"><small data-r37-fin-vlabel>Solar value / month</small><strong id="r37FinValue">—</strong></div>'+
          '<div class="fdg-r37-mini"><small data-r37-fin-klabel>Solar offset / month</small><strong id="r37FinSavings">—</strong></div>'+
        '</div>'+
        '<div class="fdg-r37-payback">'+
          '<div class="fdg-r37-payback-head"><small>Simple payback</small><strong id="r37FinPayback">—</strong></div>'+
          '<div class="fdg-r37-payback-track"><div class="fdg-r37-payback-fill" id="r37FinPaybackFill"></div></div>'+
          '<div class="fdg-r37-payback-scale"><span>0</span><span>5</span><span>10</span><span>15</span><span>20</span><span>25 yr</span></div>'+
        '</div>'+
        '<div class="fdg-r37-card-note" id="r37FinNote">—</div>'+
      '</div>'+
      '<div class="fdg-r37-bottom-card balance-card">'+
        '<h4>◒ Load Balance</h4>'+
        '<div class="fdg-r37-balance">'+
          '<div class="fdg-r37-donut" id="r37Donut"><span id="r37DonutText">—</span></div>'+
          '<div><div class="fdg-r37-bottom-value" id="r37BalanceDaily" style="font-size:15px;margin-top:0">—</div><div class="fdg-r37-bottom-sub">Selected day / night split · select one to see it in the day profile</div>'+
            '<div class="fdg-r37-mini-row">'+
              '<button type="button" class="fdg-r37-mini day" data-r37-jump="12"><small>Day</small><strong id="r37DayPct">—</strong></button>'+
              '<button type="button" class="fdg-r37-mini night" data-r37-jump="21"><small>Night</small><strong id="r37NightPct">—</strong></button>'+
            '</div>'+
          '</div>'+
        '</div>'+
        '<div class="fdg-r37-whatif">'+
          '<div class="fdg-r37-whatif-head"><small>What-if · daytime share</small><strong data-r37-wi-label>—</strong></div>'+
          '<input type="range" class="fdg-r37-wi-range" min="0" max="4" step="1" value="1" aria-label="What-if daytime load share">'+
          '<div class="fdg-r37-wi-ticks"></div>'+
          '<div class="fdg-r37-wi-results">'+
            '<div><small>Battery charge basis</small><strong data-r37-wi="batt">—</strong></div>'+
            '<div><small>Solar window need</small><strong data-r37-wi="solar">—</strong></div>'+
          '</div>'+
          '<div class="fdg-r37-wi-foot"><span data-r37-wi-note>Preview only — your design is unchanged.</span><button type="button" data-r37-wi-apply hidden>Apply to calculator</button></div>'+
        '</div>'+
      '</div>'+
      '<div class="fdg-r37-bottom-card ready-card">'+
        '<h4>✓ Project Readiness</h4>'+
        '<div class="fdg-r37-ready-top"><div class="fdg-r37-bottom-value" id="r37ReadyState" style="color:#53e19d">Checking…</div><span class="fdg-r37-ready-count" id="r37ReadyCount">—</span></div>'+
        '<div class="fdg-r37-ready-track"><div class="fdg-r37-ready-fill" id="r37ReadyFill"></div></div>'+
        '<div class="fdg-r37-bottom-sub">Select an item to jump to it</div>'+
        '<div class="fdg-r37-checks">'+
          readyCheck('r37CheckEngine','engine','Engineering outputs available')+
          readyCheck('r37CheckPV','pv','PV covers the modeled solar window')+
          readyCheck('r37CheckProfile','profile','Load profile selected')+
          readyCheck('r37CheckSync','sync','Quotation synchronized')+
        '</div>'+
      '</div>';

    var dash=root.querySelector('.fdg-r37-dashboard');
    if(dash) dash.insertAdjacentElement('afterend',bottom);
    else root.insertBefore(bottom,root.firstChild);
    bindBottom(bottom);
  }

  function readyCheck(id,key,label){
    return '<button type="button" class="fdg-r37-check" id="'+id+'" data-r37-check="'+key+'"'+(key==='pv'?' data-r37-keep-pin':'')+'>'+
      '<i>✓</i><span>'+label+'<em data-r37-hint></em></span><b aria-hidden="true">→</b>'+
    '</button>';
  }

  function addCoreLabel(){
    var root=calcRoot();
    var card=getCoreSizer();
    if(!root || !card || root.querySelector('.fdg-r37-core-label')) return;
    var label=document.createElement('div');
    label.className='fdg-r37-core-label';
    label.innerHTML='<strong>Detailed Engineering Controls</strong><span>Original calculation engine · formulas and workflows unchanged</span>';
    card.insertAdjacentElement('beforebegin',label);
  }

  function profileRatios(){
    var el=byId('flowProfile');
    var raw=el ? String(el.value||'0.25,0.75') : '0.25,0.75';
    var p=raw.split(',');
    var d=parseFloat(p[0]); var n=parseFloat(p[1]);
    if(!isFinite(d)) d=.25;
    if(!isFinite(n)) n=.75;
    return {day:d,night:n};
  }

  /* ── Interactive typical day ──────────────────────────────
     Spreads the engine's daily totals across 24 hours: day load over
     06:00–18:00, night load over the rest, design-useful solar on a
     sine curve. Battery charging is capped at the engine's charge basis;
     anything beyond it is shown as headroom, never as export. */
  var flow={panel:null,hour:12,playing:false,timer:null,iso:'',pinned:'',hover:'',alloc:null,model:[],scen:'typical'};

  function kwh(x){ return (x||0).toFixed(2)+' kWh'; }
  function hourLabel(h){ h=h%24; return (h%12||12)+':00 '+(h<12?'AM':'PM'); }
  function hourShort(h){ h=h%24; return (h%12||12)+(h<12?' AM':' PM'); }

  // Day scenarios (presentation only — sizing is unchanged). Cloudy = 35 % of typical solar.
  // Brownout = utility down: a hybrid keeps running from PV + battery (ATS isolates the grid);
  // a grid-tied inverter shuts down (anti-islanding).
  var SCEN={
    typical:{solar:1,grid:true,title:'Typical Day'},
    cloudy:{solar:0.35,grid:true,title:'Cloudy spell · 2nd day',days:2},
    outage:{solar:1,grid:false,title:'Brownout · grid down'}
  };
  function bankUsable(alloc){
    var bf=batteryFacts();
    if(bf.gross>0) return Math.max(bf.delivered||0, bf.gross*0.8);
    return alloc.usableBattery;
  }
  function hourlyModel(alloc){
    var shapes=[],sum=0,h;
    for(h=0;h<24;h++){
      var s=(h>=6 && h<18) ? Math.max(0,Math.sin(Math.PI*((h-6)+.5)/12)) : 0;
      shapes.push(s); sum+=s;
    }
    var arch=val('auto-sys-type','hybrid'), isOff=arch==='offgrid';
    var cap=alloc.isGTI ? 0 : bankUsable(alloc);
    // Battery state of charge. Charging keeps the original basis (solar surplus up to the daily
    // charge basis), now also limited by the bank's usable capacity; discharging stops when the
    // bank is empty — then a hybrid's grid backup takes over (ATS), an off-grid system leaves
    // load unserved. The typical day is run to its steady state; a cloudy day or brownout is
    // shown as the day after a typical day (it starts from the typical end-of-day charge).
    function day(sc,soc){
      var gridUp=sc.grid && !isOff, chargeLeft=alloc.isGTI ? 0 : alloc.chargeBasis, rows=[];
      for(var h=0;h<24;h++){
        var daylight=(h>=6 && h<18);
        var solar=sum>0 ? alloc.usefulSolar*shapes[h]/sum*sc.solar : 0;
        var load=(daylight ? alloc.dayLoad : alloc.nightLoad)/12;
        var r={h:h,sun:shapes[h]*sc.solar,solar:solar,load:load,direct:0,charge:0,headroom:0,fromBattery:0,fromGrid:0,unserved:0,soc:0,gridUp:gridUp,inverterOff:false};
        if(alloc.isGTI && !gridUp){
          r.inverterOff=true; r.headroom=solar; r.unserved=load;   // anti-islanding: GTI off while the grid is down
        } else {
          var direct=Math.min(load,solar), surplus=solar-direct, deficit=load-direct;
          var charge=alloc.isGTI ? 0 : Math.min(surplus,chargeLeft,Math.max(0,cap-soc));
          chargeLeft-=charge; soc+=charge;
          var fromBatt=alloc.isGTI ? 0 : Math.min(deficit,soc);
          soc-=fromBatt;
          var rem=deficit-fromBatt;
          r.direct=direct; r.charge=charge; r.headroom=surplus-charge; r.fromBattery=fromBatt;
          if(rem>0.0005){ if(gridUp) r.fromGrid=rem; else r.unserved=rem; }
        }
        r.soc=cap>0 ? soc/cap : 0;
        rows.push(r);
      }
      return {rows:rows, end:soc};
    }
    var soc0=cap, run=null;
    for(var pass=0;pass<20;pass++){
      run=day(SCEN.typical,soc0);
      if(Math.abs(run.end-soc0)<=Math.max(0.001,cap*0.0005)) break;
      soc0=run.end;
    }
    var key=SCEN[flow.scen] ? flow.scen : 'typical';
    if(key==='typical') return run.rows;
    var d=day(SCEN[key],run.end);
    for(var k=1;k<(SCEN[key].days||1);k++) d=day(SCEN[key],d.end);   // consecutive cloudy days
    return d.rows;
  }

  function renderBars(){
    var holder=byId('r37Bars');
    if(!holder) return;
    var max=0;
    flow.model.forEach(function(r){
      var t=Math.max(r.solar,r.load);
      if(t>max) max=t;
    });
    if(max<=0){ holder.innerHTML=''; return; }
    var scale=84/max;
    function seg(cls,flowKey,v){
      if(v<=0.0005) return '';
      return '<div class="fdg-r37-seg '+cls+'" data-flow="'+flowKey+'" style="height:'+Math.max(1,v*scale).toFixed(1)+'px"></div>';
    }
    holder.innerHTML=flow.model.map(function(r){
      return '<div class="fdg-r37-bar" data-h="'+r.h+'">'+
        seg('direct','direct',r.direct)+
        seg('solar','solar battery',r.charge)+
        seg('headroom','solar',r.headroom)+
        seg('night','battery',r.fromBattery)+
        seg('grid','grid',r.fromGrid)+
        seg('unserved','grid',r.unserved)+
      '</div>';
    }).join('');
  }

  function hourPhase(r){
    if(!r || (r.solar<=0 && r.load<=0)) return 'Waiting for engine values';
    var hybrid=val('auto-sys-type','hybrid')==='hybrid';
    if(r.inverterOff) return 'Grid down · grid-tied inverter off (anti-islanding)';
    if(r.unserved>0.0005) return r.gridUp ? 'Battery empty · load not served' : 'Grid down · battery empty — load not served';
    if(r.fromGrid>0.0005 && hybrid) return (r.solar>0.0005 ? 'Low sun · ' : '')+'Battery at reserve · grid backup via ATS';
    if(!r.gridUp && hybrid && r.fromBattery>0.0005) return 'Grid down · battery backup carrying loads';
    if(r.solar<=0.0005){
      if(r.fromBattery>0) return 'Night · battery supplying loads';
      if(r.fromGrid>0) return 'Night · grid supplying loads';
      return 'Night · no modeled load';
    }
    if(r.fromBattery>0.0005) return 'Low sun · battery tops up loads';
    if(r.fromGrid>0.0005) return 'Low sun · grid tops up loads';
    if(r.charge>0.0005) return 'Solar serving loads + charging battery';
    if(r.headroom>0.0005) return 'Solar serving loads · battery charge basis met';
    return 'Solar serving loads';
  }

  var PATH_ACTIVE={
    r37PSolar:function(r){ return r.solar>0.0005; },
    r37PDirect:function(r){ return r.solar>0.0005; },
    r37PCharge:function(r){ return r.charge>0.0005; },
    r37PDischarge:function(r){ return r.fromBattery>0.0005; },
    r37PGrid:function(r){ return r.fromGrid>0.0005; }
  };
  var NODE_LINKS={
    sun:{paths:['r37PSolar'],nodes:['sun','pv']},
    pv:{paths:['r37PSolar','r37PDirect'],nodes:['sun','pv','load']},
    load:{paths:['r37PDirect','r37PCharge','r37PDischarge','r37PGrid'],nodes:['pv','load','battery','grid']},
    battery:{paths:['r37PCharge','r37PDischarge'],nodes:['load','battery']},
    grid:{paths:['r37PGrid'],nodes:['load','grid']}
  };

  function applyHour(h){
    var panel=flow.panel;
    if(!panel) return;
    flow.hour=Math.max(0,Math.min(23,h|0));
    var r=flow.model[flow.hour];
    var svg=panel.querySelector('.fdg-r37-flow-svg');
    if(!r || !svg) return;

    Object.keys(PATH_ACTIVE).forEach(function(id){
      var on=PATH_ACTIVE[id](r);
      var path=svg.querySelector('#'+id);
      var dots=svg.querySelector('.r37-particles[data-for="'+id+'"]');
      if(path) path.classList.toggle('is-idle',!on);
      if(dots) dots.classList.toggle('is-idle',!on);
    });
    var sunIcon=svg.querySelector('.r37-sun-icon');
    var moon=svg.querySelector('.r37-moon-icon');
    if(sunIcon) sunIcon.style.opacity=r.sun>0 ? (0.3+0.7*r.sun).toFixed(2) : '0.12';
    if(moon) moon.style.opacity=r.sun>0 ? '0' : '0.9';
    var battFill=svg.querySelector('.r37-batt-fill');
    if(battFill) battFill.setAttribute('fill',r.charge>0.0005 ? '#2ad88d' : (r.fromBattery>0.0005 ? '#c76bf0' : '#2a8f6a'));

    var range=panel.querySelector('.fdg-r37-hour-range');
    if(range && Number(range.value)!==flow.hour) range.value=flow.hour;
    var label=panel.querySelector('[data-r37-hour-label]');
    if(label) label.textContent=hourLabel(flow.hour)+' – '+hourLabel(flow.hour+1);
    var phase=panel.querySelector('[data-r37-hour-phase]');
    if(phase) phase.textContent=hourPhase(r);

    function stat(key,value){
      var el=panel.querySelector('[data-r37-stat="'+key+'"]');
      if(el) el.textContent=value;
    }
    var empty=!(flow.alloc && flow.alloc.daily>0);
    stat('solar',empty?'—':kwh(r.solar));
    stat('load',empty?'—':kwh(r.load));
    var archNow=val('auto-sys-type','hybrid'), socTxt=flow.alloc && !flow.alloc.isGTI ? ' · SOC '+Math.round((r.soc||0)*100)+'%' : '';
    stat('battery',empty?'—':(flow.alloc.isGTI?'Not used':(r.charge>0.0005?'+'+kwh(r.charge)+' charging':(r.fromBattery>0.0005?'−'+kwh(r.fromBattery)+' supplying':(r.soc<0.01?'Empty':'Idle')))+socTxt));
    stat('grid',empty?'—':(archNow==='offgrid'?(r.unserved>0.0005?kwh(r.unserved)+' unserved':'Not connected'):(!r.gridUp?'Outage · offline':(r.fromGrid>0.0005?kwh(r.fromGrid)+(archNow==='hybrid'?' backup':' drawn'):(archNow==='hybrid'?'Standby backup':'Standby')))));
    svg.classList.toggle('is-grid-down',!r.gridUp && archNow!=='offgrid');
    svg.classList.toggle('is-grid-backup',r.fromGrid>0.0005);
    svg.classList.toggle('is-unserved',r.unserved>0.0005);
    svg.classList.toggle('is-hybrid-standby',archNow==='hybrid' && r.gridUp && !(r.fromGrid>0.0005));

    var bars=panel.querySelectorAll('.fdg-r37-bar');
    Array.prototype.forEach.call(bars,function(b){
      b.classList.toggle('is-active',Number(b.getAttribute('data-h'))===flow.hour);
    });
    // 24 flex bars with 23 × 2px gaps; layout-free so it stays right while the view is hidden.
    var cursor=panel.querySelector('.fdg-r37-hour-cursor');
    if(cursor){
      cursor.style.left='calc((100% - 46px) * '+((flow.hour+0.5)/24).toFixed(5)+' + '+(2*flow.hour)+'px)';
      cursor.style.display=bars.length ? 'block' : 'none';
    }
    if(flow.pinned) showNodeCard(flow.pinned);
  }

  function setPlaying(on){
    var panel=flow.panel;
    flow.playing=on;
    if(flow.timer){ window.clearInterval(flow.timer); flow.timer=null; }
    var btn=panel && panel.querySelector('[data-r37-play]');
    if(btn){
      btn.textContent=on?'❚❚':'▶';
      btn.setAttribute('aria-pressed',on?'true':'false');
      btn.setAttribute('aria-label',on?'Pause the typical day':'Play the typical day');
    }
    if(on){
      flow.timer=window.setInterval(function(){
        var view=calcRoot();
        if(view && !view.classList.contains('active')){ setPlaying(false); return; }
        if(document.hidden) return;
        applyHour((flow.hour+1)%24);
      },700);
    }
  }

  function highlightNode(node){
    var svg=flow.panel && flow.panel.querySelector('.fdg-r37-flow-svg');
    if(!svg) return;
    var links=node ? NODE_LINKS[node] : null;
    svg.classList.toggle('has-focus',!!links);
    Array.prototype.forEach.call(svg.querySelectorAll('.r37-node'),function(n){
      var key=n.getAttribute('data-node');
      n.classList.toggle('is-related',!!links && links.nodes.indexOf(key)>=0);
      n.classList.toggle('is-selected',key===flow.pinned);
    });
    Array.prototype.forEach.call(svg.querySelectorAll('.r37-path'),function(p){
      p.classList.toggle('is-related',!!links && links.paths.indexOf(p.id)>=0);
    });
    Array.prototype.forEach.call(svg.querySelectorAll('.r37-particles'),function(g){
      g.classList.toggle('is-related',!!links && links.paths.indexOf(g.getAttribute('data-for'))>=0);
    });
  }

  function nodeDetails(node){
    var a=flow.alloc || solarAllocation();
    var r=flow.model[flow.hour] || {};
    var ratios=profileRatios();
    var at=hourShort(flow.hour);
    var arch=val('auto-sys-type','hybrid');
    var rows;
    if(node==='sun') rows={title:'Solar resource',lines:[
      ['Design-useful solar',kwh(a.usefulSolar)+'/day'],
      ['Peak sun hours',a.sunHours.toFixed(1)+' h'],
      ['Design-loss allowance',Math.round((a.allowance-1)*100)+'%'],
      ['At '+at,kwh(r.solar)]]};
    else if(node==='pv') rows={title:'PV array',lines:[
      ['Installed',txt('out-pkwp')],
      ['Panels',txt('out-panels')],
      ['Required solar window',kwh(a.required)+'/day'],
      ['Output at '+at,kwh(r.solar)]]};
    else if(node==='load') rows={title:'Loads & inverter hub',lines:[
      ['Daily equivalent',kwh(a.daily)],
      ['Daytime load ('+Math.round(ratios.day*100)+'%)',kwh(a.dayLoad)],
      ['Night load ('+Math.round(ratios.night*100)+'%)',kwh(a.nightLoad)],
      ['Inverter',txt('out-inverter')],
      ['Load at '+at,kwh(r.load)]]};
    else if(node==='battery') rows={title:'Battery bank',lines:a.isGTI ? [
      ['Configuration','Grid-tied · no battery'],
      ['Night load source','Grid']] : [
      ['Bank',txt('out-battery')],
      ['Night + surge reserve',kwh(a.usableBattery)],
      ['Daily charge basis (80% DoD)',kwh(a.chargeBasis)],
      ['At '+at,r.charge>0.0005?'+'+kwh(r.charge)+' charging':(r.fromBattery>0.0005?'−'+kwh(r.fromBattery)+' supplying':'Idle')]]};
    else rows={title:'Grid / system mode',lines:[
      ['Architecture',architectureLabel()],
      ['Electrical',phaseLabel()],
      ['Grid role',arch==='offgrid'?'Not connected':(arch==='gridtie'?'Supplies night load':'Standby backup via ATS (battery at reserve / cloudy days)')],
      ['Scenario',(SCEN[flow.scen]||SCEN.typical).title],
      ['Drawn at '+at,kwh(r.fromGrid)]]};
    return rows;
  }

  function showNodeCard(node){
    var panel=flow.panel;
    var card=panel && panel.querySelector('.fdg-r37-node-card');
    var wrap=panel && panel.querySelector('.fdg-r37-flow-wrap');
    var svg=panel && panel.querySelector('.fdg-r37-flow-svg');
    if(!card || !wrap || !svg) return;
    if(!node){ card.hidden=true; return; }
    var d=nodeDetails(node);
    card.innerHTML='<div class="fdg-r37-node-card-head"><strong>'+d.title+'</strong><button type="button" data-r37-card-close aria-label="Close details">×</button></div>'+
      d.lines.map(function(l){ return '<div class="fdg-r37-node-card-row"><span>'+l[0]+'</span><b>'+l[1]+'</b></div>'; }).join('');
    card.hidden=false;
    var hitRect=svg.querySelector('.r37-node[data-node="'+node+'"] .r37-hit');
    var wrapBox=wrap.getBoundingClientRect();
    var box=hitRect ? hitRect.getBoundingClientRect() : wrapBox;
    var center=box.left+box.width/2-wrapBox.left;
    var left=center<wrap.clientWidth/2 ?
      box.right-wrapBox.left+8 :
      box.left-wrapBox.left-card.offsetWidth-8;
    left=Math.max(6,Math.min(wrap.clientWidth-card.offsetWidth-6,left));
    card.style.left=left+'px';
  }

  function selectNode(node){
    flow.pinned=(flow.pinned===node) ? '' : node;
    highlightNode(flow.pinned);
    showNodeCard(flow.pinned);
  }

  function setIso(key){
    var panel=flow.panel;
    flow.iso=(flow.iso===key) ? '' : key;
    if(flow.iso) panel.setAttribute('data-r37-iso',flow.iso);
    else panel.removeAttribute('data-r37-iso');
    Array.prototype.forEach.call(panel.querySelectorAll('button[data-r37-iso]'),function(b){
      b.setAttribute('aria-pressed',b.getAttribute('data-r37-iso')===flow.iso?'true':'false');
    });
  }

  function showBarTip(bar){
    var panel=flow.panel;
    var tip=panel.querySelector('.fdg-r37-bar-tip');
    var wrap=panel.querySelector('.fdg-r37-bars-wrap');
    if(!tip || !wrap) return;
    if(!bar){ tip.hidden=true; return; }
    var r=flow.model[Number(bar.getAttribute('data-h'))];
    if(!r) return;
    var lines=[['Solar output',r.solar,'solar'],['Load',r.load,'load']];
    if(r.direct>0.0005) lines.push(['→ Direct to loads',r.direct,'direct']);
    if(r.charge>0.0005) lines.push(['→ Battery charging',r.charge,'charge']);
    if(r.headroom>0.0005) lines.push(['Solar headroom (unassigned)',r.headroom,'headroom']);
    if(r.fromBattery>0.0005) lines.push(['Battery supplies',r.fromBattery,'battery']);
    if(r.fromGrid>0.0005) lines.push(['Grid supplies',r.fromGrid,'grid']);
    if(r.unserved>0.0005) lines.push(['Not served',r.unserved,'unserved']);
    if(flow.alloc && !flow.alloc.isGTI) lines.push(['Battery state of charge',null,'soc',Math.round((r.soc||0)*100)+'%']);
    tip.innerHTML='<strong>'+hourLabel(r.h)+' – '+hourLabel(r.h+1)+'</strong>'+
      lines.map(function(l){ return '<div class="fdg-r37-tip-row '+l[2]+'"><span>'+l[0]+'</span><b>'+(l[3]!=null?l[3]:kwh(l[1]))+'</b></div>'; }).join('');
    tip.hidden=false;
    var center=bar.offsetLeft+bar.offsetWidth/2;
    var left=Math.max(0,Math.min(wrap.clientWidth-tip.offsetWidth,center-tip.offsetWidth/2));
    tip.style.left=left+'px';
  }

  function setScenario(key){
    if(!SCEN[key]) return;
    flow.scen=key;
    var panel=flow.panel; if(!panel) return;
    Array.prototype.forEach.call(panel.querySelectorAll('button[data-r37-scen]'),function(b){
      b.setAttribute('aria-pressed',b.getAttribute('data-r37-scen')===key?'true':'false');
    });
    var t=panel.querySelector('[data-r37-scen-title]'); if(t) t.textContent=SCEN[key].title;
    updateUI();
    // jump to the most telling hour of the scenario
    var pick=-1;
    flow.model.forEach(function(r,i){ if(pick<0 && (r.fromGrid>0.0005 || r.unserved>0.0005)) pick=i; });
    if(pick<0 && key==='outage') pick=20;
    if(pick>=0) applyHour(pick);
  }
  function scenarioNote(){
    var a=flow.alloc; if(!a) return '';
    var arch=val('auto-sys-type','hybrid'), g=0,u=0;
    flow.model.forEach(function(r){ g+=r.fromGrid; u+=r.unserved; });
    if(arch==='gridtie') return flow.scen==='outage' ? 'Grid-tied inverter switches off during a brownout (anti-islanding) — no backup.' : (g>0.0005 ? 'Grid supplies '+kwh(g)+' today.' : '');
    if(arch==='offgrid') return u>0.0005 ? kwh(u)+' of load not served today — no grid connection.' : 'Battery and PV carry all loads today.';
    if(flow.scen==='outage') return u>0.0005 ? 'Grid down: '+kwh(u)+' not served after the battery empties.' : 'Grid down: PV + battery carry all loads — the ATS keeps the house running.';
    return g>0.0005 ? 'Grid backup supplies '+kwh(g)+' today when the battery reaches reserve.' : 'Grid stays on standby backup all day — PV + battery cover the loads.';
  }

  function bindFlowInteractions(panel){
    if(!panel || flow.panel) return;
    flow.panel=panel;
    var svg=panel.querySelector('.fdg-r37-flow-svg');

    svg.addEventListener('mouseover',function(e){
      var n=e.target.closest('.r37-node');
      if(n) highlightNode(n.getAttribute('data-node'));
    });
    svg.addEventListener('mouseleave',function(){ highlightNode(flow.pinned); });
    svg.addEventListener('click',function(e){
      var n=e.target.closest('.r37-node');
      if(n) selectNode(n.getAttribute('data-node'));
    });
    svg.addEventListener('keydown',function(e){
      var n=e.target.closest('.r37-node');
      if(n && (e.key==='Enter' || e.key===' ')){ e.preventDefault(); selectNode(n.getAttribute('data-node')); }
    });
    svg.addEventListener('focusin',function(e){
      var n=e.target.closest('.r37-node');
      if(n) highlightNode(n.getAttribute('data-node'));
    });
    svg.addEventListener('focusout',function(){ highlightNode(flow.pinned); });

    panel.addEventListener('click',function(e){
      if(e.target.closest('[data-r37-card-close]')){ selectNode(flow.pinned); return; }
      if(e.target.closest('[data-r37-play]')){ setPlaying(!flow.playing); return; }
      var scb=e.target.closest('button[data-r37-scen]');
      if(scb){ setScenario(scb.getAttribute('data-r37-scen')); return; }
      var iso=e.target.closest('button[data-r37-iso]');
      if(iso){ setIso(iso.getAttribute('data-r37-iso')); return; }
      var bar=e.target.closest('.fdg-r37-bar');
      if(bar){ setPlaying(false); applyHour(Number(bar.getAttribute('data-h'))); }
    });
    document.addEventListener('click',function(e){
      if(flow.pinned && !e.target.closest('.flow-panel .r37-node, .fdg-r37-node-card, [data-r37-keep-pin]')) selectNode(flow.pinned);
    });
    document.addEventListener('keydown',function(e){
      if(e.key==='Escape' && flow.pinned) selectNode(flow.pinned);
    });

    var range=panel.querySelector('.fdg-r37-hour-range');
    range.addEventListener('input',function(){
      setPlaying(false);
      applyHour(Number(range.value));
    });

    var bars=panel.querySelector('#r37Bars');
    bars.addEventListener('mousemove',function(e){ showBarTip(e.target.closest('.fdg-r37-bar')); });
    bars.addEventListener('mouseleave',function(){ showBarTip(null); });

    window.addEventListener('resize',function(){ applyHour(flow.hour); });
  }

  function phaseLabel(){
    var raw=val('auto-phase','');
    if(!raw) return '—';
    var p=raw.split('|');
    var phase=p[0]==='1'?'1-Phase':(p[0]==='3'?'3-Phase':p[0]);
    return phase+(p[1]?' · '+p[1]+'V':'');
  }
  function architectureLabel(){
    var raw=val('auto-sys-type','');
    if(raw==='hybrid') return 'Hybrid / On-Off Grid';
    if(raw==='offgrid') return 'Off-Grid';
    if(raw==='gridtie') return 'Grid-Tied';
    return raw || txt('out-arch','—');
  }
  function inputEnergyLabel(){
    var basis=val('auto-basis','bill');
    if(basis==='bill'){
      var bill=val('flowBill','');
      var rate=val('flowRate','');
      return (bill?'₱'+Number(bill).toLocaleString():'Bill')+(rate?' @ ₱'+rate+'/kWh':'');
    }
    if(basis==='kwh') return (val('flowConsumption','—'))+' kWh/mo';
    if(basis==='amps') return (val('flowAmps','—'))+' A · '+(val('flowAmpsHours','—'))+' h';
    return basis;
  }

  function solarAllocation(ratiosOverride){
    // Mirrors the current autosizer sizing basis without changing it:
    // target PV kW = (day load + gross battery energy basis) / 4.5 h × 1.20
    // Therefore design-useful solar energy = installed kWp × 4.5 h / 1.20.
    var SUN_HOURS=4.5;
    var DESIGN_ALLOWANCE=1.20;
    var DOD=0.80;

    var daily=numberFromText(txt('mathDailyKwh','0'));
    var ratios=ratiosOverride || profileRatios();
    var dayLoad=Math.max(0,daily*ratios.day);
    var nightLoad=Math.max(0,daily*ratios.night);
    var arch=val('auto-sys-type','hybrid');
    var isGTI=arch==='gridtie';

    var surgeRaw=val('flowSurge','');
    var surge=surgeRaw==='' ? daily*0.20 : parseFloat(surgeRaw);
    if(!isFinite(surge) || surge<0) surge=0;

    var usableBattery=isGTI ? 0 : (nightLoad+surge);
    var chargeBasis=isGTI ? 0 : (usableBattery/DOD);
    var required=dayLoad+chargeBasis;

    var installedPV=numberFromText(txt('out-pkwp','0'));
    var usefulSolar=installedPV>0 ? (installedPV*SUN_HOURS/DESIGN_ALLOWANCE) : 0;
    var rawCoverage=required>0 ? (usefulSolar/required) : 0;
    var coverage=Math.max(0,Math.min(1,rawCoverage));

    var loadShare=required>0 ? dayLoad/required : 0;
    var chargeShare=required>0 ? chargeBasis/required : 0;

    return {
      sunHours:SUN_HOURS,
      allowance:DESIGN_ALLOWANCE,
      daily:daily,
      dayLoad:dayLoad,
      nightLoad:nightLoad,
      surge:surge,
      usableBattery:usableBattery,
      chargeBasis:chargeBasis,
      required:required,
      installedPV:installedPV,
      usefulSolar:usefulSolar,
      rawCoverage:rawCoverage,
      coverage:coverage,
      loadShare:loadShare,
      chargeShare:chargeShare,
      isGTI:isGTI
    };
  }

  /* ── Outputs + bottom cards ──────────────────────────────── */
  var ui={period:1,openOut:'',wiIndex:-1,wiTouched:false};
  var OUT_NODE={pv:'pv',inv:'load',bat:'battery',daily:'load',offset:'sun',cost:''};

  function architectureShort(){
    var raw=val('auto-sys-type','');
    if(raw==='hybrid') return 'Hybrid';
    if(raw==='offgrid') return 'Off-grid';
    if(raw==='gridtie') return 'Grid-tied';
    return raw || '—';
  }
  function peso(n){ return '₱'+Math.round(n).toLocaleString('en-PH'); }
  function pct(x){ return (x*100).toFixed(0)+'%'; }
  function tariffRate(){
    var basis=val('auto-basis','bill');
    var r=basis==='bill' ? parseFloat(val('flowRate','')) : (basis==='amps' ? parseFloat(val('flowAmpsRate','')) : NaN);
    return isFinite(r) && r>0 ? r : 0;
  }
  function batteryFacts(){
    var s=txt('out-batah','');
    var g=s.match(/([\d.,]+)\s*kWh\s*gross/i);
    var d=s.match(/delivers\s*([\d.,]+)\s*kWh\s*@\s*([\d.]+)%\s*DOD(?:\s*\(([^)]+)\))?/i);
    return {
      gross:g ? parseFloat(g[1].replace(/,/g,'')) : 0,
      delivered:d ? parseFloat(d[1].replace(/,/g,'')) : 0,
      dod:d ? parseFloat(d[2]) : 0,
      rating:d && d[3] ? d[3] : ''
    };
  }
  function figures(){
    return {
      alloc:flow.alloc || solarAllocation(),
      offset:numberFromText(txt('flowValSavings','0')),
      rate:tariffRate(),
      cost:numberFromText(txt('out-investment','0')),
      invKw:numberFromText(txt('out-inverter','0'))
    };
  }

  function outputDetail(key){
    var f=figures(), a=f.alloc, rows;
    if(key==='pv') rows=[
      ['Panels',txt('out-panels')],
      ['Installed',txt('out-pkwp')],
      ['Design-useful solar',kwh(a.usefulSolar)+'/day'],
      ['Solar window need',kwh(a.required)+'/day'],
      ['Coverage',a.required>0 ? pct(a.rawCoverage) : '—']];
    else if(key==='inv') rows=[
      ['Inverter',txt('out-inverter')],
      ['Topology',txt('out-arch')],
      ['Electrical',phaseLabel()],
      ['PV-to-inverter ratio',f.invKw>0 && a.installedPV>0 ? (a.installedPV/f.invKw).toFixed(2)+' ('+a.installedPV.toFixed(2)+' kWp ÷ '+f.invKw+' kW)' : '—']];
    else if(key==='bat'){
      if(a.isGTI) rows=[['Configuration','Grid-tied · no battery'],['Night load source','Grid']];
      else {
        var b=batteryFacts();
        var avgNight=a.nightLoad/12;
        rows=[
          ['Bank',txt('out-battery')],
          ['Gross capacity',b.gross ? kwh(b.gross) : '—'],
          ['Delivers',b.delivered ? kwh(b.delivered)+' @ '+b.dod+'% DoD' : '—'],
          ['DoD rating',b.rating || '—'],
          ['Night + surge need',kwh(a.usableBattery)],
          ['Runtime at avg. night load',b.delivered && avgNight>0 ? '≈ '+(b.delivered/avgNight).toFixed(1)+' h' : '—']];
      }
    }
    else if(key==='daily'){
      var r=profileRatios();
      rows=[
        ['Daily equivalent',txt('mathDailyKwh')],
        ['Monthly (daily × 30)',kwh(a.daily*30)],
        ['Daytime · '+Math.round(r.day*100)+'%',kwh(a.dayLoad)],
        ['Night · '+Math.round(r.night*100)+'%',kwh(a.nightLoad)],
        ['Surge reserve',kwh(a.surge)]];
    }
    else if(key==='offset') rows=[
      ['Monthly offset',txt('flowValSavings')],
      ['Annual offset',(f.offset*12).toLocaleString('en-PH',{maximumFractionDigits:0})+' kWh'],
      ['Share of consumption',a.daily>0 ? pct(f.offset/(a.daily*30)) : '—'],
      ['Value at tariff',f.rate ? peso(f.offset*f.rate)+'/mo @ ₱'+f.rate+'/kWh' : 'No ₱/kWh rate entered']];
    else rows=[
      ['Estimated investment',txt('out-investment')],
      ['Cost per kWp',a.installedPV>0 && f.cost ? peso(f.cost/a.installedPV)+'/kWp' : '—'],
      ['Est. monthly value',f.rate && f.offset ? peso(f.offset*f.rate) : '—'],
      ['Simple payback',f.rate && f.offset && f.cost ? (f.cost/(f.offset*f.rate*12)).toFixed(1)+' yrs (flat tariff)' : '—']];
    return rows;
  }

  function renderOutputDetail(key){
    var box=byId('r37OutDetail-'+key);
    if(!box) return;
    var node=OUT_NODE[key];
    box.innerHTML='<dl>'+outputDetail(key).map(function(r){ return '<div><dt>'+r[0]+'</dt><dd>'+r[1]+'</dd></div>'; }).join('')+'</dl>'+
      '<div class="fdg-r37-output-actions">'+
        (node ? '<button type="button" data-r37-show="'+node+'" data-r37-keep-pin>Show in diagram →</button>' : '')+
        (key==='cost' ? '<button type="button" data-r37-goto="quote">Open quotation →</button>' : '')+
      '</div>';
  }

  function toggleOutput(key){
    ui.openOut=(ui.openOut===key) ? '' : key;
    Array.prototype.forEach.call(document.querySelectorAll('#view-calc .fdg-r37-output-item'),function(item){
      var k=item.getAttribute('data-r37-out');
      var open=k===ui.openOut;
      item.classList.toggle('is-open',open);
      item.querySelector('.fdg-r37-output-row').setAttribute('aria-expanded',open?'true':'false');
      var box=item.querySelector('.fdg-r37-output-detail');
      if(open) renderOutputDetail(k);
      box.hidden=!open;
    });
  }

  function showInDiagram(node){
    if(!flow.panel || !node) return;
    flow.pinned='';
    selectNode(node);
    flow.panel.scrollIntoView({behavior:'smooth',block:'center'});
  }

  function summaryText(){
    var f=figures();
    return [
      'FDG Solar Visayas — System Outputs',
      'PV array: '+txt('out-pkwp')+' ('+txt('out-panels')+')',
      'Inverter: '+txt('out-inverter')+' · '+txt('out-arch'),
      'Battery: '+txt('out-battery'),
      'Load profile: '+(byId('r37InputProfile') ? byId('r37InputProfile').textContent : '—'),
      'Daily equivalent: '+txt('mathDailyKwh'),
      'Monthly solar offset: '+txt('flowValSavings')+(f.rate ? ' (≈ '+peso(f.offset*f.rate)+'/mo @ ₱'+f.rate+'/kWh)' : ''),
      'Estimated investment: '+txt('out-investment')
    ].join('\n');
  }

  function copySummary(btn){
    var text=summaryText();
    function done(ok){
      btn.textContent=ok ? 'Copied ✓' : 'Copy failed';
      window.setTimeout(function(){ btn.textContent='Copy summary'; },1600);
    }
    if(navigator.clipboard && window.isSecureContext){
      navigator.clipboard.writeText(text).then(function(){ done(true); },function(){ done(false); });
      return;
    }
    var ta=document.createElement('textarea');
    ta.value=text;
    ta.setAttribute('readonly','');
    ta.style.cssText='position:fixed;left:-9999px;top:0';
    document.body.appendChild(ta);
    ta.select();
    var ok=false;
    try{ ok=document.execCommand('copy'); }catch(e){}
    document.body.removeChild(ta);
    done(ok);
  }

  function bindOutputs(panel){
    if(!panel) return;
    panel.addEventListener('click',function(e){
      var copy=e.target.closest('[data-r37-copy]');
      if(copy){ copySummary(copy); return; }
      var show=e.target.closest('[data-r37-show]');
      if(show){ showInDiagram(show.getAttribute('data-r37-show')); return; }
      if(e.target.closest('[data-r37-goto="quote"]')){ openView('view-quote'); return; }
      var row=e.target.closest('.fdg-r37-output-row');
      if(row) toggleOutput(row.parentNode.getAttribute('data-r37-out'));
    });
    panel.addEventListener('mouseover',function(e){
      var item=e.target.closest('.fdg-r37-output-item');
      if(item) highlightNode(OUT_NODE[item.getAttribute('data-r37-out')] || flow.pinned);
    });
    panel.addEventListener('mouseleave',function(){ highlightNode(flow.pinned); });
  }

  function updateOutputs(){
    var pv=txt('out-pkwp',''), panels=txt('out-panels','');
    var b=batteryFacts();
    var bat=txt('out-battery','');
    setText('r37OutPV',pv || panels || '—');
    setText('r37OutInv',txt('out-inverter'));
    setText('r37OutBat',bat ? bat+(b.gross ? ' · '+b.gross.toFixed(2)+' kWh' : '') : '—');
    setText('r37OutDaily',txt('mathDailyKwh'));
    setText('r37OutSavings',txt('flowValSavings'));
    setText('r37OutCost',txt('out-investment'));
    if(ui.openOut) renderOutputDetail(ui.openOut);
  }

  function updateFinance(){
    var f=figures();
    var m=ui.period;
    var unit=m===1 ? 'month' : (m===12 ? 'year' : '10 years');
    setText('r37FinCost',txt('out-investment'));
    var vlabel=document.querySelector('#view-calc [data-r37-fin-vlabel]');
    var klabel=document.querySelector('#view-calc [data-r37-fin-klabel]');
    if(vlabel) vlabel.textContent='Solar value / '+unit;
    if(klabel) klabel.textContent='Solar offset / '+unit;
    setText('r37FinValue',f.rate && f.offset ? peso(f.offset*f.rate*m) : '—');
    setText('r37FinSavings',f.offset ? (m===1 ? txt('flowValSavings') : (f.offset*m).toLocaleString('en-PH',{maximumFractionDigits:0})+' kWh') : '—');
    var payback=f.rate && f.offset && f.cost ? f.cost/(f.offset*f.rate*12) : 0;
    setText('r37FinPayback',payback ? payback.toFixed(1)+' years' : '—');
    var fill=byId('r37FinPaybackFill');
    if(fill){
      fill.style.width=(payback ? Math.min(100,payback/25*100) : 0).toFixed(1)+'%';
      fill.classList.toggle('long',payback>10);
    }
    setText('r37FinNote',f.rate ?
      'Offset × ₱'+f.rate+'/kWh at a flat tariff, no panel degradation or rate escalation — an estimate, not a guarantee.' :
      'Enter a ₱/kWh rate in the calculator inputs to see peso values and payback.');
    Array.prototype.forEach.call(document.querySelectorAll('#view-calc [data-r37-period]'),function(btn){
      btn.setAttribute('aria-pressed',Number(btn.getAttribute('data-r37-period'))===m ? 'true' : 'false');
    });
  }

  function profileOptions(){
    var sel=byId('flowProfile');
    if(!sel) return [];
    return Array.prototype.map.call(sel.options,function(o){
      var p=String(o.value).split(',');
      return {value:o.value,text:o.text,day:parseFloat(p[0]),night:parseFloat(p[1])};
    }).filter(function(o){ return isFinite(o.day) && isFinite(o.night); });
  }

  function changeHtml(a,b,same){
    if(same) return kwh(a);
    var d=a>0 ? (b-a)/a : 0;
    var cls=d<0 ? 'down' : (d>0 ? 'up' : '');
    return kwh(b)+' <span class="fdg-r37-delta '+cls+'">'+(d>0?'+':(d<0?'−':''))+Math.abs(d*100).toFixed(0)+'%</span>';
  }

  function updateBalance(){
    var a=flow.alloc || solarAllocation();
    var ratios=profileRatios();
    var dayPct=Math.round(ratios.day*100);
    var nightPct=Math.round(ratios.night*100);
    var profile=byId('flowProfile');
    setText('r37DayPct',dayPct+'% · '+kwh(a.dayLoad));
    setText('r37NightPct',nightPct+'% · '+kwh(a.nightLoad));
    setText('r37DonutText',dayPct+' / '+nightPct);
    setText('r37BalanceDaily',profile && profile.selectedIndex>=0 ? profile.options[profile.selectedIndex].text : '—');
    var donut=byId('r37Donut');
    if(donut) donut.style.setProperty('--r37-day-deg',(ratios.day*360)+'deg');

    var opts=profileOptions();
    var range=document.querySelector('#view-calc .fdg-r37-wi-range');
    if(!range || !opts.length) return;
    var current=-1;
    opts.forEach(function(o,i){ if(o.value===val('flowProfile','')) current=i; });
    if(!ui.wiTouched || ui.wiIndex<0 || ui.wiIndex>=opts.length) ui.wiIndex=Math.max(0,current);
    range.max=String(opts.length-1);
    if(Number(range.value)!==ui.wiIndex) range.value=ui.wiIndex;
    var ticks=document.querySelector('#view-calc .fdg-r37-wi-ticks');
    if(ticks && !ticks.childNodes.length){
      ticks.innerHTML=opts.map(function(o){ return '<span>'+Math.round(o.day*100)+'%</span>'; }).join('');
    }
    var o=opts[ui.wiIndex];
    var alt=solarAllocation({day:o.day,night:o.night});
    var same=ui.wiIndex===current;
    var label=document.querySelector('#view-calc [data-r37-wi-label]');
    if(label) label.textContent=Math.round(o.day*100)+'% day / '+Math.round(o.night*100)+'% night';
    var batt=document.querySelector('#view-calc [data-r37-wi="batt"]');
    var solar=document.querySelector('#view-calc [data-r37-wi="solar"]');
    if(batt) batt.innerHTML=a.isGTI ? 'Not used (grid-tied)' : changeHtml(a.chargeBasis,alt.chargeBasis,same);
    if(solar) solar.innerHTML=changeHtml(a.required,alt.required,same);
    var note=document.querySelector('#view-calc [data-r37-wi-note]');
    var apply=document.querySelector('#view-calc [data-r37-wi-apply]');
    if(note) note.textContent=same ? 'Matches the current calculator profile.' : 'Preview only — your design is unchanged until you apply it.';
    if(apply) apply.hidden=same;
  }

  function updateReadiness(){
    var a=flow.alloc || solarAllocation();
    var hasEngine=txt('out-inverter','—')!=='—' && txt('out-pkwp','—')!=='—';
    var pvOk=hasEngine && a.required>0 && a.rawCoverage>=0.995;
    var hasProfile=!!val('flowProfile','');
    var hasSync=/Quotation synced/i.test(txt('syncStatusText',''));

    function mark(id,ok,hint){
      var el=byId(id);
      if(!el) return;
      el.classList.toggle('pending',!ok);
      var icon=el.querySelector('i');
      if(icon) icon.textContent=ok?'✓':'!';
      var h=el.querySelector('[data-r37-hint]');
      if(h) h.textContent=hint;
    }
    mark('r37CheckEngine',hasEngine,hasEngine ? 'View the detailed inputs' : 'Complete the detailed inputs');
    mark('r37CheckPV',pvOk,!hasEngine ? 'Waiting for engine outputs' : (pvOk ? pct(Math.min(1,a.rawCoverage))+' covered' : 'Short by '+kwh(Math.max(0,a.required-a.usefulSolar))+'/day — review PV'));
    mark('r37CheckProfile',hasProfile,hasProfile ? 'Change the day / night split' : 'Choose a load profile');
    mark('r37CheckSync',hasSync,hasSync ? 'Open the quotation' : 'Open the quotation to sync');

    var done=[hasEngine,pvOk,hasProfile,hasSync].filter(Boolean).length;
    setText('r37ReadyCount',done+' / 4');
    var fill=byId('r37ReadyFill');
    if(fill) fill.style.width=(done/4*100)+'%';

    var state=!hasEngine ? 'Inputs Required' : (!pvOk ? 'Review PV Sizing' : (hasSync ? 'Ready to Quote' : 'Engineering Ready'));
    var good=hasEngine && pvOk && hasProfile;
    setText('r37ReadyState',state);
    var readyEl=byId('r37ReadyState');
    if(readyEl) readyEl.style.color=good ? '#53e19d' : '#f6c451';

    var hero=byId('r37HeroState');
    if(hero){
      hero.textContent=!hasEngine ? 'Inputs required' : (!pvOk ? 'Check PV' : 'Engine sized');
      hero.classList.toggle('warn',!good);
    }
  }

  function focusProfile(){
    var sel=byId('flowProfile');
    if(!sel) return;
    sel.scrollIntoView({behavior:'smooth',block:'center'});
    window.setTimeout(function(){ try{ sel.focus({preventScroll:true}); }catch(e){ sel.focus(); } },350);
  }

  function bindBottom(bottom){
    bottom.addEventListener('click',function(e){
      var period=e.target.closest('[data-r37-period]');
      if(period){ ui.period=Number(period.getAttribute('data-r37-period')); updateFinance(); return; }
      var jump=e.target.closest('[data-r37-jump]');
      if(jump && flow.panel){
        setPlaying(false);
        applyHour(Number(jump.getAttribute('data-r37-jump')));
        flow.panel.querySelector('.fdg-r37-chart-box').scrollIntoView({behavior:'smooth',block:'center'});
        return;
      }
      if(e.target.closest('[data-r37-wi-apply]')){
        var o=profileOptions()[ui.wiIndex];
        var sel=byId('flowProfile');
        if(o && sel){
          sel.value=o.value;
          sel.dispatchEvent(new Event('change',{bubbles:true}));
          ui.wiTouched=false;
          updateUI();
        }
        return;
      }
      var check=e.target.closest('[data-r37-check]');
      if(!check) return;
      var key=check.getAttribute('data-r37-check');
      if(key==='engine') focusCoreInputs();
      else if(key==='pv') showInDiagram('pv');
      else if(key==='profile') focusProfile();
      else if(key==='sync') openView('view-quote');
    });
    var range=bottom.querySelector('.fdg-r37-wi-range');
    if(range) range.addEventListener('input',function(){
      ui.wiIndex=Number(range.value);
      ui.wiTouched=true;
      updateBalance();
    });
  }

  function updateUI(){
    var profile=byId('flowProfile');
    var profileText=profile && profile.options && profile.selectedIndex>=0 ? profile.options[profile.selectedIndex].text : '—';

    var pv=txt('out-pkwp','');
    var panels=txt('out-panels','');
    var pvDisplay=pv || panels || '—';
    if(pv && panels) pvDisplay=pv+' · '+panels;

    var bat=txt('out-battery','');
    var batDetail=txt('out-batah','');
    var batDisplay=bat || batDetail || '—';

    setText('r37HeroInv',txt('out-inverter'));
    setText('r37HeroPV',pvDisplay);
    setText('r37HeroBat',batDisplay);
    setText('r37HeroCost',txt('out-investment'));

    setText('r37InputProfile',profileText);
    setText('r37InputEnergy',inputEnergyLabel());
    setText('r37InputDaily',txt('mathDailyKwh'));
    setText('r37InputPhase',phaseLabel());
    setText('r37InputArch',architectureLabel());

    var alloc=solarAllocation();
    flow.alloc=alloc;
    flow.model=hourlyModel(alloc);
    var noteEl=flow.panel && flow.panel.querySelector('[data-r37-scen-note]');
    if(noteEl) noteEl.textContent=scenarioNote();
    setText('r37SvgSolar',alloc.usefulSolar>0 ? alloc.usefulSolar.toFixed(2)+' kWh' : '—');
    setText('r37SvgPV',pv || panels || '—');
    setText('r37SvgLoad',alloc.dayLoad>0 ? alloc.dayLoad.toFixed(2)+' kWh' : '—');
    setText('r37SvgBattery',alloc.isGTI ? 'No charging' : (alloc.chargeBasis>0 ? alloc.chargeBasis.toFixed(2)+' kWh' : '—'));
    setText('r37SvgGrid',architectureShort());

    var coveragePct=alloc.required>0 ? Math.min(100,alloc.rawCoverage*100) : 0;
    var loadDutyPct=alloc.required>0 ? alloc.loadShare*100 : 0;
    var chargeDutyPct=alloc.required>0 ? alloc.chargeShare*100 : 0;
    var coveredScale=alloc.coverage;
    var loadBarPct=loadDutyPct*coveredScale;
    var chargeBarPct=chargeDutyPct*coveredScale;
    var shortfallPct=Math.max(0,100-loadBarPct-chargeBarPct);

    var loadBar=byId('r37AllocLoad');
    var chargeBar=byId('r37AllocCharge');
    var shortfallBar=byId('r37AllocShortfall');
    if(loadBar) loadBar.style.width=loadBarPct.toFixed(2)+'%';
    if(chargeBar) chargeBar.style.width=chargeBarPct.toFixed(2)+'%';
    if(shortfallBar) shortfallBar.style.width=shortfallPct.toFixed(2)+'%';

    setText('r37AllocLoadText',alloc.dayLoad.toFixed(2)+' kWh · '+loadDutyPct.toFixed(0)+'%');
    setText('r37AllocChargeText',alloc.isGTI ? '0.00 kWh · 0%' : alloc.chargeBasis.toFixed(2)+' kWh · '+chargeDutyPct.toFixed(0)+'%');
    setText('r37AllocSolarText',alloc.usefulSolar.toFixed(2)+' kWh · '+alloc.sunHours.toFixed(1)+' h PSH');

    var coverageEl=byId('r37SolarCoverage');
    if(coverageEl){
      coverageEl.textContent=(coveragePct>=99.5?'100':coveragePct.toFixed(0))+'% covered';
      coverageEl.classList.toggle('warn',coveragePct<99.5);
    }
    var note=byId('r37AllocNote');
    if(note){
      if(coveragePct>=99.5){
        note.textContent='PV is adequate for the modeled solar window: direct daytime load + battery charging. No export/surplus path is included.';
      } else {
        var gap=Math.max(0,alloc.required-alloc.usefulSolar);
        note.textContent='PV is below the modeled solar-window requirement by '+gap.toFixed(2)+' kWh/day. No export/surplus path is included.';
      }
    }

    updateOutputs();
    updateFinance();
    updateBalance();
    updateReadiness();

    renderBars();
    applyHour(flow.hour);
  }

  function observe(){
    [
      'out-inverter','out-arch','out-panels','out-pkwp','out-battery','out-batah','out-investment',
      'flowValDay','mathDailyKwh','flowValBattery','flowValSavings','syncStatusText'
    ].forEach(function(id){
      var el=byId(id);
      if(!el) return;
      new MutationObserver(function(){ window.requestAnimationFrame(updateUI); })
        .observe(el,{subtree:true,childList:true,characterData:true,attributes:true});
    });
    document.addEventListener('input',function(){ window.requestAnimationFrame(updateUI); },true);
    document.addEventListener('change',function(){ window.requestAnimationFrame(updateUI); },true);
  }

  function init(){
    setupShell();
    buildHero();
    buildDashboard();
    buildBottomCards();
    addCoreLabel();
    updateUI();
    observe();
  }

  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',init,{once:true});
  else init();
})();
