package com.randaladams.blocksaway;

import android.app.Activity;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageInstaller;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;

import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Looks for a newer release on GitHub and installs it. This is the only code that goes online,
 * and it runs only when the player taps the button. Android checks that the new APK has the same signature.
 */
class Updater {
    interface Listener {
        void onUpdate(String state, String detail);
    }

    private static final String REPO = "randaladams/blocksaway";
    private static final Pattern TAG = Pattern.compile("v(\\d+\\.\\d+\\.(\\d+))");
    private static Listener listener;

    private final Activity app;
    private String tag;
    private boolean busy;

    Updater(Activity app, Listener l) {
        this.app = app;
        listener = l;
    }

    static void detach() {
        listener = null;
    }

    private static void tell(String state, String detail) {
        Listener l = listener;
        if (l != null) l.onUpdate(state, detail);
    }

    private PackageInfo self() {
        try {
            return app.getPackageManager().getPackageInfo(app.getPackageName(), 0);
        } catch (Exception e) {
            throw new IllegalStateException(e);
        }
    }

    String version() {
        return self().versionName;
    }

    @SuppressWarnings("deprecation")
    synchronized void check() {
        if (busy) return;
        busy = true;
        new Thread(() -> {
            try {
                HttpURLConnection c = open("https://api.github.com/repos/" + REPO + "/releases/latest");
                ByteArrayOutputStream out = new ByteArrayOutputStream();
                try (InputStream in = c.getInputStream()) {
                    copy(in, out, 0);
                } finally {
                    c.disconnect();
                }
                String found = new JSONObject(out.toString("UTF-8")).getString("tag_name");
                Matcher m = TAG.matcher(found);
                if (!m.matches()) throw new IOException("Unexpected version " + found);
                // The last number is the build number, which is also the app's version code.
                if (Integer.parseInt(m.group(2)) > self().versionCode) {
                    tag = found;
                    tell("available", m.group(1));
                } else {
                    tell("current", "");
                }
            } catch (Exception e) {
                tell("offline", "");
            } finally {
                busy = false;
            }
        }).start();
    }

    synchronized void install() {
        if (busy || tag == null) return;
        if (Build.VERSION.SDK_INT >= 26 && !app.getPackageManager().canRequestPackageInstalls()) {
            tell("permission", "");
            app.startActivity(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + app.getPackageName())));
            return;
        }
        busy = true;
        new Thread(() -> {
            PackageInstaller.Session session = null;
            try {
                HttpURLConnection c = open("https://github.com/" + REPO + "/releases/download/" + tag + "/BlocksAway.apk");
                PackageInstaller installer = app.getPackageManager().getPackageInstaller();
                PackageInstaller.SessionParams p = new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
                p.setAppPackageName(app.getPackageName());
                int id = installer.createSession(p);
                session = installer.openSession(id);
                long size = c.getContentLength(), got;
                try (InputStream in = c.getInputStream(); OutputStream out = session.openWrite("BlocksAway.apk", 0, -1)) {
                    got = copy(in, out, size);
                    session.fsync(out);
                } finally {
                    c.disconnect();
                }
                if (size > 0 && got != size) throw new IOException("Download was cut short");
                int flags = PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0);
                PendingIntent done = PendingIntent.getBroadcast(app, id, new Intent(app, Result.class), flags);
                tell("installing", "");
                session.commit(done.getIntentSender());
            } catch (Exception e) {
                if (session != null) session.abandon();
                tell("failed", "");
            } finally {
                if (session != null) session.close();
                busy = false;
            }
        }).start();
    }

    private static HttpURLConnection open(String url) throws IOException {
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
        c.setConnectTimeout(15000);
        c.setReadTimeout(20000);
        c.setRequestProperty("User-Agent", "BlocksAway");
        if (c.getResponseCode() != 200) {
            c.disconnect();
            throw new IOException("Server said " + c.getResponseCode());
        }
        return c;
    }

    private static long copy(InputStream in, OutputStream out, long size) throws IOException {
        byte[] b = new byte[16384];
        long total = 0;
        int last = -1;
        for (int n; (n = in.read(b)) > 0; ) {
            out.write(b, 0, n);
            total += n;
            int pct = size > 0 ? (int) (total * 100 / size) : -1;
            if (pct >= 0 && pct != last) {
                last = pct;
                tell("downloading", String.valueOf(pct));
            }
        }
        return total;
    }

    /** Hears back from Android's installer. Not exported, so other apps cannot call it. */
    public static class Result extends BroadcastReceiver {
        @SuppressWarnings("deprecation")
        @Override
        public void onReceive(Context context, Intent intent) {
            int status = intent.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE);
            if (status == PackageInstaller.STATUS_PENDING_USER_ACTION) {
                Intent confirm = intent.getParcelableExtra(Intent.EXTRA_INTENT);
                if (confirm != null) context.startActivity(confirm.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
            } else if (status == PackageInstaller.STATUS_FAILURE_ABORTED) {
                tell("cancelled", "");
            } else if (status != PackageInstaller.STATUS_SUCCESS) {
                tell("failed", "");
            }
        }
    }
}
