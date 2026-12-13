package com.fdgsolar.visayas;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.Charset;
import java.security.KeyFactory;
import java.security.MessageDigest;
import java.security.PublicKey;
import java.security.Signature;
import java.security.spec.X509EncodedKeySpec;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.regex.Pattern;

/**
 * Over-the-air updates of the bundled web app (WS5). Pure Java — no android.* — so the whole
 * flow is unit-tested on a desktop JVM (android/tests/UpdateEngineTest.java).
 *
 *   manifest (signed, ECDSA P-256) → verify signature → compare build → download changed files
 *   → verify every SHA-256 → stage in bundles/&lt;build&gt; → activate on next launch or on "Apply"
 *   → the page reports a healthy boot → otherwise automatic rollback to the previous version.
 *
 * Only the web layer (HTML/JS/CSS/data files) is updated; native code changes still need a new
 * APK, which a manifest requests with minimumShellVersionCode. User data (localStorage) is never
 * touched: it lives in the WebView profile, keyed by origin, which an update does not change.
 * Without the network the app keeps running the last activated bundle (or the built-in one).
 */
final class UpdateEngine {

    interface Http { byte[] get(String url) throws IOException; }
    interface BuiltIn { InputStream open(String path) throws IOException; }

    static final Charset UTF8 = Charset.forName("UTF-8");
    static final int MAX_BOOT_ATTEMPTS = 2;
    static final long MAX_TOTAL_BYTES = 60L * 1024 * 1024;
    static final Pattern BUILD = Pattern.compile("^\\d{8}-\\d{3}$");
    static final Pattern SAFE_PATH = Pattern.compile("^[A-Za-z0-9_][A-Za-z0-9._-]*(/[A-Za-z0-9_][A-Za-z0-9._-]*)*$");

    final File root, bundles, stateFile;
    final String manifestUrl, channel;
    final PublicKey key;
    final String builtInBuild, builtInVersion;
    final long shellCode;
    final String shellName;
    final Http http;
    final BuiltIn builtIn;
    boolean allowLocalHttp = false;          // desktop tests only

    // persisted
    private Map<String, Object> st;
    // transient
    private volatile String state = "idle", message = "";
    private volatile int done = 0, total = 0;
    private volatile boolean busy = false;
    private Map<String, Object> available;

    UpdateEngine(File root, String manifestUrl, String channel, PublicKey key, String builtInBuild, String builtInVersion,
                 long shellCode, String shellName, Http http, BuiltIn builtIn) {
        this.root = root;
        this.bundles = new File(root, "bundles");
        this.stateFile = new File(root, "state.json");
        this.manifestUrl = manifestUrl;
        this.channel = channel;
        this.key = key;
        this.builtInBuild = builtInBuild == null ? "" : builtInBuild;
        this.builtInVersion = builtInVersion == null ? "" : builtInVersion;
        this.shellCode = shellCode;
        this.shellName = shellName;
        this.http = http != null ? http : new UrlHttp();
        this.builtIn = builtIn;
        bundles.mkdirs();
        load();
    }

    // ------------------------------------------------------------------ launch / activation

    /** Call once per app launch, before the WebView loads anything. */
    synchronized void startup() {
        String active = s("active"), pending = s("pending");
        // A newer APK already carries an equal or newer web app: drop downloaded bundles.
        if (active != null && compareBuild(active, builtInBuild) <= 0) { note("The installed Android app already includes " + active + "."); st.put("active", null); st.put("activeVersion", null); st.put("previous", null); st.put("bootPending", false); }
        if (pending != null && compareBuild(pending, builtInBuild) <= 0) st.put("pending", null);
        active = s("active");
        if (active != null && !new File(bundles, active).isDirectory()) { st.put("active", null); st.put("bootPending", false); }

        if (b("bootPending") && n("bootAttempts") >= MAX_BOOT_ATTEMPTS) {
            failBack("did not start correctly");
        } else if (s("pending") != null && new File(bundles, s("pending")).isDirectory()) {
            activatePending();
        }
        if (b("bootPending")) st.put("bootAttempts", n("bootAttempts") + 1);
        prune();
        save();
    }

    /** "Restart & update" from the UI. Returns true when the caller should reload the page. */
    synchronized boolean applyNow() {
        if (s("pending") == null || !new File(bundles, s("pending")).isDirectory()) return false;
        activatePending();
        st.put("bootAttempts", 1L);
        save();
        return true;
    }

