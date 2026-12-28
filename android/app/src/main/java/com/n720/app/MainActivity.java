package com.n720.app;

import android.app.Activity;
import android.content.ContentValues;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.provider.MediaStore;
import android.view.ViewGroup;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;

/**
 * Sakura — offline NEET UG 2027 Command Center (package id stays com.n720.app).
 * The whole web app lives in assets/www and is loaded from file:///android_asset/www/index.html.
 * Progress is persisted in WebView localStorage and additionally mirrored to n720-state.json
 * in the app's private files directory through the AndroidN720 bridge, so a WebView storage
 * reset never loses data.
 */
public class MainActivity extends Activity {
    private static final int REQ_FILE = 7201;
    private static final String START_URL = "file:///android_asset/www/index.html";
    private static final String STATE_FILE = "n720-state.json";

    private WebView web;
    private ValueCallback<Uri[]> filePathCallback;

    @SuppressWarnings("deprecation")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        web = new WebView(this);
        web.setLayoutParams(new ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setAllowFileAccess(true);
        s.setAllowContentAccess(true);
        // The page and every script/image it loads are bundled APK assets under the same asset root.
        s.setAllowFileAccessFromFileURLs(true);
        s.setAllowUniversalAccessFromFileURLs(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setBuiltInZoomControls(false);
        s.setDisplayZoomControls(false);
        web.setBackgroundColor(0xFFF1EBDE);

        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri u = request.getUrl();
                if (u == null) return false;
                String scheme = u.getScheme();
                if ("file".equals(scheme)) return false;
                if ("http".equals(scheme) || "https".equals(scheme) || "mailto".equals(scheme)) {
                    try {
                        startActivity(new Intent(Intent.ACTION_VIEW, u));
                    } catch (Exception ignored) {
                        // No browser installed: keep the app where it is.
                    }
                }
                return true;
            }
        });

        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (filePathCallback != null) filePathCallback.onReceiveValue(null);
                filePathCallback = callback;
                try {
                    startActivityForResult(params.createIntent(), REQ_FILE);
                    return true;
                } catch (Exception e) {
                    filePathCallback = null;
                    return false;
                }
            }
        });

        web.addJavascriptInterface(new Bridge(), "AndroidN720");
        if (savedInstanceState == null || web.restoreState(savedInstanceState) == null) {
            web.loadUrl(START_URL);
        }
        setContentView(web);
    }

    @Override
    protected void onSaveInstanceState(Bundle outState) {
        super.onSaveInstanceState(outState);
        if (web != null) web.saveState(outState);
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        if (requestCode == REQ_FILE) {
            if (filePathCallback != null) {
                filePathCallback.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(resultCode, data));
                filePathCallback = null;
            }
            return;
        }
        super.onActivityResult(requestCode, resultCode, data);
    }

    @Override
    protected void onPause() {
        // Every action already saves; this flush covers anything still queued when the app is backgrounded.
        try {
            if (web != null) web.evaluateJavascript("window.NEET && NEET.save && NEET.save()", null);
        } catch (Exception ignored) {
        }
        super.onPause();
    }

    @SuppressWarnings("deprecation")
    @Override
    public void onBackPressed() {
        if (web != null && web.canGoBack()) web.goBack();
        else super.onBackPressed();
    }

    public class Bridge {
        @JavascriptInterface
        public String loadState() {
            try {
                File f = new File(getFilesDir(), STATE_FILE);
                if (!f.exists()) return "";
                return new String(Files.readAllBytes(f.toPath()), StandardCharsets.UTF_8);
            } catch (Exception e) {
                return "";
            }
        }

        @JavascriptInterface
        public boolean saveState(String json) {
            if (json == null) return false;
            synchronized (MainActivity.this) {
                File dir = getFilesDir();
                File f = new File(dir, STATE_FILE);
                File tmp = new File(dir, STATE_FILE + ".tmp");
                byte[] bytes = json.getBytes(StandardCharsets.UTF_8);
                try {
                    // Write to a temp file and rename so a kill mid-write leaves the previous good copy intact.
                    try (FileOutputStream o = new FileOutputStream(tmp)) {
                        o.write(bytes);
                        o.getFD().sync();
                    }
                    if (tmp.renameTo(f)) return true;
                    try (FileOutputStream o = new FileOutputStream(f)) {
                        o.write(bytes);
                    }
                    //noinspection ResultOfMethodCallIgnored
                    tmp.delete();
                    return true;
                } catch (Exception e) {
                    return false;
                }
            }
        }

        @JavascriptInterface
        public boolean saveTextFile(String name, String text, String mime) {
            String safe = (name == null || name.trim().isEmpty() ? "n720-export.txt" : name).replaceAll("[^A-Za-z0-9._-]", "_");
            byte[] bytes = (text == null ? "" : text).getBytes(StandardCharsets.UTF_8);
            try {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                    ContentValues v = new ContentValues();
                    v.put(MediaStore.Downloads.DISPLAY_NAME, safe);
                    v.put(MediaStore.Downloads.MIME_TYPE, mime == null || mime.isEmpty() ? "application/octet-stream" : mime);
                    v.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/n720");
                    v.put(MediaStore.Downloads.IS_PENDING, 1);
                    Uri uri = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v);
                    if (uri == null) throw new IllegalStateException("Downloads store unavailable");
                    try (OutputStream o = getContentResolver().openOutputStream(uri)) {
                        if (o == null) throw new IllegalStateException("Cannot open output");
                        o.write(bytes);
                    }
                    v.clear();
                    v.put(MediaStore.Downloads.IS_PENDING, 0);
                    getContentResolver().update(uri, v, null, null);
                    return true; // the web app shows the confirmation toast
                }
                File dir = new File(getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS), "n720");
                if (!dir.exists() && !dir.mkdirs()) throw new IllegalStateException("Cannot create folder");
                File f = new File(dir, safe);
                try (FileOutputStream o = new FileOutputStream(f)) {
                    o.write(bytes);
                }
                return true; // the web app shows the confirmation toast
            } catch (Exception e) {
                toast("Could not save " + safe + ": " + e.getMessage());
                return false;
            }
        }

        private void toast(final String msg) {
            runOnUiThread(() -> Toast.makeText(MainActivity.this, msg, Toast.LENGTH_LONG).show());
        }
    }
}
