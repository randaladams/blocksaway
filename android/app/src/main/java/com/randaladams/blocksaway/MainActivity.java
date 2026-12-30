package com.randaladams.blocksaway;

import android.app.Activity;
import android.content.Context;
import android.content.SharedPreferences;
import android.content.pm.ActivityInfo;
import android.graphics.Color;
import android.os.Build;
import android.os.Bundle;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.view.DisplayCutout;
import android.view.View;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.window.OnBackInvokedDispatcher;

import org.json.JSONObject;

/** Shows the game, which is bundled in the app, full screen. */
public class MainActivity extends Activity {
    private WebView web;
    private Updater updater;
    private String insets = "0,0,0,0";

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        // Phones stay upright; tablets and TVs may use landscape.
        if (getResources().getConfiguration().smallestScreenWidthDp < 600) {
            setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_PORTRAIT);
        }
        if (Build.VERSION.SDK_INT >= 28) {
            WindowManager.LayoutParams p = getWindow().getAttributes();
            p.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            getWindow().setAttributes(p);
        }

        web = new WebView(this);
        web.setBackgroundColor(Color.rgb(11, 117, 128));
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.setVerticalScrollBarEnabled(false);
        web.setHapticFeedbackEnabled(false);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        // The game page can never go online. Only Updater can, when the player asks.
        s.setBlockNetworkLoads(true);
        s.setTextZoom(100);
        s.setMediaPlaybackRequiresUserGesture(false);
        updater = new Updater(this, (state, detail) -> runOnUiThread(() -> web.evaluateJavascript(
                "window.onUpdate&&onUpdate(" + JSONObject.quote(state) + "," + JSONObject.quote(detail) + ")", null)));
        web.addJavascriptInterface(new Bridge(), "Android");
        web.setWebViewClient(new WebViewClient() {
            @Override
            public void onPageFinished(WebView v, String url) {
                sendInsets();
            }
        });
        web.setOnApplyWindowInsetsListener((v, in) -> {
            if (Build.VERSION.SDK_INT >= 28) {
                DisplayCutout c = in.getDisplayCutout();
                float d = getResources().getDisplayMetrics().density;
                insets = c == null ? "0,0,0,0" : Math.round(c.getSafeInsetTop() / d) + "," + Math.round(c.getSafeInsetRight() / d)
                        + "," + Math.round(c.getSafeInsetBottom() / d) + "," + Math.round(c.getSafeInsetLeft() / d);
                sendInsets();
            }
            return in;
        });
        setContentView(web);
        web.loadUrl("file:///android_asset/index.html");
        web.requestFocus();

        if (Build.VERSION.SDK_INT >= 33) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::goBack);
        }
    }

    private void sendInsets() {
        web.evaluateJavascript("window.setInsets&&setInsets(" + insets + ")", null);
    }

    private void goBack() {
        web.evaluateJavascript("window.onAndroidBack&&onAndroidBack()", null);
    }

    @SuppressWarnings("deprecation")
    @Override
    public void onBackPressed() {
        goBack();
    }

    @SuppressWarnings("deprecation")
    @Override
    public void onWindowFocusChanged(boolean focused) {
        super.onWindowFocusChanged(focused);
        if (focused) {
            getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                    | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                    | View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                    | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
        }
    }

    @Override
    protected void onPause() {
        super.onPause();
        web.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        web.onResume();
    }

    @Override
    protected void onDestroy() {
        Updater.detach();
        web.destroy();
        super.onDestroy();
    }

    /** What the game can ask the phone to do. */
    private class Bridge {
        private final SharedPreferences store = getSharedPreferences("save", Context.MODE_PRIVATE);

        @JavascriptInterface
        public String load() {
            return store.getString("data", "");
        }

        @JavascriptInterface
        public void save(String data) {
            store.edit().putString("data", data).apply();
        }

        @SuppressWarnings("deprecation")
        @JavascriptInterface
        public void buzz(int ms) {
            Vibrator v = (Vibrator) getSystemService(Context.VIBRATOR_SERVICE);
            if (v == null || !v.hasVibrator()) return;
            if (Build.VERSION.SDK_INT >= 26) v.vibrate(VibrationEffect.createOneShot(ms, VibrationEffect.DEFAULT_AMPLITUDE));
            else v.vibrate(ms);
        }

        @JavascriptInterface
        public String version() {
            return updater.version();
        }

        @JavascriptInterface
        public void checkUpdate() {
            updater.check();
        }

        @JavascriptInterface
        public void installUpdate() {
            updater.install();
        }

        @JavascriptInterface
        public void exit() {
            runOnUiThread(() -> moveTaskToBack(true));
        }
    }
}
