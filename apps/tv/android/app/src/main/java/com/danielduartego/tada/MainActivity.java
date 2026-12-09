package com.danielduartego.tada;

import android.os.Bundle;
import android.view.WindowManager;
import android.webkit.WebSettings;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        // Lay the UI out at the viewport width in index.html (1920) and scale it to the TV.
        WebSettings settings = getBridge().getWebView().getSettings();
        settings.setUseWideViewPort(true);
        settings.setLoadWithOverviewMode(true);
        // YouTube IFrame playback (Phase 4) must start without a tap.
        settings.setMediaPlaybackRequiresUserGesture(false);
        getBridge().getWebView().setInitialScale(0);
        // A dashboard: keep the Fire TV screensaver from hiding it while the app is open.
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
    }
}
