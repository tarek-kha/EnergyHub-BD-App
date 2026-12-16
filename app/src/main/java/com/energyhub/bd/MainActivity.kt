package com.energyhub.bd

import android.annotation.SuppressLint
import android.os.Build
import android.os.Bundle
import android.webkit.JavascriptInterface
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.OnBackPressedCallback
import androidx.appcompat.app.AppCompatActivity
import androidx.core.view.WindowCompat

private const val APP_URL = "file:///android_asset/index.html"

class MainActivity : AppCompatActivity() {

    private lateinit var webView: WebView

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        webView = WebView(this)
        setContentView(webView)

        val settings: WebSettings = webView.settings
        settings.javaScriptEnabled = true
        settings.domStorageEnabled = true
        settings.allowFileAccess = true
        settings.loadWithOverviewMode = true
        settings.useWideViewPort = true
        settings.builtInZoomControls = false
        settings.displayZoomControls = false

        webView.setOnLongClickListener { true }
        // Only the bundled page and its history fragments use this WebView.
        webView.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                return request.url.toString().substringBefore('#') != APP_URL
            }
        }
        webView.addJavascriptInterface(BarAppearance(), "EnergyHubAppearance")
        webView.loadUrl(APP_URL)

        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                if (webView.canGoBack()) {
                    webView.goBack()
                } else {
                    finish()
                }
            }
        })
    }

    private inner class BarAppearance {
        @JavascriptInterface
        fun setLightBars(light: Boolean) {
            runOnUiThread {
                if (isFinishing || isDestroyed) return@runOnUiThread
                // Android 7 cannot draw dark navigation icons on a light bar.
                val lightNav = light && Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
                window.statusBarColor = getColor(if (light) R.color.status_light else R.color.brand_dark)
                window.navigationBarColor = getColor(if (lightNav) R.color.surface_light else R.color.surface_bg)
                val bars = WindowCompat.getInsetsController(window, webView)
                bars.isAppearanceLightStatusBars = light
                bars.isAppearanceLightNavigationBars = lightNav
            }
        }
    }
}
