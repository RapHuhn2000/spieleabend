package de.raphuhn2000.spieleabend;

import android.app.Activity;
import android.app.AlertDialog;
import android.graphics.Color;
import android.os.Bundle;
import android.view.WindowManager;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

/** Zeigt die Spieleseite im Vollbild. Neue Spiele kommen mit der Website, ohne neue Installation. */
public class MainActivity extends Activity {
    private static final String START = "https://hub.raphuhn2000.de/spieleabend/";
    private static final String OFFLINE =
            "<body style='background:#140f2e;color:#fff;font:32px sans-serif;text-align:center;padding-top:25vh'>"
            + "<p>Keine Verbindung.</p><p><a autofocus style='color:#ffc43d' href='" + START + "'>Nochmal versuchen</a></p></body>";

    private WebView web;

    @Override
    protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        // Der Fernseher führt den Raum und darf nicht einschlafen
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);

        web = new WebView(this);
        web.setBackgroundColor(Color.parseColor("#140f2e"));
        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setUseWideViewPort(true);
        settings.setLoadWithOverviewMode(true);
        settings.setAllowFileAccess(false);
        // Daran erkennt die Seite, dass sie auf dem Fernseher läuft
        settings.setUserAgentString(settings.getUserAgentString() + " SpieleabendTV");

        web.setWebChromeClient(new WebChromeClient());
        web.setWebViewClient(new WebViewClient() {
            @Override
            public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
                if (request.isForMainFrame()) view.loadDataWithBaseURL(null, OFFLINE, "text/html", "utf-8", null);
            }
        });

        setContentView(web);
        web.requestFocus();
        web.loadUrl(START);
    }

    /** Zurück beendet nicht sofort: sonst wäre der Raum für alle weg. */
    @Override
    public void onBackPressed() {
        new AlertDialog.Builder(this)
                .setMessage("Spieleabend beenden? Der Raum wird dann geschlossen.")
                .setPositiveButton("Beenden", (dialog, which) -> finish())
                .setNegativeButton("Weiterspielen", null)
                .show();
    }

    @Override
    protected void onDestroy() {
        web.destroy();
        super.onDestroy();
    }
}
