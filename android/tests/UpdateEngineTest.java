package com.fdgsolar.visayas;

import com.sun.net.httpserver.HttpServer;

import java.io.File;
import java.io.FileInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.nio.file.Files;
import java.security.PublicKey;
import java.util.Map;

/**
 * Desktop-JVM tests of the real UpdateEngine against a local HTTP server and manifests signed
 * by tools/release/make-update.mjs (Node) — so they also prove Node-signs / Java-verifies.
 * Fixtures are built by run-update-tests.mjs. No Android device involved: device behaviour
 * (WebView serving, relaunch, the page's bootOk) is NOT covered here.
 */
public class UpdateEngineTest {
    static int pass = 0, fail = 0;
    static File base, root;
    static int port;
    static PublicKey trusted;

    public static void main(String[] a) throws Exception {
        base = new File(a[0]);
        port = Integer.parseInt(a[1]);
        trusted = UpdateEngine.loadPublicKey(new String(Files.readAllBytes(new File(a[2]).toPath()), "UTF-8"));
        HttpServer srv = HttpServer.create(new InetSocketAddress("127.0.0.1", port), 0);
        final File www = new File(base, "srv");
        srv.createContext("/", ex -> {
            File f = new File(www, ex.getRequestURI().getPath().substring(1));
            if (!f.isFile()) { ex.sendResponseHeaders(404, -1); ex.close(); return; }
            byte[] d = Files.readAllBytes(f.toPath());
            ex.sendResponseHeaders(200, d.length);
            try (OutputStream o = ex.getResponseBody()) { o.write(d); }
        });
        srv.start();
        try { run(); } finally { srv.stop(0); }
        System.out.println("\n" + pass + " passed, " + fail + " failed");
        System.exit(fail == 0 ? 0 : 1);
    }

    static UpdateEngine eng(String manifest) { return eng(manifest, trusted, 150, "20261214-001", "3.8.0"); }

    static UpdateEngine eng(String manifest, PublicKey key, long shell, String builtBuild, String builtVer) {
        UpdateEngine e = new UpdateEngine(root, "http://127.0.0.1:" + port + "/" + manifest + "/manifest.json", "stable", key,
            builtBuild, builtVer, shell, "1.150", null, new UpdateEngine.BuiltIn() {
                @Override public InputStream open(String p) throws IOException { return new FileInputStream(new File(new File(base, "builtin"), p)); }
            });
        e.allowLocalHttp = true;
        return e;
    }

    @SuppressWarnings("unchecked")
    static Map<String, Object> st(UpdateEngine e) { return MiniJson.obj(MiniJson.parse(e.statusJson())); }
    static String state(UpdateEngine e) { return String.valueOf(st(e).get("state")); }
    static String served(UpdateEngine e, String p) throws IOException {
        File f = e.resolve(p);
        return f == null ? "builtin:" + new String(Files.readAllBytes(new File(new File(base, "builtin"), p).toPath()), "UTF-8").trim()
                         : new String(Files.readAllBytes(f.toPath()), "UTF-8").trim();
    }

    static void check(String name, boolean ok, Object info) {
        if (ok) pass++; else fail++;
        System.out.println((ok ? "[PASS] " : "[FAIL] ") + name + (info == null ? "" : "  — " + info));
    }

    static void fresh() { root = new File(base, "state-" + System.nanoTime()); }

