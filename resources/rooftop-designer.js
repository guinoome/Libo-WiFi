/* ═══════════════════════════════════════════════════════════════
   FDG Solar Visayas — Rooftop Designer  (presentation layer) v1.0.0
   • Satellite imagery: Esri World Imagery (enhanced), Google satellite via
     Google's standard keyless map embed (no API key), or an uploaded drone/roof photo.
   • Trace roof faces + obstructions, auto or manual panel layout,
     setbacks, pitch foreshortening, rack row spacing, shade check,
     client presentation (before/after, sun path, 3D tilt), PNG export.
   • Reads the calculator / quotation DOM. Never changes engine formulas,
     pricing, PDF/SLD output or saved quotes.
   • Own storage only: fdg.roofDesigner.v1 (+ .photo.v1). The single
     engine input it can change is the quotation panel quantity, and only
     when the user presses "Use … in quotation".
   ═══════════════════════════════════════════════════════════════ */
;(function(){
'use strict';
if(window.FDGRoof) return;

var STORE='fdg.roofDesigner.v1', PHOTO_STORE='fdg.roofDesigner.photo.v1';
var EARTH=40075016.686, TILE=256, MAX_NATIVE=19, D=Math.PI/180;
var ESRI='https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/';
var ATTR={esri:'Imagery © Esri, Maxar, Earthstar Geographics & GIS User Community',google:'Imagery © Google',photo:'Imagery: uploaded photo'};
var GMAX=20;                       // deepest zoom Google's embed serves for Visayas cities
var MONTHS=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
var MONTH_MID=[17,47,75,105,135,162,198,228,258,288,318,344];
var MONTH_21=[21,52,80,111,141,172,202,233,264,294,325,355];
var DEFAULT_LAT=10.3157;
var LETTERS='ABCDEFGHIJKLMNOPQRSTUVWXYZ';

/* ── small helpers ─────────────────────────────────────────── */
function byId(id){ return document.getElementById(id); }
function tx(id){ var e=byId(id); return e ? (e.textContent||'').trim() : ''; }
function iv(id){ var e=byId(id); return e && 'value' in e ? String(e.value==null?'':e.value).trim() : ''; }
function num(s){ var m=String(s==null?'':s).replace(/,/g,'').match(/-?\d+(\.\d+)?/); return m ? parseFloat(m[0]) : 0; }
function esc(s){ return String(s==null?'':s).replace(/[&<>"']/g,function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
function peso(n){ return '₱'+Math.round(n||0).toLocaleString('en-PH'); }
function clamp(v,a,b){ return Math.max(a,Math.min(b,v)); }
function uid(p){ return p+Math.random().toString(36).slice(2,9); }
function fmt(n,d){ return (n||0).toLocaleString('en-PH',{minimumFractionDigits:d,maximumFractionDigits:d}); }
function compass(deg){ var n=['N','NNE','NE','ENE','E','ESE','SE','SSE','S','SSW','SW','WSW','W','WNW','NW','NNW']; return n[Math.round((((deg%360)+360)%360)/22.5)%16]; }
function hourLabel(h){ var hh=Math.floor(h), mm=Math.round((h-hh)*60); if(mm===60){hh++;mm=0;} var ap=hh>=12?'PM':'AM', h12=hh%12||12; return h12+':'+(mm<10?'0':'')+mm+' '+ap; }

/* ── engine read-out (DOM only) ────────────────────────────── */
function tariff(){
  var b=iv('auto-basis')||'bill';
  var r=b==='bill' ? parseFloat(iv('flowRate')) : (b==='amps' ? parseFloat(iv('flowAmpsRate')) : NaN);
  return isFinite(r) && r>0 ? r : 0;
}
function gl(name){ try{ return (0,eval)('typeof '+name+'!=="undefined"?'+name+':undefined'); }catch(e){ return undefined; } }
function engine(){
  // Target = the sized panel count for the module in the quotation (the engine keeps recPanels
  // in step with the BOM module); the Recommended Configuration is the fallback / initial basis.
  var m=tx('out-panels').match(/(\d+)\s*[×x]\s*(\d+)\s*W/i);
  var target=m ? parseInt(m[1],10) : 0, watt=m ? parseInt(m[2],10) : 0;
  var bomW=typeof window.getBOMPanelW==='function' ? window.getBOMPanelW() : 0;
  if(bomW) watt=bomW;
  var rp=gl('recPanels'); if(rp>0) target=rp;   // engine's sized count for the BOM module (not the quotation qty)
  if(!watt){ var w=iv('sel-panels').match(/(\d{3})\s*W/i); if(w) watt=parseInt(w[1],10); }
  return {
    target:target, watt:watt||(gl('FDG_DEFAULT_PANEL_W')||600), kwp:num(tx('out-pkwp')), offset:num(tx('flowValSavings')),
    rate:tariff(), cost:num(tx('out-investment')), quoteQty:parseInt(iv('qty-panels'),10)||0,
    client:iv('cli-name'), address:iv('cli-address'), grand:num(iv('sys-grandtotal'))
  };
}

/* ── module presets (plan footprint) ───────────────────────── */
// Plan footprints of current module classes (manufacturer datasheets):
//  · 72-cell 182 mm (≤ 590 W): 2278 × 1134 mm
//  · 600 W class, 72-cell 210R (595–635 W): 2382 × 1134 × 30 mm — e.g. LONGi Hi-MO 7 LR7-72HGD-600M
//    (the app's default module since v3.9). 78-cell 600 W modules (Jinko Tiger Neo JKM600N-78HL4)
//    are 2465 × 1134 mm — pick "Custom" in the module card for those.
//  · ≥ 640 W, 66-cell 210 mm: 2384 × 1303 mm
var PRESETS=[
  {n:'up to 450 W · 1.90 × 1.13 m',L:1.903,W:1.134},
  {n:'455–590 W · 2.28 × 1.13 m',L:2.278,W:1.134},
  {n:'595–635 W · 2.38 × 1.13 m',L:2.382,W:1.134},
  {n:'640 W + · 2.38 × 1.30 m',L:2.384,W:1.303}
];
function presetFor(w){ return w<=450 ? PRESETS[0] : (w<595 ? PRESETS[1] : (w<640 ? PRESETS[2] : PRESETS[3])); }

/* ── state ─────────────────────────────────────────────────── */
function defaults(){
  return {v:1, site:null, src:'esri', view:{cx:0,cy:0,scale:4}, planes:[], obs:[], panels:[],
    spec:{custom:false,watt:0,L:0,W:0}, opt:{shade:true,minAccess:0.9,heat:false}, sun:{on:false,month:12,hour:9},
    lastAuto:null, photo:null};
}
var S=defaults();
function spec(){
  var E=engine(), w=(S.spec.custom && S.spec.watt) ? S.spec.watt : E.watt, p=presetFor(w);
  return {watt:w, L:(S.spec.custom && S.spec.L) ? S.spec.L : p.L, W:(S.spec.custom && S.spec.W) ? S.spec.W : p.W};
}
function siteLat(){ return S.site ? S.site.lat : DEFAULT_LAT; }

/* ── geo (Web Mercator, local metres around the site origin) ── */
function worldPx(lat,lng,z){ var n=TILE*Math.pow(2,z), s=Math.sin(lat*D); return [(lng+180)/360*n, (0.5-Math.log((1+s)/(1-s))/(4*Math.PI))*n]; }
function kAt(z){ return TILE*Math.pow(2,z)/(EARTH*Math.cos(siteLat()*D)); }          // world px per metre
function llToM(lat,lng){ var z=20, o=worldPx(S.site.lat,S.site.lng,z), p=worldPx(lat,lng,z), k=kAt(z); return [(p[0]-o[0])/k, -(p[1]-o[1])/k]; }
function mToLL(x,y){
  var z=20, base=S.site||{lat:DEFAULT_LAT,lng:123.8854}, o=worldPx(base.lat,base.lng,z), k=kAt(z), n=TILE*Math.pow(2,z);
  var px=o[0]+x*k, py=o[1]-y*k;
  return [Math.atan(Math.sinh(Math.PI*(1-2*py/n)))/D, px/n*360-180];
}
function zoomOf(scale){ return Math.log(scale/kAt(0))/Math.LN2; }

/* ── geometry ──────────────────────────────────────────────── */
function dist(a,b){ return Math.hypot(a[0]-b[0],a[1]-b[1]); }
function area(p){ var s=0; for(var i=0;i<p.length;i++){ var a=p[i], b=p[(i+1)%p.length]; s+=a[0]*b[1]-b[0]*a[1]; } return s/2; }
function centroid(p){
  var a=area(p), cx=0, cy=0;
  if(Math.abs(a)<1e-9){ p.forEach(function(q){ cx+=q[0]; cy+=q[1]; }); return [cx/p.length, cy/p.length]; }
  for(var i=0;i<p.length;i++){ var q=p[i], r=p[(i+1)%p.length], f=q[0]*r[1]-r[0]*q[1]; cx+=(q[0]+r[0])*f; cy+=(q[1]+r[1])*f; }
  return [cx/(6*a), cy/(6*a)];
}
function inPoly(pt,p){
  var c=false;
  for(var i=0,j=p.length-1;i<p.length;j=i++){
    if(((p[i][1]>pt[1])!==(p[j][1]>pt[1])) && (pt[0] < (p[j][0]-p[i][0])*(pt[1]-p[i][1])/(p[j][1]-p[i][1])+p[i][0])) c=!c;
  }
  return c;
}
function segDist(p,a,b){
  var dx=b[0]-a[0], dy=b[1]-a[1], l=dx*dx+dy*dy, t=l ? clamp(((p[0]-a[0])*dx+(p[1]-a[1])*dy)/l,0,1) : 0;
  return Math.hypot(p[0]-a[0]-t*dx, p[1]-a[1]-t*dy);
}
function orient(a,b,c){ return (b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]); }
function segX(a,b,c,d){ var o1=orient(a,b,c), o2=orient(a,b,d), o3=orient(c,d,a), o4=orient(c,d,b); return (o1*o2<0) && (o3*o4<0); }
function edgesCross(A,B){
  for(var i=0;i<A.length;i++){ var a=A[i], b=A[(i+1)%A.length];
    for(var j=0;j<B.length;j++){ if(segX(a,b,B[j],B[(j+1)%B.length])) return true; } }
  return false;
}
function polyIntersect(A,B){ return edgesCross(A,B) || inPoly(A[0],B) || inPoly(B[0],A); }
function boundaryDist(A,B){
  var m=Infinity, i, j;
  for(i=0;i<A.length;i++) for(j=0;j<B.length;j++) m=Math.min(m, segDist(A[i],B[j],B[(j+1)%B.length]));
  for(j=0;j<B.length;j++) for(i=0;i<A.length;i++) m=Math.min(m, segDist(B[j],A[i],A[(i+1)%A.length]));
  return m;
}
function polyDist(A,B){ return polyIntersect(A,B) ? 0 : boundaryDist(A,B); }
function rectPts(cx,cy,a,w,h){
  var c=Math.cos(a), s=Math.sin(a), hw=w/2, hh=h/2;
  return [[-hw,-hh],[hw,-hh],[hw,hh],[-hw,hh]].map(function(q){ return [cx+q[0]*c-q[1]*s, cy+q[0]*s+q[1]*c]; });
}
function hull(pts){
  var p=pts.slice().sort(function(a,b){ return a[0]-b[0] || a[1]-b[1]; });
  if(p.length<3) return p;
  var lo=[], up=[], i;
  for(i=0;i<p.length;i++){ while(lo.length>=2 && orient(lo[lo.length-2],lo[lo.length-1],p[i])<=0) lo.pop(); lo.push(p[i]); }
  for(i=p.length-1;i>=0;i--){ while(up.length>=2 && orient(up[up.length-2],up[up.length-1],p[i])<=0) up.pop(); up.push(p[i]); }
  up.pop(); lo.pop(); return lo.concat(up);
}
function edgeAngle(pl){ var n=pl.pts.length, i=((pl.edge||0)%n+n)%n, a=pl.pts[i], b=pl.pts[(i+1)%n]; return Math.atan2(b[1]-a[1], b[0]-a[0]); }
function longestEdge(pts){ var best=0, bl=-1; for(var i=0;i<pts.length;i++){ var l=dist(pts[i],pts[(i+1)%pts.length]); if(l>bl){ bl=l; best=i; } } return best; }
function azOf(vx,vy){ return ((Math.atan2(vx,vy)/D)+360)%360; }
function defaultAz(pts,edge){
  var a=pts[edge], b=pts[(edge+1)%pts.length], dx=b[0]-a[0], dy=b[1]-a[1];
  var a1=azOf(dy,-dx), a2=azOf(-dy,dx);
  var d1=Math.abs(((a1-180+540)%360)-180), d2=Math.abs(((a2-180+540)%360)-180);
  return Math.round(d1<=d2 ? a1 : a2);
}

/* ── sun, yield and shade ──────────────────────────────────── */
function sunPos(n,hour,lat){
  var phi=(lat==null ? siteLat() : lat)*D, dec=23.45*D*Math.sin(2*Math.PI*(284+n)/365), H=(hour-12)*15*D;
  var el=Math.asin(clamp(Math.sin(phi)*Math.sin(dec)+Math.cos(phi)*Math.cos(dec)*Math.cos(H),-1,1));
  var az=Math.atan2(Math.sin(H), Math.cos(H)*Math.sin(phi)-Math.tan(dec)*Math.cos(phi))+Math.PI;
  return {el:el, az:az};
}
var poaCache={};
function poa(tilt,azim,lat){
  var key=tilt.toFixed(1)+'|'+Math.round(azim)+'|'+lat.toFixed(1);
  if(poaCache[key]) return poaCache[key];
  var b=tilt*D, g=azim*D, sum=0;
  for(var m=0;m<12;m++) for(var h=5.25;h<19;h+=0.5){
    var s=sunPos(MONTH_MID[m],h,lat), cz=Math.sin(s.el); if(cz<=0.02) continue;
    var ghi=1098*cz*Math.exp(-0.057/cz), dhi=0.25*ghi, dni=(ghi-dhi)/cz;
    var cosA=cz*Math.cos(b)+Math.cos(s.el)*Math.sin(b)*Math.cos(s.az-g);
    sum+=dni*Math.max(0,cosA)+dhi*(1+Math.cos(b))/2+ghi*0.2*(1-Math.cos(b))/2;
  }
  return (poaCache[key]=sum);
}
function idealPoa(lat){ var best=0; for(var t=0;t<=30;t+=2.5) best=Math.max(best, poa(t,180,lat)); return best; }
function mountTilt(pl){ return pl.mount==='rack' ? pl.rackTilt : pl.tilt; }
function planeFactor(pl){ var lat=siteLat(), id=idealPoa(lat); return id>0 ? Math.min(1, poa(mountTilt(pl),pl.az,lat)/id) : 1; }
function sunNow(){ return sunPos(MONTH_21[clamp(S.sun.month,1,12)-1], S.sun.hour); }
/* live shadows for display: each obstruction's shadow falls on the roof
   face it stands on (sloped plane), or on level ground if it is off-roof */
function currentShadows(s){
  s=s||sunNow(); if(s.el<=1*D) return [];
  var out=[];
  S.obs.forEach(function(o){ if(!(o.h>0)) return;
    var pl=planeAt(centroid(o.pts)), q=pl ? shadowOnPlane(o,s,surfaceTilt(pl),pl.az) : shadowOnPlane(o,s,0,0);
    if(q) out.push(q.poly); });
  return out;
}

/* ── panel grid per roof face ──────────────────────────────── */
function dims(pl,sp){
  var t=mountTilt(pl)*D, du, dv;
  if(pl.orient==='landscape'){ du=sp.L; dv=sp.W*Math.cos(t); } else { du=sp.W; dv=sp.L*Math.cos(t); }
  return {du:du, dv:dv};
}
function rowExtra(pl,sp){
  if(pl.mount!=='rack') return pl.rowGap;
  var L=pl.orient==='landscape' ? sp.W : sp.L, h=L*Math.sin(pl.rackTilt*D), lat=siteLat(), worst=0;
  [355,80,172].forEach(function(n){ for(var hr=9;hr<=15;hr+=0.5){ var s=sunPos(n,hr,lat); if(s.el<=3*D) continue;
    worst=Math.max(worst, h/Math.tan(s.el)*Math.cos(s.az-pl.az*D)); } });
  return Math.max(pl.rowGap, worst);
}
function gridFor(pl,sp){
  sp=sp||spec();
  var d=dims(pl,sp), th=edgeAngle(pl), eu=[Math.cos(th),Math.sin(th)], ev=[-Math.sin(th),Math.cos(th)];
  var us=pl.pts.map(function(p){ return p[0]*eu[0]+p[1]*eu[1]; }), vs=pl.pts.map(function(p){ return p[0]*ev[0]+p[1]*ev[1]; });
  return {th:th, eu:eu, ev:ev, du:d.du, dv:d.dv, pu:d.du+pl.gap, pv:d.dv+rowExtra(pl,sp),
    u0:Math.min.apply(null,us)+pl.setback, u1:Math.max.apply(null,us)-pl.setback,
    v0:Math.min.apply(null,vs)+pl.setback, v1:Math.max.apply(null,vs)-pl.setback};
}
function fits(pl,rp,blockers){
  for(var i=0;i<4;i++) if(!inPoly(rp[i],pl.pts)) return false;
  if(edgesCross(rp,pl.pts)) return false;
  if(pl.setback>0 && boundaryDist(rp,pl.pts) < pl.setback-1e-6) return false;
  for(i=0;i<S.obs.length;i++) if(polyDist(rp,S.obs[i].pts) < (S.obs[i].buf||0)-1e-6) return false;
  if(blockers) for(i=0;i<blockers.length;i++) if(polyIntersect(rp,blockers[i])) return false;
  return true;
}
function shadeRule(){ return S.opt.shade && hasShaders() ? {min:S.opt.minAccess||0.9} : null; }
function candidates(pl,g,off,shade){
  var out=[], row=0;
  if(pl.noPanels) return out;
  for(var v=g.v0+off[1]*g.pv; v+g.dv<=g.v1+1e-9; v+=g.pv, row++){
    var col=0;
    for(var u=g.u0+off[0]*g.pu; u+g.du<=g.u1+1e-9; u+=g.pu, col++){
      var cu=u+g.du/2, cv=v+g.dv/2, x=g.eu[0]*cu+g.ev[0]*cv, y=g.eu[1]*cu+g.ev[1]*cv;
      var rp=rectPts(x,y,g.th,g.du,g.dv);
      if(!fits(pl,rp,null)) continue;
      var acc=hasShaders() ? panelAccess(pl,x,y,g.th,g.du,g.dv) : 1;
      if(shade && acc<shade.min) continue;
      out.push({x:x,y:y,a:g.th,du:g.du,dv:g.dv,row:row,col:col,acc:acc});
    }
  }
  return out;
}
function bestGrid(pl,shade,sp){
  var g=gridFor(pl,sp), best=null;
  for(var i=0;i<4;i++) for(var j=0;j<4;j++){
    var list=candidates(pl,g,[i/4,j/4],shade), score=0;
    list.forEach(function(c){ score+=c.acc; });
    if(!best || list.length>best.list.length || (list.length===best.list.length && score>best.score+1e-6)) best={list:list, off:[i/4,j/4], score:score};
  }
  return best;
}
var capCache={key:'',val:0};
function capacity(){
  var sp=spec(), key=JSON.stringify([S.planes,S.obs,sp,S.opt.shade,S.opt.minAccess,siteLat()]);
  if(capCache.key===key) return capCache.val;
  var sh=shadeRule(), total=0;
  S.planes.forEach(function(pl){ total+=bestGrid(pl,sh,sp).list.length; });
  capCache={key:key,val:total};
  return total;
}

/* ── year-round solar access on the sloped roof surface ───────
   For every roof face a raster (≈0.25 m) holds the share of the
   face's annual plane-of-array irradiance that is NOT lost to
   obstruction shadows. Shadows are projected onto the tilted roof
   plane (not flat ground), sampled hourly 6:30–17:30 on 12 days. */
function hasShaders(){ for(var i=0;i<S.obs.length;i++) if(S.obs[i].h>0) return true; return false; }
function surfaceTilt(pl){ return pl.mount==='rack' ? 0 : pl.tilt; }
function shadowOnPlane(o,s,tiltDeg,azDeg){
  var t=(tiltDeg||0)*D, denom=Math.sin(s.el)+Math.tan(t)*Math.cos(s.el)*Math.cos(s.az-(azDeg||0)*D);
  if(denom<=0.02) return null;
  var L=Math.min(80, o.h*Math.cos(s.el)/denom), dx=-Math.sin(s.az)*L, dy=-Math.cos(s.az)*L;
  var poly=hull(o.pts.concat(o.pts.map(function(p){ return [p[0]+dx, p[1]+dy]; })));
  return {poly:poly, bb:bbox(poly)};
}
function bbox(p){ var x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity; p.forEach(function(q){ if(q[0]<x0)x0=q[0]; if(q[0]>x1)x1=q[0]; if(q[1]<y0)y0=q[1]; if(q[1]>y1)y1=q[1]; }); return [x0,y0,x1,y1]; }
var accCache={};
function accessRaster(pl){
  var shaders=S.obs.filter(function(o){ return o.h>0; }), lat=siteLat();
  var key=JSON.stringify([pl.pts,pl.tilt,pl.az,pl.mount,pl.rackTilt,shaders.map(function(o){ return [o.pts,o.h]; }),lat.toFixed(3)]);
  var c=accCache[pl.id]; if(c && c.key===key) return c;
  var bb=bbox(pl.pts), w=bb[2]-bb[0], h=bb[3]-bb[1], res=Math.max(0.25, Math.sqrt(w*h/2600));
  var cols=Math.max(2,Math.ceil(w/res)+1), rows=Math.max(2,Math.ceil(h/res)+1), vals=new Float32Array(cols*rows);
  vals.fill(1);
  c={key:key, x0:bb[0], y0:bb[1], res:res, cols:cols, rows:rows, vals:vals};
  if(shaders.length){
    var pt=mountTilt(pl)*D, st=surfaceTilt(pl), samples=[], tot=0, i, j, k;
    for(var m=0;m<12;m++) for(var hr=6.5;hr<=17.5;hr+=1){
      var s=sunPos(MONTH_MID[m],hr,lat), cz=Math.sin(s.el); if(cz<=0.035) continue;
      var ghi=1098*cz*Math.exp(-0.057/cz), dhi=0.25*ghi, dni=(ghi-dhi)/cz;
      var cosA=cz*Math.cos(pt)+Math.cos(s.el)*Math.sin(pt)*Math.cos(s.az-pl.az*D);
      var beam=dni*Math.max(0,cosA), diff=dhi*(1+Math.cos(pt))/2+ghi*0.2*(1-Math.cos(pt))/2;
      tot+=beam+diff;
      if(beam<=0) continue;
      var sh=[]; shaders.forEach(function(o){ var q=shadowOnPlane(o,s,st,pl.az); if(q) sh.push(q); });
      if(sh.length) samples.push({beam:beam, sh:sh});
    }
    if(tot>0) for(j=0;j<rows;j++) for(i=0;i<cols;i++){
      var x=bb[0]+i*res, y=bb[1]+j*res, lost=0;
      for(k=0;k<samples.length;k++){
        var sm=samples[k];
        for(var q=0;q<sm.sh.length;q++){ var b=sm.sh[q].bb; if(x<b[0]||x>b[2]||y<b[1]||y>b[3]) continue; if(inPoly([x,y],sm.sh[q].poly)){ lost+=sm.beam; break; } }
      }
      vals[j*cols+i]=lost ? Math.max(0,1-lost/tot) : 1;
    }
  }
  var mn=1; for(var z=0;z<vals.length;z++) if(vals[z]<mn) mn=vals[z]; c.min=mn;
  accCache[pl.id]=c;
  return c;
}
function accessAt(pl,x,y){
  var r=accessRaster(pl), fi=(x-r.x0)/r.res, fj=(y-r.y0)/r.res;
  var i=clamp(Math.floor(fi),0,r.cols-2), j=clamp(Math.floor(fj),0,r.rows-2), tx2=clamp(fi-i,0,1), ty=clamp(fj-j,0,1), v=r.vals, C=r.cols;
  return (v[j*C+i]*(1-tx2)+v[j*C+i+1]*tx2)*(1-ty)+(v[(j+1)*C+i]*(1-tx2)+v[(j+1)*C+i+1]*tx2)*ty;
}
/* a module loses more than its shaded area (cells in series, bypass
   diodes), so blend the mean with the worst sampled point */
function panelAccess(pl,x,y,a,du,dv){
  var pts=rectPts(x,y,a,du*0.8,dv*0.8); pts.push([x,y]);
  var sum=0, mn=1; pts.forEach(function(p){ var v=accessAt(pl,p[0],p[1]); sum+=v; if(v<mn) mn=v; });
  return 0.5*(sum/pts.length)+0.5*mn;
}
function faceAccess(pl){ var r=accessRaster(pl), s=0, n=0; for(var j=0;j<r.rows;j++) for(var i=0;i<r.cols;i++){ if(inPoly([r.x0+i*r.res,r.y0+j*r.res],pl.pts)){ s+=r.vals[j*r.cols+i]; n++; } } return n ? s/n : 1; }
function faceTitle(pl,cnt){ var cp=compass(pl.az), named=(' '+pl.name).slice(-cp.length-1)===' '+cp; return pl.name+' · '+mountTilt(pl)+'°'+(named?'':' '+cp)+(cnt?' · '+cnt+' panels':''); }
function yieldColor(v){
  if(v>=0.95) return '#31d38a'; if(v>=0.88) return '#a3e635'; if(v>=0.8) return '#facc15'; if(v>=0.7) return '#fb923c'; return '#ef4444';
}

/* ── roof shapes and face splitting ────────────────────────── */
function isConvex(p){
  var sign=0;
  for(var i=0;i<p.length;i++){ var o=orient(p[i],p[(i+1)%p.length],p[(i+2)%p.length]); if(Math.abs(o)<1e-9) continue; var s=o>0?1:-1; if(!sign) sign=s; else if(s!==sign) return false; }
  return true;
}
function clipHalf(poly,a,b,c){            // keep a·x + b·y + c ≤ 0
  var out=[], n=poly.length;
  for(var i=0;i<n;i++){
    var P=poly[i], Q=poly[(i+1)%n], fp=a*P[0]+b*P[1]+c, fq=a*Q[0]+b*Q[1]+c;
    if(fp<=1e-9) out.push(P.slice());
    if((fp<-1e-9 && fq>1e-9) || (fp>1e-9 && fq<-1e-9)){ var t=fp/(fp-fq); out.push([P[0]+(Q[0]-P[0])*t, P[1]+(Q[1]-P[1])*t]); }
  }
  return dedupePts(out);
}
function dedupePts(p){
  var out=[]; p.forEach(function(q){ if(!out.length || dist(out[out.length-1],q)>0.02) out.push(q); });
  if(out.length>2 && dist(out[0],out[out.length-1])<=0.02) out.pop();
  return out;
}
function edgeLine(pts,i){                 // inward unit normal n and c, so d(p)=n·p+c ≥ 0 inside (CCW)
  var a=pts[i], b=pts[(i+1)%pts.length], dx=b[0]-a[0], dy=b[1]-a[1], L=Math.hypot(dx,dy)||1, nx=-dy/L, ny=dx/L;
  return {nx:nx, ny:ny, c:-(nx*a[0]+ny*a[1]), dx:dx/L, dy:dy/L, len:L};
}
function faceFromEdge(poly,eLine,cutters){
  var f=poly.slice();
  cutters.forEach(function(o){ f=f.length>2 ? clipHalf(f, eLine.nx-o.nx, eLine.ny-o.ny, eLine.c-o.c) : f; });
  return f;
}
function eaveIndexOn(face,line){
  var best=-1, bl=0;
  for(var i=0;i<face.length;i++){ var a=face[i], b=face[(i+1)%face.length];
    if(Math.abs(line.nx*a[0]+line.ny*a[1]+line.c)<0.03 && Math.abs(line.nx*b[0]+line.ny*b[1]+line.c)<0.03){ var l=dist(a,b); if(l>bl){ bl=l; best=i; } } }
  return best<0 ? longestEdge(face) : best;
}
function makeFace(base,pts,az,edge,suffix){
  if(area(pts)<0) pts.reverse();
  return {id:uid('p'), name:(base.name+' '+suffix).trim(), pts:pts, tilt:base.tilt, az:Math.round(((az%360)+360)%360), setback:base.setback,
    mount:base.mount, rackTilt:base.rackTilt, orient:base.orient, edge:edge, gap:base.gap, rowGap:base.rowGap, off:[0,0], noPanels:!!base.noPanels};
}
function replacePlane(pl,faces,msg){
  var idx=S.planes.indexOf(pl); if(idx<0) return;
  S.planes.splice.apply(S.planes,[idx,1].concat(faces));
  S.panels=S.panels.filter(function(p){ return p.pl!==pl.id; });
  var best=faces.slice().sort(function(a,b){ return planeFactor(b)-planeFactor(a); })[0];
  sel=best ? {t:'plane',id:best.id} : null; editorKey='';
  if(S.lastAuto) runAuto(S.lastAuto,true); else changed();
  if(msg) toast(msg);
}
function applyShape(pl,shape){
  var pts=pl.pts.slice(); if(area(pts)<0) pts.reverse();
  var n=pts.length, lines=pts.map(function(_,i){ return edgeLine(pts,i); });
  checkpoint();
  if(shape==='flat'){
    var ew=0, bd=Infinity; lines.forEach(function(l,i){ var d=Math.abs(l.dy); if(d<bd || (Math.abs(d-bd)<0.05 && l.len>lines[ew].len)){ bd=d; ew=i; } });
    pl.tilt=0; pl.mount='rack'; pl.rackTilt=pl.rackTilt||10; pl.az=180; pl.edge=ew;
    editorKey=''; if(S.lastAuto) runAuto(S.lastAuto,true); else changed();
    toast('Flat roof: panels on south-facing racks at '+pl.rackTilt+'°, rows spaced to clear winter shade.'); return;
  }
  var pitch=pl.tilt>=5 ? pl.tilt : 20;
  if(shape==='shed'){
    var bi=0, bdiff=Infinity; lines.forEach(function(l,i){ var a=azOf(-l.nx,-l.ny), d=Math.abs(((a-180+540)%360)-180); if(d<bdiff){ bdiff=d; bi=i; } });
    pl.mount='flush'; pl.tilt=pitch; pl.az=Math.round(azOf(-lines[bi].nx,-lines[bi].ny)); pl.edge=bi;
    editorKey=''; if(S.lastAuto) runAuto(S.lastAuto,true); else changed();
    toast('Single slope facing '+compass(pl.az)+' — change the low edge with “Align rows” or Flip.'); return;
  }
  if(n<3 || !isConvex(pts)){ hist.pop(); toast('Auto gable/hip needs a convex outline. Trace each slope separately, or cut it with the Split tool (S).'); return; }
  var base={name:pl.name, tilt:pitch, setback:pl.setback, mount:'flush', rackTilt:pl.rackTilt, orient:pl.orient, gap:pl.gap, rowGap:pl.rowGap, noPanels:pl.noPanels}, faces=[];
  if(shape==='gable'){
    var e1=longestEdge(pts), l1=lines[e1], e2=-1, sc=-Infinity;
    lines.forEach(function(l,i){ if(i===e1) return; var s=-(l.dx*l1.dx+l.dy*l1.dy)*l.len; if(s>sc){ sc=s; e2=i; } });
    if(e2<0 || sc<=0){ hist.pop(); toast('Could not find two opposite eaves for a gable.'); return; }
    [[e1,e2],[e2,e1]].forEach(function(pair){
      var L=lines[pair[0]], f=faceFromEdge(pts,L,[lines[pair[1]]]);
      if(f.length>=3 && Math.abs(area(f))>0.5){ var az=azOf(-L.nx,-L.ny); faces.push(makeFace(base,f,az,eaveIndexOn(f,L),compass(az))); }
    });
  } else {
    lines.forEach(function(L,i){
      var f=faceFromEdge(pts,L,lines.filter(function(_,j){ return j!==i; }));
      if(f.length>=3 && Math.abs(area(f))>0.5){ var az=azOf(-L.nx,-L.ny); faces.push(makeFace(base,f,az,eaveIndexOn(f,L),compass(az))); }
    });
  }
  if(faces.length<2){ hist.pop(); toast('This outline is too small or irregular to split.'); return; }
  replacePlane(pl,faces,(shape==='gable'?'Gable':'Hip')+' roof: '+faces.length+' slopes at '+pitch+'°. Panels go on the best-facing slopes first.');
}
function splitPlane(a,b){
  var mid=[(a[0]+b[0])/2,(a[1]+b[1])/2], pl=planeAt(mid);
  if(!pl){ var cand=S.planes.filter(function(p){ return edgesCross([a,b],p.pts); }); pl=cand[0]||null; }
  if(!pl){ toast('Draw the split line across a roof face.'); return false; }
  var dx=b[0]-a[0], dy=b[1]-a[1], L=Math.hypot(dx,dy); if(L<0.2) return false;
  var nx=-dy/L, ny=dx/L, c=-(nx*a[0]+ny*a[1]), pts=pl.pts.slice(); if(area(pts)<0) pts.reverse();
  var s1=clipHalf(pts,nx,ny,c), s2=clipHalf(pts,-nx,-ny,-c);
  if(s1.length<3 || s2.length<3 || Math.abs(area(s1))<0.3 || Math.abs(area(s2))<0.3){ toast('That line doesn’t cut the face in two.'); return false; }
  checkpoint();
  var base={name:pl.name, tilt:pl.tilt>=5?pl.tilt:20, setback:pl.setback, mount:pl.mount==='rack'?'flush':pl.mount, rackTilt:pl.rackTilt, orient:pl.orient, gap:pl.gap, rowGap:pl.rowGap, noPanels:pl.noPanels};
  var faces=[[s1,-1],[s2,1]].map(function(pr,k){
    var f=pr[0], dir=[nx*pr[1], ny*pr[1]], az=azOf(dir[0],dir[1]);
    // eave = the edge most parallel to the cut and farthest from it
    var best=-1, bd=-1;
    for(var i=0;i<f.length;i++){ var p=f[i], q=f[(i+1)%f.length], ex=q[0]-p[0], ey=q[1]-p[1], el=Math.hypot(ex,ey); if(el<0.3) continue;
      var par=Math.abs((ex*dx+ey*dy)/(el*L)); if(par<0.85) continue;
      var dd=Math.abs(nx*(p[0]+q[0])/2+ny*(p[1]+q[1])/2+c); if(dd>bd){ bd=dd; best=i; } }
    return makeFace(base,f,az,best<0?longestEdge(f):best,(k?'2':'1'));
  });
  replacePlane(pl,faces,'Split into two slopes facing '+compass(faces[0].az)+' and '+compass(faces[1].az)+' — flip either if the slope runs the other way.');
  return true;
}
/* choose a tidy rectangular block of `need` panels from a face's free cells */
function pickBlock(list,need){
  var map={}, minR=Infinity, maxR=-Infinity, minC=Infinity, maxC=-Infinity;
  list.forEach(function(c){ map[c.row+':'+c.col]=c; minR=Math.min(minR,c.row); maxR=Math.max(maxR,c.row); minC=Math.min(minC,c.col); maxC=Math.max(maxC,c.col); });
  var NR=maxR-minR+1, NC=maxC-minC+1, P=[], r, c;
  for(r=0;r<=NR;r++){ P.push(new Array(NC+1).fill(0)); }
  for(r=0;r<NR;r++) for(c=0;c<NC;c++) P[r+1][c+1]=P[r][c+1]+P[r+1][c]-P[r][c]+(map[(r+minR)+':'+(c+minC)]?1:0);
  var du=list[0].du, dv=list[0].dv, cr=(NR-1)/2, cc=(NC-1)/2, best=null;
  for(var r0=0;r0<NR;r0++) for(var r1=r0;r1<NR;r1++){
    var h=r1-r0+1;
    for(var c0=0;c0<NC;c0++) for(var c1=c0;c1<NC;c1++){
      var w=c1-c0+1, a=h*w; if(a<need) continue; if(a-need>=Math.max(w,h)) break;
      if(P[r1+1][c1+1]-P[r0][c1+1]-P[r1+1][c0]+P[r0][c0]!==a) break;
      var cost=(a-need)*3+Math.abs(Math.log((w*du)/(h*dv)))*2+(Math.abs((r0+r1)/2-cr)+Math.abs((c0+c1)/2-cc))*0.25;
      if(!best || cost<best.cost) best={cost:cost,r0:r0,r1:r1,c0:c0,c1:c1};
    }
  }
  if(!best) return null;
  var out=[], wdt=best.c1-best.c0+1;
  for(r=best.r0;r<=best.r1 && out.length<need;r++){
    var left=need-out.length, take=Math.min(wdt,left), start=best.c0+Math.floor((wdt-take)/2);
    for(c=start;c<start+take;c++) out.push(map[(r+minR)+':'+(c+minC)]);
  }
  return out;
}
function runAuto(mode,silent){
  if(!S.planes.length){ toast('Trace at least one roof face first (step 2).'); return; }
  var E=engine(), sp=spec(), sh=shadeRule();
  var target=mode==='max' ? Infinity : (E.target || Infinity);
  var groups=S.planes.map(function(pl){ var b=bestGrid(pl,sh,sp), acc=b.list.length ? b.score/b.list.length : 1; pl.off=b.off; return {pl:pl, list:b.list, f:planeFactor(pl)*acc}; });
  groups.sort(function(a,b){ return b.f-a.f; });
  var chosen=[];
  groups.forEach(function(gr){
    var need=target-chosen.length; if(need<=0) return;
    var list=gr.list;
    if(list.length>need){ var blk=pickBlock(list,need); if(blk) list=blk; }
    if(list.length>need){
      var rows=Math.max.apply(null,list.map(function(c){ return c.row; })), cr=rows/2;
      var colsByRow={}; list.forEach(function(c){ (colsByRow[c.row]=colsByRow[c.row]||[]).push(c.col); });
      list=list.slice().sort(function(a,b){
        var ra=Math.abs(a.row-cr), rb=Math.abs(b.row-cr); if(ra!==rb) return ra-rb;
        var ca=colsByRow[a.row], cb=colsByRow[b.row];
        var ma=(Math.min.apply(null,ca)+Math.max.apply(null,ca))/2, mb=(Math.min.apply(null,cb)+Math.max.apply(null,cb))/2;
        return Math.abs(a.col-ma)-Math.abs(b.col-mb);
      }).slice(0,need);
    }
    list.forEach(function(c){ chosen.push({id:uid('m'), pl:gr.pl.id, x:c.x, y:c.y, a:c.a, du:c.du, dv:c.dv, o:gr.pl.orient}); });
  });
  if(!silent) checkpoint();
  S.panels=chosen; S.lastAuto=mode;
  changed();
  if(!silent){
    var msg=chosen.length+' panels placed';
    if(mode!=='max' && E.target && chosen.length<E.target) msg='Roof fits '+chosen.length+' of '+E.target+' panels — '+(E.target-chosen.length)+' short';
    toast(msg);
  }
}
function validatePanels(){
  var sp=null, shaders=hasShaders();
  S.panels.forEach(function(p,i){
    var pl=planeById(p.pl), rp=rectPts(p.x,p.y,p.a,p.du,p.dv), bad=!pl;
    p.acc=pl && shaders ? panelAccess(pl,p.x,p.y,p.a,p.du,p.dv) : 1;
    p.orf=pl ? planeFactor(pl) : 1;
    if(pl && !fits(pl,rp,null)) bad=true;
    if(!bad){ var shrunk=rectPts(p.x,p.y,p.a,p.du-0.02,p.dv-0.02);
      for(var j=0;j<S.panels.length;j++){ if(j===i) continue; var q=S.panels[j];
        if(Math.abs(q.x-p.x)<3 && Math.abs(q.y-p.y)<3 && polyIntersect(shrunk, rectPts(q.x,q.y,q.a,q.du-0.02,q.dv-0.02))){ bad=true; break; } } }
    p.bad=bad;
  });
  return sp;
}
function planeById(id){ for(var i=0;i<S.planes.length;i++) if(S.planes[i].id===id) return S.planes[i]; return null; }
function obsById(id){ for(var i=0;i<S.obs.length;i++) if(S.obs[i].id===id) return S.obs[i]; return null; }
function panelById(id){ for(var i=0;i<S.panels.length;i++) if(S.panels[i].id===id) return S.panels[i]; return null; }

/* snap a point to a face's panel lattice (manual placement) */
function snapPanel(pl,m){
  var sp=spec(), g=gridFor(pl,sp), off=pl.off||[0,0];
  var u=m[0]*g.eu[0]+m[1]*g.eu[1], v=m[0]*g.ev[0]+m[1]*g.ev[1];
  var bu=g.u0+off[0]*g.pu, bv=g.v0+off[1]*g.pv;
  var iu=Math.round((u-g.du/2-bu)/g.pu), jv=Math.round((v-g.dv/2-bv)/g.pv);
  var cu=bu+iu*g.pu+g.du/2, cv=bv+jv*g.pv+g.dv/2;
  return {x:g.eu[0]*cu+g.ev[0]*cv, y:g.eu[1]*cu+g.ev[1]*cv, a:g.th, du:g.du, dv:g.dv};
}
function panelFits(pl,c,ignoreId){
  if(pl.noPanels) return false;
  var rp=rectPts(c.x,c.y,c.a,c.du,c.dv), shrunk=rectPts(c.x,c.y,c.a,c.du-0.02,c.dv-0.02);
  if(!fits(pl,rp,null)) return false;
  for(var i=0;i<S.panels.length;i++){ var q=S.panels[i]; if(q.id===ignoreId) continue;
    if(Math.abs(q.x-c.x)<4 && Math.abs(q.y-c.y)<4 && polyIntersect(shrunk, rectPts(q.x,q.y,q.a,q.du-0.02,q.dv-0.02))) return false; }
  return true;
}

/* ── derived figures for UI / presentation ─────────────────── */
function outcome(){
  var E=engine(), sp=spec(), n=S.panels.length, kwp=n*sp.watt/1000, f=0, fo=0, fa=0, low=0, minA=S.opt.minAccess||0.9;
  S.panels.forEach(function(p){ var o=p.orf==null ? 1 : p.orf, a=p.acc==null ? 1 : p.acc; fo+=o; fa+=a; f+=o*a; if(a<minA) low++; });
  f=n ? f/n : 0; fo=n ? fo/n : 0; fa=n ? fa/n : 0;
  var planArea=0, slopeArea=0;
  S.planes.forEach(function(pl){ var a=Math.abs(area(pl.pts)); planArea+=a; slopeArea+=a/Math.cos((pl.mount==='rack'?0:pl.tilt)*D); });
  var ratio=E.kwp>0 ? kwp/E.kwp : 0;
  var offsetAdj=E.offset*ratio*f, savMo=offsetAdj*E.rate;
  var matches=n>0 && E.target>0 && n===E.target;
  var pay=matches && savMo>0 && E.cost>0 ? E.cost/(savMo*12) : 0;
  return {E:E, sp:sp, n:n, kwp:kwp, factor:f, orient:fo, access:fa, lowShade:low, planArea:planArea, slopeArea:slopeArea, offsetAdj:offsetAdj,
    savMo:savMo, savYr:savMo*12, payback:pay, co2:offsetAdj*12*0.7/1000, matches:matches,
    bad:S.panels.filter(function(p){ return p.bad; }).length};
}

/* ── storage + history ─────────────────────────────────────── */
var saveT=null, listeners=[];
function persist(){
  clearTimeout(saveT);
  saveT=setTimeout(function(){
    try{
      localStorage.setItem(STORE, JSON.stringify({v:1, site:S.site, src:S.src, view:S.view, planes:S.planes, obs:S.obs,
        panels:S.panels.map(function(p){ return {id:p.id,pl:p.pl,x:p.x,y:p.y,a:p.a,du:p.du,dv:p.dv,o:p.o}; }),
        spec:S.spec, opt:S.opt, sun:S.sun, lastAuto:S.lastAuto,
        photo:S.photo ? {w:S.photo.w,h:S.photo.h,mpp:S.photo.mpp,x:S.photo.x,y:S.photo.y} : null,
        }));
    }catch(e){}
  },250);
}
function savePhoto(){ try{ if(S.photo && S.photo.src) localStorage.setItem(PHOTO_STORE,S.photo.src); else localStorage.removeItem(PHOTO_STORE); }catch(e){ toast('Photo is too large to keep after reload — it works for this session.'); } }
function load(){
  try{
    var o=JSON.parse(localStorage.getItem(STORE)||'null');
    if(o && o.v===1){
      var d=defaults();
      Object.keys(d).forEach(function(k){ if(o[k]!==undefined && o[k]!==null) S[k]=o[k]; });
      S.sun.on=false;
      if(o.photo){ var src=localStorage.getItem(PHOTO_STORE); if(src){ S.photo=o.photo; S.photo.src=src; loadPhotoImage(); } else { S.photo=null; if(S.src==='photo') S.src='esri'; } }
    }
  }catch(e){ S=defaults(); }
}
var hist=[], fut=[], lastCp=0;
function snapState(){ return JSON.stringify({planes:S.planes, obs:S.obs, panels:S.panels, lastAuto:S.lastAuto, photo:S.photo ? {mpp:S.photo.mpp,x:S.photo.x,y:S.photo.y} : null}); }
function checkpoint(){ hist.push(snapState()); if(hist.length>100) hist.shift(); fut.length=0; lastCp=Date.now(); }
function softCheckpoint(){ if(Date.now()-lastCp>900) checkpoint(); lastCp=Date.now(); }
function restoreState(s){
  var o=JSON.parse(s); S.planes=o.planes; S.obs=o.obs; S.panels=o.panels; S.lastAuto=o.lastAuto;
  if(o.photo && S.photo){ S.photo.mpp=o.photo.mpp; S.photo.x=o.photo.x; S.photo.y=o.photo.y; }
  if(sel && !selObj()) sel=null;
  changed();
}
function undo(){ if(!hist.length) return toast('Nothing to undo'); fut.push(snapState()); restoreState(hist.pop()); }
function redo(){ if(!fut.length) return toast('Nothing to redo'); hist.push(snapState()); restoreState(fut.pop()); }
function changed(opts){
  validatePanels(); persist(); req(); updateSide();
  listeners.forEach(function(fn){ try{ fn(); }catch(e){} });
  if(isActive() && S.opt.syncQuote!==false) autoQuoteSoon();
}
/* Layout → quotation sync: while the designer is open and "Keep quotation in sync" is on, a
   valid layout (no panel in a setback or overlapping) writes its panel count to the BOM
   panel quantity. Reopened quotes are never touched until the layout itself is edited.     */
var aqT=null;
function autoQuoteSoon(){ clearTimeout(aqT); aqT=setTimeout(autoQuote,450); }
function autoQuote(){
  if(!isActive() || S.opt.syncQuote===false) return;
  var n=S.panels.length, q=byId('qty-panels'); if(!n || !q) return;
  var o=outcome(); if(o.bad) return;
  if((parseInt(q.value,10)||0)===n) return;
  q.value=String(n);
  q.dispatchEvent(new Event('input',{bubbles:true}));
  q.dispatchEvent(new Event('change',{bubbles:true}));
  updateFit();
  listeners.forEach(function(fn){ try{ fn(); }catch(e){} });
  toast('Quotation synced: '+n+' panels.');
}

/* ── imagery ───────────────────────────────────────────────── */
var tiles=new Map();
function getTile(z,x,y){
  var key=z+'/'+x+'/'+y, t=tiles.get(key);
  if(!t){
    t=new Image(); t.crossOrigin='anonymous';
    t.onload=function(){ t.ok=true; req(); };
    t.onerror=function(){ t.bad=true; };
    t.src=ESRI+z+'/'+y+'/'+x;
    tiles.set(key,t);
    if(tiles.size>700){ var first=tiles.keys().next().value; tiles.delete(first); }
  }
  return t;
}
/* Display enhancement for Esri tiles: a one-off unsharp mask + mild contrast/saturation per
   tile, cached on the tile. Display only — roof detection (imageryOnly renders) reads the raw
   tile pixels. A few tiles are processed per frame so panning stays smooth.                */
var enhBudget=0;
function enhanced(t){
  if(t.cv) return t.cv;
  if(S.opt.enhance===false || R.imageryOnly) return t;
  if(enhBudget<=0){ req(); return t; }
  enhBudget--;
  try{
    var cv=document.createElement('canvas'); cv.width=t.naturalWidth||TILE; cv.height=t.naturalHeight||TILE;
    var x=cv.getContext('2d',{willReadFrequently:true}); x.drawImage(t,0,0);
    var W=cv.width, H=cv.height, im=x.getImageData(0,0,W,H), d=im.data, src=new Uint8ClampedArray(d), a=0.55, con=1.07, sat=1.14;
    for(var y=0;y<H;y++) for(var i=0;i<W;i++){
      var o=(y*W+i)*4, up=((y>0?y-1:y)*W+i)*4, dn=((y<H-1?y+1:y)*W+i)*4, lf=(y*W+(i>0?i-1:i))*4, rt=(y*W+(i<W-1?i+1:i))*4, rgb=[0,0,0];
      for(var k=0;k<3;k++){ var v=src[o+k]*(1+4*a)-a*(src[up+k]+src[dn+k]+src[lf+k]+src[rt+k]); rgb[k]=(v-128)*con+128; }
      var l=0.299*rgb[0]+0.587*rgb[1]+0.114*rgb[2];
      d[o]=l+(rgb[0]-l)*sat; d[o+1]=l+(rgb[1]-l)*sat; d[o+2]=l+(rgb[2]-l)*sat;
    }
    x.putImageData(im,0,0); t.cv=cv;
  }catch(e){ t.cv=t; }
  return t.cv;
}
function drawTiles(c){
  enhBudget=8;
  if(c.imageSmoothingQuality) c.imageSmoothingQuality='high';
  var z=clamp(Math.round(zoomOf(R.view.scale*Math.min(2,R.dpr||1))),3,MAX_NATIVE), k=kAt(z), o=worldPx(S.site.lat,S.site.lng,z), n=Math.pow(2,z);
  var a=toM(0,0), b=toM(R.W,R.H);
  var wx0=o[0]+a[0]*k, wy0=o[1]-a[1]*k, wx1=o[0]+b[0]*k, wy1=o[1]-b[1]*k, sz=TILE*R.view.scale/k;
  for(var ty=Math.floor(wy0/TILE); ty<=Math.floor(wy1/TILE); ty++){
    if(ty<0 || ty>=n) continue;
    for(var tx2=Math.floor(wx0/TILE); tx2<=Math.floor(wx1/TILE); tx2++){
      var xx=((tx2%n)+n)%n;
      var sx=R.W/2+(((tx2*TILE)-o[0])/k-R.view.cx)*R.view.scale;
      var sy=R.H/2-(-((ty*TILE)-o[1])/k-R.view.cy)*R.view.scale;
      var t=getTile(z,xx,ty);
      if(t.ok) c.drawImage(enhanced(t),sx,sy,sz+0.6,sz+0.6);
      else { if(!t.bad) R.missing=(R.missing||0)+1; drawParent(c,z,xx,ty,sx,sy,sz); }
    }
  }
}
function drawParent(c,z,x,y,sx,sy,sz){
  for(var d=1;d<=5;d++){
    var pz=z-d; if(pz<1) return;
    var s=Math.pow(2,d), t=tiles.get(pz+'/'+Math.floor(x/s)+'/'+Math.floor(y/s));
    if(t && t.ok){ var sub=TILE/s; c.drawImage(enhanced(t),(x%s)*sub,(y%s)*sub,sub,sub,sx,sy,sz+0.6,sz+0.6); return; }
  }
}
function drawImagery(c){
  if(S.src==='photo' && S.photo && S.photo.img && S.photo.img.complete){
    var p=S.photo, wM=p.w*p.mpp, hM=p.h*p.mpp, tl=toS(p.x-wM/2,p.y+hM/2);
    c.drawImage(p.img, tl[0], tl[1], wM*R.view.scale, hM*R.view.scale);
    return;
  }
  if(!S.site) return;
  drawTiles(c);
  // Google mode: the main canvas is transparent over Google's embed (see syncGoogle); exports,
  // thumbnails and roof detection keep drawing the Esri tiles underneath.

}
function loadPhotoImage(){
  if(!S.photo || !S.photo.src) return;
  var img=new Image(); img.onload=function(){ req(); listeners.forEach(function(fn){ try{ fn(); }catch(e){} }); }; img.src=S.photo.src; S.photo.img=img;
}
/* ── Google satellite without an API key ───────────────────────
   Google's standard map embed (the same keyless embed Google Maps' "Share → Embed a map"
   produces) sits under a transparent design canvas. It is kept aligned by CSS-transforming
   the embed between reloads and reloading it at the nearest whole zoom once the view settles.
   Cross-origin: its pixels can't be read or exported, so roof detection and exported images
   use Esri imagery. Google's own logo, attribution and labels stay visible.                 */
var GE={wrap:null, fr:[], vis:-1, loaded:[null,null], timer:null, want:null, warned:false};
function gActive(){ return S.src==='google' && !!S.site && !!GE.wrap; }
function gUrl(lat,lng,z){ return 'https://maps.google.com/maps?ll='+lat.toFixed(7)+','+lng.toFixed(7)+'&z='+z+'&t=k&output=embed'; }
function buildGoogleLayer(stage,canvas){
  var w=document.createElement('div'); w.className='rd-gwrap'; w.setAttribute('aria-hidden','true');
  for(var i=0;i<2;i++){
    var f=document.createElement('iframe'); f.className='rd-gframe'; f.title='Google satellite imagery'; f.tabIndex=-1;
    f.setAttribute('referrerpolicy','no-referrer-when-downgrade'); f.setAttribute('loading','eager');
    (function(ix,fr){ fr.addEventListener('load',function(){ if(!GE.loaded[ix] || !GE.loaded[ix].pending) return;
      setTimeout(function(){ var L=GE.loaded[ix]; if(!L || !L.pending) return; L.pending=false; showGFrame(ix); },650); }); })(i,f);
    w.appendChild(f); GE.fr.push(f);
  }
  stage.insertBefore(w,canvas); GE.wrap=w;
}
function showGFrame(ix){
  GE.vis=ix; GE.fr.forEach(function(f,i){ f.classList.toggle('on',i===ix); }); req();
}
function loadGFrame(lat,lng,z,mx,my){
  var ix=GE.vis===0 ? 1 : 0;
  GE.loaded[ix]={lat:lat,lng:lng,z:z,mx:mx,my:my,pending:true};
  GE.fr[ix].src=gUrl(lat,lng,z);
  if(GE.vis<0){ GE.vis=-2; }
}
function placeGFrame(ix){
  var L=GE.loaded[ix], f=GE.fr[ix]; if(!L || !f) return;
  var f2=S.view.scale/kAt(L.z), dx=(L.mx-S.view.cx)*S.view.scale, dy=-(L.my-S.view.cy)*S.view.scale;
  // size the embed so that, once scaled about the stage centre, it still covers the whole stage
  var w=Math.ceil(MAIN.W/Math.min(1,f2))+4, h=Math.ceil(MAIN.H/Math.min(1,f2))+4;
  f.style.width=w+'px'; f.style.height=h+'px'; f.style.right='auto'; f.style.bottom='auto';
  f.style.left=((MAIN.W-w)/2).toFixed(1)+'px'; f.style.top=((MAIN.H-h)/2).toFixed(1)+'px';
  f.style.transform='translate('+dx.toFixed(1)+'px,'+dy.toFixed(1)+'px) scale('+f2.toFixed(4)+')';
}
function syncGoogle(){
  if(!GE.wrap) return;
  var on=gActive() && isActive();
  GE.wrap.classList.toggle('on',on);
  if(MAIN.cv) MAIN.cv.classList.toggle('rd-over-google',on);
  if(!on){ clearTimeout(GE.timer); return; }
  if(navigator.onLine===false && !GE.warned){ GE.warned=true; toast('Offline — Google imagery needs internet. Switch to Satellite (Esri) or a drone photo.'); }
  var z=clamp(Math.round(zoomOf(S.view.scale)),15,GMAX), ll=mToLL(S.view.cx,S.view.cy);
  GE.fr.forEach(function(f,i){ placeGFrame(i); });
  var cur=GE.vis>=0 ? GE.loaded[GE.vis] : null, need=!cur;
  if(cur){
    var dx=Math.abs((cur.mx-S.view.cx)*S.view.scale), dy=Math.abs((cur.my-S.view.cy)*S.view.scale);
    need=(cur.z!==z) || dx>MAIN.W*0.12 || dy>MAIN.H*0.12;
  }
  var key=z+'|'+ll[0].toFixed(6)+'|'+ll[1].toFixed(6);
  if(need && GE.want!==key){
    GE.want=key; clearTimeout(GE.timer);
    GE.timer=setTimeout(function(){ var c2=mToLL(S.view.cx,S.view.cy), z2=clamp(Math.round(zoomOf(S.view.scale)),15,GMAX); loadGFrame(c2[0],c2[1],z2,S.view.cx,S.view.cy); GE.want=null; }, cur ? 420 : 0);
  }
}
function openInGoogleMaps(){
  if(!S.site) return;
  var ll=mToLL(S.view.cx,S.view.cy), z=clamp(Math.round(zoomOf(S.view.scale)),15,21);
  window.open('https://www.google.com/maps/@'+ll[0].toFixed(7)+','+ll[1].toFixed(7)+','+z+'z/data=!3m1!1e3','_blank','noopener');
}
function handlePhoto(file){
  if(!file || !/^image\//.test(file.type)){ toast('Choose an image file (JPG or PNG).'); return; }
  var fr=new FileReader();
  fr.onload=function(){
    var img=new Image();
    img.onload=function(){
      var max=2000, s=Math.min(1, max/Math.max(img.width,img.height)), cv=document.createElement('canvas');
      cv.width=Math.round(img.width*s); cv.height=Math.round(img.height*s);
      cv.getContext('2d').drawImage(img,0,0,cv.width,cv.height);
      var src=cv.toDataURL('image/jpeg',0.86);
      checkpoint();
      S.photo={src:src, w:cv.width, h:cv.height, mpp:30/cv.width, x:S.view.cx, y:S.view.cy};
      loadPhotoImage(); S.src='photo'; savePhoto();
      fitTo(R0(), photoBounds());
      changed();
      toast('Photo loaded at an assumed 30 m width. Measure a known length (M) and calibrate.');
    };
    img.src=fr.result;
  };
  fr.readAsDataURL(file);
}
function photoBounds(){ var p=S.photo, w=p.w*p.mpp, h=p.h*p.mpp; return [p.x-w/2,p.y-h/2,p.x+w/2,p.y+h/2]; }
function calibrate(known){
  if(!S.photo || !measure || measure.length<2){ toast('Measure a known length on the photo first (tool M).'); return; }
  var cur=dist(measure[0],measure[1]); if(!(known>0) || cur<=0) return;
  var f=known/cur, cx=S.photo.x, cy=S.photo.y;
  checkpoint();
  function sc(p){ return [cx+(p[0]-cx)*f, cy+(p[1]-cy)*f]; }
  S.photo.mpp*=f;
  S.planes.forEach(function(pl){ pl.pts=pl.pts.map(sc); });
  S.obs.forEach(function(o){ o.pts=o.pts.map(sc); });
  S.panels=[]; measure=measure.map(sc);
  if(S.lastAuto) runAuto(S.lastAuto,true);
  fitTo(R0(), photoBounds());
  changed(); toast('Calibrated: photo now '+fmt(S.photo.w*S.photo.mpp,1)+' m wide. Re-run the panel layout if needed.');
}

/* ── imagery analysis: read the real roof from the picture ───
   Everything below works on pixels of the imagery the user sees
   (Esri / Google capture / uploaded photo), sampled around a point. */
function imageryAvailable(){ return !!((S.src==='photo' && S.photo && S.photo.img) || S.site); }
function imageryCanvas(cx,cy,W,H,ppm){
  var cv=document.createElement('canvas'); cv.width=W; cv.height=H;
  var r={ctx:cv.getContext('2d',{willReadFrequently:true}), W:W, H:H, dpr:1, view:{cx:cx,cy:cy,scale:ppm}, imageryOnly:true, missing:0};
  render(r); return r;
}
function buildPatch(data,W,H,cx,cy,ppm){
  var N=W*H, L=new Float32Array(N), A=new Float32Array(N), B=new Float32Array(N);
  // brightness L, plus colour normalised by brightness (sunlit and shaded slopes of one roof keep the same A/B)
  for(var i=0;i<N;i++){ var r=data[i*4], g=data[i*4+1], b=data[i*4+2], s=r+g+b+45; L[i]=0.299*r+0.587*g+0.114*b; A[i]=300*(r-g)/s; B[i]=300*((r+g)/2-b)/s; }
  function blur(X){ var Y=new Float32Array(N); for(var y=0;y<H;y++) for(var x=0;x<W;x++){ var s=0,n=0;
      for(var dy=-1;dy<=1;dy++){ var yy=y+dy; if(yy<0||yy>=H) continue; for(var dx=-1;dx<=1;dx++){ var xx=x+dx; if(xx<0||xx>=W) continue; s+=X[yy*W+xx]; n++; } }
      Y[y*W+x]=s/n; } return Y; }
  return {W:W, H:H, cx:cx, cy:cy, ppm:ppm, L:blur(L), A:blur(A), B:blur(B)};
}
function patchNow(cx,cy,sizeM,ppm){
  var W=Math.max(16,Math.round(sizeM*ppm)), r=imageryCanvas(cx,cy,W,W,ppm), d;
  try{ d=r.ctx.getImageData(0,0,W,W).data; }catch(e){ return null; }
  var P=buildPatch(d,W,W,cx,cy,ppm); P.missing=r.missing; return P;
}
function patchReady(cx,cy,sizeM,ppm,timeout){
  return new Promise(function(resolve){
    var t0=Date.now();
    (function poll(){
      var W=Math.max(16,Math.round(sizeM*ppm)), r=imageryCanvas(cx,cy,W,W,ppm);
      if(r.missing && Date.now()-t0<timeout){ setTimeout(poll,150); return; }
      var d; try{ d=r.ctx.getImageData(0,0,W,W).data; }catch(e){ resolve(null); return; }
      resolve(buildPatch(d,W,W,cx,cy,ppm));
    })();
  });
}
function pToM(P,i,j){ return [P.cx+(i+0.5-P.W/2)/P.ppm, P.cy-(j+0.5-P.H/2)/P.ppm]; }
function mToP(P,x,y){ return [Math.floor((x-P.cx)*P.ppm+P.W/2), Math.floor(-(y-P.cy)*P.ppm+P.H/2)]; }
function nativePpm(){ return (S.src==='photo' && S.photo) ? 1/S.photo.mpp : kAt(MAX_NATIVE); }

/* region growing from a seed: roof material shares colour (chroma) even
   where slopes differ in brightness, so chroma is held tight and
   brightness loose, with a local-step limit to stop at real edges */
function grow(P,si,sj,tc){
  var W=P.W, H=P.H, N=W*H, m=new Uint8Array(N), q=new Int32Array(N), qh=0, qt=0, sL=0, sA=0, sB=0, n=0, x, y;
  var vL=[], vA=[], vB=[];                       // median of a 7×7 spot: robust to a ridge line or vent under the click
  for(var dy=-3;dy<=3;dy++) for(var dx=-3;dx<=3;dx++){ x=si+dx; y=sj+dy; if(x<0||y<0||x>=W||y>=H) continue; var k0=y*W+x; vL.push(P.L[k0]); vA.push(P.A[k0]); vB.push(P.B[k0]); n++; }
  function med(v){ v.sort(function(a,b){ return a-b; }); return v[v.length>>1]; }
  sL=med(vL); sA=med(vA); sB=med(vB);
  var tl=tc*2.4+26, step=12+tc*0.55, s0=sj*W+si, touch=false;
  m[s0]=1; q[qt++]=s0;
  var NB=[1,-1,W,-W];
  while(qh<qt){
    var k=q[qh++]; x=k%W; y=(k-x)/W;
    for(var t=0;t<4;t++){
      if((t===0&&x===W-1)||(t===1&&x===0)||(t===2&&y===H-1)||(t===3&&y===0)) continue;
      var nk=k+NB[t]; if(m[nk]) continue;
      if(Math.abs(P.A[nk]-sA)<tc && Math.abs(P.B[nk]-sB)<tc && Math.abs(P.L[nk]-sL)<tl && Math.abs(P.L[nk]-P.L[k])<step){
        m[nk]=1; q[qt++]=nk; var nx=nk%W, ny=(nk-nx)/W; if(nx===0||ny===0||nx===W-1||ny===H-1) touch=true;
      }
    }
  }
  return {m:m, cnt:qt, touch:touch};
}
function maskHull(m,W,H){
  var pts=[];
  for(var y=0;y<H;y++){ var l=-1, r=-1; for(var x=0;x<W;x++){ if(m[y*W+x]){ if(l<0) l=x; r=x; } } if(l>=0){ pts.push([l,y]); pts.push([r+1,y]); pts.push([l,y+1]); pts.push([r+1,y+1]); } }
  return pts.length>2 ? hull(pts) : [];
}
function minRectArea(h){
  var best=Infinity;
  for(var i=0;i<h.length;i++){ var a=h[i], b=h[(i+1)%h.length], L=dist(a,b); if(L<1e-9) continue;
    var ux=(b[0]-a[0])/L, uy=(b[1]-a[1])/L, u0=Infinity,u1=-Infinity,v0=Infinity,v1=-Infinity;
    h.forEach(function(p){ var u=p[0]*ux+p[1]*uy, v=-p[0]*uy+p[1]*ux; if(u<u0)u0=u; if(u>u1)u1=u; if(v<v0)v0=v; if(v>v1)v1=v; });
    best=Math.min(best,(u1-u0)*(v1-v0)); }
  return best;
}
/* try a range of colour tolerances and keep the region that looks most
   like one building: solid (fills its hull) and rectangular (fills its
   tightest rotated box). Leaks into neighbours, yards or roads score low. */
function autoGrow(P,si,sj){
  var minPx=6*P.ppm*P.ppm, maxPx=P.W*P.H*0.45, cands=[];
  [6,8,10,12,15,18,22,27,33].forEach(function(tc){
    var g=grow(P,si,sj,tc);
    if(g.touch || g.cnt>maxPx || g.cnt<minPx) return;
    var h=maskHull(g.m,P.W,P.H), ha=Math.abs(area(h)), ra=minRectArea(h);
    var sol=g.cnt/Math.max(1,ha), rect=g.cnt/Math.max(1,ra);
    cands.push({m:g.m, cnt:g.cnt, tc:tc, sol:sol, rect:rect, score:sol*rect});
  });
  if(!cands.length) return null;
  var top=Math.max.apply(null,cands.map(function(c){ return c.score; }));
  if(top<0.45) return null;
  var ok=cands.filter(function(c){ return c.score>=top*0.9; });
  ok.sort(function(a,b){ return b.cnt-a.cnt; });                     // largest building-like region
  return ok[0];
}
function morph(m,W,H,dil){
  var o=new Uint8Array(W*H);
  for(var y=0;y<H;y++) for(var x=0;x<W;x++){
    var v=dil ? 0 : 1, done=false;
    for(var dy=-1;dy<=1 && !done;dy++) for(var dx=-1;dx<=1;dx++){
      var xx=x+dx, yy=y+dy, s=(xx<0||yy<0||xx>=W||yy>=H) ? 0 : m[yy*W+xx];
      if(dil && s){ v=1; done=true; break; } if(!dil && !s){ v=0; done=true; break; }
    }
    o[y*W+x]=v;
  }
  return o;
}
function cleanMask(m,W,H){
  m=morph(morph(m,W,H,true),W,H,true); m=morph(morph(m,W,H,false),W,H,false);   // close small gaps
  var seen=new Uint8Array(W*H), q=[], k, out=new Uint8Array(W*H);              // fill holes (vents, skylights)
  for(var x=0;x<W;x++){ q.push(x, (H-1)*W+x); } for(var y=0;y<H;y++){ q.push(y*W, y*W+W-1); }
  while(q.length){ k=q.pop(); if(seen[k] || m[k]) continue; seen[k]=1; var cx=k%W, cy=(k-cx)/W;
    if(cx>0) q.push(k-1); if(cx<W-1) q.push(k+1); if(cy>0) q.push(k-W); if(cy<H-1) q.push(k+W); }
  for(k=0;k<W*H;k++) out[k]=seen[k] ? 0 : 1;
  return out;
}
function keepComponent(m,W,H,si,sj){
  var keep=new Uint8Array(W*H), s=sj*W+si, q=[s];
  if(!m[s]){ var bd=Infinity; for(var k=0;k<W*H;k++) if(m[k]){ var x=k%W, y=(k-x)/W, d=(x-si)*(x-si)+(y-sj)*(y-sj); if(d<bd){ bd=d; s=k; } } q=[s]; }
  if(!m[s]) return m;
  keep[s]=1;
  while(q.length){ var kk=q.pop(), x0=kk%W, y0=(kk-x0)/W;
    if(x0>0 && m[kk-1] && !keep[kk-1]){ keep[kk-1]=1; q.push(kk-1); }
    if(x0<W-1 && m[kk+1] && !keep[kk+1]){ keep[kk+1]=1; q.push(kk+1); }
    if(y0>0 && m[kk-W] && !keep[kk-W]){ keep[kk-W]=1; q.push(kk-W); }
    if(y0<H-1 && m[kk+W] && !keep[kk+W]){ keep[kk+W]=1; q.push(kk+W); } }
  return keep;
}
function traceMask(m,W,H){            // Moore-neighbour boundary trace
  var start=-1; for(var k=0;k<W*H;k++) if(m[k]){ start=k; break; } if(start<0) return [];
  var D8=[[1,0],[1,1],[0,1],[-1,1],[-1,0],[-1,-1],[0,-1],[1,-1]], cx=start%W, cy=(start-cx)/W, sx=cx, sy=cy, dir=0, pts=[[cx,cy]], guard=W*H*4;
  while(guard-->0){
    var found=-1;
    for(var i=0;i<8;i++){ var nd=(dir+i)%8, nx=cx+D8[nd][0], ny=cy+D8[nd][1]; if(nx>=0&&ny>=0&&nx<W&&ny<H&&m[ny*W+nx]){ found=nd; break; } }
    if(found<0) break;
    cx+=D8[found][0]; cy+=D8[found][1]; dir=(found+6)%8;
    if(cx===sx && cy===sy) break;
    pts.push([cx,cy]);
  }
  return pts;
}
function dpSimplify(pts,eps){
  if(pts.length<3) return pts.slice();
  var keep=new Uint8Array(pts.length); keep[0]=keep[pts.length-1]=1;
  (function rec(a,b){ var mx=0, idx=-1; for(var i=a+1;i<b;i++){ var d=segDist(pts[i],pts[a],pts[b]); if(d>mx){ mx=d; idx=i; } } if(mx>eps){ keep[idx]=1; rec(a,idx); rec(idx,b); } })(0,pts.length-1);
  return pts.filter(function(_,i){ return keep[i]; });
}
function closedSimplify(pts,eps){
  if(pts.length<4) return pts;
  var far=0, fd=0; for(var i=1;i<pts.length;i++){ var d=dist(pts[0],pts[i]); if(d>fd){ fd=d; far=i; } }
  var a=dpSimplify(pts.slice(0,far+1),eps), b=dpSimplify(pts.slice(far).concat([pts[0]]),eps);
  return dedupePts(a.slice(0,-1).concat(b.slice(0,-1)));
}
function lineX(p1,d1,p2,d2){ var den=d1[0]*d2[1]-d1[1]*d2[0]; if(Math.abs(den)<1e-6) return null; var t=((p2[0]-p1[0])*d2[1]-(p2[1]-p1[1])*d2[0])/den; return [p1[0]+d1[0]*t, p1[1]+d1[1]*t]; }
function dominantAngle(poly){
  var hist=new Float32Array(180);
  for(var i=0;i<poly.length;i++){ var a=poly[i], b=poly[(i+1)%poly.length], L=dist(a,b); if(L<0.3) continue;
    var ang=((Math.atan2(b[1]-a[1],b[0]-a[0])/D)%90+90)%90;
    for(var k=-3;k<=3;k++){ var bin=Math.round((ang+k)*2); bin=((bin%180)+180)%180; hist[bin]+=L*Math.exp(-k*k/4); } }
  var bi=0; for(var j=1;j<180;j++) if(hist[j]>hist[bi]) bi=j;
  return bi/2*D;
}
function regularize(poly){
  if(poly.length<3) return poly;
  var th=dominantAngle(poly), dirs=[], mids=[], i;
  for(i=0;i<poly.length;i++){
    var a=poly[i], b=poly[(i+1)%poly.length], ang=Math.atan2(b[1]-a[1],b[0]-a[0]);
    for(var q=0;q<4;q++){ var t=th+q*Math.PI/2, df=Math.atan2(Math.sin(ang-t),Math.cos(ang-t)); if(Math.abs(df)<16*D){ ang=t; break; } }
    dirs.push([Math.cos(ang),Math.sin(ang)]); mids.push([(a[0]+b[0])/2,(a[1]+b[1])/2]);
  }
  var out=[];
  for(i=0;i<poly.length;i++){ var p=(i-1+poly.length)%poly.length, x=lineX(mids[p],dirs[p],mids[i],dirs[i]);
    if(!x) continue; out.push(dist(x,poly[i])<4 ? x : poly[i]); }
  out=dedupePts(out);
  var changed=true;
  while(changed && out.length>3){ changed=false;
    for(i=0;i<out.length;i++){ var A=out[(i-1+out.length)%out.length], Bp=out[i], C=out[(i+1)%out.length];
      if(segDist(Bp,A,C)<0.45 || dist(A,Bp)<0.6){ out.splice(i,1); changed=true; break; } } }
  return out;
}
function fitRectangle(poly){
  var th=dominantAngle(poly), eu=[Math.cos(th),Math.sin(th)], ev=[-Math.sin(th),Math.cos(th)];
  var us=poly.map(function(p){ return p[0]*eu[0]+p[1]*eu[1]; }), vs=poly.map(function(p){ return p[0]*ev[0]+p[1]*ev[1]; });
  var u0=Math.min.apply(null,us), u1=Math.max.apply(null,us), v0=Math.min.apply(null,vs), v1=Math.max.apply(null,vs);
  var rect=[[u0,v0],[u1,v0],[u1,v1],[u0,v1]].map(function(q){ return [eu[0]*q[0]+ev[0]*q[1], eu[1]*q[0]+ev[1]*q[1]]; });
  return {rect:rect, fill:Math.abs(area(poly))/Math.max(1e-6,(u1-u0)*(v1-v0)), th:th, u0:u0,u1:u1,v0:v0,v1:v1, eu:eu, ev:ev};
}
function maskToOutline(P,mask){
  var pix=traceMask(mask,P.W,P.H); if(pix.length<8) return null;
  var poly=pix.map(function(q){ return pToM(P,q[0],q[1]); });
  poly=closedSimplify(poly, Math.max(0.8, 2.8/P.ppm));
  if(poly.length<3) return null;
  if(area(poly)<0) poly.reverse();
  var fr=fitRectangle(poly), out=fr.fill>0.88 ? fr.rect : regularize(regularize(poly));
  if(area(out)<0) out.reverse();
  return out.length>=3 ? out : null;
}

/* read the slopes from the picture: different slopes catch the sun
   differently, so a pitched roof splits into near-uniform brightness
   patches. Each candidate (single, gable either way with the ridge
   offset, hip) is scored by how much brightness variance it explains. */
function lumSamples(P,poly){
  var bb=bbox(poly), out=[], ij0=mToP(P,bb[0],bb[3]), ij1=mToP(P,bb[2],bb[1]);
  var span=(ij1[0]-ij0[0]+1)*(ij1[1]-ij0[1]+1), step=Math.max(1,Math.round(Math.sqrt(span/3500)));
  for(var j=Math.max(0,ij0[1]);j<=Math.min(P.H-1,ij1[1]);j+=step) for(var i=Math.max(0,ij0[0]);i<=Math.min(P.W-1,ij1[0]);i+=step){
    var m=pToM(P,i,j); if(!inPoly(m,poly)) continue;
    var near=Infinity; for(var e=0;e<poly.length;e++) near=Math.min(near,segDist(m,poly[e],poly[(e+1)%poly.length]));
    if(near>0.35) out.push([m[0],m[1],P.L[j*P.W+i]]);
  }
  return out;
}
function explained(samples,faces){
  if(samples.length<30) return 0;
  var mean=0; samples.forEach(function(s){ mean+=s[2]; }); mean/=samples.length;
  var tot=0, acc=faces.map(function(){ return {s:0,s2:0,n:0}; });
  samples.forEach(function(s){ tot+=(s[2]-mean)*(s[2]-mean);
    for(var f=0;f<faces.length;f++) if(inPoly([s[0],s[1]],faces[f].pts)){ var a=acc[f]; a.s+=s[2]; a.s2+=s[2]*s[2]; a.n++; break; } });
  if(tot<=0) return 0;
  var within=0, small=0; acc.forEach(function(a){ if(a.n<8){ small++; return; } within+=a.s2-a.s*a.s/a.n; });
  return small ? 0 : Math.max(0,1-within/tot);
}
function gableFaces(pts,fr,alongU,t){
  var ax=alongU ? fr.ev : fr.eu, lo=alongU ? fr.v0 : fr.u0, hi=alongU ? fr.v1 : fr.u1, c0=lo+(hi-lo)*t;
  var s1=clipHalf(pts,ax[0],ax[1],-c0), s2=clipHalf(pts,-ax[0],-ax[1],c0);
  if(s1.length<3 || s2.length<3) return null;
  return [[s1,-1],[s2,1]].map(function(pr){
    var f=pr[0]; if(area(f)<0) f.reverse();
    var dir=[ax[0]*pr[1],ax[1]*pr[1]], az=azOf(dir[0],dir[1]), best=-1, bd=-1;
    for(var i=0;i<f.length;i++){ var p=f[i], q=f[(i+1)%f.length], el=dist(p,q); if(el<0.3) continue;
      var par=Math.abs(((q[0]-p[0])*ax[0]+(q[1]-p[1])*ax[1])/el); if(par>0.3) continue;
      var dd=Math.abs(ax[0]*(p[0]+q[0])/2+ax[1]*(p[1]+q[1])/2-c0); if(dd>bd){ bd=dd; best=i; } }
    return {pts:f, az:az, edge:best<0?longestEdge(f):best};
  });
}
function hipFaces(pts){
  if(!isConvex(pts)) return null;
  var lines=pts.map(function(_,i){ return edgeLine(pts,i); }), faces=[];
  lines.forEach(function(L,i){
    var f=faceFromEdge(pts,L,lines.filter(function(_,j){ return j!==i; }));
    if(f.length>=3 && Math.abs(area(f))>0.5) faces.push({pts:f, az:azOf(-L.nx,-L.ny), edge:eaveIndexOn(f,L)});
  });
  return faces.length>=2 ? faces : null;
}
function detectShape(P,outline){
  var pts=outline.slice(); if(area(pts)<0) pts.reverse();
  var samples=lumSamples(P,pts), fr=fitRectangle(pts), best={kind:'single', faces:null, r2:0, score:0};
  if(samples.length<30) return best;
  [true,false].forEach(function(alongU){
    for(var t=0.3;t<=0.701;t+=0.05){ var f=gableFaces(pts,fr,alongU,t); if(!f) continue;
      var r2=explained(samples,f), sc=r2-0.05; if(sc>best.score) best={kind:'gable', faces:f, r2:r2, score:sc}; }
  });
  var h=hipFaces(pts);
  if(h){ var r2h=explained(samples,h), sch=r2h-0.05*(h.length-1)+0.02; if(sch>best.score) best={kind:'hip', faces:h, r2:r2h, score:sch}; }
  if(best.r2<0.45) return {kind:'single', faces:null, r2:best.r2, score:0};
  return best;
}

/* corner snapping: the strongest roof corner (Harris response) near a point */
function cornerNear(m,radiusM){
  if(!imageryAvailable()) return null;
  var ppm=clamp(Math.max(S.view.scale,nativePpm()),3,14), size=radiusM*2+1.6, P=patchNow(m[0],m[1],size,ppm);
  if(!P || P.missing) return null;
  var W=P.W, H=P.H, L=P.L, c=mToP(P,m[0],m[1]), rad=Math.round(radiusM*ppm), best=null, bv=0, sum=0, cnt=0;
  for(var y=2;y<H-2;y++) for(var x=2;x<W-2;x++){
    var sxx=0, syy=0, sxy=0;
    for(var dy=-1;dy<=1;dy++) for(var dx=-1;dx<=1;dx++){ var k=(y+dy)*W+(x+dx), gx=(L[k+1]-L[k-1])/2, gy=(L[k+W]-L[k-W])/2; sxx+=gx*gx; syy+=gy*gy; sxy+=gx*gy; }
    var rr=sxx*syy-sxy*sxy-0.05*(sxx+syy)*(sxx+syy);
    if(rr>0){ sum+=rr; cnt++; }
    if(Math.hypot(x-c[0],y-c[1])<=rad && rr>bv){ bv=rr; best=[x,y]; }
  }
  if(!best || bv<2.5e5 || (cnt && bv<4*sum/cnt)) return null;
  return pToM(P,best[0],best[1]);
}

/* detect a roof where the user clicked (Shift = add to the last one) */
var lastDetect=null, detecting=false;
async function detectAt(m,add){
  if(!imageryAvailable()){ toast('Load imagery first (step 1).'); return; }
  if(detecting) return; detecting=true; UI.root.classList.add('rd-busy');
  toast('Reading the roof from the imagery…');
  try{
    var ppm=clamp(nativePpm(),2.5,8), P=null, g=null, si, sj, sizes=[60,120];
    if(add && lastDetect){ P=lastDetect.P; var ij=mToP(P,m[0],m[1]); si=ij[0]; sj=ij[1];
      if(si<2||sj<2||si>=P.W-2||sj>=P.H-2){ add=false; P=null; } }
    for(var z=0; !P || (!g && z<sizes.length); z++){
      if(!add || !P){ P=await patchReady(m[0],m[1],sizes[Math.min(z,sizes.length-1)], z ? ppm*0.6 : ppm, 2500); if(!P){ toast('This imagery source can’t be read. Switch to Satellite or your own photo, or trace by hand (R).'); return; } si=Math.floor(P.W/2); sj=Math.floor(P.H/2); }
      g=autoGrow(P,si,sj);
      if(add) break;
      if(!g && z>=sizes.length-1) break;
    }
    if(!g){ toast('Couldn’t find a clear roof edge there. Zoom in and click the middle of the roof, or trace it by hand (R).'); return; }
    var mask=keepComponent(cleanMask(g.m,P.W,P.H),P.W,P.H,si,sj);
    if(add && lastDetect){ var u=new Uint8Array(mask.length); for(var k=0;k<mask.length;k++) u[k]=mask[k]|lastDetect.mask[k]; mask=cleanMask(u,P.W,P.H); }
    var outline=maskToOutline(P,mask);
    if(!outline || Math.abs(area(outline))<6){ toast('That area is too small for a roof. Click the middle of the roof.'); return; }
    checkpoint();
    if(add && lastDetect){ var gone=lastDetect.ids; S.planes=S.planes.filter(function(p){ return gone.indexOf(p.id)<0; }); S.panels=S.panels.filter(function(p){ return gone.indexOf(p.pl)<0; }); }
    var shape=detectShape(P,outline), name='Roof '+LETTERS[(S.planes.length)%26], made=[];
    var base={name:name, tilt:20, setback:0.3, mount:'flush', rackTilt:10, orient:'portrait', gap:0.02, rowGap:0.02};
    if(shape.faces){
      shape.faces.forEach(function(f){ made.push(makeFace(base,dedupePts(f.pts),f.az,f.edge,compass(f.az))); });
    } else {
      var e=longestEdge(outline);
      made.push({id:uid('p'), name:name, pts:outline, tilt:15, az:defaultAz(outline,e), setback:0.3, mount:'flush', rackTilt:10, orient:'portrait', edge:e, gap:0.02, rowGap:0.02, off:[0,0]});
    }
    made.forEach(function(p){ p.src='detected'; p.conf=shape.r2; S.planes.push(p); });
    lastDetect={P:P, mask:mask, ids:made.map(function(p){ return p.id; })};
    sel={t:'plane', id:made.slice().sort(function(a,b){ return planeFactor(b)-planeFactor(a); })[0].id}; editorKey='';
    var b=designBounds(); if(b) fitTo(R0(),b,0.22);
    if(S.lastAuto) runAuto(S.lastAuto,true); else changed();
    var a=Math.abs(area(outline));
    if(shape.kind==='single') toast('Roof outline found ('+fmt(a,0)+' m²). Slopes weren’t clear in the photo — choose its shape in step 2 (gable, hip, flat…). Shift+click to add a missed part.');
    else toast((shape.kind==='hip'?'Hip':'Gable')+' roof found: '+made.length+' slopes, '+fmt(a,0)+' m², ridge read from the photo ('+Math.round(shape.r2*100)+'% match). Pitch can’t be seen from above — set it in step 2.');
  } finally { detecting=false; UI.root && UI.root.classList.remove('rd-busy'); }
}

/* snap the corners of a face to the real roof corners nearby; corners
   shared with other faces move together so ridges and hips stay joined */
function linkedVertices(pt,except){
  var out=[];
  S.planes.concat(S.obs).forEach(function(o){ o.pts.forEach(function(p,i){ if((o!==except.o || i!==except.i) && dist(p,pt)<0.05) out.push({o:o,i:i}); }); });
  return out;
}
function snapFaceToRoof(o){
  if(!imageryAvailable()){ toast('Load imagery first.'); return; }
  checkpoint();
  var moved=0;
  o.pts.forEach(function(p,i){
    var c=cornerNear(p,0.9); if(!c || dist(c,p)<0.05) return;
    var links=linkedVertices(p,{o:o,i:i});
    o.pts[i]=c.slice(); links.forEach(function(l){ l.o.pts[l.i]=c.slice(); }); moved++;
  });
  if(!moved){ hist.pop(); toast('Corners already sit on the strongest roof corners nearby.'); return; }
  capCache.key=''; if(S.lastAuto) runAuto(S.lastAuto,true); else changed();
  toast(moved+' corner'+(moved>1?'s':'')+' snapped to the roof in the imagery.');
}

async function readShape(pl){
  if(!imageryAvailable()){ toast('Load imagery first.'); return; }
  var bb=bbox(pl.pts), c=[(bb[0]+bb[2])/2,(bb[1]+bb[3])/2], size=Math.max(bb[2]-bb[0],bb[3]-bb[1])*1.5+6;
  toast('Reading the slopes from the imagery…');
  var P=await patchReady(c[0],c[1],size,clamp(nativePpm(),2.5,8),2500);
  if(!P){ toast('This imagery source can’t be read — choose the shape by hand.'); return; }
  var shape=detectShape(P,pl.pts);
  if(!shape.faces){ toast('No clear slopes in the photo (flat or one slope?). Choose Flat or Shed by hand.'); return; }
  checkpoint();
  var base={name:pl.name.replace(/\s+(N|NNE|NE|ENE|E|ESE|SE|SSE|S|SSW|SW|WSW|W|WNW|NW|NNW)$/,''), tilt:pl.tilt>=5?pl.tilt:20, setback:pl.setback, mount:'flush', rackTilt:pl.rackTilt, orient:pl.orient, gap:pl.gap, rowGap:pl.rowGap, noPanels:pl.noPanels};
  var faces=shape.faces.map(function(f){ var p=makeFace(base,dedupePts(f.pts),f.az,f.edge,compass(f.az)); p.src='detected'; p.conf=shape.r2; return p; });
  replacePlane(pl,faces,(shape.kind==='hip'?'Hip':'Gable')+' roof read from the photo: '+faces.length+' slopes ('+Math.round(shape.r2*100)+'% match).');
}

/* ── rendering ─────────────────────────────────────────────── */
var R=null, MAIN={cv:null,ctx:null,W:0,H:0,dpr:1}, mirrors=[];
function R0(){ return {ctx:MAIN.ctx, W:MAIN.W, H:MAIN.H, dpr:MAIN.dpr, view:S.view, clean:false, main:true}; }
function toS(x,y){ return [R.W/2+(x-R.view.cx)*R.view.scale, R.H/2-(y-R.view.cy)*R.view.scale]; }
function toM(sx,sy){ return [R.view.cx+(sx-R.W/2)/R.view.scale, R.view.cy-(sy-R.H/2)/R.view.scale]; }
function path(c,pts,close){ c.beginPath(); pts.forEach(function(p,i){ if(i) c.lineTo(p[0],p[1]); else c.moveTo(p[0],p[1]); }); if(close) c.closePath(); }
function lerp(a,b,t){ return [a[0]+(b[0]-a[0])*t, a[1]+(b[1]-a[1])*t]; }
function mix(c1,c2,t){ var a=parseInt(c1.slice(1),16), b=parseInt(c2.slice(1),16);
  var r=Math.round(((a>>16)&255)*(1-t)+((b>>16)&255)*t), g=Math.round(((a>>8)&255)*(1-t)+((b>>8)&255)*t), bl=Math.round((a&255)*(1-t)+(b&255)*t);
  return 'rgb('+r+','+g+','+bl+')'; }
function label(c,text,x,y,opt){
  opt=opt||{}; c.font=(opt.bold?'700 ':'600 ')+(opt.size||11)+'px "DM Sans",system-ui,sans-serif';
  var w=c.measureText(text).width+12, h=(opt.size||11)+9;
  c.fillStyle=opt.bg||'rgba(6,16,29,.82)'; roundRect(c,x-w/2,y-h/2,w,h,h/2); c.fill();
  if(opt.border){ c.strokeStyle=opt.border; c.lineWidth=1; c.stroke(); }
  c.fillStyle=opt.color||'#f7fafc'; c.textAlign='center'; c.textBaseline='middle'; c.fillText(text,x,y+0.5);
}
function labelAvoid(c,text,x,y,opt){         // nudge labels so they don't stack on each other
  opt=opt||{}; c.font=(opt.bold?'700 ':'600 ')+(opt.size||11)+'px "DM Sans",system-ui,sans-serif';
  var w=c.measureText(text).width+12, h=(opt.size||11)+9, boxes=R._boxes||(R._boxes=[]), tries=[0,1,-1,2,-2,3,-3,4], yy=y;
  for(var t=0;t<tries.length;t++){
    yy=y+tries[t]*(h+3);
    var hit=boxes.some(function(b){ return Math.abs(b[0]-x)<(b[2]+w)/2 && Math.abs(b[1]-yy)<(b[3]+h)/2; });
    if(!hit) break;
  }
  boxes.push([x,yy,w,h]); label(c,text,x,yy,opt);
}
function roundRect(c,x,y,w,h,r){ c.beginPath(); c.moveTo(x+r,y); c.arcTo(x+w,y,x+w,y+h,r); c.arcTo(x+w,y+h,x,y+h,r); c.arcTo(x,y+h,x,y,r); c.arcTo(x,y,x+w,y,r); c.closePath(); }

function render(r){
  var prev=R; R=r; r._boxes=[]; var c=r.ctx;
  c.save(); c.setTransform(r.dpr,0,0,r.dpr,0,0);
  var overG=r.main && gActive();
  if(overG) c.clearRect(0,0,r.W,r.H); else { c.fillStyle='#0a1626'; c.fillRect(0,0,r.W,r.H); }
  if(!S.site && !(S.src==='photo' && S.photo)) drawGridBg(c);
  if(!r.noImagery && !overG) drawImagery(c);
  if(r.imageryOnly){ c.restore(); R=prev; return; }
  if(r.swipe!=null){ c.save(); c.beginPath(); c.rect(r.swipe,0,r.W-r.swipe,r.H); c.clip(); }
  if(!(peek && !r.clean)) drawDesign(c);
  if(r.swipe!=null){ c.restore(); drawSwipe(c); }
  if(!r.clean) drawInteractive(c);
  if(!r.thumb) drawChrome(c);
  c.restore(); R=prev;
}
function drawGridBg(c){
  var step=R.view.scale*5; if(step<12) step*=10;
  var o=toS(0,0); c.strokeStyle='rgba(121,157,191,.07)'; c.lineWidth=1; c.beginPath();
  for(var x=((o[0]%step)+step)%step; x<R.W; x+=step){ c.moveTo(x,0); c.lineTo(x,R.H); }
  for(var y=((o[1]%step)+step)%step; y<R.H; y+=step){ c.moveTo(0,y); c.lineTo(R.W,y); }
  c.stroke();
}
function drawDesign(c){
  var clean=R.clean, sun=R.sunOn || S.sun.on;
  S.planes.forEach(function(pl){
    var pts=pl.pts.map(function(p){ return toS(p[0],p[1]); }), isSel=!clean && sel && sel.t==='plane' && sel.id===pl.id;
    if(clean){ path(c,pts,true); c.fillStyle='rgba(255,208,100,.05)'; c.fill(); c.strokeStyle='rgba(255,208,100,.35)'; c.lineWidth=1; c.stroke(); return; }
    path(c,pts,true); c.fillStyle=isSel ? 'rgba(246,181,63,.17)' : 'rgba(246,181,63,.08)'; c.fill();
    if(pl.setback>0){ c.save(); path(c,pts,true); c.clip(); c.lineJoin='miter'; c.lineWidth=pl.setback*2*R.view.scale; c.strokeStyle='rgba(239,68,68,.16)'; path(c,pts,true); c.stroke(); c.restore(); }
    c.setLineDash([]); c.lineWidth=isSel ? 2.4 : 1.6; c.strokeStyle=isSel ? '#ffd064' : 'rgba(246,181,63,.92)'; path(c,pts,true); c.stroke();
    // eave edge used for row alignment
    var n=pl.pts.length, e=((pl.edge||0)%n+n)%n, ea=pts[e], eb=pts[(e+1)%n];
    c.lineWidth=isSel ? 4 : 3; c.strokeStyle='rgba(33,199,232,.85)'; c.beginPath(); c.moveTo(ea[0],ea[1]); c.lineTo(eb[0],eb[1]); c.stroke();
  });
  var heat=(!clean && S.opt.heat) || R.heat;
  if(heat) drawHeat(c);
  if(R.faceLabels) S.planes.forEach(function(pl){
    var pts=pl.pts.map(function(p){ return toS(p[0],p[1]); });
    path(c,pts,true); c.lineWidth=1.6; c.strokeStyle='rgba(255,208,100,.9)'; c.stroke();
  });
  S.obs.forEach(function(o){
    var pts=o.pts.map(function(p){ return toS(p[0],p[1]); }), isSel=!clean && sel && sel.t==='obs' && sel.id===o.id;
    if(clean && !R.faceLabels) return;
    if(clean){ path(c,pts,true); c.fillStyle='rgba(239,68,68,.28)'; c.fill(); c.setLineDash([4,3]); c.lineWidth=1.4; c.strokeStyle='#ef4444'; c.stroke(); c.setLineDash([]); return; }
    if(o.buf>0){ c.lineJoin='round'; c.lineWidth=o.buf*2*R.view.scale; c.strokeStyle='rgba(239,68,68,.10)'; path(c,pts,true); c.stroke(); }
    path(c,pts,true); c.fillStyle='rgba(239,68,68,.25)'; c.fill();
    c.setLineDash([5,4]); c.lineWidth=isSel ? 2.2 : 1.4; c.strokeStyle=isSel ? '#ffb4b4' : '#ef4444'; c.stroke(); c.setLineDash([]);
  });
  var s=sunNow(), shadows=sun ? currentShadows(s) : [];
  shadows.forEach(function(sh){ path(c,sh.map(function(p){ return toS(p[0],p[1]); }),true); c.fillStyle='rgba(2,6,14,.42)'; c.fill(); });
  S.panels.forEach(function(p){
    var rp=rectPts(p.x,p.y,p.a,p.du,p.dv), shaded=false;
    for(var i=0;i<shadows.length;i++) if(polyIntersect(rp,shadows[i])){ shaded=true; break; }
    var glow=0;
    if(sun && s.el>0){ var pl=planeById(p.pl); if(pl){ var t=mountTilt(pl)*D, cosA=Math.sin(s.el)*Math.cos(t)+Math.cos(s.el)*Math.sin(t)*Math.cos(s.az-pl.az*D); glow=clamp(cosA,0,1)*clamp(Math.sin(s.el)*1.6,0,1); } }
    var sp2=rp.map(function(q){ return toS(q[0],q[1]); });
    drawPanel(c,p,sp2,shaded,!clean && sel && sel.t==='panel' && sel.id===p.id,glow,!clean && p.bad);
    if(heat){ path(c,sp2,true); c.globalAlpha=0.5; c.fillStyle=yieldColor((p.orf==null?1:p.orf)*(p.acc==null?1:p.acc)); c.fill(); c.globalAlpha=1; }
  });
  if(R.faceLabels) S.planes.forEach(function(pl){
    var cnt=S.panels.filter(function(p){ return p.pl===pl.id; }).length, cc=centroid(pl.pts), sc=toS(cc[0],cc[1]);
    var tp=null; pl.pts.forEach(function(p){ var q=toS(p[0],p[1]); if(!tp || q[1]<tp[1]) tp=q; });
    var lx=cnt ? clamp(tp[0],80,R.W-80) : sc[0], ly=cnt ? Math.max(14,tp[1]-14) : sc[1];
    labelAvoid(c, faceTitle(pl,cnt), lx, ly, {bold:true,size:R.labelSize||12,bg:'rgba(6,16,29,.85)',border:'rgba(246,181,63,.6)'});
  });
  if(R.faceLabels) S.obs.forEach(function(o){ var cc=centroid(o.pts), sc=toS(cc[0],cc[1]); labelAvoid(c, o.name+(o.h>0?' · '+fmt(o.h,1)+' m':''), sc[0], sc[1]+16, {size:(R.labelSize||12)-1,color:'#ffd5d5',bg:'rgba(60,10,14,.85)'}); });
  if(!clean){
    S.planes.forEach(function(pl){
      var mine=S.panels.filter(function(p){ return p.pl===pl.id; }), cnt=mine.length, cc=centroid(pl.pts), sc=toS(cc[0],cc[1]);
      var lx=sc[0], ly=sc[1]-14;
      if(cnt){ // keep the label clear of the panels: sit above the face's top corner
        var tp=null; pl.pts.forEach(function(p){ var s=toS(p[0],p[1]); if(!tp || s[1]<tp[1]) tp=s; });
        lx=clamp(tp[0],90,R.W-90); ly=Math.max(16,tp[1]-16);
      }
      var L=Math.min(46, 2.2*R.view.scale), az=pl.az*D, ax=sc[0], ay=sc[1];
      if(!cnt){ // facing arrow while the face is still empty
        var ex=ax+Math.sin(az)*L, ey=ay-Math.cos(az)*L;
        c.strokeStyle='rgba(255,255,255,.85)'; c.lineWidth=1.6; c.beginPath(); c.moveTo(ax,ay); c.lineTo(ex,ey); c.stroke();
        var hx=Math.sin(az), hy=-Math.cos(az); c.beginPath(); c.moveTo(ex,ey); c.lineTo(ex-hx*7-hy*4, ey-hy*7+hx*4); c.lineTo(ex-hx*7+hy*4, ey-hy*7-hx*4); c.closePath(); c.fillStyle='#fff'; c.fill();
      }
      labelAvoid(c, faceTitle(pl,cnt), lx, ly, {bold:true,size:11,border:'rgba(246,181,63,.45)'});
    });
    S.obs.forEach(function(o){ var cc=centroid(o.pts), sc=toS(cc[0],cc[1]); labelAvoid(c, o.name+(o.h>0?' · '+fmt(o.h,1)+' m':''), sc[0], sc[1], {size:10,color:'#ffd5d5',bg:'rgba(60,10,14,.82)'}); });
  }
}
function drawHeat(c){
  S.planes.forEach(function(pl){
    var r=accessRaster(pl), f=planeFactor(pl), pts=pl.pts.map(function(p){ return toS(p[0],p[1]); });
    c.save(); path(c,pts,true); c.clip(); c.globalAlpha=0.45;
    if(r.min>=0.999){ c.fillStyle=yieldColor(f); path(c,pts,true); c.fill(); }
    else {
      var cs=r.res*R.view.scale, groups={};
      for(var j=0;j<r.rows;j++) for(var i=0;i<r.cols;i++){
        var col=yieldColor(f*r.vals[j*r.cols+i]); (groups[col]=groups[col]||[]).push(i,j);
      }
      Object.keys(groups).forEach(function(col){ var g=groups[col]; c.fillStyle=col; c.beginPath();
        for(var k=0;k<g.length;k+=2){ var s=toS(r.x0+g[k]*r.res, r.y0+g[k+1]*r.res); c.rect(s[0]-cs/2, s[1]-cs/2, cs+0.8, cs+0.8); }
        c.fill(); });
    }
    c.restore();
  });
}
function drawPanel(c,p,pts,shaded,selected,glow,bad){
  var w=Math.hypot(pts[1][0]-pts[0][0],pts[1][1]-pts[0][1]), h=Math.hypot(pts[3][0]-pts[0][0],pts[3][1]-pts[0][1]);
  if(w>5){ c.save(); c.translate(1.3,1.8); path(c,pts,true); c.fillStyle='rgba(0,0,0,.38)'; c.fill(); c.restore(); }
  path(c,pts,true);
  var g=c.createLinearGradient(pts[0][0],pts[0][1],pts[2][0],pts[2][1]);
  if(shaded){ g.addColorStop(0,'#0a1220'); g.addColorStop(1,'#111b2c'); }
  else { g.addColorStop(0,mix('#0c2549','#2f6fc9',glow*0.8)); g.addColorStop(1,mix('#173f78','#5b9bf0',glow*0.85)); }
  c.fillStyle=g; c.fill();
  if(Math.min(w,h)>9){
    var nu=p.o==='landscape' ? 10 : 6, nv=p.o==='landscape' ? 6 : 10, i;
    c.strokeStyle=shaded ? 'rgba(90,110,140,.25)' : 'rgba(140,180,230,.30)'; c.lineWidth=0.6; c.beginPath();
    for(i=1;i<nu;i++){ var a=lerp(pts[0],pts[1],i/nu), b=lerp(pts[3],pts[2],i/nu); c.moveTo(a[0],a[1]); c.lineTo(b[0],b[1]); }
    for(i=1;i<nv;i++){ var a2=lerp(pts[0],pts[3],i/nv), b2=lerp(pts[1],pts[2],i/nv); c.moveTo(a2[0],a2[1]); c.lineTo(b2[0],b2[1]); }
    c.stroke();
  }
  if(!shaded && w>8){
    c.save(); path(c,pts,true); c.clip(); c.globalAlpha=0.10+glow*0.32;
    var m1=lerp(pts[0],pts[1],0.62), m2=lerp(pts[0],pts[3],0.62);
    c.beginPath(); c.moveTo(pts[0][0],pts[0][1]); c.lineTo(m1[0],m1[1]); c.lineTo(m2[0],m2[1]); c.closePath(); c.fillStyle='#ffffff'; c.fill(); c.restore();
  }
  if(shaded){ c.save(); path(c,pts,true); c.clip(); c.strokeStyle='rgba(249,115,22,.55)'; c.lineWidth=1; c.beginPath();
    var x0=Math.min(pts[0][0],pts[1][0],pts[2][0],pts[3][0]), x1=Math.max(pts[0][0],pts[1][0],pts[2][0],pts[3][0]), y0=Math.min(pts[0][1],pts[1][1],pts[2][1],pts[3][1]), y1=Math.max(pts[0][1],pts[1][1],pts[2][1],pts[3][1]);
    for(var k=x0-(y1-y0);k<x1;k+=5){ c.moveTo(k,y1); c.lineTo(k+(y1-y0),y0); } c.stroke(); c.restore(); }
  path(c,pts,true); c.lineWidth=selected||bad ? 2 : Math.max(0.6,Math.min(1.5,w*0.035));
  c.strokeStyle=bad ? '#ef4444' : (selected ? '#ffd064' : 'rgba(214,226,240,.88)'); c.stroke();
}
function drawInteractive(c){
  // selection handles
  var so=selObj();
  if(so && (sel.t==='plane' || sel.t==='obs')){
    var pts=so.pts.map(function(p){ return toS(p[0],p[1]); });
    pts.forEach(function(p,i){
      var q=pts[(i+1)%pts.length], mid=lerp(p,q,0.5), len=dist(so.pts[i],so.pts[(i+1)%so.pts.length]);
      if(Math.hypot(q[0]-p[0],q[1]-p[1])>70) label(c, fmt(len,2)+' m', mid[0], mid[1]-12, {size:10});
      c.fillStyle='rgba(6,16,29,.9)'; c.strokeStyle='#ffd064'; c.lineWidth=1.4; c.fillRect(mid[0]-3.5,mid[1]-3.5,7,7); c.strokeRect(mid[0]-3.5,mid[1]-3.5,7,7);
    });
    pts.forEach(function(p){ c.beginPath(); c.arc(p[0],p[1],5.5,0,Math.PI*2); c.fillStyle='#fff'; c.fill(); c.lineWidth=2; c.strokeStyle='#f6b53f'; c.stroke(); });
  }
  // ghost panel
  if(tool==='add' && ghost){
    var gp=rectPts(ghost.x,ghost.y,ghost.a,ghost.du,ghost.dv).map(function(q){ return toS(q[0],q[1]); });
    path(c,gp,true); c.fillStyle=ghost.ok ? 'rgba(49,211,138,.35)' : 'rgba(239,68,68,.35)'; c.fill();
    c.lineWidth=1.6; c.strokeStyle=ghost.ok ? '#31d38a' : '#ef4444'; c.stroke();
  }
  // draft polygon
  if(draft && draft.pts.length){
    var dp=draft.pts.map(function(p){ return toS(p[0],p[1]); }), col=draft.kind==='roof' ? '#ffd064' : '#ef4444';
    var hp=hoverPt ? toS(hoverPt[0],hoverPt[1]) : null;
    if(dp.length>=2){ path(c,dp.concat(hp?[hp]:[]),false); c.fillStyle=draft.kind==='roof' ? 'rgba(246,181,63,.10)' : 'rgba(239,68,68,.12)'; c.fill(); }
    c.setLineDash([]); c.lineWidth=2; c.strokeStyle=col; path(c,dp,false); c.stroke();
    if(hp){ c.setLineDash([6,5]); c.beginPath(); c.moveTo(dp[dp.length-1][0],dp[dp.length-1][1]); c.lineTo(hp[0],hp[1]); if(dp.length>=2) c.lineTo(dp[0][0],dp[0][1]); c.stroke(); c.setLineDash([]); }
    for(var i=1;i<draft.pts.length;i++){ var a=dp[i-1], b=dp[i]; if(Math.hypot(b[0]-a[0],b[1]-a[1])>44) { var mm=lerp(a,b,0.5); label(c, fmt(dist(draft.pts[i-1],draft.pts[i]),2)+' m', mm[0], mm[1]-12, {size:10}); } }
    if(hoverPt){ var last=draft.pts[draft.pts.length-1], ml=lerp(dp[dp.length-1],hp,0.5); label(c, fmt(dist(last,hoverPt),2)+' m', ml[0], ml[1]-12, {size:10,color:'#ffd064'}); }
    dp.forEach(function(p,i){ c.beginPath(); c.arc(p[0],p[1],i===0 && draft.pts.length>=3 ? 7 : 4.5,0,Math.PI*2); c.fillStyle=i===0 ? col : '#fff'; c.fill(); });
    if(hoverPt && hoverSnap){ c.beginPath(); c.arc(hp[0],hp[1],9,0,Math.PI*2); c.strokeStyle='#21c7e8'; c.lineWidth=2; c.stroke(); }
    if(draft.pts.length>=3){ var ar=Math.abs(area(draft.pts.concat(hoverPt?[hoverPt]:[]))); label(c, fmt(ar,1)+' m² plan', dp[0][0], dp[0][1]+20, {size:10,color:'#ffd064'}); }
  } else if(hoverPt && hoverSnap && (tool==='roof' || tool==='obs')){
    var hs=toS(hoverPt[0],hoverPt[1]); c.beginPath(); c.arc(hs[0],hs[1],9,0,Math.PI*2); c.strokeStyle='#21c7e8'; c.lineWidth=2; c.stroke();
  }
  // split line
  if(tool==='split' && splitA){
    var s0=toS(splitA[0],splitA[1]), s1=hoverPt ? toS(hoverPt[0],hoverPt[1]) : s0;
    c.strokeStyle='#21c7e8'; c.lineWidth=2.2; c.setLineDash([9,6]); c.beginPath(); c.moveTo(s0[0],s0[1]); c.lineTo(s1[0],s1[1]); c.stroke(); c.setLineDash([]);
    [s0,s1].forEach(function(p){ c.beginPath(); c.arc(p[0],p[1],5,0,Math.PI*2); c.fillStyle='#21c7e8'; c.fill(); });
    if(hoverPt) label(c,'ridge / valley · '+fmt(dist(splitA,hoverPt),2)+' m',(s0[0]+s1[0])/2,(s0[1]+s1[1])/2-14,{size:10,color:'#21c7e8'});
  }
  // measure
  if(measure && measure.length){
    var m0=toS(measure[0][0],measure[0][1]), m1=measure[1] ? toS(measure[1][0],measure[1][1]) : (hoverPt ? toS(hoverPt[0],hoverPt[1]) : null);
    if(m1){ c.strokeStyle='#21c7e8'; c.lineWidth=2; c.setLineDash([7,5]); c.beginPath(); c.moveTo(m0[0],m0[1]); c.lineTo(m1[0],m1[1]); c.stroke(); c.setLineDash([]);
      var dm=dist(measure[0], measure[1]||hoverPt), mid=lerp(m0,m1,0.5); label(c, fmt(dm,2)+' m', mid[0], mid[1]-14, {bold:true,size:12,color:'#21c7e8',border:'rgba(33,199,232,.5)'}); }
    [m0,m1].forEach(function(p){ if(p){ c.beginPath(); c.arc(p[0],p[1],4.5,0,Math.PI*2); c.fillStyle='#21c7e8'; c.fill(); } });
  }
  // erase box
  if(drag && drag.k==='box'){ var b0=drag.s, b1=drag.cur; c.fillStyle='rgba(239,68,68,.12)'; c.strokeStyle='#ef4444'; c.lineWidth=1; c.setLineDash([4,3]);
    c.fillRect(Math.min(b0[0],b1[0]),Math.min(b0[1],b1[1]),Math.abs(b1[0]-b0[0]),Math.abs(b1[1]-b0[1])); c.strokeRect(Math.min(b0[0],b1[0]),Math.min(b0[1],b1[1]),Math.abs(b1[0]-b0[0]),Math.abs(b1[1]-b0[1])); c.setLineDash([]); }
}
function drawSwipe(c){
  var x=R.swipe;
  c.fillStyle='rgba(255,255,255,.95)'; c.fillRect(x-1.5,0,3,R.H);
  c.beginPath(); c.arc(x,R.H/2,18,0,Math.PI*2); c.fillStyle='#fff'; c.fill(); c.strokeStyle='rgba(6,16,29,.25)'; c.lineWidth=1; c.stroke();
  c.fillStyle='#0b2032'; c.beginPath(); c.moveTo(x-11,R.H/2); c.lineTo(x-4,R.H/2-6); c.lineTo(x-4,R.H/2+6); c.closePath(); c.fill();
  c.beginPath(); c.moveTo(x+11,R.H/2); c.lineTo(x+4,R.H/2-6); c.lineTo(x+4,R.H/2+6); c.closePath(); c.fill();
}
function drawChrome(c){
  // north arrow
  var nx=R.W-34, ny=34;
  c.beginPath(); c.arc(nx,ny,19,0,Math.PI*2); c.fillStyle='rgba(6,16,29,.78)'; c.fill(); c.strokeStyle='rgba(255,255,255,.25)'; c.lineWidth=1; c.stroke();
  c.beginPath(); c.moveTo(nx,ny-13); c.lineTo(nx+6,ny+4); c.lineTo(nx,ny); c.lineTo(nx-6,ny+4); c.closePath(); c.fillStyle='#ef4444'; c.fill();
  c.beginPath(); c.moveTo(nx,ny+13); c.lineTo(nx+6,ny+4); c.lineTo(nx,ny); c.lineTo(nx-6,ny+4); c.closePath(); c.fillStyle='rgba(255,255,255,.75)'; c.fill();
  c.font='700 9px "DM Sans",sans-serif'; c.fillStyle='#fff'; c.textAlign='center'; c.textBaseline='middle'; c.fillText('N',nx,ny-24+0.5);
  // scale bar
  var steps=[0.5,1,2,5,10,20,50,100,200,500,1000], lenM=steps[0];
  for(var i=0;i<steps.length;i++){ if(steps[i]*R.view.scale<=130) lenM=steps[i]; }
  var px=lenM*R.view.scale, sx=16, sy=R.H-18;
  c.fillStyle='rgba(6,16,29,.72)'; roundRect(c,sx-8,sy-20,px+56,30,8); c.fill();
  c.strokeStyle='#fff'; c.lineWidth=2; c.beginPath(); c.moveTo(sx,sy-6); c.lineTo(sx,sy); c.lineTo(sx+px,sy); c.lineTo(sx+px,sy-6); c.stroke();
  c.font='600 10px "DM Sans",sans-serif'; c.textAlign='left'; c.fillStyle='#fff'; c.fillText((lenM>=1000?(lenM/1000)+' km':lenM+' m'), sx+px+7, sy-3);
  // attribution
  var src=S.src==='photo' && S.photo ? 'photo' : (S.site ? 'esri' : '');
  if(R.main && gActive()) src='';      // Google's embed shows its own logo and attribution
  if(src){ var t=ATTR[src]; c.font='500 9px "DM Sans",sans-serif'; var tw=c.measureText(t).width;
    c.fillStyle='rgba(6,16,29,.72)'; c.fillRect(R.W-tw-12,R.H-16,tw+12,16); c.fillStyle='rgba(255,255,255,.82)'; c.textAlign='right'; c.textBaseline='middle'; c.fillText(t,R.W-6,R.H-8); }
}

var rafPending=false;
function req(){ if(rafPending) return; rafPending=true; requestAnimationFrame(function(){ rafPending=false; frame(); }); }
function frame(){
  syncGoogle();
  if(MAIN.cv && isActive()) render(R0());
  mirrors.forEach(function(m){ if(m.canvas.isConnected) drawMirror(m); });
  if(present.open) drawPresent();
}

/* ── view fitting ──────────────────────────────────────────── */
function designBounds(){
  var xs=[], ys=[];
  S.planes.forEach(function(pl){ pl.pts.forEach(function(p){ xs.push(p[0]); ys.push(p[1]); }); });
  S.obs.forEach(function(o){ o.pts.forEach(function(p){ xs.push(p[0]); ys.push(p[1]); }); });
  if(!xs.length) return null;
  return [Math.min.apply(null,xs),Math.min.apply(null,ys),Math.max.apply(null,xs),Math.max.apply(null,ys)];
}
function fitTo(r,b,pad){
  if(!b) return;
  pad=pad==null ? 0.18 : pad;
  var w=Math.max(4,b[2]-b[0]), h=Math.max(4,b[3]-b[1]);
  r.view.cx=(b[0]+b[2])/2; r.view.cy=(b[1]+b[3])/2;
  r.view.scale=clamp(Math.min(r.W*(1-pad*2)/w, r.H*(1-pad*2)/h), kAt(14), kAt(22.5));
}
function fitView(W,H,pad){ var v={cx:S.view.cx,cy:S.view.cy,scale:S.view.scale}, r={W:W,H:H,view:v}; var b=designBounds(); if(b) fitTo(r,b,pad); else if(S.photo && S.src==='photo') fitTo(r,photoBounds(),0.02); return v; }

/* ── interaction ───────────────────────────────────────────── */
var peek=false, tool='select', splitA=null, sel=null, draft=null, drag=null, hoverPt=null, hoverSnap=false, measure=null, ghost=null, spaceDown=false, pointers=new Map(), pinch=null, shiftDown=false;
var HINTS={
  select:'Click a roof face, obstruction or panel to edit · drag corners (□ midpoints add a corner) · drag empty space to pan · scroll to zoom',
  pan:'Drag to pan · scroll or pinch to zoom',
  roof:'Click each roof corner · click the first point, double-click or press Enter to finish · Backspace removes the last point · Shift turns off snapping',
  obs:'Outline a water tank, vent, skylight, tree or parapet · finish like a roof face · set its height for shading',
  add:'Click on a roof face to place a panel on its grid · green fits, red is blocked',
  erase:'Click a panel to remove it · drag a box to remove several',
  measure:'Click two points to measure · on an uploaded photo, use it to calibrate the scale',
  split:'Click two points across a roof face along a ridge, hip or valley · each side becomes its own slope',
  detect:'Click the middle of a roof — its outline and slopes are read from the imagery · Shift+click a missed part to add it · hold Q to peek at the roof'
};
function selObj(){ if(!sel) return null; return sel.t==='plane' ? planeById(sel.id) : (sel.t==='obs' ? obsById(sel.id) : panelById(sel.id)); }
function setTool(t){
  if(draft && t!==tool) draft=null;
  tool=t; ghost=null; splitA=null; if(t!=='measure') measure=measure && measure.length===2 && S.src==='photo' ? measure : null;
  if(UI.root){
    UI.root.querySelectorAll('[data-tool]').forEach(function(b){ b.classList.toggle('on', b.getAttribute('data-tool')===t); });
    UI.hint.textContent=HINTS[t]||''; MAIN.cv.style.cursor=t==='pan' ? 'grab' : (t==='select' ? 'default' : 'crosshair');
  }
  req();
}
function evPt(e){ var r=MAIN.cv.getBoundingClientRect(); return [e.clientX-r.left, e.clientY-r.top]; }
function allVertices(exclude){
  var v=[]; S.planes.forEach(function(pl){ if(pl!==exclude) pl.pts.forEach(function(p){ v.push(p); }); });
  S.obs.forEach(function(o){ if(o!==exclude) o.pts.forEach(function(p){ v.push(p); }); }); return v;
}
function snapPoint(m,sp){
  hoverSnap=false;
  if(shiftDown) return m;
  var verts=allVertices(null);
  if(draft && draft.pts.length) verts=verts.concat(draft.pts);
  for(var i=0;i<verts.length;i++){ var s=toS(verts[i][0],verts[i][1]); if(Math.hypot(s[0]-sp[0],s[1]-sp[1])<10){ hoverSnap=true; return verts[i].slice(); } }
  if(draft && draft.pts.length>=1){
    var last=draft.pts[draft.pts.length-1], ref=draft.pts.length>=2 ? Math.atan2(last[1]-draft.pts[draft.pts.length-2][1], last[0]-draft.pts[draft.pts.length-2][0]) : null;
    var dx=m[0]-last[0], dy=m[1]-last[1], len=Math.hypot(dx,dy), ang=Math.atan2(dy,dx);
    var bases=ref!=null ? [ref] : [0];
    for(var b=0;b<bases.length;b++) for(var q=0;q<4;q++){
      var target=bases[b]+q*Math.PI/2, diff=Math.atan2(Math.sin(ang-target),Math.cos(ang-target));
      if(Math.abs(diff)<7*D){ var proj=len*Math.cos(diff); hoverSnap=true; return [last[0]+Math.cos(target)*proj, last[1]+Math.sin(target)*proj]; }
    }
  }
  return m;
}
function hitTest(sp){
  R=R0(); var m=toM(sp[0],sp[1]), so=selObj();
  if(so && (sel.t==='plane' || sel.t==='obs')){
    for(var i=0;i<so.pts.length;i++){ var s=toS(so.pts[i][0],so.pts[i][1]); if(Math.hypot(s[0]-sp[0],s[1]-sp[1])<10) return {t:'vertex', o:so, i:i}; }
    for(i=0;i<so.pts.length;i++){ var a=toS(so.pts[i][0],so.pts[i][1]), b=toS(so.pts[(i+1)%so.pts.length][0],so.pts[(i+1)%so.pts.length][1]), mid=lerp(a,b,0.5);
      if(Math.hypot(mid[0]-sp[0],mid[1]-sp[1])<8) return {t:'mid', o:so, i:i}; }
  }
  for(i=S.panels.length-1;i>=0;i--){ var p=S.panels[i]; if(inPoly(m,rectPts(p.x,p.y,p.a,p.du,p.dv))) return {t:'panel', o:p}; }
  for(i=S.obs.length-1;i>=0;i--) if(inPoly(m,S.obs[i].pts)) return {t:'obs', o:S.obs[i]};
  var planes=S.planes.filter(function(pl){ return inPoly(m,pl.pts); }).sort(function(a,b){ return Math.abs(area(a.pts))-Math.abs(area(b.pts)); });
  if(planes.length) return {t:'plane', o:planes[0]};
  return null;
}
function planeAt(m){ var pls=S.planes.filter(function(pl){ return inPoly(m,pl.pts); }).sort(function(a,b){ return Math.abs(area(a.pts))-Math.abs(area(b.pts)); }); return pls[0]||null; }

function onDown(e){
  if(e.button===2) return;
  try{ MAIN.cv.setPointerCapture(e.pointerId); }catch(err){}
  var sp=evPt(e); pointers.set(e.pointerId,sp);
  if(pointers.size===2){ var pp=Array.from(pointers.values()); pinch={d:dist(pp[0],pp[1]), scale:S.view.scale}; drag=null; return; }
  R=R0();
  drag={k:'maybe', s:sp, cur:sp, m:toM(sp[0],sp[1]), hit:(tool==='select' ? hitTest(sp) : null), button:e.button, moved:false};
}
function onMove(e){
  var sp=evPt(e);
  if(pointers.has(e.pointerId)) pointers.set(e.pointerId,sp);
  R=R0();
  if(pinch && pointers.size===2){ var pp=Array.from(pointers.values()); S.view.scale=clamp(pinch.scale*dist(pp[0],pp[1])/pinch.d, kAt(14), kAt(23)); req(); return; }
  var m=toM(sp[0],sp[1]);
  if(drag){
    drag.cur=sp;
    if(drag.k==='maybe' && Math.hypot(sp[0]-drag.s[0],sp[1]-drag.s[1])>4) startDrag();
    if(drag.k!=='maybe'){ continueDrag(m,sp); return; }
  }
  // hover feedback
  if(tool==='roof' || tool==='obs'){ hoverPt=snapPoint(m,sp); req(); }
  else if(tool==='measure' && measure && measure.length===1){ hoverPt=m; req(); }
  else if(tool==='split'){ hoverPt=snapPoint(m,sp); req(); }
  else if(tool==='add'){
    var pl=planeAt(m);
    if(pl){ var c=snapPanel(pl,m); c.ok=panelFits(pl,c,null); c.pl=pl.id; ghost=c; } else ghost=null; req();
  } else if(tool==='select'){
    var h=hitTest(sp); MAIN.cv.style.cursor=h ? (h.t==='vertex' || h.t==='mid' ? 'move' : 'pointer') : 'default';
  }
}
function startDrag(){
  var d=drag, h=d.hit;
  if(d.button===1 || spaceDown || tool==='pan' || (tool!=='select' && tool!=='erase')){ d.k='pan'; d.v={cx:S.view.cx,cy:S.view.cy}; MAIN.cv.style.cursor='grabbing'; return; }
  if(tool==='erase'){ d.k='box'; return; }
  if(!h){ d.k='pan'; d.v={cx:S.view.cx,cy:S.view.cy}; MAIN.cv.style.cursor='grabbing'; return; }
  checkpoint();
  if(h.t==='vertex'){ d.k='vertex'; d.o=h.o; d.i=h.i; d.links=linkedVertices(h.o.pts[h.i],{o:h.o,i:h.i}); }
  else if(h.t==='mid'){ h.o.pts.splice(h.i+1,0,d.m.slice()); d.k='vertex'; d.o=h.o; d.i=h.i+1; }
  else if(h.t==='panel'){ d.k='panel'; d.o=h.o; d.orig={x:h.o.x,y:h.o.y}; sel={t:'panel',id:h.o.id}; }
  else { d.k='shape'; d.o=h.o; d.t=h.t; d.last=d.m; sel={t:h.t,id:h.o.id}; }
}
function continueDrag(m,sp){
  var d=drag;
  if(d.k==='pan'){ S.view.cx=d.v.cx-(sp[0]-d.s[0])/S.view.scale; S.view.cy=d.v.cy+(sp[1]-d.s[1])/S.view.scale; req(); return; }
  if(d.k==='box'){ req(); return; }
  if(d.k==='vertex'){
    var snapped=m;
    if(!shiftDown){ var own=(d.links||[]).map(function(l){ return l.o.pts[l.i]; }), verts=allVertices(d.o).filter(function(v){ return own.indexOf(v)<0; }); for(var i=0;i<verts.length;i++){ var s=toS(verts[i][0],verts[i][1]); if(Math.hypot(s[0]-sp[0],s[1]-sp[1])<10){ snapped=verts[i].slice(); break; } } }
    d.o.pts[d.i]=snapped; (d.links||[]).forEach(function(l){ l.o.pts[l.i]=snapped.slice(); }); afterShapeEdit(d.o); return;
  }
  if(d.k==='panel'){
    var p=d.o, pl=planeAt(m)||planeById(p.pl);
    if(pl){ var c=snapPanel(pl,m); p.x=c.x; p.y=c.y; p.a=c.a; p.du=c.du; p.dv=c.dv; p.pl=pl.id; p.o=pl.orient; }
    S.lastAuto=null; validatePanels(); req(); return;
  }
  if(d.k==='shape'){
    var dx=m[0]-d.last[0], dy=m[1]-d.last[1]; d.last=m;
    d.o.pts=d.o.pts.map(function(p){ return [p[0]+dx,p[1]+dy]; });
    if(d.t==='plane') S.panels.forEach(function(p){ if(p.pl===d.o.id){ p.x+=dx; p.y+=dy; } });
    afterShapeEdit(d.o,true); return;
  }
}
function afterShapeEdit(o,moved){
  // while dragging only redraw; the (heavier) shade-aware re-layout runs on release
  var isObs=S.obs.indexOf(o)>=0;
  if(drag){ drag.relayout=!!(S.lastAuto && (isObs || !moved)); req(); return; }
  if(S.lastAuto && (isObs || !moved)) { runAuto(S.lastAuto,true); return; }
  validatePanels(); req(); updateSideSoon();
}
function onUp(e){
  var sp=evPt(e);
  pointers.delete(e.pointerId);
  if(pinch){ if(pointers.size<2){ pinch=null; changed(); } drag=null; return; }
  var d=drag; drag=null;
  if(!d) return;
  if(d.k==='maybe'){ click(d.m,sp,d.hit,e); return; }
  if(d.k==='pan'){ MAIN.cv.style.cursor=tool==='pan' ? 'grab' : (tool==='select' ? 'default' : 'crosshair'); persist(); return; }
  if(d.k==='box'){
    R=R0(); var a=toM(d.s[0],d.s[1]), b=toM(sp[0],sp[1]), x0=Math.min(a[0],b[0]), x1=Math.max(a[0],b[0]), y0=Math.min(a[1],b[1]), y1=Math.max(a[1],b[1]);
    var keep=S.panels.filter(function(p){ return !(p.x>=x0 && p.x<=x1 && p.y>=y0 && p.y<=y1); });
    if(keep.length!==S.panels.length){ checkpoint(); var nrem=S.panels.length-keep.length; S.panels=keep; S.lastAuto=null; changed(); toast(nrem+' panel'+(nrem>1?'s':'')+' removed'); } else req();
    return;
  }
  if(d.relayout && S.lastAuto){ runAuto(S.lastAuto,true); return; }
  changed();
}
function click(m,sp,hit,e){
  R=R0();
  if(tool==='select'){ sel=hit ? {t:hit.t==='vertex' || hit.t==='mid' ? (S.obs.indexOf(hit.o)>=0 ? 'obs' : 'plane') : hit.t, id:hit.o.id} : null; req(); updateSide(); return; }
  if(tool==='roof' || tool==='obs'){
    var p=snapPoint(m,sp);
    if(!hoverSnap && !shiftDown){ var cn=cornerNear(p,0.5); if(cn) p=cn; }
    if(!draft) draft={kind:tool, pts:[]};
    if(draft.pts.length>=3){ var f=toS(draft.pts[0][0],draft.pts[0][1]); if(Math.hypot(f[0]-sp[0],f[1]-sp[1])<11){ finishDraft(); return; } }
    var lastP=draft.pts[draft.pts.length-1];
    if(lastP){ var ls=toS(lastP[0],lastP[1]); if(Math.hypot(ls[0]-sp[0],ls[1]-sp[1])<4) return; }
    draft.pts.push(p); req(); return;
  }
  if(tool==='add'){
    var pl=planeAt(m); if(!pl){ toast('Click inside a traced roof face.'); return; }
    var c=snapPanel(pl,m);
    if(!panelFits(pl,c,null)){ toast('That spot is blocked — setback, obstruction or another panel.'); return; }
    checkpoint(); S.panels.push({id:uid('m'), pl:pl.id, x:c.x, y:c.y, a:c.a, du:c.du, dv:c.dv, o:pl.orient}); S.lastAuto=null; changed(); return;
  }
  if(tool==='erase'){
    for(var i=S.panels.length-1;i>=0;i--){ var q=S.panels[i]; if(inPoly(m,rectPts(q.x,q.y,q.a,q.du,q.dv))){ checkpoint(); S.panels.splice(i,1); S.lastAuto=null; changed(); return; } }
    return;
  }
  if(tool==='detect'){ detectAt(m, !!(e && e.shiftKey)); return; }
  if(tool==='split'){
    var sp2=snapPoint(m,sp);
    if(!splitA){ splitA=sp2; req(); return; }
    var a2=splitA; splitA=null;
    if(splitPlane(a2,sp2)) setTool('select'); else req();
    return;
  }
  if(tool==='measure'){
    if(!measure || measure.length===2) measure=[m]; else { measure.push(m); updateSide(); }
    req(); return;
  }
}
function onDbl(){
  if(draft && draft.pts.length>=3) finishDraft();
}
function finishDraft(){
  if(!draft) return;
  var pts=[];
  draft.pts.forEach(function(p){ if(!pts.length || dist(pts[pts.length-1],p)>0.05) pts.push(p); });
  if(pts.length>2 && dist(pts[0],pts[pts.length-1])<0.05) pts.pop();
  if(pts.length<3){ toast('A shape needs at least 3 corners.'); return; }
  if(area(pts)<0) pts.reverse();
  checkpoint();
  if(draft.kind==='roof'){
    var e=longestEdge(pts), name='Roof '+LETTERS[S.planes.length%26];
    var pl={id:uid('p'), name:name, pts:pts, tilt:15, az:defaultAz(pts,e), setback:0.3, mount:'flush', rackTilt:10, orient:'portrait', edge:e, gap:0.02, rowGap:0.02, off:[0,0]};
    S.planes.push(pl); sel={t:'plane',id:pl.id};
    draft=null; setTool('select');
    if(S.lastAuto) runAuto(S.lastAuto,true); else changed();
    toast(name+' added · '+fmt(Math.abs(area(pts)),1)+' m² · set its pitch and facing, then lay out panels');
  } else {
    var o={id:uid('o'), name:'Obstruction '+(S.obs.length+1), pts:pts, h:1.5, buf:0.3};
    S.obs.push(o); sel={t:'obs',id:o.id};
    draft=null; setTool('select');
    if(S.lastAuto) runAuto(S.lastAuto,true); else changed();
  }
}
function onWheel(e){
  e.preventDefault();
  var sp=evPt(e); R=R0(); var before=toM(sp[0],sp[1]);
  S.view.scale=clamp(S.view.scale*Math.pow(1.0018,-e.deltaY), kAt(14), kAt(23));
  R=R0(); var after=toM(sp[0],sp[1]);
  S.view.cx+=before[0]-after[0]; S.view.cy+=before[1]-after[1];
  req(); persist();
}
function zoomBy(f){ S.view.scale=clamp(S.view.scale*f, kAt(14), kAt(23)); req(); persist(); }
function deleteSel(){
  var so=selObj(); if(!so) return;
  checkpoint();
  if(sel.t==='plane'){ S.planes=S.planes.filter(function(p){ return p!==so; }); S.panels=S.panels.filter(function(p){ return p.pl!==so.id; }); }
  else if(sel.t==='obs'){ S.obs=S.obs.filter(function(o){ return o!==so; }); if(S.lastAuto){ sel=null; runAuto(S.lastAuto,true); return; } }
  else { S.panels=S.panels.filter(function(p){ return p!==so; }); S.lastAuto=null; }
  sel=null; changed();
}
function onKey(e){
  if(!isActive() || present.open) return;
  var tag=(e.target && e.target.tagName)||'';
  var typing=/INPUT|TEXTAREA|SELECT/.test(tag) || (e.target && e.target.isContentEditable);
  if(e.key==='Shift') shiftDown=e.type==='keydown';
  if(e.type==='keyup'){ if(e.code==='Space') spaceDown=false; if(e.key==='q' || e.key==='Q'){ peek=false; req(); } return; }
  if(typing) return;
  if((e.ctrlKey||e.metaKey) && e.key.toLowerCase()==='z'){ e.preventDefault(); if(e.shiftKey) redo(); else undo(); return; }
  if((e.ctrlKey||e.metaKey) && e.key.toLowerCase()==='y'){ e.preventDefault(); redo(); return; }
  if(e.ctrlKey||e.metaKey||e.altKey) return;
  if(e.code==='Space'){ spaceDown=true; e.preventDefault(); return; }
  if(e.key==='q' || e.key==='Q'){ if(!peek){ peek=true; req(); } return; }
  var k=e.key.toLowerCase(), map={v:'select',h:'pan',d:'detect',r:'roof',o:'obs',s:'split',a:'add',e:'erase',m:'measure'};
  if(map[k]){ setTool(map[k]); e.preventDefault(); return; }
  if(e.key==='Enter' && draft){ finishDraft(); e.preventDefault(); return; }
  if(e.key==='Escape'){ if(draft){ draft=null; req(); } else if(sel){ sel=null; updateSide(); req(); } else setTool('select'); return; }
  if(e.key==='Backspace' && draft){ draft.pts.pop(); if(!draft.pts.length) draft=null; req(); e.preventDefault(); return; }
  if(e.key==='Delete' || e.key==='Backspace'){ if(sel){ deleteSel(); e.preventDefault(); } return; }
  if(e.key==='f'){ fitDesign(); return; }
  if(e.key==='+' || e.key==='='){ zoomBy(1.25); return; }
  if(e.key==='-'){ zoomBy(0.8); return; }
}
function fitDesign(){ var b=designBounds(); if(b){ fitTo(R0(),b,0.2); } else if(S.photo && S.src==='photo'){ fitTo(R0(),photoBounds(),0.02); } else if(S.site){ S.view.cx=0; S.view.cy=0; S.view.scale=kAt(19.5); } req(); persist(); }

/* ── locate ────────────────────────────────────────────────── */
function setSite(lat,lng,label){
  var empty=!S.planes.length && !S.obs.length && !S.panels.length;
  if(!S.site || empty){ S.site={lat:lat,lng:lng,label:label||''}; S.view.cx=0; S.view.cy=0; poaCache={}; capCache.key=''; }
  else { var m=llToM(lat,lng); S.view.cx=m[0]; S.view.cy=m[1]; }
  S.view.scale=kAt(19.6);
  if(S.src==='photo') S.src='esri';
  changed();
}
var lastSearch=0;
function search(q){
  q=(q||'').trim(); if(!q) return;
  var ll=q.match(/(-?\d{1,2}\.\d+)\s*,\s*(-?\d{1,3}\.\d+)/);
  if(ll){ setSite(parseFloat(ll[1]),parseFloat(ll[2]),'Pinned coordinates'); UI.results.innerHTML=''; toast('Moved to '+parseFloat(ll[1]).toFixed(5)+', '+parseFloat(ll[2]).toFixed(5)); return; }
  var now=Date.now(); if(now-lastSearch<1100){ toast('One search per second, please.'); return; } lastSearch=now;
  UI.results.innerHTML='<div class="rd-res-msg">Searching…</div>';
  var base='https://nominatim.openstreetmap.org/search?format=jsonv2&limit=6&accept-language=en&q='+encodeURIComponent(q);
  fetch(base+'&countrycodes=ph').then(function(r){ return r.json(); }).then(function(list){
    if(list && list.length) return list;
    return fetch(base).then(function(r){ return r.json(); });
  }).then(function(list){
    if(!list || !list.length){ UI.results.innerHTML='<div class="rd-res-msg">No match. Try a barangay + city, a landmark, or paste “lat, lng” from Google Maps.</div>'; return; }
    UI.results.innerHTML=list.map(function(it,i){ return '<button type="button" class="rd-res" data-i="'+i+'"><b>'+esc(it.display_name.split(',')[0])+'</b><span>'+esc(it.display_name.split(',').slice(1,4).join(','))+'</span></button>'; }).join('');
    UI.results.querySelectorAll('.rd-res').forEach(function(b){ b.addEventListener('click',function(){
      var it=list[+b.getAttribute('data-i')]; setSite(parseFloat(it.lat),parseFloat(it.lon),it.display_name);
      UI.results.innerHTML=''; toast('Zoom in to the exact roof, then trace it (R).');
    }); });
    if(list.length===1) UI.results.querySelector('.rd-res').click();
  }).catch(function(){ UI.results.innerHTML='<div class="rd-res-msg">Search is unavailable offline. Paste coordinates (lat, lng) instead.</div>'; });
}
function geolocate(){
  if(!navigator.geolocation){ toast('Location is not available in this browser.'); return; }
  toast('Getting your location…');
  navigator.geolocation.getCurrentPosition(function(p){ setSite(p.coords.latitude,p.coords.longitude,'My location'); toast('Centered on your location (±'+Math.round(p.coords.accuracy)+' m).'); },
    function(){ toast('Location permission was declined.'); }, {enableHighAccuracy:true, timeout:12000});
}

/* ── UI ────────────────────────────────────────────────────── */
var UI={root:null};
function isActive(){ return UI.root && UI.root.classList.contains('active'); }
function ic(name){
  var P={
    select:'<path d="M5 3l14 8-6 1.6L10 19z"/>', pan:'<path d="M12 3v18M3 12h18M12 3l-3 3M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3"/>',
    roof:'<path d="M3 11l9-7 9 7M5 10v10h14V10"/>', obs:'<circle cx="12" cy="12" r="8"/><path d="M6.5 6.5l11 11"/>',
    add:'<rect x="4" y="6" width="16" height="12" rx="1.5"/><path d="M12 9v6M9 12h6"/>', erase:'<path d="M20 20H9L4 15l9-9 7 7-6 6"/>',
    detect:'<path d="M4 20l10-10"/><path d="M15 4v3M15 13v3M11 8.5h-3M22 8.5h-3M18 5l-1.5 1.5M18 12l-1.5-1.5M12 5l1.5 1.5"/>',
    eye:'<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    split:'<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M8.1 8.1L20 20M8.1 15.9L20 4"/>',
    measure:'<path d="M3 17L17 3l4 4L7 21z"/><path d="M7 13l2 2M10 10l2 2M13 7l2 2"/>', undo:'<path d="M9 14L4 9l5-5"/><path d="M4 9h11a5 5 0 010 10h-3"/>',
    redo:'<path d="M15 14l5-5-5-5"/><path d="M20 9H9a5 5 0 000 10h3"/>', plus:'<path d="M12 5v14M5 12h14"/>', minus:'<path d="M5 12h14"/>', fit:'<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>'
  };
  return '<svg viewBox="0 0 24 24" aria-hidden="true">'+(P[name]||'')+'</svg>';
}
function build(){
  var main=document.querySelector('.main'); if(!main) return false;
  var view=byId('view-roof');
  if(!view){ view=document.createElement('div'); view.id='view-roof'; view.className='view-section'; var after=byId('view-design'); if(after && after.parentNode===main) after.insertAdjacentElement('afterend',view); else main.appendChild(view); }
  UI.root=view;
  view.innerHTML=
  '<div class="rd-shell">'+
    '<header class="rd-head">'+
      '<div class="rd-head-copy"><div class="rd-eyebrow">Rooftop Designer · satellite layout</div><h2>Design on the client’s <em>real roof</em></h2>'+
      '<p>Find the house, trace the roof, let auto-layout place the panels — or place them by hand — then show the client exactly how it will look.</p></div>'+
      '<div class="rd-kpis">'+
        '<div class="rd-kpi" data-k="panels"><span>Panels</span><b>0</b><i></i></div>'+
        '<div class="rd-kpi" data-k="kwp"><span>On the roof</span><b>0 kWp</b><i></i></div>'+
        '<div class="rd-kpi" data-k="area"><span>Roof area</span><b>—</b><i></i></div>'+
        '<div class="rd-kpi" data-k="yield"><span>Solar yield</span><b>—</b><i></i></div>'+
        '<div class="rd-kpi" data-k="save"><span>Est. savings</span><b>—</b><i></i></div>'+
      '</div>'+
    '</header>'+
    '<div class="rd-body">'+
      '<div class="rd-stage">'+
        '<canvas class="rd-canvas" aria-label="Roof design canvas"></canvas>'+
        '<div class="rd-toolbar" role="toolbar" aria-label="Design tools">'+
          tbtn('select','Select & edit','V')+tbtn('pan','Pan','H')+'<span class="rd-sep"></span>'+tbtn('detect','Detect roof from imagery','D')+tbtn('roof','Trace roof face by hand','R')+tbtn('split','Split face along a ridge or valley','S')+tbtn('obs','Obstruction','O')+'<span class="rd-sep"></span>'+
          tbtn('add','Add panel','A')+tbtn('erase','Erase panels','E')+tbtn('measure','Measure','M')+'<span class="rd-sep"></span>'+
          '<button type="button" class="rd-tb" data-rd="peek" title="Peek at the roof under the design (hold Q)" aria-label="Peek at the roof">'+ic('eye')+'</button>'+
          '<button type="button" class="rd-tb" data-rd="undo" title="Undo (Ctrl+Z)">'+ic('undo')+'</button><button type="button" class="rd-tb" data-rd="redo" title="Redo (Ctrl+Y)">'+ic('redo')+'</button>'+
        '</div>'+
        '<div class="rd-zoom"><button type="button" class="rd-tb" data-rd="zin" title="Zoom in (+)">'+ic('plus')+'</button><button type="button" class="rd-tb" data-rd="zout" title="Zoom out (−)">'+ic('minus')+'</button><button type="button" class="rd-tb" data-rd="fit" title="Fit design (F)">'+ic('fit')+'</button></div>'+
        '<div class="rd-hint"></div>'+
        '<div class="rd-empty"><div class="rd-empty-card"><div class="rd-empty-ico">🛰️</div><h3>Find the client’s roof</h3><p>Search the address or a landmark in step 1, use your location on site, paste coordinates from Google Maps, or upload a drone photo.</p><button type="button" class="rd-btn primary" data-rd="focus-search">Start with the address →</button></div></div>'+
        '<div class="rd-toast" role="status" aria-live="polite"></div>'+
      '</div>'+
      '<aside class="rd-side">'+
        '<section class="rd-step"><h3><b>1</b>Locate the property</h3>'+
          '<form class="rd-search" autocomplete="off"><input type="search" class="rd-q" placeholder="Address, landmark or “lat, lng”" aria-label="Search address"><button type="submit" class="rd-btn primary">Search</button></form>'+
          '<div class="rd-row tight"><button type="button" class="rd-link" data-rd="geo">📍 I’m on site — use my location</button><button type="button" class="rd-link" data-rd="useaddr">↺ Quotation address</button></div>'+
          '<div class="rd-results"></div>'+
          '<div class="rd-seg rd-src" role="group" aria-label="Imagery source"><button type="button" data-src="esri">Satellite</button><button type="button" data-src="google">Google</button><button type="button" data-src="photo">Drone / photo</button></div>'+
          '<div class="rd-srcpane"></div>'+
        '</section>'+
        '<section class="rd-step"><h3><b>2</b>Trace the roof</h3>'+
          '<button type="button" class="rd-btn primary big rd-detect-btn" data-tool="detect">✨ Detect roof from imagery <kbd>D</kbd></button>'+
          '<p class="rd-fine">Click the middle of the client’s roof: the outline, slopes and ridge are read from the photo. Shift+click to add a missed part; hold <kbd>Q</kbd> to compare with the roof.</p>'+
          '<div class="rd-row"><button type="button" class="rd-btn ghost" data-tool="roof">⬠ Trace by hand <kbd>R</kbd></button><button type="button" class="rd-btn ghost" data-tool="split">✂ Split <kbd>S</kbd></button><button type="button" class="rd-btn ghost" data-tool="obs">⛒ Obstruction <kbd>O</kbd></button></div>'+
          '<div class="rd-list"></div><div class="rd-editor"></div>'+
        '</section>'+
        '<section class="rd-step"><h3><b>3</b>Lay out panels</h3>'+
          '<div class="rd-module"></div>'+
          '<div class="rd-row"><button type="button" class="rd-btn primary" data-rd="auto">⚡ Auto-fit target</button><button type="button" class="rd-btn" data-rd="max">▦ Fill roof</button></div>'+
          '<label class="rd-check"><input type="checkbox" class="rd-shadeopt"><span>Skip shaded spots — year-round shadows from obstructions, cast on the sloped roof</span></label>'+
          '<div class="rd-field rd-minacc"><label>Minimum solar access <output class="rd-minacc-out"></output></label><input type="range" class="rd-minacc-in" min="0.7" max="1" step="0.01" aria-label="Minimum solar access"></div>'+
          '<label class="rd-check"><input type="checkbox" class="rd-heatopt"><span>Show solar yield map (orientation × shade)</span></label>'+
          '<div class="rd-row"><button type="button" class="rd-btn ghost" data-tool="add">＋ Add <kbd>A</kbd></button><button type="button" class="rd-btn ghost" data-tool="erase">⌫ Erase <kbd>E</kbd></button><button type="button" class="rd-btn ghost" data-rd="clear">Clear</button></div>'+
          '<div class="rd-fit"></div>'+
        '</section>'+
        '<section class="rd-step"><h3><b>4</b>Show the client</h3>'+
          '<label class="rd-check"><input type="checkbox" class="rd-sunopt"><span>Show sun and shadows</span></label>'+
          '<div class="rd-sun"><select class="rd-month" aria-label="Month">'+MONTHS.map(function(m,i){ return '<option value="'+(i+1)+'">'+m+' 21</option>'; }).join('')+'</select>'+
          '<input type="range" class="rd-hour" min="6" max="18" step="0.25" aria-label="Time of day"><output class="rd-hour-out"></output></div>'+
          '<button type="button" class="rd-btn primary big" data-rd="present">🎬 Client presentation</button>'+
          '<div class="rd-row"><button type="button" class="rd-btn ghost" data-rd="png">⬇ Export image</button><button type="button" class="rd-btn ghost" data-rd="new">New design</button></div>'+
          '<p class="rd-fine">Indicative proposal layout from aerial imagery. Final layout follows the site survey and structural check.</p>'+
        '</section>'+
      '</aside>'+
    '</div>'+
  '</div>';
  function tbtn(t,title,key){ return '<button type="button" class="rd-tb" data-tool="'+t+'" title="'+title+' ('+key+')" aria-label="'+title+'">'+ic(t)+'</button>'; }

  UI.stage=view.querySelector('.rd-stage'); UI.hint=view.querySelector('.rd-hint'); UI.toast=view.querySelector('.rd-toast');
  UI.results=view.querySelector('.rd-results'); UI.q=view.querySelector('.rd-q'); UI.srcpane=view.querySelector('.rd-srcpane');
  UI.list=view.querySelector('.rd-list'); UI.editor=view.querySelector('.rd-editor'); UI.module=view.querySelector('.rd-module'); UI.fit=view.querySelector('.rd-fit');
  UI.empty=view.querySelector('.rd-empty');
  MAIN.cv=view.querySelector('.rd-canvas'); MAIN.ctx=MAIN.cv.getContext('2d');
  buildGoogleLayer(UI.stage, MAIN.cv);

  var cv=MAIN.cv;
  cv.addEventListener('pointerdown',onDown); cv.addEventListener('pointermove',onMove); cv.addEventListener('pointerup',onUp); cv.addEventListener('pointercancel',function(e){ pointers.delete(e.pointerId); drag=null; pinch=null; });
  cv.addEventListener('dblclick',onDbl); cv.addEventListener('wheel',onWheel,{passive:false}); cv.addEventListener('contextmenu',function(e){ e.preventDefault(); });
  cv.addEventListener('pointerleave',function(){ if(!drag){ ghost=null; if(tool!=='roof' && tool!=='obs') hoverPt=null; req(); } });
  if(window.ResizeObserver) new ResizeObserver(resize).observe(UI.stage); else window.addEventListener('resize',resize);

  view.addEventListener('click',function(e){
    var t=e.target.closest('[data-tool]'); if(t && view.contains(t)){ setTool(t.getAttribute('data-tool')); return; }
    var b=e.target.closest('[data-rd]'); if(!b) return;
    var a=b.getAttribute('data-rd');
    if(a==='undo') undo(); else if(a==='redo') redo(); else if(a==='zin') zoomBy(1.3); else if(a==='zout') zoomBy(1/1.3); else if(a==='fit') fitDesign();
    else if(a==='geo') geolocate();
    else if(a==='useaddr'){ var ad=iv('cli-address'); if(ad){ UI.q.value=ad; search(ad); } else toast('No project address in the quotation yet.'); }
    else if(a==='focus-search'){ UI.q.focus(); if(!UI.q.value && iv('cli-address')) UI.q.value=iv('cli-address'); }
    else if(a==='auto') runAuto('target'); else if(a==='max') runAuto('max');
    else if(a==='clear'){ if(S.panels.length){ checkpoint(); S.panels=[]; S.lastAuto=null; changed(); } }
    else if(a==='present') openPresent(); else if(a==='png') exportPNG();
    else if(a==='new'){ if(confirm('Start a new rooftop design? The current roof, obstructions and panels are cleared (Undo can bring them back).')){ checkpoint(); var keep=S.src; S.planes=[]; S.obs=[]; S.panels=[]; S.lastAuto=null; S.site=null; S.photo=null; S.src=keep==='photo'?'esri':keep; savePhoto(); sel=null; draft=null; changed(); UI.q.focus(); } }
    else if(a==='use-quote') useInQuote();
    else if(a==='calibrate'){ var inp=UI.srcpane.querySelector('.rd-known'); calibrate(parseFloat(inp && inp.value)); }
    else if(a==='gmaps'){ openInGoogleMaps(); }
    else if(a==='photo-pick'){ var fi=UI.srcpane.querySelector('.rd-file'); if(fi) fi.click(); }
    else if(a==='del-sel') deleteSel();
    else if(a==='peek'){ peek=!peek; b.classList.toggle('on',peek); req(); }
    else if(a==='snap-face'){ var sf=selObj(); if(sf && (sel.t==='plane'||sel.t==='obs')) snapFaceToRoof(sf); }
    else if(a==='read-shape'){ var rs=selObj(); if(rs && sel.t==='plane') readShape(rs); }
    else if(a==='edge'){ var pl=selObj(); if(pl && sel.t==='plane'){ softCheckpoint(); pl.edge=((pl.edge||0)+1)%pl.pts.length; if(S.lastAuto) runAuto(S.lastAuto,true); else changed(); } }
    else if(a==='flip'){ var pl2=selObj(); if(pl2 && sel.t==='plane'){ softCheckpoint(); pl2.az=(pl2.az+180)%360; if(S.lastAuto) runAuto(S.lastAuto,true); else changed(); buildEditor(true); } }
    else if(a==='spec-reset'){ S.spec={custom:false,watt:0,L:0,W:0}; if(S.lastAuto) runAuto(S.lastAuto,true); else changed(); buildModule(true); }
    else if(a==='sel-plane' || a==='sel-obs'){ sel={t:a==='sel-plane'?'plane':'obs', id:b.getAttribute('data-id')}; setTool('select'); var so=selObj(); if(so){ var c=centroid(so.pts); S.view.cx=c[0]; S.view.cy=c[1]; } changed(); }
  });
  view.querySelector('.rd-search').addEventListener('submit',function(e){ e.preventDefault(); search(UI.q.value); });
  view.querySelectorAll('[data-src]').forEach(function(b){ b.addEventListener('click',function(){
    var s=b.getAttribute('data-src'); S.src=s;
    if(s==='photo' && !S.photo){ buildSrcPane(); var fi=UI.srcpane.querySelector('.rd-file'); if(fi) fi.click(); }
    changed(); buildSrcPane();
  }); });
  var minIn=view.querySelector('.rd-minacc-in'), minOut=view.querySelector('.rd-minacc-out'), heatOpt=view.querySelector('.rd-heatopt');
  function syncShadeUI(){ minIn.value=String(S.opt.minAccess||0.9); minOut.textContent=Math.round((S.opt.minAccess||0.9)*100)+'%'; heatOpt.checked=!!S.opt.heat; view.querySelector('.rd-minacc').style.opacity=S.opt.shade?'1':'.45'; minIn.disabled=!S.opt.shade; }
  UI.syncShade=syncShadeUI;
  minIn.addEventListener('input',function(){ S.opt.minAccess=parseFloat(minIn.value); capCache.key=''; syncShadeUI(); if(S.lastAuto) runAuto(S.lastAuto,true); else changed(); });
  heatOpt.addEventListener('change',function(){ S.opt.heat=heatOpt.checked; persist(); req(); });
  var shadeOpt=view.querySelector('.rd-shadeopt'); shadeOpt.checked=!!S.opt.shade;
  shadeOpt.addEventListener('change',function(){ S.opt.shade=shadeOpt.checked; capCache.key=''; syncShadeUI(); if(S.lastAuto) runAuto(S.lastAuto,true); else changed(); });
  var sunOpt=view.querySelector('.rd-sunopt'), month=view.querySelector('.rd-month'), hour=view.querySelector('.rd-hour'), hout=view.querySelector('.rd-hour-out');
  function syncSun(){ sunOpt.checked=!!S.sun.on; month.value=String(S.sun.month); hour.value=String(S.sun.hour); var s=sunNow(); hout.textContent=hourLabel(S.sun.hour)+' · sun '+Math.max(0,Math.round(s.el/D))+'° '+compass(s.az/D); }
  UI.syncSun=syncSun;
  sunOpt.addEventListener('change',function(){ S.sun.on=sunOpt.checked; syncSun(); req(); persist(); });
  month.addEventListener('change',function(){ S.sun.month=+month.value; S.sun.on=true; syncSun(); req(); persist(); });
  hour.addEventListener('input',function(){ S.sun.hour=+hour.value; S.sun.on=true; syncSun(); req(); persist(); });
  syncSun(); syncShadeUI();
  setTool('select');
  return true;
}
function tbHtml(){ return ''; }
function resize(){
  if(!MAIN.cv) return;
  var r=UI.stage.getBoundingClientRect(), dpr=Math.min(2,window.devicePixelRatio||1);
  if(r.width<10) return;
  MAIN.W=r.width; MAIN.H=r.height; MAIN.dpr=dpr;
  MAIN.cv.width=Math.round(r.width*dpr); MAIN.cv.height=Math.round(r.height*dpr);
  MAIN.cv.style.width=r.width+'px'; MAIN.cv.style.height=r.height+'px';
  req();
}
function buildSrcPane(){
  if(!UI.srcpane) return;
  UI.root.querySelectorAll('[data-src]').forEach(function(b){ b.classList.toggle('on', b.getAttribute('data-src')===S.src); });
  var h='';
  if(S.src==='esri') h='<p class="rd-fine">Esri World Imagery — free, no key. Sharp to about 30 cm per pixel in most Visayas cities; zooming further enlarges the same image. For a closer, sharper roof try <b>Google</b>.</p>'+
    '<label class="rd-check"><input type="checkbox" class="rd-enh"'+(S.opt.enhance===false?'':' checked')+'><span>Enhance roof detail (sharpen + contrast, display only)</span></label>';
  else if(S.src==='google'){
    h='<p class="rd-fine"><b>Google satellite — no API key needed.</b> Google’s standard map embed is shown under your design and follows pan and zoom (sharpest up to zoom '+GMAX+'). Needs internet. Street labels can’t be switched off in Google’s free embed.</p>'+
      '<p class="rd-fine">Roof detection and exported images use Esri imagery, because Google’s embed can’t be read or exported.</p>'+
      '<button type="button" class="rd-btn ghost" data-rd="gmaps">Open this spot in Google Maps ↗</button>'; }
  else { var p=S.photo;
    h='<input type="file" accept="image/*" class="rd-file" hidden><button type="button" class="rd-btn" data-rd="photo-pick">'+(p?'Replace photo':'Upload drone / roof photo')+'</button>'+
      (p?'<div class="rd-field"><label>Calibrate scale — measure a known length with <kbd>M</kbd>, then enter it</label><div class="rd-row tight"><input type="number" class="rd-known" min="0.1" step="0.01" placeholder="e.g. 8.50"><span class="rd-unit">m</span><button type="button" class="rd-btn" data-rd="calibrate">Calibrate</button></div>'+
        '<div class="rd-fine">Photo width now '+fmt(p.w*p.mpp,1)+' m'+(measure && measure.length===2 ? ' · measured '+fmt(dist(measure[0],measure[1]),2)+' m' : '')+'</div></div>':'')+
      '<p class="rd-fine">Use a straight-down (nadir) drone shot for accurate layouts. North is assumed up unless you rotate the design.</p>';
  }
  UI.srcpane.innerHTML=h;
  var fi=UI.srcpane.querySelector('.rd-file'); if(fi) fi.addEventListener('change',function(){ handlePhoto(fi.files && fi.files[0]); });
  var en=UI.srcpane.querySelector('.rd-enh'); if(en) en.addEventListener('change',function(){ S.opt.enhance=en.checked; persist(); req(); });
}

var editorKey='', moduleKey='';
function buildEditor(force){
  var so=selObj(), key=sel ? sel.t+':'+sel.id : '';
  if(!force && key===editorKey) { refreshEditorLabels(); return; }
  editorKey=key;
  if(!so || sel.t==='panel'){
    var pn=sel && sel.t==='panel' ? selObj() : null, ppl=pn ? planeById(pn.pl) : null;
    UI.editor.innerHTML=pn ? '<div class="rd-card"><div class="rd-card-h">Panel on '+esc(ppl ? ppl.name : '—')+'</div>'+
      '<div class="rd-stats"><div><span>Orientation</span><b>'+Math.round((pn.orf==null?1:pn.orf)*100)+'%</b></div><div><span>Solar access</span><b class="'+((pn.acc==null?1:pn.acc)>=(S.opt.minAccess||0.9)?'good':'warn')+'">'+Math.round((pn.acc==null?1:pn.acc)*100)+'%</b></div>'+
      '<div><span>Solar yield</span><b>'+Math.round((pn.orf==null?1:pn.orf)*(pn.acc==null?1:pn.acc)*100)+'%</b></div><div><span>Slope</span><b>'+(ppl?mountTilt(ppl)+'° '+compass(ppl.az):'—')+'</b></div></div>'+
      '<p class="rd-fine">Drag to move it along the roof grid. Delete removes it.</p><button type="button" class="rd-btn ghost" data-rd="del-sel">Remove panel</button></div>' : '';
    return;
  }
  if(sel.t==='plane'){
    UI.editor.innerHTML='<div class="rd-card">'+
      '<div class="rd-card-h"><input class="rd-name" value="'+esc(so.name)+'" aria-label="Roof face name"><button type="button" class="rd-mini danger" data-rd="del-sel" title="Delete roof face">Delete</button></div>'+
      '<div class="rd-field"><label>Roof shape <span class="rd-lab-note">splits this outline into slopes</span></label><div class="rd-seg sm rd-shapes">'+
        '<button type="button" data-shape="flat" title="Flat / concrete deck — tilted racks">▭ Flat</button><button type="button" data-shape="shed" title="One slope">◿ Shed</button><button type="button" data-shape="gable" title="Two slopes meeting at a ridge">⌂ Gable</button><button type="button" data-shape="hip" title="Slopes on every side">⬠ Hip</button></div></div>'+
      '<div class="rd-row tight"><button type="button" class="rd-mini" data-rd="read-shape" title="Re-read slopes and ridge from the imagery">✨ Read slopes from photo</button><button type="button" class="rd-mini" data-rd="snap-face" title="Move corners onto the real roof corners nearby">⌖ Snap corners to roof</button></div>'+
      (so.src==='detected' ? '<p class="rd-fine">Read from the imagery'+(so.conf>0.3?' · slopes '+Math.round(so.conf*100)+'% match':'')+'. Drag corners if the outline is off; shared ridge corners move together.</p>' : '')+
      '<label class="rd-check"><input type="checkbox" class="rd-usepanels"'+(so.noPanels?'':' checked')+'><span>Allow panels on this face — untick for a neighbour’s roof or a slope you want kept clear</span></label>'+
      slider('tilt','Roof pitch',0,45,1,so.tilt,'°')+
      '<div class="rd-field"><label>Facing (downslope) <output data-o="az"></output></label><div class="rd-az"><input type="range" data-f="az" min="0" max="359" step="1" value="'+so.az+'"><button type="button" class="rd-mini" data-rd="flip" title="Face the opposite way">Flip</button></div></div>'+
      slider('setback','Edge setback',0,1.5,0.05,so.setback,' m')+
      '<div class="rd-field"><label>Mounting</label><div class="rd-seg sm"><button type="button" data-v="mount:flush">Flush on roof</button><button type="button" data-v="mount:rack">Tilted racks (flat roof)</button></div></div>'+
      (so.mount==='rack' ? slider('rackTilt','Rack tilt',5,25,1,so.rackTilt,'°') : '')+
      '<div class="rd-field"><label>Panel orientation</label><div class="rd-seg sm"><button type="button" data-v="orient:portrait">Portrait</button><button type="button" data-v="orient:landscape">Landscape</button></div></div>'+
      '<div class="rd-row tight"><button type="button" class="rd-mini" data-rd="edge">↻ Align rows to next edge</button><span class="rd-fine" data-o="edge"></span></div>'+
      '<div class="rd-stats" data-o="planestats"></div>'+
    '</div>';
  } else {
    UI.editor.innerHTML='<div class="rd-card">'+
      '<div class="rd-card-h"><input class="rd-name" value="'+esc(so.name)+'" aria-label="Obstruction name"><button type="button" class="rd-mini danger" data-rd="del-sel">Delete</button></div>'+
      '<div class="rd-chips">'+[['Water tank',1.5],['Vent / exhaust',0.6],['Parapet',1],['Tree',6],['Neighbour wall',3],['Skylight',0]].map(function(p){ return '<button type="button" class="rd-chip" data-preset="'+esc(p[0])+'|'+p[1]+'">'+esc(p[0])+'</button>'; }).join('')+'</div>'+
      slider('h','Height above roof',0,12,0.1,so.h,' m')+
      slider('buf','Keep-clear distance',0,1.5,0.05,so.buf,' m')+
      '<p class="rd-fine">Height drives the shadow check. Keep-clear stops panels being placed too close.</p>'+
    '</div>';
  }
  bindEditor(so);
  refreshEditorLabels();
  function slider(f,lab,min,max,step,v,unit){ return '<div class="rd-field"><label>'+lab+' <output data-o="'+f+'"></output></label><input type="range" data-f="'+f+'" data-unit="'+unit+'" min="'+min+'" max="'+max+'" step="'+step+'" value="'+v+'"></div>'; }
}
function bindEditor(so){
  var ed=UI.editor;
  var nm=ed.querySelector('.rd-name'); if(nm) nm.addEventListener('input',function(){ so.name=nm.value.slice(0,40)||so.name; persist(); req(); updateList(); });
  ed.querySelectorAll('input[type=range][data-f]').forEach(function(r){
    r.addEventListener('input',function(){
      softCheckpoint();
      var f=r.getAttribute('data-f'); so[f]=parseFloat(r.value);
      if(sel.t==='plane'){ capCache.key=''; if(S.lastAuto) runAuto(S.lastAuto,true); else changed(); }
      else { capCache.key=''; if(S.lastAuto) runAuto(S.lastAuto,true); else changed(); }
      refreshEditorLabels();
    });
  });
  var up=ed.querySelector('.rd-usepanels'); if(up) up.addEventListener('change',function(){ checkpoint(); so.noPanels=!up.checked; if(so.noPanels) S.panels=S.panels.filter(function(p){ return p.pl!==so.id; }); capCache.key=''; if(S.lastAuto) runAuto(S.lastAuto,true); else changed(); });
  ed.querySelectorAll('[data-shape]').forEach(function(b){ b.addEventListener('click',function(){ applyShape(so,b.getAttribute('data-shape')); }); });
  ed.querySelectorAll('[data-v]').forEach(function(b){ b.addEventListener('click',function(){
    var kv=b.getAttribute('data-v').split(':'); softCheckpoint(); so[kv[0]]=kv[1];
    S.panels.forEach(function(p){ if(p.pl===so.id) p.o=so.orient; });
    capCache.key=''; if(S.lastAuto) runAuto(S.lastAuto,true); else changed(); buildEditor(true);
  }); });
  ed.querySelectorAll('[data-preset]').forEach(function(b){ b.addEventListener('click',function(){
    var pv=b.getAttribute('data-preset').split('|'); softCheckpoint(); so.name=pv[0]; so.h=parseFloat(pv[1]); if(pv[0]==='Tree') so.buf=0.5;
    capCache.key=''; if(S.lastAuto) runAuto(S.lastAuto,true); else changed(); buildEditor(true);
  }); });
}
function refreshEditorLabels(){
  var so=selObj(); if(!so || !UI.editor) return;
  var ed=UI.editor;
  ed.querySelectorAll('input[type=range][data-f]').forEach(function(r){
    var f=r.getAttribute('data-f'), o=ed.querySelector('[data-o="'+f+'"]'); if(!o) return;
    if(f==='tilt'){ var rise=Math.tan(so.tilt*D)*12; o.textContent=so.tilt+'° · '+fmt(rise,1)+':12'; }
    else if(f==='az') o.textContent=Math.round(so.az)+'° '+compass(so.az);
    else o.textContent=(r.getAttribute('data-unit')===' m' ? fmt(so[f],2) : so[f])+(r.getAttribute('data-unit')||'');
    if(document.activeElement!==r) r.value=so[f];
  });
  ed.querySelectorAll('[data-v]').forEach(function(b){ var kv=b.getAttribute('data-v').split(':'); b.classList.toggle('on', String(so[kv[0]])===kv[1]); });
  if(sel.t==='plane'){
    var pl=so, n=pl.pts.length, e=((pl.edge||0)%n+n)%n, eo=ed.querySelector('[data-o="edge"]');
    if(eo) eo.textContent='Rows follow the cyan edge ('+fmt(dist(pl.pts[e],pl.pts[(e+1)%n]),2)+' m)';
    var st=ed.querySelector('[data-o="planestats"]');
    if(st){ var a=Math.abs(area(pl.pts)), f=planeFactor(pl), cnt=S.panels.filter(function(p){ return p.pl===pl.id; }).length;
      st.innerHTML='<div><span>Plan area</span><b>'+fmt(a,1)+' m²</b></div><div><span>Sloped area</span><b>'+fmt(a/Math.cos((pl.mount==='rack'?0:pl.tilt)*D),1)+' m²</b></div>'+
        '<div><span>Facing yield</span><b class="'+(f>=0.95?'good':(f>=0.85?'ok':'warn'))+'">'+Math.round(f*100)+'%</b></div><div><span>Panels here</span><b>'+cnt+'</b></div>'+
        (hasShaders() ? '<div><span>Shade-free share</span><b>'+Math.round(faceAccess(pl)*100)+'%</b></div><div><span>Annual shade loss</span><b>'+Math.round((1-faceAccess(pl))*100)+'%</b></div>' : ''); }
  }
}
function buildModule(force){
  var sp=spec(), E=engine(), key=JSON.stringify([sp,S.spec.custom,E.watt]);
  if(!force && key===moduleKey) return; moduleKey=key;
  UI.module.innerHTML='<div class="rd-module-row"><div><span>Module</span><b>'+sp.watt+' W</b></div><div><span>Size (L × W)</span><b>'+fmt(sp.L,3)+' × '+fmt(sp.W,3)+' m</b></div>'+
    '<details class="rd-adv"><summary>Edit</summary><div class="rd-adv-grid">'+
      '<label>Watts<input type="number" class="rd-sw" min="100" max="900" step="5" value="'+sp.watt+'"></label>'+
      '<label>Length m<input type="number" class="rd-sl" min="0.8" max="3" step="0.001" value="'+sp.L+'"></label>'+
      '<label>Width m<input type="number" class="rd-swd" min="0.5" max="1.6" step="0.001" value="'+sp.W+'"></label>'+
      '<button type="button" class="rd-mini" data-rd="spec-reset">Use calculator module</button></div></details></div>'+
    (S.spec.custom ? '<p class="rd-fine">Custom module size — the calculator uses '+E.watt+' W.</p>' : '<p class="rd-fine">From the calculator ('+E.watt+' W). Size follows the typical footprint for that wattage.</p>');
  [['.rd-sw','watt'],['.rd-sl','L'],['.rd-swd','W']].forEach(function(pair){
    var inp=UI.module.querySelector(pair[0]);
    inp.addEventListener('change',function(){ var v=parseFloat(inp.value); if(!(v>0)) return; var cur=spec(); S.spec={custom:true,watt:cur.watt,L:cur.L,W:cur.W}; S.spec[pair[1]]=v; capCache.key=''; if(S.lastAuto) runAuto(S.lastAuto,true); else changed(); buildModule(true); });
  });
}
function updateList(){
  if(!UI.list) return;
  var h='';
  S.planes.forEach(function(pl){ var cnt=S.panels.filter(function(p){ return p.pl===pl.id; }).length, on=sel && sel.t==='plane' && sel.id===pl.id;
    h+='<button type="button" class="rd-item'+(on?' on':'')+'" data-rd="sel-plane" data-id="'+pl.id+'"><i class="sw roof"></i><b>'+esc(pl.name)+'</b><span>'+(pl.noPanels?'no panels · ':'')+(pl.mount==='rack'?'flat · racks ':'')+mountTilt(pl)+'° '+compass(pl.az)+' · '+fmt(Math.abs(area(pl.pts)),0)+' m² · '+cnt+' panels</span></button>'; });
  S.obs.forEach(function(o){ var on=sel && sel.t==='obs' && sel.id===o.id;
    h+='<button type="button" class="rd-item'+(on?' on':'')+'" data-rd="sel-obs" data-id="'+o.id+'"><i class="sw obs"></i><b>'+esc(o.name)+'</b><span>'+fmt(o.h,1)+' m high · keep '+fmt(o.buf,2)+' m clear</span></button>'; });
  UI.list.innerHTML=h || '<p class="rd-fine">No roof traced yet. Press <kbd>R</kbd> and click each corner of one roof face. Trace each slope separately so pitch and facing are right.</p>';
}
function updateFit(){
  var o=outcome(), E=o.E, cap=S.planes.length ? capacity() : 0, t=E.target;
  var pct=t ? clamp(o.n/t,0,1)*100 : 0, st='', cls='';
  if(!S.planes.length){ st='Trace a roof face to see how many panels fit.'; cls='muted'; }
  else if(!o.n){ st='Roof capacity: <b>'+cap+'</b> panels ('+fmt(cap*o.sp.watt/1000,2)+' kWp). Press Auto-fit.'; cls='muted'; }
  else if(o.bad){ st='⚠ '+o.bad+' panel'+(o.bad>1?'s':'')+' outside the setback or overlapping — fix or re-run auto-fit.'; cls='warn'; }
  else if(t && o.n===t){ st='✓ The sized system fits: '+o.n+' × '+o.sp.watt+' W = '+fmt(o.kwp,2)+' kWp.'; cls='good'; }
  else if(t && o.n<t){ st='Roof holds '+o.n+' of '+t+' sized panels'+(cap<t?' (capacity '+cap+')':'')+'. Consider a second roof face, landscape, smaller setback or higher-watt modules.'; cls='warn'; }
  else if(t && o.n>t){ st=o.n+' panels placed — '+(o.n-t)+' more than the sized system ('+t+').'; cls='ok'; }
  else { st=o.n+' panels · '+fmt(o.kwp,2)+' kWp'; }
  var q='';
  var syncOn=S.opt.syncQuote!==false;
  if(o.n && E.quoteQty!==o.n) q='<button type="button" class="rd-btn ghost" data-rd="use-quote">Use '+o.n+' panels in the quotation (now '+E.quoteQty+')</button>';
  else if(o.n) q='<p class="rd-fine">✓ Quotation uses '+o.n+' panels — in sync with this layout.</p>';
  q+='<label class="rd-check"><input type="checkbox" class="rd-syncq"'+(syncOn?' checked':'')+'><span>Keep quotation in sync with this layout</span></label>';
  UI.fit.innerHTML='<div class="rd-fitbar"><div style="width:'+pct.toFixed(1)+'%"></div></div>'+
    '<div class="rd-fitnums"><span>Placed <b>'+o.n+'</b>'+(t?' / '+t+' sized':'')+'</span><span>Capacity <b>'+cap+'</b></span></div>'+
    '<p class="rd-status '+cls+'">'+st+'</p>'+q;
  var sq=UI.fit.querySelector('.rd-syncq');
  if(sq) sq.addEventListener('change',function(){ S.opt.syncQuote=sq.checked; persist(); if(sq.checked) autoQuoteSoon(); });
}
function updateKpis(){
  if(!UI.root) return;
  var o=outcome(), E=o.E;
  function set(k,b,i,cls){ var el=UI.root.querySelector('.rd-kpi[data-k="'+k+'"]'); if(!el) return; el.querySelector('b').innerHTML=b; el.querySelector('i').textContent=i||''; el.className='rd-kpi'+(cls?' '+cls:''); }
  set('panels', o.n+(E.target?'<small> / '+E.target+'</small>':''), E.target ? (o.n===E.target ? 'matches sized system' : (o.n<E.target ? (E.target-o.n)+' short of sizing' : (o.n-E.target)+' over sizing')) : '', E.target && o.n===E.target ? 'good' : (o.n && E.target && o.n<E.target ? 'warn' : ''));
  set('kwp', fmt(o.kwp,2)+' kWp', E.kwp ? 'sized: '+fmt(E.kwp,2)+' kWp' : '');
  set('area', o.planArea ? fmt(o.planArea,0)+' m²' : '—', o.planArea ? fmt(o.slopeArea,0)+' m² sloped · '+S.planes.length+' face'+(S.planes.length>1?'s':'') : 'trace the roof');
  set('yield', o.n ? Math.round(o.factor*100)+'%' : '—', o.n ? 'facing '+Math.round(o.orient*100)+'% × shade '+Math.round(o.access*100)+'%' : '', o.n ? (o.factor>=0.95?'good':(o.factor>=0.85?'':'warn')) : '');
  set('save', o.n && o.savMo ? peso(o.savMo)+'<small>/mo</small>' : '—', o.n && o.savMo ? 'orientation-adjusted · '+peso(o.savYr)+'/yr' : (E.rate ? '' : 'set the tariff in the calculator'));
}
var sideT=null;
function updateSideSoon(){ clearTimeout(sideT); sideT=setTimeout(updateSide,120); }
function updateSide(){
  if(!UI.root || !UI.fit) return;
  UI.empty.classList.toggle('show', !S.site && !(S.src==='photo' && S.photo));
  updateList(); buildEditor(false); buildModule(false); updateFit(); updateKpis();
  if(UI.syncSun) UI.syncSun();
  var srcKey=S.src+'|'+(S.photo?1:0)+'|'+(measure&&measure.length===2?dist(measure[0],measure[1]).toFixed(2):'');
  if(UI.srcKey!==srcKey){ UI.srcKey=srcKey; buildSrcPane(); }
}
var toastT=null;
function toast(msg){ if(!UI.toast) return; UI.toast.textContent=msg; UI.toast.classList.add('show'); clearTimeout(toastT); toastT=setTimeout(function(){ UI.toast.classList.remove('show'); },3200); }

function useInQuote(){
  var n=S.panels.length, q=byId('qty-panels'); if(!n || !q) return;
  q.value=String(n);
  q.dispatchEvent(new Event('input',{bubbles:true}));
  changed();
  toast('Quotation now uses '+n+' panels. Re-syncing from the calculator resets it to the sized count.');
}

/* ── client presentation ───────────────────────────────────── */
var present={open:false, el:null, cv:null, ctx:null, W:0, H:0, dpr:1, view:null, swipe:null, compare:false, tilt:false, anim:null, drag:null};
function buildPresent(){
  if(present.el) return;
  var el=document.createElement('div'); el.className='rd-present'; el.setAttribute('role','dialog'); el.setAttribute('aria-modal','true'); el.setAttribute('aria-label','Client presentation');
  el.innerHTML=
    '<div class="rd-pv-stage"><div class="rd-pv-tilt"><canvas class="rd-pv-canvas"></canvas></div>'+
      '<div class="rd-pv-tag before">Today</div><div class="rd-pv-tag after">With FDG Solar</div>'+
      '<div class="rd-pv-sun"></div></div>'+
    '<aside class="rd-pv-side">'+
      '<button type="button" class="rd-pv-close" aria-label="Close presentation">✕</button>'+
      '<div class="rd-pv-brand"><span>☀</span> FDG Solar Visayas</div>'+
      '<h2 class="rd-pv-title"></h2><p class="rd-pv-addr"></p>'+
      '<div class="rd-pv-grid"></div>'+
      '<div class="rd-pv-controls">'+
        '<button type="button" class="rd-pv-btn" data-pv="compare">◐ Before / after</button>'+
        '<button type="button" class="rd-pv-btn" data-pv="sun">☀ Play a sunny day</button>'+
        '<button type="button" class="rd-pv-btn" data-pv="tilt">⛰ 3D tilt</button>'+
        '<button type="button" class="rd-pv-btn" data-pv="heat">▦ Solar yield map</button>'+
        '<button type="button" class="rd-pv-btn" data-pv="png">⬇ Save image</button>'+
      '</div>'+
      '<p class="rd-pv-fine">Indicative layout drawn on aerial imagery. Savings use the FDG calculator’s monthly offset at your current tariff, adjusted for this roof’s tilt and facing; actual results vary with weather, usage and shading. Final layout follows the site survey.</p>'+
    '</aside>';
  document.body.appendChild(el);
  present.el=el; present.cv=el.querySelector('.rd-pv-canvas'); present.ctx=present.cv.getContext('2d');
  el.querySelector('.rd-pv-close').addEventListener('click',closePresent);
  el.addEventListener('keydown',function(e){ if(e.key==='Escape') closePresent(); });
  el.querySelectorAll('[data-pv]').forEach(function(b){ b.addEventListener('click',function(){
    var a=b.getAttribute('data-pv');
    if(a==='compare'){ present.compare=!present.compare; present.swipe=present.compare ? present.W*0.5 : null; b.classList.toggle('on',present.compare); el.classList.toggle('comparing',present.compare); req(); }
    else if(a==='tilt'){ present.tilt=!present.tilt; b.classList.toggle('on',present.tilt); el.classList.toggle('tilted',present.tilt); }
    else if(a==='sun'){ playSun(b); }
    else if(a==='heat'){ present.heat=!present.heat; b.classList.toggle('on',present.heat); req(); }
    else if(a==='png') exportPNG();
  }); });
  var cv=present.cv;
  cv.addEventListener('pointerdown',function(e){ try{ cv.setPointerCapture(e.pointerId); }catch(err){} var r=cv.getBoundingClientRect(), x=e.clientX-r.left;
    if(present.swipe!=null && Math.abs(x-present.swipe)<40) present.drag={k:'swipe'}; else present.drag={k:'pan', sx:e.clientX, sy:e.clientY, v:{cx:present.view.cx,cy:present.view.cy}}; });
  cv.addEventListener('pointermove',function(e){ if(!present.drag) return; var r=cv.getBoundingClientRect();
    if(present.drag.k==='swipe'){ present.swipe=clamp(e.clientX-r.left,0,present.W); }
    else { present.view.cx=present.drag.v.cx-(e.clientX-present.drag.sx)/present.view.scale; present.view.cy=present.drag.v.cy+(e.clientY-present.drag.sy)/present.view.scale; }
    req(); });
  cv.addEventListener('pointerup',function(){ present.drag=null; });
  cv.addEventListener('wheel',function(e){ e.preventDefault(); present.view.scale=clamp(present.view.scale*Math.pow(1.0018,-e.deltaY),kAt(15),kAt(23)); req(); },{passive:false});
  window.addEventListener('resize',function(){ if(present.open) sizePresent(); });
}
function sizePresent(){
  var st=present.el.querySelector('.rd-pv-stage').getBoundingClientRect(), dpr=Math.min(2,window.devicePixelRatio||1);
  present.W=st.width; present.H=st.height; present.dpr=dpr;
  present.cv.width=Math.round(st.width*dpr); present.cv.height=Math.round(st.height*dpr);
  present.cv.style.width=st.width+'px'; present.cv.style.height=st.height+'px';
  if(present.swipe!=null) present.swipe=Math.min(present.swipe,present.W);
  req();
}
function openPresent(){
  if(!S.panels.length){ toast('Lay out panels first (step 3) — then present.'); return; }
  buildPresent();
  present.open=true; present.el.classList.add('open'); document.body.classList.add('rd-presenting');
  sizePresent();
  present.view=fitView(present.W,present.H,0.16);
  fillPresent();
  present.el.querySelector('.rd-pv-close').focus();
  req();
}
function closePresent(){
  if(!present.el) return;
  present.open=false; present.el.classList.remove('open'); document.body.classList.remove('rd-presenting');
  if(present.anim){ cancelAnimationFrame(present.anim); present.anim=null; S.sun.on=present.prevSun; }
}
function siteText(E){
  if(E.address) return E.address;
  if(!S.site) return '';
  var lab=S.site.label||'';
  if(!lab || /^(Pinned coordinates|My location)$/.test(lab)) return S.site.lat.toFixed(5)+'° N, '+S.site.lng.toFixed(5)+'° E';
  return lab.split(',').slice(0,3).join(',');
}
function fillPresent(){
  var o=outcome(), E=o.E, el=present.el;
  var who=E.client ? esc(E.client.split(/\s+/)[0])+'’s home' : 'Your home';
  el.querySelector('.rd-pv-title').innerHTML=who+', <em>solar-powered</em>';
  el.querySelector('.rd-pv-addr').textContent=siteText(E);
  var cells=[
    ['System on your roof', fmt(o.kwp,2)+' kWp', o.n+' × '+o.sp.watt+' W panels'],
    ['Est. monthly savings', o.savMo ? peso(o.savMo) : '—', o.savMo ? 'at ₱'+fmt(E.rate,2)+'/kWh' : 'tariff not set'],
    ['Est. yearly savings', o.savYr ? peso(o.savYr) : '—', o.offsetAdj ? fmt(o.offsetAdj*12,0)+' kWh/yr from solar' : ''],
    ['Simple payback', o.payback ? fmt(o.payback,1)+' years' : '—', o.payback ? 'on '+peso(E.cost)+' investment' : (o.matches ? '' : 'shown when the roof matches the quote')],
    ['CO₂ avoided', o.co2 ? fmt(o.co2,1)+' t/yr' : '—', o.co2 ? '≈ '+Math.round(o.co2*1000/22)+' trees each year' : ''],
    ['Solar yield on this roof', Math.round(o.factor*100)+'%', 'facing '+Math.round(o.orient*100)+'% × year-round shade '+Math.round(o.access*100)+'%']
  ];
  el.querySelector('.rd-pv-grid').innerHTML=cells.map(function(c){ return '<div class="rd-pv-cell"><span>'+c[0]+'</span><b>'+c[1]+'</b><i>'+esc(c[2])+'</i></div>'; }).join('');
}
function drawPresent(){
  if(!present.open || !present.view) return;
  render({ctx:present.ctx, W:present.W, H:present.H, dpr:present.dpr, view:present.view, clean:true, swipe:present.swipe, sunOn:present.anim ? true : null, heat:!!present.heat});
  var sunEl=present.el.querySelector('.rd-pv-sun');
  if(present.anim){ var s=sunNow(); sunEl.textContent='☀ '+hourLabel(S.sun.hour)+' · '+MONTHS[S.sun.month-1]+' 21 · sun '+Math.max(0,Math.round(s.el/D))+'°'; sunEl.classList.add('show'); }
  else sunEl.classList.remove('show');
}
function playSun(btn){
  if(present.anim){ cancelAnimationFrame(present.anim); present.anim=null; S.sun.on=present.prevSun; btn.classList.remove('on'); req(); return; }
  present.prevSun=S.sun.on; btn.classList.add('on');
  var t0=performance.now(), dur=9000, h0=S.sun.hour;
  (function step(t){
    var k=Math.min(1,(t-t0)/dur); S.sun.hour=6+12*k;
    req();
    if(k<1) present.anim=requestAnimationFrame(step);
    else { present.anim=null; S.sun.hour=h0; S.sun.on=present.prevSun; btn.classList.remove('on'); req(); }
  })(t0);
}

/* ── export ────────────────────────────────────────────────── */
function exportPNG(){
  if(!S.panels.length && !S.planes.length){ toast('Nothing to export yet.'); return; }
  var W=1600, H=1000, IW=1060, cv=document.createElement('canvas'); cv.width=W; cv.height=H;
  var c=cv.getContext('2d'), o=outcome(), E=o.E;
  render({ctx:c, W:IW, H:H, dpr:1, view:fitView(IW,H,0.14), clean:true});
  var g=c.createLinearGradient(IW,0,W,H); g.addColorStop(0,'#081827'); g.addColorStop(1,'#0b2032'); c.fillStyle=g; c.fillRect(IW,0,W-IW,H);
  c.fillStyle='#f6b53f'; c.fillRect(IW,0,4,H);
  var x=IW+48, y=70;
  c.textAlign='left'; c.textBaseline='alphabetic';
  c.fillStyle='#f6b53f'; c.font='800 18px "Syne","DM Sans",sans-serif'; c.fillText('☀  FDG SOLAR VISAYAS',x,y); y+=56;
  c.fillStyle='#f7fafc'; c.font='800 36px "Syne","DM Sans",sans-serif';
  var who=E.client ? E.client.split(/\s+/)[0]+'’s home,' : 'Your home,'; c.fillText(who,x,y); y+=44;
  c.fillStyle='#ffd064'; c.fillText('solar-powered',x,y); y+=34;
  c.fillStyle='#9bb0c4'; c.font='500 16px "DM Sans",sans-serif';
  var addr=siteText(E); if(addr) { wrap(c,addr,x,y,W-x-40,22); y+=50; } else y+=20;
  var rows=[['System on the roof',fmt(o.kwp,2)+' kWp',o.n+' × '+o.sp.watt+' W panels'],['Est. monthly savings',o.savMo?peso(o.savMo):'—',o.savMo?'at ₱'+fmt(E.rate,2)+'/kWh':''],['Est. yearly savings',o.savYr?peso(o.savYr):'—',''],['Simple payback',o.payback?fmt(o.payback,1)+' years':'—',''],['CO₂ avoided',o.co2?fmt(o.co2,1)+' t / year':'—','']];
  rows.forEach(function(r){ c.fillStyle='rgba(255,255,255,.05)'; roundRect(c,x-14,y-30,W-x-34,78,14); c.fill();
    c.fillStyle='#9bb0c4'; c.font='600 13px "DM Sans",sans-serif'; c.fillText(r[0].toUpperCase(),x,y-6);
    c.fillStyle='#f7fafc'; c.font='800 28px "Syne","DM Sans",sans-serif'; c.fillText(r[1],x,y+28);
    if(r[2]){ c.fillStyle='#627990'; c.font='500 13px "DM Sans",sans-serif'; c.textAlign='right'; c.fillText(r[2],W-60,y+28); c.textAlign='left'; }
    y+=94; });
  c.fillStyle='#627990'; c.font='500 12px "DM Sans",sans-serif';
  wrap(c,'Indicative layout on aerial imagery; savings are estimates from the FDG calculator adjusted for roof orientation. Final layout follows the site survey. '+new Date().toLocaleDateString('en-PH'),x,H-70,W-x-40,17);
  function wrap(cx,t,x0,y0,maxW,lh){ var words=t.split(' '), line='', yy=y0; words.forEach(function(w){ var test=line?line+' '+w:w; if(cx.measureText(test).width>maxW && line){ cx.fillText(line,x0,yy); line=w; yy+=lh; } else line=test; }); if(line) cx.fillText(line,x0,yy); }
  var url;
  try{ url=cv.toDataURL('image/png'); }
  catch(err){ toast('This imagery source blocks image export. Switch to Satellite (Esri) or your own photo and try again.'); return; }
  var a=document.createElement('a'); var nm=(E.client||'client').replace(/[^\w\-]+/g,'-').replace(/^-|-$/g,'').toLowerCase()||'client';
  a.href=url; a.download='fdg-solar-roof-'+nm+'.png'; document.body.appendChild(a); a.click(); a.remove();
  toast('Image saved: '+a.download);
}

/* ── PDF quote section ─────────────────────────────────────── */
function pdfCanvas(W,H,noImagery){            // W×H in CSS px, drawn at 2× for print
  var cv=document.createElement('canvas'); cv.width=W*2; cv.height=H*2;
  render({ctx:cv.getContext('2d'), W:W, H:H, dpr:2, view:fitView(W,H,0.1), clean:true, faceLabels:true, labelSize:11, noImagery:noImagery});
  return cv;
}
function tilesReady(timeout){
  return new Promise(function(resolve){
    if(!S.site || (S.src==='photo' && S.photo)){ resolve(); return; }
    var t0=Date.now();
    (function poll(){
      var cvT=document.createElement('canvas'); cvT.width=1520; cvT.height=912;
      var r={ctx:cvT.getContext('2d'), W:760, H:456, dpr:2, view:fitView(760,456,0.1), clean:true, thumb:true, missing:0};
      render(r);
      if(!r.missing || Date.now()-t0>=timeout) resolve(); else setTimeout(poll,120);
    })();
  });
}
function pctTxt(v){ return Math.round(v*100)+'%'; }
async function pdfSection(){
  validatePanels();
  var o=outcome(); if(!o.n) return '';
  await tilesReady(1800);
  var url='', note='';
  try{ url=pdfCanvas(760,456,false).toDataURL('image/jpeg',0.86); }
  catch(e){ try{ url=pdfCanvas(760,456,true).toDataURL('image/jpeg',0.86); note='Aerial imagery left out: the selected imagery source does not allow it to be exported.'; }catch(e2){ url=''; } }
  var shaders=hasShaders(), sp=o.sp;
  var rows=S.planes.map(function(pl){
    var mine=S.panels.filter(function(p){ return p.pl===pl.id; }); if(!mine.length) return '';
    var acc=0; mine.forEach(function(p){ acc+=(p.acc==null?1:p.acc); }); acc/=mine.length;
    var f=planeFactor(pl), pitch=pl.mount==='rack' ? 'Flat roof · racks at '+pl.rackTilt+'°' : pl.tilt+'° ('+fmt(Math.tan(pl.tilt*D)*12,1)+'/12)';
    return '<tr><td>'+esc(pl.name)+'</td><td>'+pitch+'</td><td>'+compass(pl.az)+' · '+Math.round(pl.az)+'°</td><td style="text-align:center;">'+mine.length+'</td>'+
      '<td style="text-align:right;">'+fmt(mine.length*sp.watt/1000,2)+' kWp</td><td style="text-align:center;">'+pctTxt(f)+'</td><td style="text-align:center;">'+(shaders?pctTxt(acc):'—')+'</td><td style="text-align:center;font-weight:800;">'+pctTxt(f*acc)+'</td></tr>';
  }).join('');
  var box=function(k,v,sub,accent){ return '<div style="background:'+(accent?'#fffbeb':'#f8fafc')+';border:1px solid '+(accent?'#fcd34d':'#e2e8f0')+';border-radius:5pt;padding:6pt 8pt;">'+
    '<div style="font-size:7pt;letter-spacing:.06em;text-transform:uppercase;color:#64748b;font-weight:700;">'+k+'</div><div style="font-size:13pt;font-weight:900;color:#0f172a;margin-top:1pt;">'+v+'</div>'+(sub?'<div style="font-size:7.5pt;color:#64748b;">'+sub+'</div>':'')+'</div>'; };
  var faces=S.planes.filter(function(pl){ return S.panels.some(function(p){ return p.pl===pl.id; }); }).length;
  var src=S.src==='photo' && S.photo ? ATTR.photo : ATTR.esri;
  return '<h2>Your Roof Layout</h2>'+
    '<p style="font-size:8.5pt;color:#64748b;margin-top:0;">'+o.n+' panels laid out on aerial imagery of '+esc(siteText(o.E)||'the property')+'. Rows follow each roof slope; edges, ridges and obstructions keep clear setbacks'+(shaders?', and year-round obstruction shading was checked on the sloped roof surface':'')+'.</p>'+
    (url ? '<div style="border:1px solid #e2e8f0;border-radius:6pt;overflow:hidden;"><img src="'+url+'" alt="Solar panel layout on the client roof" style="display:block;width:100%;height:auto;"></div>' : '')+
    '<div style="font-size:7pt;color:#94a3b8;margin-top:2pt;">'+esc(src)+(note?' · '+esc(note):'')+'</div>'+
    '<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:6pt;margin-top:8pt;">'+
      box('Panels on the roof', o.n+' × '+sp.watt+' W', o.E.target ? (o.n===o.E.target ? 'matches the sized system' : 'sized system: '+o.E.target) : '', true)+
      box('Array capacity', fmt(o.kwp,2)+' kWp', faces+' roof slope'+(faces>1?'s':'')+' used')+
      box('Solar yield', pctTxt(o.factor), 'facing '+pctTxt(o.orient)+' × shade '+pctTxt(o.access))+
      box('Roof area traced', fmt(o.slopeArea,0)+' m²', fmt(o.planArea,0)+' m² seen from above')+
    '</div>'+
    '<table style="margin-top:8pt;"><thead><tr><th>Roof slope</th><th>Pitch</th><th>Facing</th><th style="text-align:center;">Panels</th><th style="text-align:right;">Capacity</th><th style="text-align:center;">Facing yield</th><th style="text-align:center;">Shade-free</th><th style="text-align:center;">Solar yield</th></tr></thead><tbody>'+rows+'</tbody></table>'+
    '<div class="info-block" style="font-size:8pt;line-height:1.5;">Facing yield compares each slope’s tilt and direction with the best possible at this latitude. Shade-free is the share of yearly sunlight on the panels not blocked by the obstructions marked on the plan (hourly, 12 days a year). '+
    'This is a proposal layout from aerial imagery: final panel positions, setbacks and structural attachment are confirmed by FDG’s site survey before installation.</div>';
}

/* ── mirrors (quotation thumbnail) ─────────────────────────── */
function drawMirror(m){
  var cv=m.canvas, r=cv.getBoundingClientRect(); if(r.width<10) return;
  var dpr=Math.min(2,window.devicePixelRatio||1), W=Math.round(r.width), H=Math.round(r.height);
  if(cv.width!==W*dpr || cv.height!==H*dpr){ cv.width=W*dpr; cv.height=H*dpr; }
  var v=fitView(W,H,0.1);
  render({ctx:cv.getContext('2d'), W:W, H:H, dpr:dpr, view:v, clean:true, thumb:true});
}

/* ── boot ──────────────────────────────────────────────────── */
function addNav(){
  if(document.querySelector('.nav-item[data-fdg-roof]')) return;
  var ref=document.querySelector('.nav-item[onclick*="view-design"]'); if(!ref) return;
  var item=document.createElement('div'); item.className='nav-item'; item.setAttribute('data-fdg-roof','1'); item.setAttribute('role','button'); item.tabIndex=0;
  item.innerHTML='<span class="nav-icon">🛰️</span>Rooftop Designer <span class="rd-nav-new">NEW</span>';
  item.addEventListener('click',function(){ openView(item); });
  item.addEventListener('keydown',function(e){ if(e.key==='Enter' || e.key===' '){ e.preventDefault(); openView(item); } });
  ref.insertAdjacentElement('afterend',item);
}
function openView(navEl){
  if(typeof window.switchView==='function') window.switchView('view-roof', navEl || document.querySelector('.nav-item[data-fdg-roof]'));
}
var shown=false;
function onShow(){
  if(!UI.root) return;
  resize();
  if(!shown){ shown=true; if(!S.site && UI.q && !UI.q.value) UI.q.value=iv('cli-address'); }
  updateSide(); req();
}
function init(){
  load();
  if(!build()) return;
  addNav();
  validatePanels();
  var mo=new MutationObserver(function(){ if(isActive()) onShow(); });
  mo.observe(UI.root,{attributes:true,attributeFilter:['class']});
  document.addEventListener('keydown',onKey); document.addEventListener('keyup',onKey);
  window.addEventListener('blur',function(){ spaceDown=false; shiftDown=false; });
  document.addEventListener('click',function(e){ if(e.target.closest && e.target.closest('[data-fdg-open-roof]')){ e.preventDefault(); openView(); } });
  updateSide();
}

window.FDGRoof={
  version:'1.0.0',
  summary:function(){ var o=outcome(); return {hasDesign:S.planes.length>0, panels:o.n, target:o.E.target, quoteQty:o.E.quoteQty, kwp:o.kwp, watt:o.sp.watt,
    capacity:S.planes.length ? capacity() : 0, faces:S.planes.length, factor:o.factor, bad:o.bad, savMo:o.savMo, site:S.site ? (S.site.label||'') : ''}; },
  mount:function(canvas){ if(!canvas) return; mirrors=mirrors.filter(function(m){ return m.canvas.isConnected && m.canvas!==canvas; }); mirrors.push({canvas:canvas}); req(); },
  onChange:function(fn){ if(typeof fn==='function') listeners.push(fn); },
  open:function(){ openView(); },
  useInQuote:useInQuote,
  pdfSection:pdfSection,
  warm:function(){ return tilesReady(0); },
  refresh:function(){ req(); },
  // Read-only geometry for drawings (plan set S-1). Local metres, +x east, +y north. Copies, never live state.
  layout:function(){
    return {
      site:S.site ? (S.site.label||'') : '',
      spec:{watt:spec().watt, L:spec().L, W:spec().W},
      planes:S.planes.map(function(pl){ return {id:pl.id, name:pl.name, pts:pl.pts.map(function(q){ return [q[0],q[1]]; }), tilt:pl.tilt, az:pl.az, mount:pl.mount, orient:pl.orient}; }),
      obs:S.obs.map(function(o){ return {name:o.name, pts:o.pts.map(function(q){ return [q[0],q[1]]; })}; }),
      panels:S.panels.map(function(p){ return {pl:p.pl, x:p.x, y:p.y, a:p.a, du:p.du, dv:p.dv, pts:rectPts(p.x,p.y,p.a,p.du,p.dv)}; })
    };
  }
};

if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',init); else init();
})();