    private void activatePending() {
        st.put("previous", s("active"));            // null = built-in
        st.put("previousVersion", s("activeVersion"));
        st.put("active", s("pending"));
        st.put("activeVersion", s("pendingVersion"));
        st.put("pending", null);
        st.put("pendingVersion", null);
        st.put("bootPending", true);
        st.put("bootAttempts", 0L);
        st.put("justActivated", true);
        state = "idle";
    }

    /** The page loaded and the app's engine initialised. Returns the version just activated, if any. */
    synchronized String bootOk() {
        String justVer = b("justActivated") ? s("activeVersion") : null;
        st.put("bootPending", false);
        st.put("bootAttempts", 0L);
        st.put("justActivated", false);
        save();
        return justVer;
    }

    /** No healthy-boot signal arrived in time after an activation. Returns true if it rolled back. */
    synchronized boolean bootTimeout() {
        if (!b("bootPending")) return false;
        failBack("did not finish loading");
        save();
        return true;
    }

    /** User-requested rollback. Returns true when the caller should reload the page. */
    synchronized boolean rollback() {
        String active = s("active");
        if (active == null) return false;
        markBad(active);
        st.put("active", s("previous"));
        st.put("activeVersion", s("previousVersion"));
        st.put("previous", null);
        st.put("previousVersion", null);
        st.put("pending", null);
        st.put("bootPending", false);
        st.put("bootAttempts", 0L);
        st.put("justActivated", false);
        note("Rolled back from " + active + ". That build will not be offered again on this device.");
        state = "idle";
        prune();
        save();
        return true;
    }

    private void failBack(String why) {
        String bad = s("active");
        markBad(bad);
        st.put("active", s("previous"));
        st.put("activeVersion", s("previousVersion"));
        st.put("previous", null);
        st.put("previousVersion", null);
        st.put("bootPending", false);
        st.put("bootAttempts", 0L);
        st.put("justActivated", false);
        state = "error";
        note("Version " + bad + " " + why + "; the app returned to " + (s("active") == null ? "the built-in version" : s("active")) + " automatically.");
    }

    private void markBad(String build) {
        if (build == null) return;
        List<Object> bad = st.get("bad") instanceof List ? MiniJson.arr(st.get("bad")) : new ArrayList<Object>();
        if (!bad.contains(build)) bad.add(build);
        st.put("bad", bad);
    }

    /** Resolve a request path to a file of the active bundle, or null to use the built-in assets. */
    File resolve(String path) {
        String active;
        synchronized (this) { active = s("active"); }
        if (active == null || path == null) return null;
        if (path.startsWith("/")) path = path.substring(1);
        if (!SAFE_PATH.matcher(path).matches()) return null;
        File f = new File(new File(bundles, active), path);
        return f.isFile() ? f : null;
    }

    // ------------------------------------------------------------------ check / download / stage

