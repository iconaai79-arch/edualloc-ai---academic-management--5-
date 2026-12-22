package com.eduai.academic;

import android.app.DownloadManager;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.content.Context;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.webkit.CookieManager;
import android.webkit.URLUtil;
import android.webkit.WebView;
import android.widget.Toast;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        // Register local plugins before super.onCreate to ensure initialization by the bridge
        this.registerPlugin(PrintPlugin.class);

        super.onCreate(savedInstanceState);
        
        // Respect Android system status bar and navigation bar so headers & bottom tabs never overlap system UI
        WindowCompat.setDecorFitsSystemWindows(getWindow(), true);
        WindowInsetsControllerCompat controller = WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
        if (controller != null) {
            controller.setAppearanceLightStatusBars(true);
            controller.setAppearanceLightNavigationBars(true);
        }
        
        createNotificationChannels();
        setupWebViewDownloadListener();
    }

    private void setupWebViewDownloadListener() {
        try {
            if (getBridge() == null) return;
            WebView webView = getBridge().getWebView();
            if (webView == null) return;
            webView.setDownloadListener((url, userAgent, contentDisposition, mimeType, contentLength) -> {
                if (url == null || (!url.startsWith("http://") && !url.startsWith("https://"))) {
                    return;
                }
                try {
                    DownloadManager.Request request = new DownloadManager.Request(Uri.parse(url));
                    String fileName = URLUtil.guessFileName(url, contentDisposition, mimeType);
                    String lowerName = fileName.toLowerCase();
                    String effectiveMime = mimeType;
                    if (lowerName.endsWith(".jpg") || lowerName.endsWith(".jpeg")) {
                        effectiveMime = "image/jpeg";
                    } else if (lowerName.endsWith(".png")) {
                        effectiveMime = "image/png";
                    } else if (lowerName.endsWith(".webp")) {
                        effectiveMime = "image/webp";
                    } else if (lowerName.endsWith(".zip")) {
                        effectiveMime = "application/zip";
                    }
                    request.setMimeType(effectiveMime);
                    String cookies = CookieManager.getInstance().getCookie(url);
                    if (cookies != null && !cookies.isEmpty()) {
                        request.addRequestHeader("Cookie", cookies);
                    }
                    if (userAgent != null && !userAgent.isEmpty()) {
                        request.addRequestHeader("User-Agent", userAgent);
                    }
                    request.setTitle(fileName);
                    request.setDescription("Downloading photo...");
                    request.allowScanningByMediaScanner();
                    request.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED);
                    request.setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, fileName);

                    DownloadManager dm = (DownloadManager) getSystemService(Context.DOWNLOAD_SERVICE);
                    if (dm != null) {
                        dm.enqueue(request);
                        Toast.makeText(getApplicationContext(), "Saving " + fileName + " to Downloads...", Toast.LENGTH_SHORT).show();
                    }
                } catch (Exception e) {
                    Toast.makeText(getApplicationContext(), "Download failed: " + e.getMessage(), Toast.LENGTH_SHORT).show();
                }
            });
        } catch (Exception ignored) {
        }
    }

    private void createNotificationChannels() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            // Channel 1: Automation Updates
            NotificationChannel automationChannel = new NotificationChannel(
                    "automation_updates",
                    getString(R.string.channel_academic_updates_name),
                    NotificationManager.IMPORTANCE_DEFAULT
            );
            automationChannel.setDescription(getString(R.string.channel_academic_updates_description));

            // Channel 2: System Alerts
            NotificationChannel systemChannel = new NotificationChannel(
                    "system_alerts",
                    getString(R.string.channel_system_alerts_name),
                    NotificationManager.IMPORTANCE_HIGH
            );
            systemChannel.setDescription(getString(R.string.channel_system_alerts_description));

            NotificationManager manager = getSystemService(NotificationManager.class);
            if (manager != null) {
                manager.createNotificationChannel(automationChannel);
                manager.createNotificationChannel(systemChannel);
            }
        }
    }
}