    static void run() throws Exception {
        // ---- happy path: stage → relaunch activates → healthy boot ----
        fresh();
        UpdateEngine e = eng("m2");
        e.startup();
        check("fresh install serves the built-in app", served(e, "index.html").equals("builtin:v1"), served(e, "index.html"));
        e.check();
        Map<String, Object> s = st(e);
        check("newer signed build is downloaded, verified and staged", "staged".equals(s.get("state")) && "20261215-001".equals(s.get("pending")), s.get("state") + " " + s.get("message"));
        check("unchanged files are reused from the device, only changed ones downloaded", String.valueOf(s.get("message")).startsWith("3 of 4 files downloaded"), s.get("message"));
        check("staging does not switch the running version (no interruption)", served(e, "index.html").equals("builtin:v1"), served(e, "index.html"));
        e = eng("m2"); e.startup();                                   // app relaunch
        check("next launch activates the staged build", served(e, "index.html").equals("v2") && e.bootPending(), served(e, "index.html"));
        check("new file of the update is served", served(e, "resources/new.js").equals("new"), null);
        check("Android-only files fall back to the APK (not in bundle)", e.resolve("_fdg_mobile.js") == null, null);
        String v = e.bootOk();
        check("healthy boot confirms the activation", "3.8.1".equals(v) && !e.bootPending(), v);
        check("status reports the active commit from the signed manifest", "testcommit2".equals(st(e).get("activeCommit")), st(e).get("activeCommit"));
        e.check();
        check("same build again → up to date", "up-to-date".equals(state(e)), state(e));
        UpdateEngine old = eng("m0old"); old.check();
        check("older build is never offered (no downgrade)", "up-to-date".equals(state(old)), state(old));

        // ---- integrity failures leave the running version untouched ----
        UpdateEngine t = eng("m3tamper"); t.check();
        check("tampered file on the server → rejected", "error".equals(state(t)) && String.valueOf(st(t).get("message")).contains("integrity"), st(t).get("message"));
        check("…and nothing staged, running version unchanged", st(t).get("pending") == null && served(t, "index.html").equals("v2"), served(t, "index.html"));
        t = eng("m3badsig"); t.check();
        check("manifest edited after signing → signature rejected", "error".equals(state(t)) && String.valueOf(st(t).get("message")).contains("signature"), st(t).get("message"));
        t = eng("m3wrongkey"); t.check();
        check("manifest signed by another key → rejected", "error".equals(state(t)) && String.valueOf(st(t).get("message")).contains("signature"), st(t).get("message"));
        t = eng("m5trav"); t.check();
        check("path traversal in manifest (../) → rejected", "error".equals(state(t)) && String.valueOf(st(t).get("message")).contains("invalid file"), st(t).get("message"));
        t = eng("m6http"); t.allowLocalHttp = false; t.check();
        check("non-HTTPS update source refused", !"staged".equals(state(t)), state(t) + " " + st(t).get("message"));
        t = eng("m4apk"); t.check();
        check("build needing newer native code → 'needs-apk', not installed", "needs-apk".equals(state(t)), st(t).get("message"));
        t = eng("nowhere"); t.check();
        check("offline / server missing → 'offline', app keeps running", "offline".equals(state(t)) && served(t, "index.html").equals("v2"), state(t));
        t = new UpdateEngine(root, "http://127.0.0.1:" + port + "/m3/manifest.json", "stable", null, "20261214-001", "3.8.0", 150, "x", null, null);
        t.allowLocalHttp = true; t.check();
        check("APK without an update key → updates disabled, clearly reported", "error".equals(state(t)) && String.valueOf(st(t).get("message")).contains("not configured"), st(t).get("message"));

        // ---- automatic rollback when a new build never reports a healthy boot ----
        e = eng("m3"); e.check();
        check("v3 staged", "staged".equals(state(e)), st(e).get("message"));
        e = eng("m3"); e.startup();          // launch 1: activate v3, no bootOk (crash)
        check("launch 1 runs v3", served(e, "index.html").equals("v3"), null);
        e = eng("m3"); e.startup();          // launch 2: second attempt
        check("launch 2 retries v3", served(e, "index.html").equals("v3") && e.bootPending(), null);
        e = eng("m3"); e.startup();          // launch 3: give up → previous
        check("launch 3 rolls back to v2 automatically", served(e, "index.html").equals("v2") && !e.bootPending(), served(e, "index.html"));
        check("…and explains why", String.valueOf(st(e).get("message")).contains("returned to 20261215-001"), st(e).get("message"));
        e.check();
        check("failed build is not offered again", "up-to-date".equals(state(e)), st(e).get("message"));

        // ---- in-session watchdog + user rollback ----
        fresh();
        e = eng("m2"); e.startup(); e.check(); e.applyNow();
        check("'Restart & update' activates immediately", served(e, "index.html").equals("v2") && e.bootPending(), null);
        check("watchdog without bootOk → rolls back to the built-in app", e.bootTimeout() && served(e, "index.html").equals("builtin:v1"), served(e, "index.html"));
        fresh();
        e = eng("m2"); e.startup(); e.check(); e = eng("m2"); e.startup(); e.bootOk();
        check("user 'Roll back' returns to the previous version", e.rollback() && served(e, "index.html").equals("builtin:v1"), served(e, "index.html"));

        // ---- a newer APK supersedes downloaded bundles ----
        fresh();
        e = eng("m2"); e.startup(); e.check(); e = eng("m2"); e.startup(); e.bootOk();
        UpdateEngine apk = eng("m2", trusted, 151, "20261220-001", "3.9.0");   // user installed a newer APK
        apk.startup();
        check("newer APK's built-in app wins over an older downloaded bundle", served(apk, "index.html").equals("builtin:v1") && apk.activeBuild() == null, apk.activeBuild());

        // ---- corrupt local state never bricks the app ----
        Files.write(new File(root, "state.json").toPath(), "{not json".getBytes("UTF-8"));
        e = eng("m2"); e.startup();
        check("corrupt state file → app starts on the built-in version", served(e, "index.html").equals("builtin:v1"), null);
    }
}