    /** Blocking; run it off the UI thread. */
    void check() {
        final String cur, curVer, pendingNow;
        final List<Object> bad;
        synchronized (this) {
            if (busy) return;
            busy = true;
            state = "checking"; message = ""; done = 0; total = 0;
            cur = currentBuild(); curVer = currentVersion(); pendingNow = s("pending");
            bad = st.get("bad") instanceof List ? new ArrayList<Object>(MiniJson.arr(st.get("bad"))) : new ArrayList<Object>();
        }
        try {
            if (key == null) { finish("error", "Updates are not configured in this build (no update key)."); return; }
            byte[] mb, sb;
            try {
                mb = get(manifestUrl);
                sb = get(manifestUrl + ".sig");
            } catch (IOException e) {
                finish("offline", "Could not reach the update server (" + e.getMessage() + "). The app keeps working offline.");
                return;
            }
            if (!verify(mb, hexDecode(new String(sb, UTF8).trim()))) { finish("error", "The update's signature is not valid. It was rejected and nothing was changed."); return; }
            Map<String, Object> m = MiniJson.obj(MiniJson.parse(new String(mb, UTF8)));
            String build = MiniJson.str(m, "buildNumber", "");
            String ver = MiniJson.str(m, "appVersion", "");
            if (!BUILD.matcher(build).matches()) { finish("error", "The update manifest has an invalid build number."); return; }
            if (!channel.equals(MiniJson.str(m, "updateChannel", ""))) { finish("error", "The update is for another channel."); return; }
            synchronized (this) {
                available = new LinkedHashMap<>();
                available.put("appVersion", ver);
                available.put("buildNumber", build);
                available.put("releaseDate", MiniJson.str(m, "releaseDate", ""));
                available.put("releaseNotes", m.get("releaseNotes"));
            }
            if (compareBuild(build, cur) <= 0) { finish("up-to-date", ""); return; }
            if (bad.contains(build)) { finish("up-to-date", "Build " + build + " was rolled back on this device; waiting for a newer one."); return; }
            if (build.equals(pendingNow) && new File(bundles, build).isDirectory()) { finish("staged", ""); return; }
            if (MiniJson.num(m, "minimumShellVersionCode", 0) > shellCode) { finish("needs-apk", "Version " + ver + " needs a newer Android app. Install the latest FDG-Solar.apk once; later updates arrive automatically."); return; }
            String minVer = MiniJson.str(m, "minimumSupportedVersion", "0");
            if (compareSemver(curVer, minVer) < 0) { finish("needs-apk", "Version " + ver + " cannot update directly from " + curVer + ". Install the latest FDG-Solar.apk."); return; }

            String base = MiniJson.str(m, "baseUrl", "");
            if (!isAllowedUrl(base) || !base.endsWith("/")) { finish("error", "The update manifest has an invalid download location."); return; }
            Map<String, Object> hashes = MiniJson.obj(m.get("assetHashes"));
            List<Object> assets = MiniJson.arr(m.get("assetManifest"));
            long sum = 0;
            List<String[]> plan = new ArrayList<>();
            for (Object o : assets) {
                Map<String, Object> a = MiniJson.obj(o);
                String p = MiniJson.str(a, "path", "");
                long size = MiniJson.num(a, "size", -1);
                Object h = hashes.get(p);
                if (!SAFE_PATH.matcher(p).matches() || !(h instanceof String) || ((String) h).length() != 64 || size < 0) { finish("error", "The update manifest lists an invalid file: " + p); return; }
                sum += size;
                plan.add(new String[]{p, ((String) h).toLowerCase(), String.valueOf(size)});
            }
            if (sum > MAX_TOTAL_BYTES) { finish("error", "The update is larger than allowed."); return; }
            boolean hasIndex = false;
            for (String[] p : plan) if (p[0].equals("index.html")) hasIndex = true;
            if (!hasIndex) { finish("error", "The update does not contain index.html."); return; }

            File tmp = new File(bundles, build + ".partial");
            deleteTree(tmp);
            if (!tmp.mkdirs()) throw new IOException("cannot create " + tmp);
            synchronized (this) { state = "downloading"; total = plan.size(); done = 0; }
            int downloaded = 0;
            for (String[] p : plan) {
                File dst = new File(tmp, p[0]);
                dst.getParentFile().mkdirs();
                byte[] data = reuse(p[0], p[1]);
                if (data == null) {
                    try { data = get(base + p[0]); } catch (IOException e) { deleteTree(tmp); finish("offline", "Download interrupted (" + p[0] + "). It will retry next time; nothing was changed."); return; }
                    downloaded++;
                }
                if (data.length != Long.parseLong(p[2]) || !sha256(data).equals(p[1])) { deleteTree(tmp); finish("error", "File " + p[0] + " failed its integrity check. The update was rejected and nothing was changed."); return; }
                writeFile(dst, data);
                done++;
            }
            synchronized (this) { state = "verifying"; }
            for (String[] p : plan) {   // re-read from disk: catches a bad write
                if (!sha256(readFile(new File(tmp, p[0]))).equals(p[1])) { deleteTree(tmp); finish("error", "Staged file " + p[0] + " is corrupt. Nothing was changed."); return; }
            }
            writeFile(new File(tmp, ".manifest.json"), mb);
            writeFile(new File(tmp, ".manifest.json.sig"), sb);
            File fin = new File(bundles, build);
            deleteTree(fin);
            if (!tmp.renameTo(fin)) { deleteTree(tmp); finish("error", "Could not stage the update."); return; }
            synchronized (this) {
                st.put("pending", build);
                st.put("pendingVersion", ver);
                save();
            }
            finish("staged", downloaded + " of " + plan.size() + " files downloaded; the rest were already on this device.");
        } catch (Exception e) {
            finish("error", "Update check failed: " + e.getMessage());
        }
    }

