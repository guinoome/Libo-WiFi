package com.fdgsolar.visayas;

import android.Manifest;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.graphics.Typeface;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.os.Handler;
import android.os.Looper;
import android.os.Message;
import android.print.PrintAttributes;
import android.print.PrintDocumentAdapter;
import android.print.PrintManager;
import android.provider.MediaStore;
import android.util.Base64;
import android.view.Gravity;
import android.view.KeyEvent;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.webkit.GeolocationPermissions;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.widget.Toast;

import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;

/**
 * Hosts the FDG Solar web app (bundled in assets/www) in a WebView.
 *
 * The page is served from https://appassets.androidplatform.net/ (a reserved host that never
 * reaches the network) so it gets a stable secure origin: localStorage persists and CORS to the
 * imagery tile servers works the same as in a browser.
 *
 * WebView lacks a few browser features the app relies on, so this class supplies them:
 *  - window.open('') popups (quotation, SLD, job order...) open in an in-app sheet with Close / PDF.
 *  - window.print() goes to Android's print service (Save as PDF).
 *  - <a download> links (PNG, JSON exports) are saved to Downloads.
 *  - <input type=file> opens the system picker; geolocation asks for the location permission.
 */
public class MainActivity extends Activity {

    static final String HOST = "appassets.androidplatform.net";
    static final String HOME = "https://" + HOST + "/index.html";
    static final int REQ_FILE = 41;
    static final int REQ_LOCATION = 42;
    static final int NAVY = 0xFF0B1F3A;
    // Signed update manifest (WS5). The files it lists are pinned to a commit in its baseUrl.
    static final String UPDATE_MANIFEST = "https://raw.githubusercontent.com/guinoome/Libo-WiFi/main/updates/stable/manifest.json";
    static final long AUTO_CHECK_MS = 6L * 3600 * 1000;
    static final long BOOT_WATCHDOG_MS = 25000;

    UpdateEngine updates;

    FrameLayout root;
    WebView main;
    final ArrayList<View> sheets = new ArrayList<>();   // open popup sheets, top = last
    ValueCallback<Uri[]> fileCallback;
    GeolocationPermissions.Callback geoCallback;
    String geoOrigin;
    final Handler ui = new Handler(Looper.getMainLooper());

    // JS injected into every page: routes print and downloads to the native bridge.
    static final String SHIM =
        "(function(){var B=window.FDGAndroid;if(!B||window.__fdgShim)return;window.__fdgShim=1;" +
        "window.print=function(){var m=document.querySelector('meta[name=fdg-print-size]');if(m&&B.printAs){B.printAs(m.content);}else{B.print();}};" +
        "var rv=URL.revokeObjectURL.bind(URL);URL.revokeObjectURL=function(u){setTimeout(function(){rv(u);},60000);};" +
        "function save(href,name){if(!href)return;name=name||'download';" +
        " fetch(href).then(function(r){return r.blob();}).then(function(b){var f=new FileReader();" +
        "  f.onload=function(){var s=String(f.result);var i=s.indexOf(',');B.saveFile(name,b.type||'application/octet-stream',s.slice(i+1));};" +
        "  f.readAsDataURL(b);}).catch(function(e){B.toast('Could not save '+name+': '+e);});}" +
        "var oc=HTMLAnchorElement.prototype.click;" +
        "HTMLAnchorElement.prototype.click=function(){if(this.hasAttribute('download')){save(this.href,this.getAttribute('download'));return;}return oc.call(this);};" +
        "document.addEventListener('click',function(e){var a=e.target&&e.target.closest?e.target.closest('a[download]'):null;" +
        " if(a){e.preventDefault();save(a.href,a.getAttribute('download'));}},true);" +
        "})();";

    static final Map<String, String> MIME = new HashMap<>();
    static {
        MIME.put("html", "text/html"); MIME.put("htm", "text/html");
        MIME.put("js", "application/javascript"); MIME.put("css", "text/css");
        MIME.put("json", "application/json"); MIME.put("png", "image/png");
        MIME.put("jpg", "image/jpeg"); MIME.put("jpeg", "image/jpeg");
        MIME.put("svg", "image/svg+xml"); MIME.put("webp", "image/webp");
        MIME.put("ico", "image/x-icon"); MIME.put("woff2", "font/woff2");
        MIME.put("txt", "text/plain");
    }

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        root = new FrameLayout(this);
        root.setBackgroundColor(NAVY);
        setContentView(root);
        applyInsets(root);

        updates = createUpdateEngine();
        if (updates != null) updates.startup();

