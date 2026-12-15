/* ═══════════════════════════════════════════════════════════════
   FDG Solar Visayas — Release identity & Updates UI  v1.0.0  (WS4/WS5)
   • ./release.json is the ONE source of version truth (semver, build,
     commit SHA stamped at build, release date, data schema, minimum
     supported shell, channel, release notes).
   • Shows it in the sidebar and an About dialog, and stamps generated
     documents (fdgAppStamp()).
   • Inside the Android app, drives the native update engine through the
     FDGAndroid bridge: check, progress, apply (restart), roll back.
     Reports a healthy boot (bootOk) so the shell can auto-roll back a
     bundle that fails to start.
   ═══════════════════════════════════════════════════════════════ */
;(function () {
'use strict';
if (window.FDGRelease) return;

var REL = null, listeners = [];
var bridge = window.FDGAndroid && typeof window.FDGAndroid.updateStatus === 'function' ? window.FDGAndroid : null;

function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function label(r) { r = r || REL; return r ? 'v' + r.appVersion + ' · build ' + r.buildNumber : 'version unknown'; }
function shell() { if (!bridge) return null; try { return JSON.parse(bridge.updateStatus()); } catch (e) { return null; } }

/* global used by document templates: " · App 3.11.0 (20261215-002)" */
/* revision label everywhere ("REV 3.11.0") — read from release.json, the single version source */
window.fdgRev = function () { return 'REV ' + (REL ? REL.appVersion : '3.11.0'); };
function paintRev() {
  var nodes = document.querySelectorAll('.sidebar-logo > div, [data-fdg-rev]');
  Array.prototype.forEach.call(nodes, function (n) { if (/^REV\s+/i.test((n.textContent || '').trim())) n.textContent = window.fdgRev(); });
}
window.fdgAppStamp = function () { return REL ? ' · App ' + esc(REL.appVersion) + ' (' + esc(REL.buildNumber) + (REL.commitSha ? ' · ' + esc(String(REL.commitSha).slice(0, 7)) : '') + ')' : ''; };

function load() {
  return fetch('./release.json', { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; })
    .catch(function () { return null; })
    .then(function (j) { if (j && j.appVersion) REL = j; listeners.forEach(function (f) { try { f(REL); } catch (e) {} }); paintBadge(); paintRev(); setTimeout(paintRev, 1500); return REL; });
}

/* ── sidebar badge ─────────────────────────────────────────────── */
function paintBadge() {
  var foot = document.querySelector('.sidebar-footer'); if (!foot) return;
  var b = foot.querySelector('.fdg-ver');
  if (!b) { b = document.createElement('button'); b.type = 'button'; b.className = 'fdg-ver'; b.addEventListener('click', openAbout); foot.appendChild(b); }
  var s = shell();
  b.textContent = label() + (s && s.pending ? ' · update ready' : '');
  b.title = 'About this app and updates';
}

/* ── About & Updates dialog ────────────────────────────────────── */
var dlg = null, pollT = null;
function openAbout() {
  if (!dlg) {
    dlg = document.createElement('div'); dlg.className = 'fdg-about-bg'; dlg.setAttribute('role', 'dialog'); dlg.setAttribute('aria-modal', 'true'); dlg.setAttribute('aria-label', 'About FDG Solar');
    dlg.addEventListener('click', function (e) {
      if (e.target === dlg || e.target.closest('[data-fa=close]')) return closeAbout();
      var a = e.target.closest('[data-fa]'); if (!a || !bridge) return;
      var act = a.getAttribute('data-fa');
      if (act === 'check') { bridge.checkUpdates(); poll(); }
      if (act === 'apply' && confirm('Restart the app now to use the new version? Save any quote you are working on first.')) bridge.applyUpdate();
      if (act === 'rollback' && confirm('Go back to the previous version of the app?')) bridge.rollbackUpdate();
      renderAbout();
    });
    document.body.appendChild(dlg);
  }
  dlg.classList.add('open'); renderAbout(); poll();
}
function closeAbout() { if (dlg) dlg.classList.remove('open'); clearTimeout(pollT); }
function poll() {
  clearTimeout(pollT);
  if (!dlg || !dlg.classList.contains('open')) return;
  renderAbout();
  var s = shell();
  if (s && /checking|downloading|verifying/.test(s.state)) pollT = setTimeout(poll, 600);
}
var STATE_TEXT = {
  'idle': 'Not checked yet', 'checking': 'Checking for updates…', 'downloading': 'Downloading update…', 'verifying': 'Verifying files…',
  'up-to-date': 'You have the latest version', 'staged': 'Update downloaded and verified — ready to apply', 'error': 'Update check failed',
  'needs-apk': 'A newer Android app (APK) is required for the latest version', 'offline': 'Offline — will check when connected'
};
function renderAbout() {
  if (!dlg) return;
  var r = REL || {}, s = shell();
  var sha = r.commitSha || (s && s.activeCommit);
  var rows = [['Version', r.appVersion], ['Build', r.buildNumber], ['Commit', sha ? String(sha).slice(0, 12) : 'source (not stamped)'],
    ['Released', r.releaseDate], ['Data schema', r.dataSchemaVersion], ['Channel', r.updateChannel]];
  var html = '<div class="fdg-about"><header><b>FDG Solar Visayas</b><button type="button" data-fa="close" aria-label="Close">✕</button></header>' +
    '<table>' + rows.map(function (x) { return '<tr><td>' + esc(x[0]) + '</td><td>' + esc(x[1] == null ? '—' : x[1]) + '</td></tr>'; }).join('') + '</table>';
  if (r.releaseNotes && r.releaseNotes.length) html += '<h4>What\'s new</h4><ul>' + r.releaseNotes.map(function (n) { return '<li>' + esc(n) + '</li>'; }).join('') + '</ul>';
  if (s) {
    var p = s.progress || {}, pct = p.total ? Math.round(100 * p.done / p.total) : 0;
    html += '<h4>App updates</h4><div class="fdg-up">' +
      '<div class="fdg-up-st st-' + esc(s.state) + '">' + esc(STATE_TEXT[s.state] || s.state) + (s.message ? '<small>' + esc(s.message) + '</small>' : '') + '</div>' +
      (/downloading|verifying/.test(s.state) ? '<div class="fdg-up-bar"><i style="width:' + pct + '%"></i></div><small>' + (p.done || 0) + ' / ' + (p.total || 0) + ' files</small>' : '') +
      '<table>' +
        '<tr><td>Running</td><td>' + esc(s.activeBuild || 'built-in') + (s.activeBuild === s.builtInBuild ? ' (built into the APK)' : '') + '</td></tr>' +
        (s.available ? '<tr><td>Available</td><td>' + esc(s.available.appVersion + ' · ' + s.available.buildNumber) + '</td></tr>' : '') +
        '<tr><td>Android app</td><td>' + esc(s.shellVersion) + '</td></tr>' +
        '<tr><td>Last check</td><td>' + esc(s.lastCheck ? new Date(s.lastCheck).toLocaleString() : 'never') + '</td></tr>' +
        (s.previousBuild ? '<tr><td>Previous</td><td>' + esc(s.previousBuild) + '</td></tr>' : '') +
      '</table><div class="fdg-up-btns">' +
        '<button type="button" data-fa="check"' + (/checking|downloading|verifying/.test(s.state) ? ' disabled' : '') + '>Check for updates</button>' +
        (s.pending ? '<button type="button" class="pri" data-fa="apply">Restart &amp; update</button>' : '') +
        (s.previousBuild || (s.activeBuild && s.activeBuild !== s.builtInBuild) ? '<button type="button" data-fa="rollback">Roll back</button>' : '') +
      '</div><p class="fdg-up-note">Updates replace only the app\'s screens and reference data. Your quotes, hardware database and settings stay on this device. Every file is checked against a signed list before it is used; if a new version fails to start, the app returns to the previous one automatically.</p></div>';
  }
  html += '</div>';
  dlg.innerHTML = html;
}

/* ── healthy-boot signal for the Android shell (auto-rollback guard) ── */
function reportBoot() {
  if (!bridge || typeof bridge.bootOk !== 'function') return;
  var ok = typeof window.calcBOM === 'function' && !!document.getElementById('view-quote');
  if (ok) { try { bridge.bootOk(); } catch (e) {} }
}

window.FDGRelease = {
  version: '1.0.0',
  info: function () { return REL; }, label: label, ready: load, onReady: function (f) { if (REL) f(REL); else listeners.push(f); },
  openAbout: openAbout, shell: shell
};
load();
if (document.readyState === 'complete') setTimeout(reportBoot, 2500); else window.addEventListener('load', function () { setTimeout(reportBoot, 2500); });
})();