    private byte[] reuse(String path, String hash) {
        try {
            File f = resolve(path);
            if (f != null) { byte[] d = readFile(f); if (sha256(d).equals(hash)) return d; }
        } catch (Exception ignored) {}
        if (builtIn != null) {
            try (InputStream in = builtIn.open(path)) { byte[] d = readAll(in); if (sha256(d).equals(hash)) return d; } catch (Exception ignored) {}
        }
        return null;
    }

    private void finish(String s, String msg) {
        synchronized (this) {
            state = s; message = msg == null ? "" : msg; busy = false;
            st.remove("note");
            st.put("lastCheck", System.currentTimeMillis());
            st.put("lastResult", s);
            st.put("lastMessage", message);
            save();
        }
    }

    // ------------------------------------------------------------------ status for the page

    synchronized String statusJson() {
        Map<String, Object> o = new LinkedHashMap<>();
        boolean pendingReady = s("pending") != null && new File(bundles, s("pending")).isDirectory();
        String shown = busy ? state : (pendingReady ? "staged" : state);
        if (!busy && "idle".equals(shown) && st.get("lastResult") != null) { shown = s("lastResult"); if ("staged".equals(shown) && !pendingReady) shown = "up-to-date"; }
        o.put("state", shown);
        o.put("message", busy || !message.isEmpty() ? message : (s("note") != null ? s("note") : (s("lastMessage") == null ? "" : s("lastMessage"))));
        Map<String, Object> pr = new LinkedHashMap<>();
        pr.put("done", (long) done); pr.put("total", (long) total);
        o.put("progress", pr);
        o.put("activeBuild", s("active") == null ? builtInBuild : s("active"));
        o.put("activeVersion", s("active") == null ? builtInVersion : s("activeVersion"));
        o.put("activeCommit", activeCommit());
        o.put("builtInBuild", builtInBuild);
        o.put("previousBuild", s("previous") != null ? s("previous") : (s("active") != null ? builtInBuild : null));
        o.put("pending", pendingReady ? s("pending") : null);
        o.put("available", available);
        o.put("lastCheck", st.get("lastCheck"));
        o.put("shellVersion", shellName + " (" + shellCode + ")");
        o.put("channel", channel);
        o.put("configured", key != null);
        o.put("bootPending", b("bootPending"));
        return MiniJson.write(o);
    }

    private String activeCommit() {
        if (s("active") == null) return null;
        try { return MiniJson.str(MiniJson.obj(MiniJson.parse(new String(readFile(new File(new File(bundles, s("active")), ".manifest.json")), UTF8))), "commitSha", null); }
        catch (Exception e) { return null; }
    }

    synchronized boolean bootPending() { return b("bootPending"); }
    synchronized long lastCheck() { return n("lastCheck"); }
    synchronized String activeBuild() { return s("active"); }

    String currentBuild() { String a = s("active"); return a == null ? builtInBuild : a; }
    String currentVersion() { String a = s("active"); return a == null ? builtInVersion : (s("activeVersion") == null ? builtInVersion : s("activeVersion")); }

    // ------------------------------------------------------------------ helpers

    static int compareBuild(String a, String b) {
        if (a == null) a = "";
        if (b == null) b = "";
        return a.compareTo(b);   // YYYYMMDD-NNN sorts lexically
    }

    static int compareSemver(String a, String b) {
        String[] x = (a == null ? "0" : a).split("[.-]"), y = (b == null ? "0" : b).split("[.-]");
        for (int k = 0; k < 3; k++) {
            int p = k < x.length ? toInt(x[k]) : 0, q = k < y.length ? toInt(y[k]) : 0;
            if (p != q) return p < q ? -1 : 1;
        }
        return 0;
    }

    private static int toInt(String s) { try { return Integer.parseInt(s.replaceAll("[^0-9]", "")); } catch (Exception e) { return 0; } }

    boolean verify(byte[] data, byte[] sig) {
        try {
            Signature v = Signature.getInstance("SHA256withECDSA");
            v.initVerify(key);
            v.update(data);
            return v.verify(sig);
        } catch (Exception e) {
            return false;
        }
    }

    static PublicKey loadPublicKey(String pem) throws Exception {
        String b64 = pem.replaceAll("-----[A-Z ]+-----", "").replaceAll("\\s", "");
        return KeyFactory.getInstance("EC").generatePublic(new X509EncodedKeySpec(base64(b64)));
    }