        main = newWebView();
        root.addView(main, new FrameLayout.LayoutParams(-1, -1));
        if (state != null) main.restoreState(state);
        if (main.getUrl() == null) main.loadUrl(HOME);
        armBootWatchdog();

        // Background check: downloads and verifies only; a new version is activated on the next
        // launch or when the user taps "Restart & update", never in the middle of their work.
        if (updates != null && System.currentTimeMillis() - updates.lastCheck() > AUTO_CHECK_MS) checkUpdatesAsync();
    }

    UpdateEngine createUpdateEngine() {
        try {
            String build = "", ver = "";
            try {
                java.util.Map<String, Object> rel = MiniJson.obj(MiniJson.parse(new String(UpdateEngine.readAll(getAssets().open("www/release.json")), "UTF-8")));
                build = MiniJson.str(rel, "buildNumber", "");
                ver = MiniJson.str(rel, "appVersion", "");
            } catch (Exception ignored) {}
            java.security.PublicKey key = null;
            try { key = UpdateEngine.loadPublicKey(new String(UpdateEngine.readAll(getAssets().open("update-public-key.pem")), "UTF-8")); } catch (Exception ignored) {}
            PackageInfo pi = getPackageManager().getPackageInfo(getPackageName(), 0);
            @SuppressWarnings("deprecation") long code = pi.versionCode;
            return new UpdateEngine(new File(getFilesDir(), "updates"), UPDATE_MANIFEST, "stable", key, build, ver, code, pi.versionName,
                null, new UpdateEngine.BuiltIn() {
                    @Override public InputStream open(String path) throws IOException { return getAssets().open("www/" + path); }
                });
        } catch (Exception e) {
            return null;   // updates unavailable; the built-in app still runs
        }
    }

    void checkUpdatesAsync() {
        if (updates == null) return;
        new Thread(new Runnable() { @Override public void run() { updates.check(); } }, "fdg-update").start();
    }

    // After an activation the page must report a healthy start (FDGAndroid.bootOk) in time.
    void armBootWatchdog() {
        if (updates == null || !updates.bootPending()) return;
        ui.postDelayed(new Runnable() {
            @Override public void run() {
                if (updates.bootTimeout()) { toast("The new version did not start correctly. Returned to the previous version."); reloadApp(); }
            }
        }, BOOT_WATCHDOG_MS);
    }

    void reloadApp() {
        for (View s : new ArrayList<>(sheets)) closeSheetOf((WebView) s.getTag());
        main.clearCache(false);
        main.loadUrl(HOME);
        armBootWatchdog();
    }

    // Android 15 draws apps edge-to-edge; keep the page clear of the status and navigation bars.
    void applyInsets(View v) {
        if (Build.VERSION.SDK_INT < 35) return;
        v.setOnApplyWindowInsetsListener(new View.OnApplyWindowInsetsListener() {
            @Override public WindowInsets onApplyWindowInsets(View view, WindowInsets in) {
                android.graphics.Insets i = in.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.ime() | WindowInsets.Type.displayCutout());
                view.setPadding(i.left, i.top, i.right, i.bottom);
                return WindowInsets.CONSUMED;
            }
        });
    }

    @Override
    protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        if (main != null) main.saveState(out);
    }

    WebView newWebView() {
        final WebView w = new WebView(this);
        WebSettings s = w.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setSupportMultipleWindows(true);
        s.setJavaScriptCanOpenWindowsAutomatically(true);
        s.setUseWideViewPort(true);
        s.setLoadWithOverviewMode(true);
        s.setBuiltInZoomControls(true);
        s.setDisplayZoomControls(false);
        s.setTextZoom(100);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setGeolocationEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        w.setBackgroundColor(Color.WHITE);
        w.addJavascriptInterface(new Bridge(w), "FDGAndroid");
        w.setWebViewClient(new Client());
        w.setWebChromeClient(new Chrome());
        return w;
    }

    void injectShim(WebView w) {
        w.evaluateJavascript(SHIM, null);
    }

    // ---------- serving bundled assets + link routing ----------

    class Client extends WebViewClient {
        @Override
        public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest req) {
            Uri u = req.getUrl();
            if (!HOST.equals(u.getHost())) return null;
            String path = u.getPath();
            if (path == null || path.equals("/") || path.isEmpty()) path = "/index.html";
            try {
                File upd = updates != null ? updates.resolve(path) : null;
                InputStream in = upd != null ? new java.io.FileInputStream(upd) : getAssets().open("www" + path);
                String ext = path.substring(path.lastIndexOf('.') + 1).toLowerCase(Locale.ROOT);
                String mime = MIME.containsKey(ext) ? MIME.get(ext) : "application/octet-stream";
                Map<String, String> h = new HashMap<>();
                h.put("Cache-Control", "no-cache");
                h.put("Access-Control-Allow-Origin", "*");
                if (path.endsWith("/index.html")) {
                    // Rewrite only the page's own <head> (the first </head>): the popup templates
                    // further down sit inside inline <script> blocks, and putting a </script> tag
                    // into them would end the app's main script early and break it.
                    // In the head: defer the CDN script so a slow network can't hold up the
                    // first paint, then add the phone/tablet layer.
                    String html = new String(readAll(in), "UTF-8");
                    int end = html.indexOf("</head>");
                    if (end > 0) {
                        String head = html.substring(0, end)
                            .replace("<script src=\"https://", "<script defer src=\"https://");
                        html = head
                            + "<link rel=\"stylesheet\" href=\"./_fdg_mobile.css\">"
                            + "<script src=\"./_fdg_mobile.js\" defer></script>"
                            + html.substring(end);
                    }
                    byte[] out = html.getBytes("UTF-8");
                    WebResourceResponse r = new WebResourceResponse(mime, "UTF-8",
                        new java.io.ByteArrayInputStream(out));
                    r.setResponseHeaders(h);
                    return r;
                }
                WebResourceResponse r = new WebResourceResponse(mime, "UTF-8", in);
                r.setResponseHeaders(h);
                return r;
            } catch (IOException e) {
                return new WebResourceResponse("text/plain", "UTF-8", 404, "Not Found", new HashMap<String, String>(), null);
            }
        }

        byte[] readAll(InputStream in) throws IOException {
            java.io.ByteArrayOutputStream bo = new java.io.ByteArrayOutputStream();
            byte[] buf = new byte[8192];
            int n;
            while ((n = in.read(buf)) > 0) bo.write(buf, 0, n);
            return bo.toByteArray();
        }

        @Override
        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest req) {
            Uri u = req.getUrl();
            String scheme = u.getScheme() == null ? "" : u.getScheme();
            if (HOST.equals(u.getHost())) return false;
            if (scheme.equals("about") || scheme.equals("blob") || scheme.equals("data") || scheme.equals("javascript")) return false;
            openExternal(u);
            // A popup that was only opened to visit an outside link: close it again.
            if (view != main && (view.getUrl() == null || "about:blank".equals(view.getUrl()))) closeSheetOf(view);
            return true;
        }

        @Override
        public void onPageFinished(WebView view, String url) {
            injectShim(view);
        }
    }

    void openExternal(Uri u) {
        try {
            startActivity(new Intent(Intent.ACTION_VIEW, u));
        } catch (ActivityNotFoundException e) {
            toast("No app can open " + u);
        }
    }

    // ---------- popups, file picker, location ----------

    class Chrome extends WebChromeClient {
        @Override
        public boolean onCreateWindow(WebView view, boolean dialog, boolean userGesture, Message resultMsg) {
            final WebView child = newWebView();
            openSheet(child);
            ((WebView.WebViewTransport) resultMsg.obj).setWebView(child);
            resultMsg.sendToTarget();
            // The opener fills the popup with document.write(); inject the shim once it has content.
            for (int ms : new int[]{300, 900, 2000, 4000}) {
                ui.postDelayed(new Runnable() { @Override public void run() { injectShim(child); } }, ms);
            }
            return true;
        }

        @Override
        public void onCloseWindow(WebView window) {
            closeSheetOf(window);
        }

        @Override
        public void onReceivedTitle(WebView view, String title) {
            View sheet = sheetOf(view);
            if (sheet != null) {
                TextView t = sheet.findViewWithTag("title");
                if (t != null) t.setText(title);
            }
        }

        @Override
        public void onProgressChanged(WebView view, int p) {
            if (p == 100) injectShim(view);
        }

        @Override
        public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> cb, FileChooserParams params) {
            if (fileCallback != null) fileCallback.onReceiveValue(null);
            fileCallback = cb;
            Intent i;
            try {
                i = params.createIntent();
            } catch (Exception e) {
                i = new Intent(Intent.ACTION_GET_CONTENT).setType("*/*");
            }
            i.addCategory(Intent.CATEGORY_OPENABLE);
            if (params.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE) i.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
            try {
                startActivityForResult(Intent.createChooser(i, "Choose file"), REQ_FILE);
            } catch (ActivityNotFoundException e) {
                fileCallback = null;
                toast("No file picker available");
                return false;
            }
            return true;
        }

        @Override
        public void onGeolocationPermissionsShowPrompt(String origin, GeolocationPermissions.Callback cb) {
            if (hasLocation()) { cb.invoke(origin, true, false); return; }
            geoOrigin = origin;
            geoCallback = cb;
            requestPermissions(new String[]{Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION}, REQ_LOCATION);
        }
    }

    boolean hasLocation() {
        return checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED
            || checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED;
    }

    @Override
    public void onRequestPermissionsResult(int code, String[] perms, int[] results) {
        if (code == REQ_LOCATION && geoCallback != null) {
            geoCallback.invoke(geoOrigin, hasLocation(), false);
            geoCallback = null;
        }
    }

    @Override
    protected void onActivityResult(int code, int result, Intent data) {
        if (code != REQ_FILE || fileCallback == null) { super.onActivityResult(code, result, data); return; }
        Uri[] out = null;
        if (result == RESULT_OK && data != null) {
            if (data.getClipData() != null) {
                int n = data.getClipData().getItemCount();
                out = new Uri[n];
                for (int k = 0; k < n; k++) out[k] = data.getClipData().getItemAt(k).getUri();
            } else if (data.getData() != null) {
                out = new Uri[]{data.getData()};
            }
        }
        fileCallback.onReceiveValue(out);
        fileCallback = null;
    }

    // ---------- popup sheet: toolbar (Close / title / PDF) over a WebView ----------

    void openSheet(final WebView child) {
        LinearLayout sheet = new LinearLayout(this);
        sheet.setOrientation(LinearLayout.VERTICAL);
        sheet.setBackgroundColor(Color.WHITE);
        sheet.setClickable(true);

        LinearLayout bar = new LinearLayout(this);
        bar.setOrientation(LinearLayout.HORIZONTAL);
        bar.setGravity(Gravity.CENTER_VERTICAL);
        bar.setBackgroundColor(NAVY);
        int pad = dp(6);
        bar.setPadding(pad, pad, pad, pad);

        TextView close = barButton("✕  Close");
        close.setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) { closeSheetOf(child); }
        });
        TextView title = new TextView(this);
        title.setTag("title");
        title.setTextColor(0xFFDDE6F2);
        title.setTextSize(13);
        title.setSingleLine(true);
        title.setEllipsize(android.text.TextUtils.TruncateAt.END);
        title.setPadding(dp(8), 0, dp(8), 0);
        TextView pdf = barButton("Save PDF");
        pdf.setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) { print(child); }
        });

        bar.addView(close, new LinearLayout.LayoutParams(-2, -2));
        bar.addView(title, new LinearLayout.LayoutParams(0, -2, 1f));
        bar.addView(pdf, new LinearLayout.LayoutParams(-2, -2));
        sheet.addView(bar, new LinearLayout.LayoutParams(-1, -2));
        sheet.addView(child, new LinearLayout.LayoutParams(-1, 0, 1f));
        sheet.setTag(child);
        sheets.add(sheet);
        root.addView(sheet, new FrameLayout.LayoutParams(-1, -1));
    }

    TextView barButton(String text) {
        TextView b = new TextView(this);
        b.setText(text);
        b.setTextColor(0xFF0B1F3A);
        b.setTypeface(Typeface.DEFAULT_BOLD);
        b.setTextSize(13);
        b.setBackgroundColor(0xFFF5A623);
        b.setPadding(dp(12), dp(8), dp(12), dp(8));
        return b;
    }

    View sheetOf(WebView w) {
        for (View s : sheets) if (s.getTag() == w) return s;
        return null;
    }

    void closeSheetOf(WebView w) {
        View s = sheetOf(w);
        if (s == null) return;
        sheets.remove(s);
        root.removeView(s);
        w.stopLoading();
        w.destroy();
    }

    int dp(int v) {
        return Math.round(v * getResources().getDisplayMetrics().density);
    }

    // ---------- print + save ----------

    void print(WebView w) { print(w, "A4"); }

    // media: "A4" (portrait documents, default) or "A3L" (A3 landscape — the electrical plan set)
    void print(WebView w, String media) {
        PrintManager pm = (PrintManager) getSystemService(Context.PRINT_SERVICE);
        String name = w.getTitle();
        if (name == null || name.trim().isEmpty() || name.startsWith("http") || name.equals("about:blank")) name = "FDG Solar";
        name = name.replaceAll("[\\\\/:*?\"<>|]", "-");
        PrintDocumentAdapter a = w.createPrintDocumentAdapter(name);
        PrintAttributes.Builder b = new PrintAttributes.Builder();
        if ("A3L".equals(media)) b.setMediaSize(PrintAttributes.MediaSize.ISO_A3.asLandscape()).setMinMargins(PrintAttributes.Margins.NO_MARGINS);
        else b.setMediaSize(PrintAttributes.MediaSize.ISO_A4);
        pm.print(name, a, b.build());
    }

    void toast(final String msg) {
        ui.post(new Runnable() { @Override public void run() { Toast.makeText(MainActivity.this, msg, Toast.LENGTH_LONG).show(); } });
    }

    String saveBytes(String name, String mime, byte[] data) throws IOException {
        name = name.replaceAll("[\\\\/:*?\"<>|]", "_");
        if (Build.VERSION.SDK_INT >= 29) {
            ContentValues v = new ContentValues();
            v.put(MediaStore.MediaColumns.DISPLAY_NAME, name);
            v.put(MediaStore.MediaColumns.MIME_TYPE, mime);
            v.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/FDG Solar");
            Uri uri = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v);
            if (uri == null) throw new IOException("MediaStore refused the file");
            OutputStream o = getContentResolver().openOutputStream(uri);
            if (o == null) throw new IOException("Cannot open output");
            try { o.write(data); } finally { o.close(); }
            return "Downloads/FDG Solar/" + name;
        }
        File dir = getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS);
        if (dir == null) dir = getFilesDir();
        File f = new File(dir, name);
        FileOutputStream o = new FileOutputStream(f);
        try { o.write(data); } finally { o.close(); }
        return f.getAbsolutePath();
    }

    /** Methods callable from page JavaScript as window.FDGAndroid.*  (one instance per WebView). */
    class Bridge {
        final WebView owner;
        Bridge(WebView owner) { this.owner = owner; }

        @JavascriptInterface
        public void print() {
            ui.post(new Runnable() { @Override public void run() { MainActivity.this.print(owner); } });
        }

        @JavascriptInterface
        public void printAs(final String media) {
            ui.post(new Runnable() { @Override public void run() { MainActivity.this.print(owner, media); } });
        }

        @JavascriptInterface
        public void saveFile(String name, String mime, String base64) {
            try {
                String where = saveBytes(name, mime, Base64.decode(base64, Base64.DEFAULT));
                toast("Saved to " + where);
            } catch (Exception e) {
                toast("Save failed: " + e.getMessage());
            }
        }

        @JavascriptInterface
        public void toast(String msg) {
            MainActivity.this.toast(msg);
        }

        @JavascriptInterface
        public boolean isApp() { return true; }

        // ---- over-the-air updates (resources/fdg-release.js drives these) ----

        @JavascriptInterface
        public String updateStatus() { return updates == null ? "{\"state\":\"error\",\"message\":\"Updates unavailable\"}" : updates.statusJson(); }

        @JavascriptInterface
        public void checkUpdates() { if (owner == main) checkUpdatesAsync(); }

        @JavascriptInterface
        public void applyUpdate() {
            if (owner != main || updates == null) return;
            ui.post(new Runnable() { @Override public void run() { if (updates.applyNow()) reloadApp(); } });
        }

        @JavascriptInterface
        public void rollbackUpdate() {
            if (owner != main || updates == null) return;
            ui.post(new Runnable() { @Override public void run() { if (updates.rollback()) reloadApp(); } });
        }

        @JavascriptInterface
        public void bootOk() {
            if (owner != main || updates == null) return;
            String v = updates.bootOk();
            if (v != null) MainActivity.this.toast("FDG Solar updated to v" + v);
        }
    }

    // ---------- back button ----------

    @Override
    public boolean onKeyDown(int keyCode, KeyEvent event) {
        if (keyCode == KeyEvent.KEYCODE_BACK) {
            if (!sheets.isEmpty()) {
                View top = sheets.get(sheets.size() - 1);
                WebView w = (WebView) top.getTag();
                if (w.canGoBack()) w.goBack(); else closeSheetOf(w);
                return true;
            }
            if (main.canGoBack()) { main.goBack(); return true; }
        }
        return super.onKeyDown(keyCode, event);
    }

    @Override
    protected void onDestroy() {
        for (View s : new ArrayList<>(sheets)) closeSheetOf((WebView) s.getTag());
        if (main != null) main.destroy();
        super.onDestroy();
    }
}
