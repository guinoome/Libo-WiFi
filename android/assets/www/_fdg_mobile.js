// FDG Solar: phone and tablet helper, loaded only by the Android app.
// Presentation only: no ids, handlers or calculations are touched.
(function () {
  if (window.__fdgMobile) return;
  window.__fdgMobile = 1;

  var narrow = function () { return window.innerWidth <= 900; };

  // On phones the whole document scrolls (see _fdg_mobile.css), so a new view
  // must start at the top instead of where the previous one was scrolled to.
  document.addEventListener('click', function (e) {
    var item = e.target && e.target.closest && e.target.closest('.sidebar .nav-item, [data-fdg-open-roof]');
    if (item && narrow()) setTimeout(function () { window.scrollTo(0, 0); }, 60);
  }, true);

  // Desktop grids ("1fr 1fr", "repeat(4,1fr)") and no-wrap rows can be wider than a
  // phone. Anything that overflows makes Android lay the whole page out wider and
  // shrink it. Stack only the grids and wrap only the rows that actually overflow,
  // so cards that fit keep their columns. Repeats because stacking an outer grid
  // can make an inner one fit (or not).
  function overflows(el) {
    var box = el.getBoundingClientRect();
    if (!box.width) return false;
    if (el.scrollWidth > el.clientWidth + 1) return true;
    for (var i = 0; i < el.children.length; i++) {
      var c = el.children[i].getBoundingClientRect();
      if (c.width && c.right > box.right + 1) return true;
    }
    return false;
  }
  function fitToScreen() {
    if (!narrow()) return;
    // Only the view on screen: hidden views have no size yet and are checked when opened.
    var root = document.querySelector('.main .view-section.active') || document.querySelector('.main');
    if (!root) return;
    for (var pass = 0; pass < 4; pass++) {
      var changed = false;
      var els = root.querySelectorAll('*');
      for (var i = 0; i < els.length; i++) {
        var el = els[i];
        if (el.classList.contains('fdg-stack') || el.classList.contains('fdg-wrap')) continue;
        if (el.closest('#view-roof .rd-stage, svg, canvas, table')) continue;
        var cs = getComputedStyle(el);
        if (cs.display === 'grid' || cs.display === 'inline-grid') {
          if (cs.gridTemplateColumns.split(' ').length > 1 && overflows(el)) { el.classList.add('fdg-stack'); changed = true; }
        } else if ((cs.display === 'flex' || cs.display === 'inline-flex') && cs.flexDirection.indexOf('row') === 0 && cs.flexWrap === 'nowrap') {
          if (overflows(el)) { el.classList.add('fdg-wrap'); changed = true; }
        }
      }
      if (!changed) break;
    }
    // Wide data tables (hardware database, BOM) scroll sideways inside their card.
    var tables = root.querySelectorAll('table:not(.fdg-xtable)');
    for (var t = 0; t < tables.length; t++) {
      var tb = tables[t], parent = tb.parentElement;
      if (parent && tb.getBoundingClientRect().right > parent.getBoundingClientRect().right + 1) tb.classList.add('fdg-xtable');
    }
  }
  var pending = 0;
  function soon(ms) {
    clearTimeout(pending);
    pending = setTimeout(function () {
      var run = window.requestIdleCallback || function (f) { return setTimeout(f, 0); };
      run(fitToScreen);
    }, ms || 250);
  }
  window.addEventListener('load', function () { soon(300); setTimeout(fitToScreen, 1500); });
  window.addEventListener('resize', function () { soon(300); });
  window.addEventListener('orientationchange', function () { soon(400); });
  // Views are revealed on tap, and their cards only get a size once visible.
  document.addEventListener('click', function () { soon(350); }, true);

  document.documentElement.classList.add('fdg-android-app');
})();
