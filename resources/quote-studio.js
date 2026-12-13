/* ═══════════════════════════════════════════════════════════════
   FDG Solar Visayas — Quote Studio  (presentation layer) v1.0.1
   Interactive cockpit on top of the Quotation Generator.
   • Reads the quotation DOM (BOM line totals, services, anchor,
     discount, VAT breakdown, final investment). Never recomputes
     prices and never changes calcBOM / calcGrandTotal / PDF output.
   • The controls it offers flip the SAME inputs a user would
     (vat-mode select, add-on checkboxes) and fire their existing
     change handlers. New elements carry no ids, so saved-quote
     snapshots are unaffected.
   ═══════════════════════════════════════════════════════════════ */
;(function(){
'use strict';
if(window.FDGQuoteStudio) return;

var LINES=[
  ['panels','PV modules','#f6b53f'],['inverter','Inverter','#21c7e8'],['battery','Battery storage','#31d38a'],
  ['acc','Accessories','#a96df3'],['mount','Mounting system','#8ba0b7'],['electrical','Electrical & BOS','#3b82f6'],['labor','Professional labor','#fb923c']
];
var SERVICES=[
  ['add-blueprint','sys-blueprint','Blueprint · sign & seal','5 signed & sealed copies'],
  ['add-permit-service','sys-permit-service','HOA & permit processing','Preparation, filing, follow-up'],
  ['add-net-metering','sys-net-metering','Net metering application','DU coordination & processing']
];

function byId(id){ return document.getElementById(id); }
function tx(id){ var e=byId(id); return e ? (e.textContent||'').trim() : ''; }
function iv(id){ var e=byId(id); return e && 'value' in e ? String(e.value==null?'':e.value).trim() : ''; }
function num(s){ var m=String(s==null?'':s).replace(/,/g,'').match(/\d+(\.\d+)?/); return m ? parseFloat(m[0]) : 0; }
function peso(n,d){ if(d==null) d=Math.round(Math.abs(n||0)*100)%100 ? 2 : 0; /* never hide centavos (WS2) */ return '₱'+(n||0).toLocaleString('en-PH',{minimumFractionDigits:d,maximumFractionDigits:d}); }
function esc(s){ return String(s==null?'':s).replace(/[&<>"']/g,function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
function pct(n){ return (n*100).toFixed(n>=0.1?0:1)+'%'; }

function selText(key){
  var s=byId('sel-'+key); if(!s || s.selectedIndex<0) return '';
  var t=(s.options[s.selectedIndex].text||'').replace(/\s*\(₱[^)]*\)\s*$/,'').trim();
  return /^Custom Option$/i.test(t) ? (iv('desc-'+key)||'Custom') : t;
}
function panelWatt(){ var m=(selText('panels')+' '+iv('desc-panels')).match(/(\d{3})\s*W/i); return m ? parseInt(m[1],10) : 0; }

function read(){
  var lines=LINES.map(function(l){ return {key:l[0], label:l[1], color:l[2], amount:num(tx('total-'+l[0])), qty:num(iv('qty-'+l[0])), name:selText(l[0])}; });
  var bom=0; lines.forEach(function(l){ bom+=l.amount; });
  var svcs=SERVICES.map(function(s){ var cb=byId(s[0]); return {id:s[0], fee:num(iv(s[1])), on:!!(cb && cb.checked), label:s[2], sub:s[3]}; });
  var mob=num(iv('sys-mob')), logi=num(iv('sys-delivery')), svcOn=0;
  svcs.forEach(function(s){ if(s.on) svcOn+=s.fee; });
  var anchor=num(iv('sys-anchor')), disc=num(iv('sys-discount-val')), grand=num(iv('sys-grandtotal')), vat=iv('vat-mode')||'ex';
  var raw=bom+mob+logi+svcOn, base=anchor ? anchor-disc : 0, vat12=0, prof=0;
  if(vat==='in'){
    var strongs=Array.prototype.map.call((byId('vat-breakdown')||document.createElement('div')).querySelectorAll('strong'),function(s){ return num(s.textContent); });
    if(strongs.length>=3){ vat12=strongs[1]; prof=strongs[2]; }
  }
  var qty=parseInt(iv('qty-panels'),10)||0, w=panelWatt(), kwp=qty*w/1000;
  return {lines:lines, bom:bom, svcs:svcs, mob:mob, logi:logi, anchor:anchor, disc:disc, grand:grand, vat:vat, raw:raw,
    rounding:anchor ? anchor-raw : 0, base:base, vat12:vat12, prof:prof, qty:qty, watt:w, kwp:kwp,
    perWp:kwp>0 ? grand/(kwp*1000) : 0, discLabel:iv('sys-discount-label')||'Discount'};
}

/* ── animated numbers ─────────────────────────────────────── */
function tween(el,to,fmt){
  var from=parseFloat(el.getAttribute('data-v')||'0'); el.setAttribute('data-v',String(to));
  if(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches || Math.abs(to-from)<0.5){ el.textContent=fmt(to); return; }
  var t0=performance.now(), dur=520;
  (function step(t){ var k=Math.min(1,(t-t0)/dur), e=1-Math.pow(1-k,3); el.textContent=fmt(from+(to-from)*e); if(k<1 && el.getAttribute('data-v')===String(to)) requestAnimationFrame(step); })(t0);
}

/* ── build ────────────────────────────────────────────────── */
var root=null, bar=null, view=null, lastSig='', roofMounted=false;
function build(){
  view=byId('view-quote'); if(!view || view.querySelector('.qs-cockpit')) return !!view;
  var header=view.querySelector('.page-header');
  bar=document.createElement('div'); bar.className='qs-bar'; bar.setAttribute('aria-hidden','true');
  bar.innerHTML='<div class="qs-bar-in"><span class="qs-bar-k">Final investment</span><b class="qs-bar-v" data-q="bar-total">₱0</b><span class="qs-bar-tag" data-q="bar-vat">VAT-EX</span>'+
    '<span class="qs-bar-meta" data-q="bar-meta"></span><span class="qs-bar-sp"></span>'+
    '<button type="button" class="qs-bar-btn" data-q-act="top">▲ Summary</button><button type="button" class="qs-bar-btn primary" data-q-act="pdf">📑 PDF quote</button></div>';
  view.insertBefore(bar,view.firstChild);

  root=document.createElement('section'); root.className='qs-cockpit'; root.setAttribute('aria-label','Interactive quote summary');
  root.innerHTML=
    '<div class="qs-hero">'+
      '<div class="qs-hero-main">'+
        '<div class="qs-eyebrow">Live quote · follows the Bill of Materials below</div>'+
        '<div class="qs-total-row"><b class="qs-total" data-q="total">₱0</b><span class="qs-vat-ind" data-q="vatind">VAT-EX</span></div>'+
        '<div class="qs-seg" role="group" aria-label="Receipt and VAT treatment">'+
          '<button type="button" data-q-vat="ex"><b>VAT exclusive</b><span>Acknowledgement receipt + warranty</span></button>'+
          '<button type="button" data-q-vat="in"><b>Official receipt</b><span>+12% VAT +10% professional fee</span></button>'+
        '</div>'+
      '</div>'+
      '<div class="qs-chips">'+
        chip('kwp','System size')+chip('panels','PV modules')+chip('perwp','Price per watt')+chip('bom','Hardware & labor')+
      '</div>'+
    '</div>'+
    '<div class="qs-grid">'+
      '<div class="qs-col">'+
        '<div class="qs-card"><div class="qs-card-h"><h3>Where the money goes</h3><span class="qs-hint">Click a part to jump to its BOM line</span></div>'+
          '<div class="qs-stack" data-q="stack" role="list"></div><div class="qs-legend" data-q="legend"></div></div>'+
        '<div class="qs-card"><div class="qs-card-h"><h3>Price build-up</h3><span class="qs-hint">From hardware cost to the final figure</span></div>'+
          '<div class="qs-fall" data-q="fall"></div></div>'+
      '</div>'+
      '<div class="qs-col">'+
        '<div class="qs-card"><div class="qs-card-h"><h3>Add-on services</h3><span class="qs-hint">Tap to include or exclude</span></div><div class="qs-svcs" data-q="svcs"></div></div>'+
        '<div class="qs-card"><div class="qs-card-h"><h3>Ready to send?</h3><span class="qs-ready-count" data-q="readycount"></span></div><div class="qs-ready" data-q="ready"></div></div>'+
        '<div class="qs-card qs-roof"><div class="qs-card-h"><h3>Rooftop design</h3><span class="qs-hint" data-q="roofhint"></span></div>'+
          '<div class="qs-roof-body" data-q="roof"></div></div>'+
      '</div>'+
    '</div>'+
    '<div class="qs-tip" role="tooltip"></div>';
  function chip(k,l){ return '<div class="qs-chip" data-q-chip="'+k+'"><span>'+l+'</span><b>—</b><i></i></div>'; }
  if(header) header.insertAdjacentElement('afterend',root); else view.insertBefore(root,bar.nextSibling);

  root.addEventListener('click',onClick); bar.addEventListener('click',onClick);
  root.addEventListener('mouseover',onHover); root.addEventListener('mouseout',function(e){ if(!e.relatedTarget || !root.contains(e.relatedTarget)) hideTip(); });
  root.addEventListener('focusin',onHover); root.addEventListener('focusout',hideTip);

  view.addEventListener('input',schedule,true); view.addEventListener('change',schedule,true);
  if('IntersectionObserver' in window){
    new IntersectionObserver(function(ent){ ent.forEach(function(en){ bar.classList.toggle('show', !en.isIntersecting && view.classList.contains('active')); bar.setAttribute('aria-hidden', en.isIntersecting ? 'true' : 'false'); }); },{root:null,threshold:0}).observe(root.querySelector('.qs-hero'));
  }
  return true;
}

/* ── render ───────────────────────────────────────────────── */
function q(k){ return (k==='bar-total'||k==='bar-vat'||k==='bar-meta' ? bar : root).querySelector('[data-q="'+k+'"]'); }
function render(force){
  if(!root) return;
  var d=read(), roof=window.FDGRoof ? window.FDGRoof.summary() : null;
  var sig=JSON.stringify([d.lines.map(function(l){ return [l.amount,l.qty,l.name]; }), d.svcs, d.mob, d.logi, d.anchor, d.grand, d.vat, d.qty, d.watt,
    iv('cli-name'), iv('cli-address'), iv('cli-date'), iv('installer-name'), tx('quoteSyncStatus'), roof && [roof.panels,roof.faces,roof.bad,roof.quoteQty]]);
  if(!force && sig===lastSig) return; lastSig=sig;

  tween(q('total'), d.grand, function(v){ return peso(v,2); });
  tween(q('bar-total'), d.grand, function(v){ return peso(v); });
  var vatTxt=d.vat==='in' ? 'VAT-IN · OR' : 'VAT-EX';
  q('vatind').textContent=vatTxt; q('vatind').classList.toggle('in',d.vat==='in'); q('bar-vat').textContent=vatTxt;
  root.querySelectorAll('[data-q-vat]').forEach(function(b){ var on=b.getAttribute('data-q-vat')===d.vat; b.classList.toggle('on',on); b.setAttribute('aria-pressed',on?'true':'false'); });
  q('bar-meta').textContent=(d.kwp ? d.kwp.toFixed(2)+' kWp · ' : '')+d.qty+' panels'+(d.perWp ? ' · '+peso(d.perWp,2)+'/W' : '');

  setChip('kwp', d.kwp ? d.kwp.toFixed(2)+' kWp' : '—', d.qty && d.watt ? d.qty+' × '+d.watt+' W' : '');
  setChip('panels', d.qty ? String(d.qty) : '—', d.lines[0].name);
  setChip('perwp', d.perWp ? peso(d.perWp,2)+'/W' : '—', d.kwp ? peso(d.grand/d.kwp)+' per kWp' : '');
  setChip('bom', peso(d.bom), 'before services, rounding & waiver');

  // composition
  var parts=d.lines.filter(function(l){ return l.amount>0; }), tot=d.bom||1;
  q('stack').innerHTML=parts.map(function(l){ return '<button type="button" role="listitem" class="qs-seg-part" data-q-line="'+l.key+'" style="flex:'+(l.amount/tot).toFixed(4)+';background:'+l.color+'" aria-label="'+esc(l.label)+' '+peso(l.amount)+' ('+pct(l.amount/tot)+')" data-tip="'+esc(l.label+' · '+peso(l.amount)+' · '+pct(l.amount/tot)+(l.name?' — '+l.name:''))+'"></button>'; }).join('');
  q('legend').innerHTML=d.lines.map(function(l){ return '<button type="button" class="qs-leg'+(l.amount>0?'':' zero')+'" data-q-line="'+l.key+'"><i style="background:'+l.color+'"></i><span class="qs-leg-l"><b>'+esc(l.label)+'</b><em>'+esc(l.amount>0 && l.qty ? (l.qty>1 && l.key!=='mount' && l.key!=='electrical' && l.key!=='labor' ? l.qty+' × ' : '')+(l.key==='mount'||l.key==='electrical'||l.key==='labor' ? 'auto-calculated' : (l.name||'—')) : 'not included')+'</em></span><span class="qs-leg-v"><b>'+peso(l.amount)+'</b><em>'+(l.amount ? pct(l.amount/tot) : '')+'</em></span></button>'; }).join('');

  // waterfall
  var steps=[{l:'Bill of materials',v:d.bom,k:'base',go:'bom'}];
  if(d.mob) steps.push({l:'Mobilization',v:d.mob,k:'add',go:'sys-mob'});
  if(d.logi) steps.push({l:'Logistics',v:d.logi,k:'add',go:'sys-delivery'});
  d.svcs.forEach(function(s){ if(s.on && s.fee) steps.push({l:s.label,v:s.fee,k:'add',go:s.id}); });
  if(Math.abs(d.rounding)>=1) steps.push({l:'Round up to nearest ₱1,000',v:d.rounding,k:'add',go:'sys-anchor'});
  if(d.disc) steps.push({l:d.discLabel+' (waived)',v:-d.disc,k:'sub',go:'sys-discount-val'});
  if(d.vat==='in'){ if(d.vat12) steps.push({l:'12% VAT',v:d.vat12,k:'add',go:'vat-mode'}); if(d.prof) steps.push({l:'10% professional fee',v:d.prof,k:'add',go:'vat-mode'}); }
  steps.push({l:'Final investment',v:d.grand,k:'total',go:'sys-grandtotal'});
  var max=0, run=0;
  steps.forEach(function(s){ if(s.k==='base') run=s.v; else if(s.k==='total'){ max=Math.max(max,s.v); return; } else run+=s.v; max=Math.max(max,run); });
  max=max||1; run=0;
  q('fall').innerHTML=steps.map(function(s){
    var start, width;
    if(s.k==='base'||s.k==='total'){ start=0; width=s.v; run=s.k==='base' ? s.v : run; }
    else if(s.v>=0){ start=run; width=s.v; run+=s.v; }
    else { run+=s.v; start=run; width=-s.v; }
    return '<button type="button" class="qs-fall-row '+s.k+'" data-q-go="'+s.go+'"><span class="qs-fall-l">'+esc(s.l)+'</span>'+
      '<span class="qs-fall-track"><i style="left:'+(start/max*100).toFixed(2)+'%;width:'+Math.max(0.6,width/max*100).toFixed(2)+'%"></i></span>'+
      '<span class="qs-fall-v">'+(s.k==='add'?'+':(s.k==='sub'?'−':''))+peso(Math.abs(s.v))+'</span></button>';
  }).join('');

  // services
  q('svcs').innerHTML=d.svcs.map(function(s){ return '<button type="button" class="qs-svc'+(s.on?' on':'')+'" data-q-svc="'+s.id+'" aria-pressed="'+(s.on?'true':'false')+'">'+
    '<span class="qs-svc-box" aria-hidden="true">'+(s.on?'✓':'')+'</span><span class="qs-svc-l"><b>'+esc(s.label)+'</b><em>'+esc(s.sub)+'</em></span><span class="qs-svc-v">'+(s.on?'+':'')+peso(s.fee)+'</span></button>'; }).join('');

  // readiness
  var sync=tx('quoteSyncStatus');
  var checks=[
    {ok:!!iv('cli-name'), l:'Client name', hint:iv('cli-name')||'Add the client’s name', go:'cli-name'},
    {ok:!!iv('cli-address'), l:'Project address', hint:iv('cli-address')||'Add the site address', go:'cli-address'},
    {ok:!!iv('cli-date'), l:'Quote date', hint:iv('cli-date')||'Set the quote date', go:'cli-date'},
    {ok:!!iv('installer-name'), l:'Lead installer', hint:iv('installer-name')||'Assign a team', go:'installer-name'},
    {ok:/✅/.test(sync) || /synced/i.test(sync), l:'Synced with calculator', hint:sync ? sync.replace(/^✅\s*/,'') : 'Open Eng. Calculators to sync', go:'sync'},
    {ok:!!(roof && roof.panels && roof.panels===d.qty && !roof.bad), l:'Fits on the roof', hint:roofHint(roof,d), go:'roof'}
  ];
  var okN=checks.filter(function(c){ return c.ok; }).length;
  q('readycount').textContent=okN+' / '+checks.length; q('readycount').className='qs-ready-count'+(okN===checks.length?' done':'');
  q('ready').innerHTML=checks.map(function(c){ return '<button type="button" class="qs-check'+(c.ok?' ok':'')+'" data-q-go="'+c.go+'"><i aria-hidden="true">'+(c.ok?'✓':'!')+'</i><span><b>'+esc(c.l)+'</b><em>'+esc(c.hint)+'</em></span><s aria-hidden="true">→</s></button>'; }).join('');

  renderRoof(roof,d);
}
function roofHint(roof,d){
  if(!window.FDGRoof) return 'Rooftop Designer not loaded';
  if(!roof || !roof.faces) return 'Trace the client’s roof in Rooftop Designer';
  if(!roof.panels) return 'Roof traced — run auto-fit';
  if(roof.bad) return roof.bad+' panel(s) need attention on the roof';
  if(roof.panels!==d.qty) return 'Roof has '+roof.panels+', quote has '+d.qty+' panels';
  return roof.panels+' panels placed on '+roof.faces+' roof face'+(roof.faces>1?'s':'');
}
function renderRoof(roof,d){
  var box=q('roof'), hint=q('roofhint');
  if(!window.FDGRoof){ box.innerHTML='<p class="qs-muted">Rooftop Designer is not available.</p>'; return; }
  if(!roof.faces){
    roofMounted=false;
    hint.textContent='';
    box.innerHTML='<div class="qs-roof-empty"><div>🛰️</div><p>Show the client their own roof with the panels on it. Trace it on satellite imagery in a minute.</p><button type="button" class="qs-btn primary" data-q-act="roof">Design on the roof →</button></div>';
    return;
  }
  hint.textContent=roof.site ? roof.site.split(',').slice(0,2).join(',') : '';
  if(!roofMounted || !box.querySelector('canvas')){
    box.innerHTML='<button type="button" class="qs-roof-thumb" data-q-act="roof" aria-label="Open Rooftop Designer"><canvas></canvas><span>Open designer ↗</span></button><div class="qs-roof-info"></div>';
    window.FDGRoof.mount(box.querySelector('canvas')); roofMounted=true;
  } else window.FDGRoof.refresh();
  var match=roof.panels===d.qty;
  box.querySelector('.qs-roof-info').innerHTML=
    '<div class="qs-roof-stats"><div><span>On roof</span><b>'+roof.panels+'</b></div><div><span>In quote</span><b class="'+(match?'good':'warn')+'">'+d.qty+'</b></div><div><span>Capacity</span><b>'+roof.capacity+'</b></div><div><span>Yield</span><b>'+(roof.panels?Math.round(roof.factor*100)+'%':'—')+'</b></div></div>'+
    (roof.panels && !match ? '<button type="button" class="qs-btn" data-q-act="use-roof">Use '+roof.panels+' panels from the roof</button>' : (roof.panels ? '<p class="qs-good">✓ Quote and roof layout agree.</p>' : ''))+
    (roof.panels ? '<p class="qs-muted qs-pdfnote">📑 The PDF quote includes a “Your Roof Layout” page with this image.</p>' : '');
}
function setChip(k,v,sub){ var el=root.querySelector('[data-q-chip="'+k+'"]'); if(!el) return; el.querySelector('b').textContent=v; el.querySelector('i').textContent=sub||''; }

/* ── interactions ─────────────────────────────────────────── */
function flash(el){ if(!el) return; el.classList.remove('qs-flash'); void el.offsetWidth; el.classList.add('qs-flash'); setTimeout(function(){ el.classList.remove('qs-flash'); },1800); }
function goTo(target){
  var el=null, focus=null;
  if(target==='bom'){ el=view.querySelector('.bom-table'); }
  else if(target==='sync'){ if(typeof window.switchView==='function') window.switchView('view-calc', document.querySelector('.nav-item')); return; }
  else if(target==='roof'){ if(window.FDGRoof) window.FDGRoof.open(); return; }
  else { focus=byId(target); el=focus ? (focus.closest('.fg') || focus.closest('tr') || focus) : null; }
  if(!el) return;
  el.scrollIntoView({behavior:'smooth',block:'center'}); flash(el);
  if(focus && !focus.readOnly && typeof focus.focus==='function') setTimeout(function(){ focus.focus({preventScroll:true}); },350);
}
function onClick(e){
  var b=e.target.closest('button'); if(!b) return;
  var vat=b.getAttribute('data-q-vat');
  if(vat){ var s=byId('vat-mode'); if(s && s.value!==vat){ s.value=vat; s.dispatchEvent(new Event('change',{bubbles:true})); schedule(); } return; }
  var svc=b.getAttribute('data-q-svc');
  if(svc){ var cb=byId(svc); if(cb){ cb.checked=!cb.checked; cb.dispatchEvent(new Event('change',{bubbles:true})); schedule(); } return; }
  var line=b.getAttribute('data-q-line');
  if(line){ var row=byId('total-'+line); row=row && row.closest('tr'); if(row){ row.scrollIntoView({behavior:'smooth',block:'center'}); flash(row); } return; }
  var go=b.getAttribute('data-q-go'); if(go){ goTo(go); return; }
  var act=b.getAttribute('data-q-act');
  if(act==='pdf'){ var pdf=view.querySelector('button[onclick*="generatePDFQuote"]'); if(pdf) pdf.click(); }
  else if(act==='top'){ root.scrollIntoView({behavior:'smooth',block:'start'}); }
  else if(act==='roof'){ if(window.FDGRoof) window.FDGRoof.open(); }
  else if(act==='use-roof'){ if(window.FDGRoof){ window.FDGRoof.useInQuote(); schedule(); } }
}
var tip=null;
function onHover(e){
  var t=e.target.closest && e.target.closest('[data-tip]'); tip=tip||root.querySelector('.qs-tip');
  if(!t){ return; }
  tip.textContent=t.getAttribute('data-tip');
  var r=t.getBoundingClientRect(), rr=root.getBoundingClientRect();
  tip.style.left=Math.max(8,Math.min(rr.width-260,(r.left+r.width/2)-rr.left-130))+'px';
  tip.style.top=(r.top-rr.top-44)+'px'; tip.classList.add('show');
}
function hideTip(){ if(tip) tip.classList.remove('show'); }

var schedT=null;
function schedule(){ clearTimeout(schedT); schedT=setTimeout(function(){ render(false); },70); }
function tick(){ if(view && view.classList.contains('active')) render(false); }

function init(){
  if(!build()) return;
  render(true);
  setInterval(tick,700);
  if(window.FDGRoof && window.FDGRoof.onChange) window.FDGRoof.onChange(schedule);
  new MutationObserver(function(){ if(view.classList.contains('active')){ render(true); if(window.FDGRoof && window.FDGRoof.warm) window.FDGRoof.warm(); } else if(bar){ bar.classList.remove('show'); } }).observe(view,{attributes:true,attributeFilter:['class']});
}
window.FDGQuoteStudio={version:'1.0.0', refresh:function(){ render(true); }};
if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',function(){ setTimeout(init,0); }); else setTimeout(init,0);
})();