    private boolean isAllowedUrl(String u) {
        if (u.startsWith("https://")) return true;
        return allowLocalHttp && u.startsWith("http://127.0.0.1:");
    }

    private byte[] get(String url) throws IOException {
        if (!isAllowedUrl(url)) throw new IOException("refusing non-HTTPS URL");
        return http.get(url);
    }

    static String sha256(byte[] d) {
        try {
            byte[] h = MessageDigest.getInstance("SHA-256").digest(d);
            StringBuilder b = new StringBuilder();
            for (byte x : h) b.append(String.format("%02x", x & 0xff));
            return b.toString();
        } catch (Exception e) { throw new RuntimeException(e); }
    }

    static byte[] hexDecode(String h) {
        if (h.length() % 2 != 0 || !h.matches("[0-9a-fA-F]*")) return new byte[0];
        byte[] o = new byte[h.length() / 2];
        for (int k = 0; k < o.length; k++) o[k] = (byte) Integer.parseInt(h.substring(2 * k, 2 * k + 2), 16);
        return o;
    }

    static byte[] base64(String s) {
        String A = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
        ByteArrayOutputStream o = new ByteArrayOutputStream();
        int buf = 0, bits = 0;
        for (char c : s.toCharArray()) {
            if (c == '=') break;
            int v = A.indexOf(c);
            if (v < 0) continue;
            buf = (buf << 6) | v; bits += 6;
            if (bits >= 8) { bits -= 8; o.write((buf >> bits) & 0xff); }
        }
        return o.toByteArray();
    }

    static byte[] readAll(InputStream in) throws IOException {
        ByteArrayOutputStream bo = new ByteArrayOutputStream();
        byte[] buf = new byte[16384];
        int n;
        while ((n = in.read(buf)) > 0) bo.write(buf, 0, n);
        return bo.toByteArray();
    }

    static byte[] readFile(File f) throws IOException { try (InputStream in = new FileInputStream(f)) { return readAll(in); } }

    static void writeFile(File f, byte[] d) throws IOException {
        File t = new File(f.getPath() + ".w");
        try (OutputStream o = new FileOutputStream(t)) { o.write(d); }
        if (f.exists() && !f.delete()) throw new IOException("cannot replace " + f);
        if (!t.renameTo(f)) throw new IOException("cannot write " + f);
    }

    static void deleteTree(File f) {
        if (f == null || !f.exists()) return;
        File[] kids = f.listFiles();
        if (kids != null) for (File k : kids) deleteTree(k);
        f.delete();
    }

    /** Keep only the active, previous and pending bundles. */
    private void prune() {
        File[] kids = bundles.listFiles();
        if (kids == null) return;
        for (File k : kids) {
            String n = k.getName();
            if (n.equals(s("active")) || n.equals(s("previous")) || n.equals(s("pending"))) continue;
            if (n.endsWith(".partial") && busy) continue;
            deleteTree(k);
        }
    }

    private void note(String m) { st.put("note", m); message = m; }

    private String s(String k) { Object v = st.get(k); return v == null ? null : String.valueOf(v); }
    private boolean b(String k) { return Boolean.TRUE.equals(st.get(k)); }
    private long n(String k) { Object v = st.get(k); return v instanceof Number ? ((Number) v).longValue() : 0; }

    private void load() {
        try {
            st = stateFile.isFile() ? MiniJson.obj(MiniJson.parse(new String(readFile(stateFile), UTF8))) : new LinkedHashMap<String, Object>();
        } catch (Exception e) {
            st = new LinkedHashMap<>();   // corrupt state → behave like a fresh install (built-in assets)
        }
    }

    private void save() {
        try { root.mkdirs(); writeFile(stateFile, MiniJson.write(st).getBytes(UTF8)); } catch (IOException ignored) {}
    }

    /** Plain HTTPS GET with timeouts. */
    static final class UrlHttp implements Http {
        @Override public byte[] get(String url) throws IOException {
            HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
            c.setConnectTimeout(15000);
            c.setReadTimeout(30000);
            c.setUseCaches(false);
            c.setRequestProperty("Cache-Control", "no-cache");
            c.setRequestProperty("User-Agent", "FDG-Solar-Updater");
            try {
                int code = c.getResponseCode();
                if (code != 200) throw new IOException("HTTP " + code);
                try (InputStream in = c.getInputStream()) { return readAll(in); }
            } finally {
                c.disconnect();
            }
        }
    }
}
