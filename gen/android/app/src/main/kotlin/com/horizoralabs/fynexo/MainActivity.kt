package com.horizoralabs.fynexo

import android.app.AlertDialog
import android.app.DownloadManager
import android.content.ActivityNotFoundException
import android.content.BroadcastReceiver
import android.content.ClipDescription
import android.content.ClipboardManager
import android.content.ContentValues
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.ActivityInfo
import android.content.pm.ShortcutInfo
import android.content.pm.ShortcutManager
import android.content.res.Configuration
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.RectF
import android.graphics.drawable.Icon
import android.hardware.biometrics.BiometricManager
import android.hardware.biometrics.BiometricPrompt
import android.net.Uri
import android.net.http.SslError
import android.os.Build
import android.os.Bundle
import android.os.CancellationSignal
import android.os.Environment
import android.os.Looper
import android.os.Message
import android.os.SystemClock
import android.print.PrintAttributes
import android.print.PrintManager
import android.provider.MediaStore
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener
import android.system.Os
import android.text.InputType
import android.text.method.PasswordTransformationMethod
import android.util.Base64
import android.view.HapticFeedbackConstants
import android.view.View
import android.view.ViewGroup
import android.view.WindowManager
import android.view.textclassifier.TextClassifier
import android.webkit.ConsoleMessage
import android.webkit.CookieManager
import android.webkit.GeolocationPermissions
import android.webkit.HttpAuthHandler
import android.webkit.JavascriptInterface
import android.webkit.JsPromptResult
import android.webkit.JsResult
import android.webkit.PermissionRequest
import android.webkit.SslErrorHandler
import android.webkit.URLUtil
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebStorage
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.EditText
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.Toast
import androidx.activity.OnBackPressedCallback
import androidx.annotation.Keep
import androidx.appcompat.app.AppCompatDelegate
import androidx.core.content.ContextCompat
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.webkit.UserAgentMetadata
import androidx.webkit.WebSettingsCompat
import androidx.webkit.WebViewFeature
import org.json.JSONArray
import org.json.JSONObject
import java.io.ByteArrayInputStream
import java.io.File
import java.io.FileInputStream
import java.lang.ref.WeakReference
import java.net.HttpURLConnection
import java.net.URL
import java.util.Locale
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.LinkedBlockingQueue
import java.util.concurrent.ThreadPoolExecutor
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicBoolean
import java.util.concurrent.atomic.AtomicInteger
import java.util.concurrent.atomic.AtomicLong
import java.util.concurrent.atomic.AtomicReference

class MainActivity : WryActivity() {
  override val handleBackNavigation: Boolean = false
  @Volatile
  private var activeWebViewRef: WeakReference<WebView>? = null
  @Volatile
  private var activeWebViewId: String? = null
  val sessionBlockedAds = AtomicInteger(0)
  val pageBlockedAds = AtomicInteger(0)
  private val suggestExecutor = ThreadPoolExecutor(
    1, 1, 30L, TimeUnit.SECONDS, LinkedBlockingQueue()
  ).apply { allowCoreThreadTimeOut(true) }
  internal val ioExecutor = ThreadPoolExecutor(
    3, 3, 30L, TimeUnit.SECONDS, LinkedBlockingQueue()
  ).apply { allowCoreThreadTimeOut(true) }
  private val latestSuggestReqId = AtomicLong(0L)
  private var customFullscreenContainer: FrameLayout? = null
  private var customFullscreenView: View? = null
  private var customFullscreenCallback: WebChromeClient.CustomViewCallback? = null
  private var savedOrientationBeforeFullscreen: Int = ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED
  private var lastImeVisible: Boolean = false
  private var lastUaWasDesktop: Boolean = false
  private var hasAppliedSystemBarTheme: Boolean = false
  private var lastAppliedSchemeWebViewRef: WeakReference<WebView>? = null
  private var lastAppliedSchemeIsDark: Boolean? = null
  private var lastSentNavUrl: String = ""
  private var lastSentCanBack: Boolean? = null
  private var lastSentCanFwd: Boolean? = null
  private var systemDefaultUa: String = ""
  @Volatile
  private var fynexoClient: FynexoWebViewClient? = null
  private var fynexoChromeClient: FynexoWebChromeClient? = null
  private var lastHistoryNavMs: Long = 0L
  private var lastReloadMs: Long = 0L
  private var lastTabSwitchMs: Long = 0L
  private var backPressInFlight: Boolean = false
  private var pendingBackFallback: Runnable? = null
  private var pendingNavStateRunnable: Runnable? = null
  private val screenshotInFlight = AtomicBoolean(false)
  private val pendingDmDownloads = ConcurrentHashMap<Long, Pair<String, String>>()
  private val tabStateBundles = object : LinkedHashMap<Int, Pair<String, Bundle>>(16, 0.75f, true) {
    override fun removeEldestEntry(eldest: MutableMap.MutableEntry<Int, Pair<String, Bundle>>?): Boolean {
      return size > 6
    }
  }
  private var downloadCompleteReceiver: BroadcastReceiver? = null
  @Volatile
  private var pendingExternalUrl: String? = null
  @Volatile
  var lastThemeBgHex: String = "#0D0E12"
  @Volatile
  var lastThemePanelHex: String = "#16181E"
  @Volatile
  var lastThemeIsLight: Boolean = false

  @Suppress("DEPRECATION")
  fun applyWebViewColorScheme(wv: WebView, isDark: Boolean) {
    if (lastAppliedSchemeWebViewRef?.get() === wv && lastAppliedSchemeIsDark == isDark) {
      return
    }
    try {
      if (FEAT_ALGORITHMIC_DARKENING) {
        // Keep algorithmic auto-inversion off so Fynexo's own Smart Force Dark controls inversion,
        // while websites that natively support prefers-color-scheme: dark follow Activity night mode.
        WebSettingsCompat.setAlgorithmicDarkeningAllowed(wv.settings, false)
      }
      if (FEAT_FORCE_DARK) {
        WebSettingsCompat.setForceDark(
          wv.settings,
          if (isDark) WebSettingsCompat.FORCE_DARK_ON else WebSettingsCompat.FORCE_DARK_OFF,
        )
        if (isDark && FEAT_FORCE_DARK_STRATEGY) {
          WebSettingsCompat.setForceDarkStrategy(
            wv.settings,
            WebSettingsCompat.DARK_STRATEGY_WEB_THEME_DARKENING_ONLY,
          )
        }
      }
      lastAppliedSchemeWebViewRef = WeakReference(wv)
      lastAppliedSchemeIsDark = isDark
    } catch (_: Throwable) {}
  }

  private fun normalizeHexColor(raw: String?, fallback: String): String {
    val s = (raw ?: "").trim()
    if (s.length == 7 && s.startsWith("#") && s.substring(1).all { it in '0'..'9' || it in 'a'..'f' || it in 'A'..'F' }) {
      return s
    }
    if (s.length == 4 && s.startsWith("#") && s.substring(1).all { it in '0'..'9' || it in 'a'..'f' || it in 'A'..'F' }) {
      val r = s[1]
      val g = s[2]
      val b = s[3]
      return "#$r$r$g$g$b$b"
    }
    return fallback
  }

  private fun parseColorSafe(hex: String, fallback: Int): Int {
    return try {
      Color.parseColor(normalizeHexColor(hex, "#0D0E12"))
    } catch (_: Throwable) {
      fallback
    }
  }

  fun applySystemBarTheme(bgHex: String?, barHex: String?, isLight: Boolean) {
    val safeBg = normalizeHexColor(bgHex, "#0D0E12")
    val safeBar = normalizeHexColor(barHex, safeBg)
    if (hasAppliedSystemBarTheme && safeBg == lastThemeBgHex && safeBar == lastThemePanelHex && isLight == lastThemeIsLight) {
      return
    }
    try {
      val bgColor = Color.parseColor(safeBg)
      val barColor = Color.parseColor(safeBar)
      val prefsChanged = !hasAppliedSystemBarTheme || safeBg != lastThemeBgHex || isLight != lastThemeIsLight
      lastThemeBgHex = safeBg
      lastThemePanelHex = safeBar
      lastThemeIsLight = isLight
      hasAppliedSystemBarTheme = true
      if (prefsChanged) {
        try {
          getSharedPreferences("fynexo_ui_prefs", Context.MODE_PRIVATE)
            .edit()
            .putBoolean("last_theme_is_light", isLight)
            .putString("last_theme_bg", safeBg)
            .apply()
        } catch (_: Throwable) {}
      }
      @Suppress("DEPRECATION")
      window.statusBarColor = bgColor
      @Suppress("DEPRECATION")
      window.navigationBarColor = barColor
      window.decorView.setBackgroundColor(bgColor)
      findViewById<View>(android.R.id.content)?.setBackgroundColor(bgColor)
      WindowInsetsControllerCompat(window, window.decorView).apply {
        isAppearanceLightStatusBars = isLight
        isAppearanceLightNavigationBars = isLight
      }
      val currentNightMask = resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK
      val desiredNightMask = if (isLight) {
        Configuration.UI_MODE_NIGHT_NO
      } else {
        Configuration.UI_MODE_NIGHT_YES
      }
      val desiredNightMode = if (isLight) {
        AppCompatDelegate.MODE_NIGHT_NO
      } else {
        AppCompatDelegate.MODE_NIGHT_YES
      }
      if (currentNightMask != desiredNightMask) {
        delegate.localNightMode = desiredNightMode
      }
      resolveActiveWebView()?.let { wv ->
        wv.setBackgroundColor(bgColor)
        applyWebViewColorScheme(wv, !isLight)
      }
    } catch (_: Throwable) {}
  }

  override fun onConfigurationChanged(newConfig: Configuration) {
    super.onConfigurationChanged(newConfig)
    val sysDark = (newConfig.uiMode and Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES
    resolveActiveWebView()?.let { wv ->
      try {
        if (wv.settings.textZoom != 100) {
          wv.settings.textZoom = 100
        }
        applyWebViewColorScheme(wv, !lastThemeIsLight)
        wv.evaluateJavascript(
          "window.__fynexo_on_android_system_theme__ && window.__fynexo_on_android_system_theme__(${if (sysDark) "true" else "false"});",
          null
        )
      } catch (_: Throwable) {}
    }
  }

  fun syncActiveWebViewNavState(force: Boolean = true) {
    val wv = resolveActiveWebView() ?: return
    val canBack = try { wv.canGoBack() } catch (_: Throwable) { false }
    val canFwd = try { wv.canGoForward() } catch (_: Throwable) { false }
    val curUrl = try { wv.url ?: "" } catch (_: Throwable) { "" }
    if (!force && curUrl == lastSentNavUrl && canBack == lastSentCanBack && canFwd == lastSentCanFwd) {
      return
    }
    lastSentNavUrl = curUrl
    lastSentCanBack = canBack
    lastSentCanFwd = canFwd
    pendingNavStateRunnable?.let { wv.removeCallbacks(it) }
    val task = Runnable {
      pendingNavStateRunnable = null
      if (isFinishing || isDestroyed) return@Runnable
      try {
        wv.evaluateJavascript(
          "window.__fynexo_on_android_nav_state__ && window.__fynexo_on_android_nav_state__(${if (canBack) "true" else "false"}, ${if (canFwd) "true" else "false"});",
          null
        )
      } catch (_: Throwable) {}
    }
    pendingNavStateRunnable = task
    wv.post(task)
  }

  fun navigateHistoryNative(forward: Boolean) {
    val now = SystemClock.uptimeMillis()
    if (now - lastHistoryNavMs < 220L) return
    val wv = resolveActiveWebView() ?: return
    val canNav = try {
      if (forward) wv.canGoForward() else wv.canGoBack()
    } catch (_: Throwable) {
      false
    }
    if (!canNav) {
      syncActiveWebViewNavState()
      return
    }
    lastHistoryNavMs = now
    try {
      wv.stopLoading()
      if (forward) wv.goForward() else wv.goBack()
    } catch (_: Throwable) {}
    syncActiveWebViewNavState()
  }

  fun reloadNative() {
    val now = SystemClock.uptimeMillis()
    if (now - lastReloadMs < 220L) return
    val wv = resolveActiveWebView() ?: return
    lastReloadMs = now
    try {
      wv.stopLoading()
      wv.reload()
    } catch (_: Throwable) {}
  }

  fun stopLoadingNative() {
    val wv = resolveActiveWebView() ?: return
    try {
      wv.stopLoading()
    } catch (_: Throwable) {}
  }

  fun performHaptic(kind: String?) {
    val root = window?.decorView ?: return
    val code = when ((kind ?: "tick").trim().lowercase(Locale.ROOT)) {
      "long" -> HapticFeedbackConstants.LONG_PRESS
      "confirm" -> if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
        HapticFeedbackConstants.CONTEXT_CLICK
      } else {
        HapticFeedbackConstants.KEYBOARD_TAP
      }
      else -> HapticFeedbackConstants.CLOCK_TICK
    }
    try {
      root.performHapticFeedback(code)
    } catch (_: Throwable) {}
  }

  private fun isAllowedExternalHttpUrl(candidate: String?): Boolean {
    val raw = (candidate ?: "").trim()
    if (raw.isEmpty() || raw.length > 4096 || raw.any { it.isWhitespace() }) return false
    return try {
      val parsed = Uri.parse(raw)
      val scheme = (parsed.scheme ?: "").lowercase(Locale.ROOT)
      if (scheme != "http" && scheme != "https") return false
      val host = (parsed.host ?: "").trim().lowercase(Locale.ROOT)
      if (host.isEmpty()) return false
      if (host == "fynexo.localhost" || host.endsWith(".fynexo.localhost")) return false
      true
    } catch (_: Throwable) {
      false
    }
  }

  private fun extractHttpUrlFromIntent(intent: Intent?): String? {
    if (intent == null) return null
    val action = intent.action ?: return null
    if (action == Intent.ACTION_VIEW) {
      val raw = intent.dataString?.trim() ?: return null
      return if (isAllowedExternalHttpUrl(raw)) raw else null
    }
    if (action == Intent.ACTION_SEND) {
      val raw = intent.getCharSequenceExtra(Intent.EXTRA_TEXT)?.toString()?.trim() ?: return null
      if (raw.isEmpty()) return null
      val urlRegex = Regex("""https?://[^\s<>"'`]+""", RegexOption.IGNORE_CASE)
      val m = urlRegex.find(raw)
      if (m != null) {
        val candidate = m.value.trimEnd('.', ',', ';', ')', ']')
        if (isAllowedExternalHttpUrl(candidate)) return candidate
      }
      return "https://www.google.com/search?q=" + java.net.URLEncoder.encode(raw.take(320), "UTF-8")
    }
    if (action == Intent.ACTION_PROCESS_TEXT) {
      val sel = intent.getCharSequenceExtra(Intent.EXTRA_PROCESS_TEXT)?.toString()?.trim() ?: return null
      if (sel.isEmpty()) return null
      if (isAllowedExternalHttpUrl(sel)) return sel
      if (!sel.any { it.isWhitespace() } &&
        Regex("""^[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}([/:?#].*)?$""", RegexOption.IGNORE_CASE).matches(sel)
      ) {
        val cand = "https://$sel"
        if (isAllowedExternalHttpUrl(cand)) return cand
      }
      return "https://www.google.com/search?q=" + java.net.URLEncoder.encode(sel.take(320), "UTF-8")
    }
    return null
  }

  fun consumePendingExternalUrl(view: WebView) {
    val target = pendingExternalUrl ?: return
    pendingExternalUrl = null
    view.post {
      try {
        view.loadUrl(target)
      } catch (_: Throwable) {}
    }
  }

  fun shareUrlNative(title: String?, url: String?) {
    val safeUrl = (url ?: "").trim()
    if (safeUrl.isEmpty()) return
    val safeTitle = (title ?: "").trim()
    try {
      val sendIntent = Intent(Intent.ACTION_SEND).apply {
        type = "text/plain"
        if (safeTitle.isNotEmpty()) {
          putExtra(Intent.EXTRA_SUBJECT, safeTitle)
          putExtra(Intent.EXTRA_TITLE, safeTitle)
        }
        putExtra(Intent.EXTRA_TEXT, if (safeTitle.isNotEmpty()) "$safeTitle\n$safeUrl" else safeUrl)
      }
      startActivity(Intent.createChooser(sendIntent, null))
    } catch (_: Throwable) {}
  }

  fun reportDownloadToRust(
    fileName: String,
    sourceUrl: String?,
    sizeBytes: Long = 0L,
    status: String = "completed",
    downloadId: Long = 0L
  ) {
    val safeName = fileName.trim().take(180)
    if (safeName.isEmpty()) return
    val wvId = activeWebViewId ?: (resolveActiveWebView() as? RustWebView)?.id ?: return
    val payload = JSONObject().apply {
      put("type", "RECORD_ANDROID_DOWNLOAD")
      if (downloadId > 0L) {
        put("id", downloadId)
      }
      put("name", safeName)
      put("status", status)
      put("bytes", sizeBytes.coerceAtLeast(0L))
      if (!sourceUrl.isNullOrBlank()) {
        put("url", sourceUrl.trim())
      }
    }.toString()
    ioExecutor.execute {
      try {
        Rust.ipc(wvId, "fynexo://downloads", payload)
      } catch (_: Throwable) {}
    }
  }

  private fun trackSystemDownload(dmId: Long, fileName: String, sourceUrl: String) {
    if (dmId > 0L) {
      pendingDmDownloads[dmId] = Pair(fileName, sourceUrl)
      reportDownloadToRust(fileName, sourceUrl, 0L, "downloading", dmId)
    } else {
      reportDownloadToRust(fileName, sourceUrl, 0L, "completed", 0L)
    }
  }

  private fun handleSystemDownloadComplete(dmId: Long) {
    val meta = pendingDmDownloads.remove(dmId) ?: return
    val (fallbackName, sourceUrl) = meta
    ioExecutor.execute {
      var finalName = fallbackName
      var finalStatus = "completed"
      var finalBytes = 0L
      try {
        val dm = getSystemService(Context.DOWNLOAD_SERVICE) as? DownloadManager
        dm?.query(DownloadManager.Query().setFilterById(dmId))?.use { cursor ->
          if (cursor.moveToFirst()) {
            val stIdx = cursor.getColumnIndex(DownloadManager.COLUMN_STATUS)
            if (stIdx >= 0) {
              finalStatus = when (cursor.getInt(stIdx)) {
                DownloadManager.STATUS_SUCCESSFUL -> "completed"
                DownloadManager.STATUS_FAILED -> "failed"
                DownloadManager.STATUS_PAUSED -> "paused"
                DownloadManager.STATUS_RUNNING, DownloadManager.STATUS_PENDING -> "downloading"
                else -> "completed"
              }
            }
            val szIdx = cursor.getColumnIndex(DownloadManager.COLUMN_TOTAL_SIZE_BYTES)
            if (szIdx >= 0) {
              finalBytes = cursor.getLong(szIdx).coerceAtLeast(0L)
            }
            val titleIdx = cursor.getColumnIndex(DownloadManager.COLUMN_TITLE)
            if (titleIdx >= 0) {
              val t = cursor.getString(titleIdx)?.trim()
              if (!t.isNullOrEmpty()) finalName = t
            }
          }
        }
      } catch (_: Throwable) {}
      runOnUiThread {
        reportDownloadToRust(finalName, sourceUrl, finalBytes, finalStatus, dmId)
      }
    }
  }

  private fun mimeTypeForFileName(fileName: String): String {
    val lower = fileName.lowercase(Locale.ROOT)
    return when {
      lower.endsWith(".json") -> "application/json"
      lower.endsWith(".csv") -> "text/csv"
      lower.endsWith(".md") -> "text/markdown"
      lower.endsWith(".png") -> "image/png"
      lower.endsWith(".jpg") || lower.endsWith(".jpeg") -> "image/jpeg"
      lower.endsWith(".webp") -> "image/webp"
      lower.endsWith(".pdf") -> "application/pdf"
      lower.endsWith(".html") || lower.endsWith(".htm") -> "text/html"
      else -> "text/plain"
    }
  }

  private fun publishBytesToDownloads(fileName: String, mimeType: String, bytes: ByteArray): Boolean {
    return try {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
        val values = ContentValues().apply {
          put(MediaStore.Downloads.DISPLAY_NAME, fileName)
          put(MediaStore.Downloads.MIME_TYPE, mimeType)
          put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS)
          put(MediaStore.Downloads.IS_PENDING, 1)
        }
        val resolver = contentResolver
        val uri = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values) ?: return false
        try {
          val outStream = resolver.openOutputStream(uri)
            ?: throw java.io.IOException("Unable to open MediaStore output stream")
          outStream.use { out -> out.write(bytes) }
          val done = ContentValues().apply {
            put(MediaStore.Downloads.IS_PENDING, 0)
          }
          resolver.update(uri, done, null, null)
          true
        } catch (err: Throwable) {
          try { resolver.delete(uri, null, null) } catch (_: Throwable) {}
          throw err
        }
      } else {
        @Suppress("DEPRECATION")
        val primaryDir = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS)
        val fallbackDir = getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS)
        val writeToDir = { dir: File? ->
          if (dir == null) {
            false
          } else {
            try {
              if (!dir.exists()) dir.mkdirs()
              var dest = File(dir, fileName)
              if (dest.exists()) {
                val dot = fileName.lastIndexOf('.')
                val stem = if (dot > 0) fileName.substring(0, dot) else fileName
                val ext = if (dot > 0) fileName.substring(dot) else ""
                for (idx in 1 until 1000) {
                  val cand = File(dir, "$stem ($idx)$ext")
                  if (!cand.exists()) {
                    dest = cand
                    break
                  }
                }
              }
              dest.writeBytes(bytes)
              true
            } catch (_: Throwable) {
              false
            }
          }
        }
        writeToDir(primaryDir) || writeToDir(fallbackDir)
      }
    } catch (_: Throwable) {
      false
    }
  }

  private fun publishFileToDownloads(fileName: String, mimeType: String, sourceFile: File): Boolean {
    return try {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
        val values = ContentValues().apply {
          put(MediaStore.Downloads.DISPLAY_NAME, fileName)
          put(MediaStore.Downloads.MIME_TYPE, mimeType)
          put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS)
          put(MediaStore.Downloads.IS_PENDING, 1)
        }
        val resolver = contentResolver
        val uri = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values) ?: return false
        try {
          val outStream = resolver.openOutputStream(uri)
            ?: throw java.io.IOException("Unable to open MediaStore output stream")
          outStream.use { out ->
            FileInputStream(sourceFile).use { input ->
              input.copyTo(out, 65536)
            }
          }
          val done = ContentValues().apply {
            put(MediaStore.Downloads.IS_PENDING, 0)
          }
          resolver.update(uri, done, null, null)
          true
        } catch (err: Throwable) {
          try { resolver.delete(uri, null, null) } catch (_: Throwable) {}
          throw err
        }
      } else {
        @Suppress("DEPRECATION")
        val primaryDir = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS)
        val fallbackDir = getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS)
        val copyToDir = { dir: File? ->
          if (dir == null) {
            false
          } else {
            try {
              if (!dir.exists()) dir.mkdirs()
              var dest = File(dir, fileName)
              if (dest.exists()) {
                val dot = fileName.lastIndexOf('.')
                val stem = if (dot > 0) fileName.substring(0, dot) else fileName
                val ext = if (dot > 0) fileName.substring(dot) else ""
                for (idx in 1 until 1000) {
                  val cand = File(dir, "$stem ($idx)$ext")
                  if (!cand.exists()) {
                    dest = cand
                    break
                  }
                }
              }
              FileInputStream(sourceFile).use { input ->
                dest.outputStream().use { out -> input.copyTo(out, 65536) }
              }
              true
            } catch (_: Throwable) {
              false
            }
          }
        }
        copyToDir(primaryDir) || copyToDir(fallbackDir)
      }
    } catch (_: Throwable) {
      false
    }
  }

  fun captureWebViewScreenshot(fullPage: Boolean, zh: Boolean) {
    val wv = resolveActiveWebView() ?: return
    val pageUrl = (wv.url ?: "").trim()
    val w = wv.width
    val vh = wv.height
    if (w <= 0 || vh <= 0) return
    if (!screenshotInFlight.compareAndSet(false, true)) return

    val origScrollX = wv.scrollX
    val origScrollY = wv.scrollY
    val restoreHud = {
      try {
        wv.evaluateJavascript(
          "(function(){var h=document.getElementById('__fynexo_host__');if(h){h.style.visibility=h.dataset.fnxShotVis||'';delete h.dataset.fnxShotVis;}})();",
          null
        )
      } catch (_: Throwable) {}
    }
    val saveCapturedBitmap = { bmpToSave: Bitmap? ->
      screenshotInFlight.set(false)
      if (bmpToSave == null) {
        Toast.makeText(
          this,
          if (zh) "截图失败，请重试" else "Screenshot failed",
          Toast.LENGTH_SHORT
        ).show()
      } else {
        val ts = System.currentTimeMillis() / 1000L
        val fileName = if (fullPage) "fynexo-fullpage-$ts.png" else "fynexo-shot-$ts.png"
        ioExecutor.execute {
          val pngBytes = try {
            val baos = java.io.ByteArrayOutputStream()
            bmpToSave.compress(Bitmap.CompressFormat.PNG, 100, baos)
            baos.toByteArray()
          } catch (_: Throwable) {
            null
          } finally {
            try { bmpToSave.recycle() } catch (_: Throwable) {}
          }
          val ok = pngBytes != null && publishBytesToDownloads(fileName, "image/png", pngBytes)
          runOnUiThread {
            if (ok && pngBytes != null) {
              reportDownloadToRust(fileName, pageUrl, pngBytes.size.toLong(), "completed")
              Toast.makeText(
                this,
                if (zh) "已保存截图：$fileName" else "Saved screenshot: $fileName",
                Toast.LENGTH_SHORT
              ).show()
            } else {
              Toast.makeText(
                this,
                if (zh) "保存截图失败" else "Failed to save screenshot",
                Toast.LENGTH_SHORT
              ).show()
            }
          }
        }
      }
    }

    try {
      wv.evaluateJavascript(
        "(function(){var h=document.getElementById('__fynexo_host__');if(h){h.dataset.fnxShotVis=h.style.visibility||'';h.style.visibility='hidden';}})();",
        null
      )
    } catch (_: Throwable) {}

    if (!fullPage) {
      wv.postDelayed({
        val captured = try {
          val bmp = Bitmap.createBitmap(w, vh, Bitmap.Config.ARGB_8888)
          val canvas = Canvas(bmp)
          canvas.drawColor(parseColorSafe(lastThemeBgHex, 0xFF0D0E12.toInt()))
          canvas.translate(-wv.scrollX.toFloat(), -wv.scrollY.toFloat())
          wv.draw(canvas)
          bmp
        } catch (_: Throwable) {
          null
        } finally {
          restoreHud()
        }
        saveCapturedBitmap(captured)
      }, 60L)
      return
    }

    // Full-page scrolling stitch: avoids Android WebView offscreen viewport clipping without
    // hurting normal scrolling performance via enableSlowWholeDocumentDraw().
    val rawTargetH = ((wv.contentHeight * wv.scale).toInt()).coerceIn(vh, 8192)
    val maxPixels = 12_000_000L
    val pixelCount = w.toLong() * rawTargetH.toLong()
    val downscale = if (pixelCount > maxPixels) {
      kotlin.math.sqrt(maxPixels.toDouble() / pixelCount.toDouble()).toFloat().coerceIn(0.25f, 1.0f)
    } else {
      1.0f
    }
    val bmpW = (w * downscale).toInt().coerceAtLeast(1)
    val bmpH = (rawTargetH * downscale).toInt().coerceAtLeast(1)
    val stitchedBmp = try {
      Bitmap.createBitmap(bmpW, bmpH, Bitmap.Config.ARGB_8888)
    } catch (_: Throwable) {
      restoreHud()
      saveCapturedBitmap(null)
      return
    }
    val stitchedCanvas = Canvas(stitchedBmp)
    stitchedCanvas.drawColor(parseColorSafe(lastThemeBgHex, 0xFF0D0E12.toInt()))

    var drawnBottomPx = 0
    fun captureSlice(targetScrollY: Int, sliceIdx: Int) {
      if (isFinishing || isDestroyed || !wv.isAttachedToWindow) {
        try { stitchedBmp.recycle() } catch (_: Throwable) {}
        saveCapturedBitmap(null)
        return
      }
      try {
        wv.scrollTo(0, targetScrollY)
      } catch (_: Throwable) {}
      wv.postDelayed({
        if (isFinishing || isDestroyed || !wv.isAttachedToWindow) {
          try { stitchedBmp.recycle() } catch (_: Throwable) {}
          saveCapturedBitmap(null)
          return@postDelayed
        }
        try {
          val actualY = wv.scrollY.coerceAtLeast(0)
          val sliceTop = actualY.coerceAtLeast(drawnBottomPx)
          val sliceBottom = (actualY + vh).coerceAtMost(rawTargetH)
          if (sliceBottom > sliceTop) {
            stitchedCanvas.save()
            stitchedCanvas.scale(downscale, downscale)
            stitchedCanvas.clipRect(0, sliceTop, w, sliceBottom)
            stitchedCanvas.translate(-wv.scrollX.toFloat(), 0f)
            wv.draw(stitchedCanvas)
            stitchedCanvas.restore()
            drawnBottomPx = sliceBottom
          }
          val nextY = actualY + vh
          val reachedBottom = sliceIdx > 0 && actualY < targetScrollY - 4
          if (drawnBottomPx < rawTargetH && !reachedBottom && sliceIdx < 16) {
            captureSlice(nextY.coerceAtMost(rawTargetH - vh).coerceAtLeast(actualY + 1), sliceIdx + 1)
          } else {
            try { wv.scrollTo(origScrollX, origScrollY) } catch (_: Throwable) {}
            restoreHud()
            val finalH = (drawnBottomPx * downscale).toInt().coerceIn(1, bmpH)
            val resultBmp = if (finalH < bmpH - 4) {
              try {
                val cropped = Bitmap.createBitmap(stitchedBmp, 0, 0, bmpW, finalH)
                stitchedBmp.recycle()
                cropped
              } catch (_: Throwable) {
                stitchedBmp
              }
            } else {
              stitchedBmp
            }
            saveCapturedBitmap(resultBmp)
          }
        } catch (_: Throwable) {
          try { wv.scrollTo(origScrollX, origScrollY) } catch (_: Throwable) {}
          restoreHud()
          try { stitchedBmp.recycle() } catch (_: Throwable) {}
          saveCapturedBitmap(null)
        }
      }, 75L)
    }

    captureSlice(0, 0)
  }

  private fun sanitizeDownloadFileName(raw: String?): String {
    val base = File((raw ?: "").replace('\\', '/')).name
    val clean = base
      .filter { it >= ' ' && it.code != 0x7f && it !in "<>:\"/\\|?*" }
      .trim()
      .trim('.')
      .take(120)
    return if (clean.isEmpty()) "download-${System.currentTimeMillis()}" else clean
  }

  fun enqueueDownloadFromUrl(rawUrl: String?, suggestedName: String?) {
    val url = (rawUrl ?: "").trim()
    if (url.isEmpty() || (!url.startsWith("http://") && !url.startsWith("https://"))) return
    try {
      val guessed = suggestedName?.trim()?.takeIf { it.isNotEmpty() }
        ?: URLUtil.guessFileName(url, null, null)
      val fileName = sanitizeDownloadFileName(guessed)
      val ua = resolveActiveWebView()?.settings?.userAgentString
      val request = DownloadManager.Request(Uri.parse(url)).apply {
        CookieManager.getInstance().getCookie(url)?.let { cookie ->
          addRequestHeader("Cookie", cookie)
        }
        if (!ua.isNullOrBlank()) {
          addRequestHeader("User-Agent", ua)
        }
        setTitle(fileName)
        setDescription("Fynexo download")
        setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED)
        setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, fileName)
      }
      val dm = getSystemService(Context.DOWNLOAD_SERVICE) as DownloadManager
      val dmId = dm.enqueue(request)
      trackSystemDownload(dmId, fileName, url)
      Toast.makeText(this, "Downloading $fileName", Toast.LENGTH_SHORT).show()
    } catch (_: Throwable) {
      Toast.makeText(this, "Download failed", Toast.LENGTH_SHORT).show()
    }
  }

  fun showFullscreenCustomView(view: View, callback: WebChromeClient.CustomViewCallback) {
    if (customFullscreenView != null) {
      hideFullscreenCustomView()
    }
    savedOrientationBeforeFullscreen = requestedOrientation
    val container = FrameLayout(this).apply {
      setBackgroundColor(Color.BLACK)
      isClickable = true
    }
    val matchParent = ViewGroup.LayoutParams(
      ViewGroup.LayoutParams.MATCH_PARENT,
      ViewGroup.LayoutParams.MATCH_PARENT
    )
    (view.parent as? ViewGroup)?.removeView(view)
    container.addView(view, matchParent)
    (window.decorView as? ViewGroup)?.addView(container, matchParent)
    customFullscreenContainer = container
    customFullscreenView = view
    customFullscreenCallback = callback
    try {
      window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
      requestedOrientation = ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE
    } catch (_: Throwable) {}
    WindowInsetsControllerCompat(window, window.decorView).apply {
      systemBarsBehavior = WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
      hide(WindowInsetsCompat.Type.systemBars())
    }
  }

  fun hideFullscreenCustomView(): Boolean {
    val container = customFullscreenContainer ?: return false
    val cb = customFullscreenCallback
    customFullscreenContainer = null
    customFullscreenView = null
    customFullscreenCallback = null
    try {
      (window.decorView as? ViewGroup)?.removeView(container)
      container.removeAllViews()
    } catch (_: Throwable) {}
    try {
      window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
      requestedOrientation = savedOrientationBeforeFullscreen
    } catch (_: Throwable) {}
    try {
      WindowInsetsControllerCompat(window, window.decorView).show(WindowInsetsCompat.Type.systemBars())
    } catch (_: Throwable) {}
    try {
      cb?.onCustomViewHidden()
    } catch (_: Throwable) {}
    return true
  }

  fun flushPendingExports() {
    val exportDir = File(filesDir, "exports")
    if (!exportDir.isDirectory) return
    val allowedExts = setOf(".json", ".csv", ".md", ".png", ".jpg", ".jpeg", ".webp", ".pdf", ".txt", ".html")
    val stagedFiles = exportDir.listFiles { file ->
      val lower = file.name.lowercase(Locale.ROOT)
      file.isFile && allowedExts.any { lower.endsWith(it) }
    } ?: return
    for (staged in stagedFiles) {
      val outName = staged.name
      val mimeType = mimeTypeForFileName(outName)
      var published = false
      try {
        val bytes = staged.readBytes()
        published = publishBytesToDownloads(outName, mimeType, bytes)
      } catch (_: Throwable) {}
      if (published) {
        try {
          staged.delete()
        } catch (_: Throwable) {}
      }
    }
  }

  fun flushPendingExportsAsync() {
    ioExecutor.execute {
      flushPendingExports()
    }
  }

  private fun findVisibleWebView(root: View?): WebView? {
    if (root == null || root.visibility != View.VISIBLE) return null
    if (root is WebView) return root
    if (root is ViewGroup) {
      for (i in root.childCount - 1 downTo 0) {
        val found = findVisibleWebView(root.getChildAt(i))
        if (found != null) return found
      }
    }
    return null
  }

  private fun resolveActiveWebView(): WebView? {
    val cached = activeWebViewRef?.get()
    if (cached != null && cached.isAttachedToWindow && cached.visibility == View.VISIBLE) {
      return cached
    }
    val contentView: View? = findViewById(android.R.id.content)
    return findVisibleWebView(contentView) ?: cached
  }

  fun printActiveWebView(jobTitle: String?) {
    val wv = resolveActiveWebView() ?: return
    val printManager = getSystemService(Context.PRINT_SERVICE) as? PrintManager ?: return
    val rawTitle = jobTitle?.trim()?.takeIf { it.isNotEmpty() }
      ?: wv.title?.trim()?.takeIf { it.isNotEmpty() }
      ?: "Fynexo Page"
    val safeTitle = rawTitle.take(80)
    try {
      val adapter = wv.createPrintDocumentAdapter(safeTitle)
      printManager.print(safeTitle, adapter, PrintAttributes.Builder().build())
    } catch (_: Throwable) {}
  }

  fun setActiveWebViewZoomPercent(pct: Int) {
    // Keep WebView textZoom at 100% so Fynexo's Shadow DOM HUD is never scaled or reflowed;
    // page zoom is isolated to document.body in runtime.js.
    val _clamped = pct.coerceIn(50, 250)
    val wv = resolveActiveWebView() ?: return
    try {
      if (wv.settings.textZoom != 100) {
        wv.settings.textZoom = 100
      }
    } catch (_: Throwable) {}
  }

  private fun sanitizeAndroidMobileUa(raw: String): String {
    val trimmed = raw.trim()
    if (trimmed.isEmpty()) return ""
    return trimmed
      // Remove Android WebView "; wv" token inside the platform parentheses
      .replace(Regex(";\\s*wv(?=\\s*[;)])", RegexOption.IGNORE_CASE), "")
      // Remove WebView-specific "Version/4.0 " token before Chrome/
      .replace(Regex("\\bVersion/\\d+(?:\\.\\d+)*\\s+", RegexOption.IGNORE_CASE), "")
      .replace(Regex("\\s{2,}"), " ")
      .trim()
  }

  fun applyWebViewUserAgentMetadata(wv: WebView, isDesktop: Boolean = false) {
    try {
      if (!WebViewFeature.isFeatureSupported(WebViewFeature.USER_AGENT_METADATA)) return
      val current = WebSettingsCompat.getUserAgentMetadata(wv.settings)
      val updatedBrands = current.brandVersionList.map { bv ->
        if (bv.brand.equals("Android WebView", ignoreCase = true)) {
          UserAgentMetadata.BrandVersion.Builder()
            .setBrand("Google Chrome")
            .setMajorVersion(bv.majorVersion)
            .setFullVersion(bv.fullVersion)
            .build()
        } else {
          bv
        }
      }
      val builder = UserAgentMetadata.Builder(current)
        .setMobile(!isDesktop)
        .setPlatform(if (isDesktop) "Windows" else "Android")
      if (updatedBrands.isNotEmpty()) {
        builder.setBrandVersionList(updatedBrands)
      }
      WebSettingsCompat.setUserAgentMetadata(wv.settings, builder.build())
    } catch (_: Throwable) {}
  }

  private fun resolveGenuineMobileUa(): String {
    if (systemDefaultUa.isNotEmpty() && !systemDefaultUa.equals(FynexoWebViewClient.DESKTOP_CHROME_UA, ignoreCase = true)) {
      return systemDefaultUa
    }
    val osDefault = try {
      WebSettings.getDefaultUserAgent(this) ?: ""
    } catch (_: Throwable) {
      ""
    }
    val cleaned = sanitizeAndroidMobileUa(osDefault)
    if (cleaned.isNotEmpty()) {
      systemDefaultUa = cleaned
      return cleaned
    }
    return FynexoWebViewClient.MOBILE_CHROME_UA
  }

  private fun normalizeUrlForMobileReturn(rawUrl: String): String {
    return try {
      val uri = Uri.parse(rawUrl)
      val host = (uri.host ?: "").lowercase(Locale.ROOT)
      val nextHost = when (host) {
        "www.youtube.com", "youtube.com" -> "m.youtube.com"
        "www.bilibili.com", "bilibili.com" -> "m.bilibili.com"
        else -> uri.host
      }
      val builder = uri.buildUpon()
      if (!nextHost.isNullOrEmpty() && nextHost != uri.host) {
        builder.authority(if (uri.port > 0) "$nextHost:${uri.port}" else nextHost)
      }
      if (!uri.query.isNullOrEmpty()) {
        val names = uri.queryParameterNames
        if (names.any { it.equals("app", ignoreCase = true) || it.equals("persist_app", ignoreCase = true) }) {
          builder.clearQuery()
          for (name in names) {
            if (name.equals("app", ignoreCase = true) || name.equals("persist_app", ignoreCase = true)) {
              continue
            }
            for (v in uri.getQueryParameters(name)) {
              builder.appendQueryParameter(name, v)
            }
          }
        }
      }
      builder.build().toString()
    } catch (_: Throwable) {
      rawUrl
    }
  }

  fun setActiveWebViewUserAgentMode(mode: String?, reloadCurrent: Boolean = false) {
    val wv = resolveActiveWebView() ?: return
    val norm = (mode ?: "default").trim().lowercase(Locale.ROOT)
    val genuineMobileUa = resolveGenuineMobileUa()
    val resolved = when (norm) {
      "desktop" -> FynexoWebViewClient.DESKTOP_CHROME_UA
      "mobile" -> genuineMobileUa
      "custom" -> {
        fynexoClient?.syncRuntimeSettings(wv, force = true)
        ""
      }
      else -> genuineMobileUa
    }
    try {
      if (resolved.isNotEmpty()) {
        wv.settings.userAgentString = resolved
        fynexoClient?.overrideAppliedUa(resolved)
      }
      val isDesk = norm == "desktop"
      applyWebViewUserAgentMetadata(wv, isDesktop = isDesk)
      if (isDesk) {
        wv.setInitialScale(0)
        wv.settings.useWideViewPort = true
        wv.settings.loadWithOverviewMode = true
        wv.scrollTo(0, 0)
      } else if (lastUaWasDesktop) {
        // Hard-reset Chromium WebView viewport & page scale state only when leaving Desktop Site
        // so returning never retains the zoomed-out 980px desktop layout scale.
        wv.setInitialScale(0)
        wv.settings.useWideViewPort = false
        wv.settings.loadWithOverviewMode = false
        wv.settings.useWideViewPort = true
        wv.settings.loadWithOverviewMode = true
        wv.scrollTo(0, 0)
      }
      lastUaWasDesktop = isDesk

      if (reloadCurrent) {
        val curUrl = (wv.url ?: "").trim()
        val lower = curUrl.lowercase(Locale.ROOT)
        val curHost = try { Uri.parse(curUrl).host?.lowercase(Locale.ROOT) ?: "" } catch (_: Throwable) { "" }
        val isExternal = (lower.startsWith("http://") || lower.startsWith("https://")) &&
          curHost != "fynexo.localhost"
        if (isExternal) {
          val targetUrl = if (norm == "desktop") curUrl else normalizeUrlForMobileReturn(curUrl)
          wv.stopLoading()
          // Fresh navigation with Cache-Control: no-cache forces Blink to discard the stale
          // desktop NavigationEntry zoom/scale state and bypass cached desktop HTML.
          wv.loadUrl(
            targetUrl,
            mapOf(
              "Cache-Control" to "no-cache",
              "Pragma" to "no-cache"
            )
          )
        }
      }
    } catch (_: Throwable) {}
  }

  fun openSystemDownloads() {
    try {
      val intent = Intent(DownloadManager.ACTION_VIEW_DOWNLOADS).apply {
        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      }
      startActivity(intent)
    } catch (_: Throwable) {
      Toast.makeText(this, "Open Files -> Downloads", Toast.LENGTH_SHORT).show()
    }
  }

  fun fetchSearchSuggestionsAsync(
    reqId: Long,
    rawUrl: String?,
    engine: String?,
    query: String?,
    bridgeToken: String?
  ) {
    val targetUrl = (rawUrl ?: "").trim()
    val origQuery = (query ?: "").trim()
    val eng = (engine ?: "google").trim()
    val tok = bridgeToken ?: ""
    if (targetUrl.isEmpty() || origQuery.isEmpty() || tok.isEmpty()) return

    val parsed = try {
      URL(targetUrl)
    } catch (_: Throwable) {
      return
    }
    val host = (parsed.host ?: "").lowercase(Locale.ROOT)
    val allowedHost = host == "suggestqueries.google.com"
      || host == "api.bing.com"
      || host == "duckduckgo.com"
      || host == "www.baidu.com"
    if (parsed.protocol != "https" || !allowedHost) return

    latestSuggestReqId.set(reqId)
    suggestExecutor.execute {
      if (latestSuggestReqId.get() != reqId) return@execute
      var conn: HttpURLConnection? = null
      try {
        conn = (parsed.openConnection() as HttpURLConnection).apply {
          requestMethod = "GET"
          connectTimeout = 2400
          readTimeout = 2400
          useCaches = false
          setRequestProperty("User-Agent", FynexoWebViewClient.MOBILE_CHROME_UA)
          setRequestProperty("Accept", "application/json, text/plain, */*")
        }
        if (conn.responseCode != HttpURLConnection.HTTP_OK) return@execute
        val bytes = conn.inputStream.use { stream ->
          val buf = ByteArray(4096)
          val out = java.io.ByteArrayOutputStream()
          var total = 0
          while (true) {
            val n = stream.read(buf)
            if (n <= 0) break
            total += n
            if (total > 64 * 1024) break
            out.write(buf, 0, n)
          }
          out.toByteArray()
        }
        if (latestSuggestReqId.get() != reqId) return@execute
        val body = String(bytes, Charsets.UTF_8).trim()
        val parsedList = parseSuggestJson(body, origQuery)
        val payload = JSONObject().apply {
          put("req_id", reqId)
          put("query", origQuery)
          put("engine", eng)
          val arr = JSONArray()
          for (s in parsedList) arr.put(s)
          put("suggestions", arr)
        }
        val payloadJson = payload.toString()
        val tokJson = JSONObject.quote(tok)
        runOnUiThread {
          if (latestSuggestReqId.get() != reqId) return@runOnUiThread
          resolveActiveWebView()?.evaluateJavascript(
            "window.__fynexo_on_search_suggestions__ && window.__fynexo_on_search_suggestions__($payloadJson, $tokJson);",
            null
          )
        }
      } catch (_: Throwable) {
      } finally {
        try {
          conn?.disconnect()
        } catch (_: Throwable) {}
      }
    }
  }

  private fun httpGetUtf8Limited(urlStr: String, maxBytes: Int = 256 * 1024, ua: String = FynexoWebViewClient.MOBILE_CHROME_UA, extraHeaders: Map<String, String> = emptyMap()): Pair<Int, String> {
    var conn: HttpURLConnection? = null
    return try {
      conn = (URL(urlStr).openConnection() as HttpURLConnection).apply {
        requestMethod = "GET"
        connectTimeout = 8000
        readTimeout = 10000
        useCaches = false
        setRequestProperty("User-Agent", ua)
        for ((k, v) in extraHeaders) setRequestProperty(k, v)
      }
      val code = conn.responseCode
      val stream = if (code in 200..299) conn.inputStream else conn.errorStream
      val body = if (stream != null) {
        stream.use { s ->
          val buf = ByteArray(4096)
          val out = java.io.ByteArrayOutputStream()
          var total = 0
          while (true) {
            val n = s.read(buf)
            if (n <= 0) break
            total += n
            if (total > maxBytes) break
            out.write(buf, 0, n)
          }
          out.toString(Charsets.UTF_8.name())
        }
      } else ""
      Pair(code, body)
    } finally {
      try { conn?.disconnect() } catch (_: Throwable) {}
    }
  }

  private fun translateChunkGoogle(texts: List<String>, lang: String): List<String>? {
    val joined = texts.joinToString("\n")
    val encoded = java.net.URLEncoder.encode(joined, "UTF-8")
    val encodedLang = java.net.URLEncoder.encode(lang, "UTF-8")
    val url = "https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=$encodedLang&dt=t&q=$encoded"
    val (code, body) = httpGetUtf8Limited(url)
    if (code !in 200..299 || body.isEmpty()) return null
    val root = JSONArray(body)
    val segArr = root.optJSONArray(0) ?: return null
    val sb = StringBuilder()
    for (j in 0 until segArr.length()) {
      sb.append(segArr.optJSONArray(j)?.optString(0, "") ?: "")
    }
    val lines = sb.toString().split('\n')
    if (lines.size == texts.size) return lines.map { it.trim() }
    if (texts.size == 1) return listOf(sb.toString().trim())
    return null
  }

  private fun translateChunkYoudao(texts: List<String>, lang: String): List<String>? {
    val low = lang.lowercase(Locale.ROOT)
    val yType = when {
      low.startsWith("zh") -> "EN2ZH_CN"
      low.startsWith("en") -> "ZH_CN2EN"
      else -> "AUTO"
    }
    val joined = texts.joinToString("\n")
    val encoded = java.net.URLEncoder.encode(joined, "UTF-8")
    val url = "https://fanyi.youdao.com/translate?&doctype=json&type=$yType&i=$encoded"
    val (code, body) = httpGetUtf8Limited(url)
    if (code !in 200..299 || body.isEmpty()) return null
    val root = JSONObject(body)
    val rows = root.optJSONArray("translateResult") ?: return null
    val outLines = ArrayList<String>()
    for (r in 0 until rows.length()) {
      val row = rows.optJSONArray(r) ?: continue
      val sb = StringBuilder()
      for (c in 0 until row.length()) {
        sb.append(row.optJSONObject(c)?.optString("tgt", "") ?: "")
      }
      outLines.add(sb.toString().trim())
    }
    if (outLines.size == texts.size) return outLines
    if (texts.size == 1 && outLines.isNotEmpty()) return listOf(outLines.joinToString(" "))
    return null
  }

  @Volatile
  private var cachedBingEdgeToken: String = ""
  @Volatile
  private var cachedBingEdgeTokenAt: Long = 0L

  private fun translateChunkBing(texts: List<String>, lang: String): List<String>? {
    val now = System.currentTimeMillis()
    var tok = cachedBingEdgeToken
    if (tok.isEmpty() || now - cachedBingEdgeTokenAt > 7 * 60 * 1000L) {
      val (authCode, authBody) = httpGetUtf8Limited("https://edge.microsoft.com/translate/auth", 32 * 1024)
      if (authCode !in 200..299 || authBody.isBlank()) return null
      tok = authBody.trim()
      cachedBingEdgeToken = tok
      cachedBingEdgeTokenAt = now
    }
    val bingLang = when (lang.lowercase(Locale.ROOT)) {
      "zh-cn", "zh" -> "zh-Hans"
      "zh-tw", "zh-hk" -> "zh-Hant"
      else -> lang
    }
    val reqArr = JSONArray()
    for (t in texts) reqArr.put(JSONObject().put("Text", t))
    val payloadBytes = reqArr.toString().toByteArray(Charsets.UTF_8)
    var conn: HttpURLConnection? = null
    return try {
      val apiUrl = URL("https://api-edge.cognitive.microsofttranslator.com/translate?from=&to=${java.net.URLEncoder.encode(bingLang, "UTF-8")}&api-version=3.0&includeSentenceLength=false")
      conn = (apiUrl.openConnection() as HttpURLConnection).apply {
        requestMethod = "POST"
        connectTimeout = 8000
        readTimeout = 10000
        useCaches = false
        doOutput = true
        setRequestProperty("Authorization", "Bearer $tok")
        setRequestProperty("Content-Type", "application/json; charset=utf-8")
        setRequestProperty("User-Agent", FynexoWebViewClient.MOBILE_CHROME_UA)
        outputStream.use { it.write(payloadBytes) }
      }
      if (conn.responseCode !in 200..299) return null
      val body = conn.inputStream.use { it.readBytes().toString(Charsets.UTF_8) }
      val respArr = JSONArray(body)
      if (respArr.length() != texts.size) return null
      val res = ArrayList<String>(texts.size)
      for (i in 0 until respArr.length()) {
        val tr = respArr.optJSONObject(i)
          ?.optJSONArray("translations")
          ?.optJSONObject(0)
          ?.optString("text", "")
          ?.trim() ?: ""
        res.add(tr)
      }
      res
    } catch (_: Throwable) {
      null
    } finally {
      try { conn?.disconnect() } catch (_: Throwable) {}
    }
  }

  private fun translateChunkWithProvider(provider: String, texts: List<String>, lang: String): List<String>? {
    val p = provider.lowercase(Locale.ROOT)
    val order = when (p) {
      "bing" -> listOf("bing", "youdao", "google")
      "youdao" -> listOf("youdao", "bing", "google")
      "google" -> listOf("google", "bing", "youdao")
      else -> listOf("bing", "google", "youdao")
    }
    for (eng in order) {
      val res = try {
        when (eng) {
          "bing" -> translateChunkBing(texts, lang)
          "youdao" -> translateChunkYoudao(texts, lang)
          else -> translateChunkGoogle(texts, lang)
        }
      } catch (_: Throwable) {
        null
      }
      if (res != null && res.size == texts.size) return res
    }
    return null
  }

  internal fun translateBatchAsync(
    reqId: Long,
    targetLang: String?,
    segmentsJson: String?,
    bridgeToken: String?
  ) {
    val lang = (targetLang ?: "zh-CN").trim().ifEmpty { "zh-CN" }
    val rawSegs = segmentsJson ?: return
    val tok = bridgeToken ?: return
    if (tok.isEmpty()) return

    ioExecutor.execute {
      val itemsArr = JSONArray()
      var errMsg: String? = null
      try {
        val provider = fynexoClient?.cachedTranslateProvider ?: "auto"
        val segs = JSONArray(rawSegs)
        val ids = ArrayList<Long>()
        val texts = ArrayList<String>()
        for (i in 0 until segs.length().coerceAtMost(32)) {
          val obj = segs.optJSONObject(i) ?: continue
          val id = obj.optLong("id", 0L)
          val txt = obj.optString("text", "").replace('\r', ' ').replace('\n', ' ').trim()
          if (id > 0L && txt.isNotEmpty()) {
            ids.add(id)
            texts.add(txt)
          }
        }
        // Chunk segments so URL-encoded GET payloads stay <= 1400 bytes (avoids HTTP 414)
        var cursor = 0
        while (cursor < texts.size) {
          val chunkIds = ArrayList<Long>()
          val chunkTexts = ArrayList<String>()
          var encBudget = 0
          while (cursor < texts.size) {
            val t = texts[cursor]
            val est = java.net.URLEncoder.encode(t, "UTF-8").length + 3
            if (chunkTexts.isNotEmpty() && encBudget + est > 1400) break
            chunkIds.add(ids[cursor])
            chunkTexts.add(t)
            encBudget += est
            cursor++
            if (chunkTexts.size >= 8) break
          }
          val translated = translateChunkWithProvider(provider, chunkTexts, lang)
          if (translated != null && translated.size == chunkIds.size) {
            for (k in chunkIds.indices) {
              val tr = translated[k].trim()
              if (tr.isNotEmpty()) {
                itemsArr.put(JSONObject().put("id", chunkIds[k]).put("text", tr))
              }
            }
          } else if (chunkTexts.size > 1) {
            // Line-count mismatch fallback: translate individually
            for (k in chunkIds.indices) {
              val single = translateChunkWithProvider(provider, listOf(chunkTexts[k]), lang)
              val tr = single?.firstOrNull()?.trim() ?: ""
              if (tr.isNotEmpty()) {
                itemsArr.put(JSONObject().put("id", chunkIds[k]).put("text", tr))
              }
            }
          } else {
            errMsg = "Translation service unavailable"
          }
        }
      } catch (e: Throwable) {
        errMsg = e.message ?: "Translate error"
      }

      val payload = JSONObject().apply {
        put("req_id", reqId)
        put("target_lang", lang)
        put("items", itemsArr)
        if (errMsg != null && itemsArr.length() == 0) put("error", errMsg)
      }
      val payloadJson = payload.toString()
      val tokJson = JSONObject.quote(tok)
      runOnUiThread {
        resolveActiveWebView()?.evaluateJavascript(
          "window.__fynexo_on_translate_result__ && window.__fynexo_on_translate_result__($payloadJson, $tokJson);",
          null
        )
      }
    }
  }

  private fun isPublicHttpsHost(rawHost: String): Boolean {
    val h = rawHost.trim().removePrefix("[").removeSuffix("]").trimEnd('.').lowercase(Locale.ROOT)
    if (
      h.isEmpty() || h == "localhost" ||
      h.endsWith(".localhost") || h.endsWith(".local") ||
      h.endsWith(".internal") || h.endsWith(".lan") ||
      h.contains('@') || h.contains('\\')
    ) return false
    val labels = h.split('.')
    val allNumericOrHex = labels.isNotEmpty() && labels.size <= 4 && labels.all { seg ->
      seg.isNotEmpty() && (seg.all { it.isDigit() } || (seg.startsWith("0x") && seg.length > 2 && seg.drop(2).all { it.isDigit() || it in 'a'..'f' }))
    }
    if (allNumericOrHex) {
      if (labels.size != 4 || labels.any { it.startsWith("0x") || (it.length > 1 && it.startsWith("0")) }) {
        return false
      }
    }
    return try {
      val addrs = java.net.InetAddress.getAllByName(h)
      if (addrs.isEmpty()) return false
      addrs.all { addr ->
        if (addr.isAnyLocalAddress || addr.isLoopbackAddress || addr.isLinkLocalAddress || addr.isSiteLocalAddress || addr.isMulticastAddress) {
          false
        } else {
          val b = addr.address
          if (b.size == 4) {
            val a = b[0].toInt() and 0xff
            val b1 = b[1].toInt() and 0xff
            !(a == 100 && b1 in 64..127) && !(a == 169 && b1 == 254) && a != 0
          } else if (b.size == 16) {
            val seg0 = ((b[0].toInt() and 0xff) shl 8) or (b[1].toInt() and 0xff)
            val isUla = (seg0 and 0xfe00) == 0xfc00
            val isLl = (seg0 and 0xffc0) == 0xfe80
            !isUla && !isLl
          } else false
        }
      }
    } catch (_: Throwable) {
      false
    }
  }

  internal fun cloudSyncHttpAsync(
    action: String?,
    provider: String?,
    method: String?,
    targetUrl: String?,
    headersJson: String?,
    body: String?,
    bridgeToken: String?
  ) {
    val act = (action ?: "push").trim()
    val prov = (provider ?: "webdav").trim()
    val verb = (method ?: "GET").trim().uppercase(Locale.ROOT)
    val urlStr = (targetUrl ?: "").trim()
    val tok = bridgeToken ?: ""
    if (tok.isEmpty() || !urlStr.startsWith("https://")) return

    ioExecutor.execute {
      var status = 0
      var respBody = ""
      var errMsg = ""
      var conn: HttpURLConnection? = null
      try {
        val parsed = URL(urlStr)
        if (parsed.protocol != "https") throw IllegalArgumentException("HTTPS required")
        if (!isPublicHttpsHost(parsed.host ?: "")) {
          throw SecurityException("Blocked private or loopback sync host")
        }
        conn = (parsed.openConnection() as HttpURLConnection).apply {
          try {
            requestMethod = verb
          } catch (_: java.net.ProtocolException) {
            requestMethod = if (verb == "PATCH") "POST" else verb
            if (verb == "PATCH") setRequestProperty("X-HTTP-Method-Override", "PATCH")
          }
          instanceFollowRedirects = false
          connectTimeout = 12000
          readTimeout = 15000
          useCaches = false
          setRequestProperty("User-Agent", "Fynexo-Browser/1.0")
          if (!headersJson.isNullOrBlank()) {
            val hObj = JSONObject(headersJson)
            val keys = hObj.keys()
            while (keys.hasNext()) {
              val k = keys.next()
              val v = hObj.optString(k, "").replace("\r", "").replace("\n", "")
              setRequestProperty(k, v)
            }
          }
          if (!body.isNullOrEmpty() && (verb == "PUT" || verb == "POST" || verb == "PATCH")) {
            doOutput = true
            outputStream.use { it.write(body.toByteArray(Charsets.UTF_8)) }
          }
        }
        status = conn.responseCode
        val stream = if (status in 200..299) conn.inputStream else conn.errorStream
        if (stream != null) {
          respBody = stream.use { s ->
            val buf = ByteArray(8192)
            val out = java.io.ByteArrayOutputStream()
            var total = 0
            while (true) {
              val n = s.read(buf)
              if (n <= 0) break
              total += n
              if (total > 2 * 1024 * 1024) break
              out.write(buf, 0, n)
            }
            out.toString(Charsets.UTF_8.name())
          }
        }
      } catch (e: Throwable) {
        errMsg = e.message ?: "Network error"
      } finally {
        try { conn?.disconnect() } catch (_: Throwable) {}
      }

      val resObj = JSONObject().apply {
        put("type", "ANDROID_CLOUD_SYNC_CALLBACK")
        put("action", act)
        put("provider", prov)
        put("status", status)
        put("body", respBody)
        put("error", errMsg)
      }
      val resJson = resObj.toString()
      val wvId = activeWebViewId
      if (wvId != null) {
        try {
          Rust.ipc(wvId, "fynexo://sync", resJson)
        } catch (_: Throwable) {}
      } else {
        runOnUiThread {
          val wv = resolveActiveWebView()
          if (wv is RustWebView) {
            activeWebViewId = wv.id
            try {
              Rust.ipc(wv.id, "fynexo://sync", resJson)
            } catch (_: Throwable) {}
          }
        }
      }
    }
  }

  private fun parseSuggestJson(body: String, origQuery: String): List<String> {
    val rawList = ArrayList<String>(8)
    try {
      if (body.startsWith("[")) {
        val arr = JSONArray(body)
        if (arr.length() >= 2 && arr.optJSONArray(1) != null) {
          val sugs = arr.getJSONArray(1)
          for (i in 0 until sugs.length()) {
            val s = sugs.optString(i, "")
            if (s.isNotEmpty()) rawList.add(s)
          }
        } else {
          for (i in 0 until arr.length()) {
            val obj = arr.optJSONObject(i) ?: continue
            val s = obj.optString("phrase", "")
            if (s.isNotEmpty()) rawList.add(s)
          }
        }
      } else if (body.startsWith("{")) {
        val obj = JSONObject(body)
        val g = obj.optJSONArray("g")
        if (g != null) {
          for (i in 0 until g.length()) {
            val item = g.optJSONObject(i) ?: continue
            val s = item.optString("q", "")
            if (s.isNotEmpty()) rawList.add(s)
          }
        }
      }
    } catch (_: Throwable) {
      return emptyList()
    }

    val origLower = origQuery.lowercase(Locale.ROOT)
    val seen = HashSet<String>()
    val out = ArrayList<String>(6)
    for (raw in rawList) {
      val clean = raw.filter { it >= ' ' && it.code != 0x7f }.trim()
      if (clean.isEmpty() || clean.length > 140) continue
      val lower = clean.lowercase(Locale.ROOT)
      if (lower == origLower || !seen.add(lower)) continue
      out.add(clean)
      if (out.size >= 6) break
    }
    return out
  }

  fun isDebuggableBuild(): Boolean =
    (applicationInfo.flags and android.content.pm.ApplicationInfo.FLAG_DEBUGGABLE) != 0

  fun isNewTabActiveOrigin(): Boolean {
    val raw = (resolveActiveWebView()?.url ?: "").trim().lowercase(Locale.ROOT)
    if (raw.isEmpty() || raw == "about:blank" || raw == "fynexo://newtab" || raw.startsWith("fynexo://newtab?")) return true
    val rest = when {
      raw.startsWith("http://") -> raw.removePrefix("http://")
      raw.startsWith("https://") -> raw.removePrefix("https://")
      else -> return false
    }
    val host = rest.substringBefore('/').substringBefore('?').substringBefore('#').substringBefore(':')
    if (host != "fynexo.localhost") return false
    val path = rest.substringAfter('/', "").substringBefore('?').substringBefore('#').trim('/')
    return path.isEmpty() || path == "newtab"
  }

  fun clearBrowsingDataNative(clearCookies: Boolean, clearCache: Boolean) {
    if (clearCookies) {
      try {
        val cm = CookieManager.getInstance()
        cm.removeAllCookies { try { cm.flush() } catch (_: Throwable) {} }
      } catch (_: Throwable) {}
      try {
        WebStorage.getInstance().deleteAllData()
      } catch (_: Throwable) {}
    }
    if (clearCache) {
      try {
        resolveActiveWebView()?.clearCache(true)
      } catch (_: Throwable) {}
    }
  }

  fun clearOriginCookiesNative(rawUri: String?) {
    val uriStr = (rawUri ?: "").trim()
    if (!uriStr.startsWith("http://") && !uriStr.startsWith("https://")) return
    try {
      val parsed = Uri.parse(uriStr)
      val host = (parsed.host ?: "").trim()
      val scheme = (parsed.scheme ?: "https").lowercase(Locale.ROOT)
      val cm = CookieManager.getInstance()
      val rawCookies = cm.getCookie(uriStr) ?: ""
      if (rawCookies.isNotEmpty()) {
        for (pair in rawCookies.split(';')) {
          val eq = pair.indexOf('=')
          val name = (if (eq > 0) pair.substring(0, eq) else pair).trim()
          if (name.isEmpty()) continue
          cm.setCookie(uriStr, "$name=; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT; Path=/")
          if (host.contains('.')) {
            cm.setCookie(uriStr, "$name=; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT; Path=/; Domain=$host")
            cm.setCookie(uriStr, "$name=; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT; Path=/; Domain=.$host")
          }
        }
        cm.flush()
      }
      val origin = if (parsed.port > 0) "$scheme://$host:${parsed.port}" else "$scheme://$host"
      WebStorage.getInstance().deleteOrigin(origin)
    } catch (_: Throwable) {}
  }

  fun cancelDownloadNative(dmId: Long) {
    if (dmId <= 0L) return
    val meta = pendingDmDownloads.remove(dmId)
    val fileName = meta?.first ?: "download"
    val sourceUrl = meta?.second
    ioExecutor.execute {
      try {
        val dm = getSystemService(Context.DOWNLOAD_SERVICE) as DownloadManager
        dm.remove(dmId)
      } catch (_: Throwable) {}
      reportDownloadToRust(fileName, sourceUrl, 0L, "cancelled", dmId)
    }
  }

  fun openDownloadFileNative(dmId: Long, fileName: String?) {
    try {
      val dm = getSystemService(Context.DOWNLOAD_SERVICE) as DownloadManager
      val fileUri = if (dmId > 0L) dm.getUriForDownloadedFile(dmId) else null
      if (fileUri != null) {
        val mime = dm.getMimeTypeForDownloadedFile(dmId)
          ?: mimeTypeForFileName(fileName ?: "download")
        val viewIntent = Intent(Intent.ACTION_VIEW).apply {
          setDataAndType(fileUri, mime)
          addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        startActivity(viewIntent)
        return
      }
    } catch (_: Throwable) {}
    try {
      startActivity(Intent(DownloadManager.ACTION_VIEW_DOWNLOADS))
    } catch (_: Throwable) {}
  }

  fun saveBase64DownloadAsync(fileName: String?, mimeType: String?, base64Data: String?) {
    val b64 = (base64Data ?: "").trim()
    if (b64.isEmpty() || b64.length > 35_000_000) return
    val cleanName = sanitizeDownloadFileName(fileName ?: "download.bin")
    val mime = (mimeType ?: "").trim().ifEmpty { mimeTypeForFileName(cleanName) }
    ioExecutor.execute {
      val bytes = try {
        Base64.decode(b64, Base64.DEFAULT)
      } catch (_: Throwable) {
        null
      } ?: return@execute
      val ok = publishBytesToDownloads(cleanName, mime, bytes)
      runOnUiThread {
        if (ok) {
          reportDownloadToRust(cleanName, null, bytes.size.toLong(), "completed", 0L)
          Toast.makeText(this, "Saved $cleanName", Toast.LENGTH_SHORT).show()
        } else {
          Toast.makeText(this, "Download failed", Toast.LENGTH_SHORT).show()
        }
      }
    }
  }

  @Volatile
  private var ttsEngine: TextToSpeech? = null
  @Volatile
  private var ttsReady: Boolean = false
  @Volatile
  private var pendingTtsSpeak: Triple<String, Float, String?>? = null
  @Volatile
  private var ttsFinalUtteranceId: String? = null
  @Volatile
  private var ttsBridgeToken: String? = null

  private fun notifyTtsDoneToJs(tok: String?) {
    if (tok.isNullOrEmpty()) return
    val tJson = JSONObject.quote(tok)
    runOnUiThread {
      if (isFinishing || isDestroyed) return@runOnUiThread
      resolveActiveWebView()?.evaluateJavascript(
        "window.__fynexo_on_tts_done__ && window.__fynexo_on_tts_done__($tJson);",
        null
      )
    }
  }

  fun pinSiteShortcutNative(title: String?, url: String?) {
    val safeUrl = (url ?: "").trim()
    if (!isAllowedExternalHttpUrl(safeUrl)) return
    val isZhUi = Locale.getDefault().language.lowercase(Locale.ROOT).startsWith("zh")
    val host = try { (Uri.parse(safeUrl).host ?: "").trim() } catch (_: Throwable) { "" }
    val label = (title ?: "").trim().ifBlank { host }.ifBlank { "Fynexo" }.take(28)
    var bmp: Bitmap? = null
    try {
      val sm = getSystemService(ShortcutManager::class.java)
      if (sm == null || !sm.isRequestPinShortcutSupported) {
        Toast.makeText(
          this,
          if (isZhUi) "当前桌面不支持创建快捷方式" else "Launcher does not support pinned shortcuts",
          Toast.LENGTH_SHORT
        ).show()
        return
      }
      bmp = Bitmap.createBitmap(192, 192, Bitmap.Config.ARGB_8888)
      val canvas = Canvas(bmp)
      val bgPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = parseColorSafe(lastThemeBgHex, 0xFF0D0E12.toInt())
      }
      canvas.drawRoundRect(RectF(8f, 8f, 184f, 184f), 44f, 44f, bgPaint)
      val accentPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = 0xFF5E6AD2.toInt()
        style = Paint.Style.STROKE
        strokeWidth = 6f
      }
      canvas.drawRoundRect(RectF(12f, 12f, 180f, 180f), 40f, 40f, accentPaint)
      val initial = label.firstOrNull { it.isLetterOrDigit() }?.uppercaseChar()?.toString() ?: "F"
      val textPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = Color.WHITE
        textSize = 84f
        textAlign = Paint.Align.CENTER
        isFakeBoldText = true
      }
      val fm = textPaint.fontMetrics
      val baseline = 96f - (fm.ascent + fm.descent) / 2f
      canvas.drawText(initial, 96f, baseline, textPaint)

      val launchIntent = Intent(this, MainActivity::class.java).apply {
        action = Intent.ACTION_VIEW
        data = Uri.parse(safeUrl)
      }
      val id = "fynexo_pin_" + safeUrl.hashCode().toUInt().toString(16)
      val info = ShortcutInfo.Builder(this, id)
        .setShortLabel(label)
        .setLongLabel(label)
        .setIcon(Icon.createWithBitmap(bmp))
        .setIntent(launchIntent)
        .build()
      val requested = sm.requestPinShortcut(info, null)
      Toast.makeText(
        this,
        if (requested) {
          if (isZhUi) "已请求添加「$label」到手机桌面" else "Adding \"$label\" to home screen"
        } else {
          if (isZhUi) "桌面已存在该快捷方式或被系统拦截" else "Shortcut already pinned or blocked by launcher"
        },
        Toast.LENGTH_SHORT
      ).show()
    } catch (_: Throwable) {
      Toast.makeText(
        this,
        if (isZhUi) "创建桌面快捷方式失败" else "Failed to pin shortcut",
        Toast.LENGTH_SHORT
      ).show()
    } finally {
      try { bmp?.recycle() } catch (_: Throwable) {}
    }
  }

  fun getNavHistoryJsonOnUi(): String {
    val root = JSONObject()
    val items = JSONArray()
    var curIdx = -1
    try {
      val wv = resolveActiveWebView()
      val list = wv?.copyBackForwardList()
      if (list != null) {
        curIdx = list.currentIndex
        for (i in 0 until list.size) {
          val it = list.getItemAtIndex(i) ?: continue
          val u = (it.url ?: "").trim()
          if (u.isEmpty()) continue
          items.put(JSONObject().apply {
            put("index", i)
            put("offset", i - curIdx)
            put("title", (it.title ?: "").trim().ifEmpty { u })
            put("url", u)
          })
        }
      }
    } catch (_: Throwable) {}
    root.put("currentIndex", curIdx)
    root.put("items", items)
    return root.toString()
  }

  fun goBackOrForwardNative(steps: Int) {
    if (steps == 0) return
    val wv = resolveActiveWebView() ?: return
    try {
      if (wv.canGoBackOrForward(steps)) {
        wv.goBackOrForward(steps)
        wv.postDelayed({ syncActiveWebViewNavState(force = true) }, 120L)
      }
    } catch (_: Throwable) {}
  }

  fun readClipboardUrlNative(): String {
    return try {
      val cm = getSystemService(Context.CLIPBOARD_SERVICE) as? ClipboardManager ?: return ""
      if (!cm.hasPrimaryClip()) return ""
      val desc = cm.primaryClipDescription ?: return ""
      val isText = desc.hasMimeType(ClipDescription.MIMETYPE_TEXT_PLAIN) ||
        desc.hasMimeType(ClipDescription.MIMETYPE_TEXT_HTML)
      if (!isText) return ""
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
        if (desc.classificationStatus == ClipDescription.CLASSIFICATION_COMPLETE &&
          desc.getConfidenceScore(TextClassifier.TYPE_URL) < 0.5f
        ) {
          return ""
        }
      }
      val clip = cm.primaryClip ?: return ""
      if (clip.itemCount <= 0) return ""
      val rawText = clip.getItemAt(0)?.text?.toString()?.trim() ?: return ""
      if (rawText.length > 2048 || rawText.contains('\n') || rawText.contains('\r')) return ""
      if (isAllowedExternalHttpUrl(rawText)) rawText else ""
    } catch (_: Throwable) {
      ""
    }
  }

  fun saveWebArchiveNative(suggestedTitle: String?) {
    val wv = resolveActiveWebView() ?: return
    val capturedUrl = (wv.url ?: "").trim()
    val isZhUi = Locale.getDefault().language.lowercase(Locale.ROOT).startsWith("zh")
    val safeStem = sanitizeDownloadFileName((suggestedTitle ?: "page").trim().ifEmpty { "page" }.take(64))
      .removeSuffix(".mhtml")
      .trim('.')
      .ifEmpty { "page" }
    val fileName = "$safeStem.mhtml"
    val tmpFile = File(cacheDir, "fynexo_archive_${System.currentTimeMillis()}.mhtml")
    try {
      wv.saveWebArchive(tmpFile.absolutePath, false) { savedPath ->
        ioExecutor.execute {
          var ok = false
          var sizeBytes = 0L
          val f = if (!savedPath.isNullOrBlank()) File(savedPath) else tmpFile
          try {
            if (f.isFile && f.length() > 0L) {
              sizeBytes = f.length()
              ok = publishFileToDownloads(fileName, "multipart/related", f)
            }
          } catch (_: Throwable) {
          } finally {
            try { f.delete() } catch (_: Throwable) {}
            if (f.absolutePath != tmpFile.absolutePath) {
              try { tmpFile.delete() } catch (_: Throwable) {}
            }
          }
          runOnUiThread {
            if (isFinishing || isDestroyed) return@runOnUiThread
            if (ok) {
              reportDownloadToRust(fileName, capturedUrl, sizeBytes, "completed", 0L)
              Toast.makeText(
                this,
                if (isZhUi) "已离线归档：$fileName" else "Saved offline archive: $fileName",
                Toast.LENGTH_SHORT
              ).show()
            } else {
              Toast.makeText(
                this,
                if (isZhUi) "离线归档失败" else "Offline archive failed",
                Toast.LENGTH_SHORT
              ).show()
            }
          }
        }
      }
    } catch (_: Throwable) {
      try { tmpFile.delete() } catch (_: Throwable) {}
      Toast.makeText(this, if (isZhUi) "离线归档失败" else "Offline archive failed", Toast.LENGTH_SHORT).show()
    }
  }

  private fun speakChunksWithEngine(engine: TextToSpeech, text: String, rate: Float, bridgeToken: String?) {
    try {
      val hasCjk = text.any { it.code in 0x4E00..0x9FFF }
      engine.language = if (hasCjk) Locale.SIMPLIFIED_CHINESE else Locale.US
      engine.setSpeechRate(rate)
      ttsBridgeToken = bridgeToken
      engine.setOnUtteranceProgressListener(object : UtteranceProgressListener() {
        override fun onStart(utteranceId: String?) {}
        override fun onDone(utteranceId: String?) {
          if (utteranceId != null && utteranceId == ttsFinalUtteranceId) {
            ttsFinalUtteranceId = null
            notifyTtsDoneToJs(ttsBridgeToken)
          }
        }
        @Deprecated("Deprecated in Java")
        override fun onError(utteranceId: String?) {
          ttsFinalUtteranceId = null
          notifyTtsDoneToJs(ttsBridgeToken)
        }
        override fun onError(utteranceId: String?, errorCode: Int) {
          ttsFinalUtteranceId = null
          notifyTtsDoneToJs(ttsBridgeToken)
        }
      })
      engine.stop()
      val maxChunk = TextToSpeech.getMaxSpeechInputLength().coerceIn(500, 3400)
      var offset = 0
      var first = true
      var lastId: String? = null
      val seq = SystemClock.uptimeMillis()
      while (offset < text.length) {
        val end = (offset + maxChunk).coerceAtMost(text.length)
        val slice = text.substring(offset, end)
        val mode = if (first) TextToSpeech.QUEUE_FLUSH else TextToSpeech.QUEUE_ADD
        val uid = "fnx_tts_${seq}_$offset"
        lastId = uid
        engine.speak(slice, mode, null, uid)
        first = false
        offset = end
      }
      ttsFinalUtteranceId = lastId
    } catch (_: Throwable) {
      ttsFinalUtteranceId = null
      notifyTtsDoneToJs(bridgeToken)
    }
  }

  fun ttsSpeakNative(rawText: String?, rate: Float, bridgeToken: String?) {
    val clean = (rawText ?: "").trim()
    if (clean.isEmpty()) return
    val clampedRate = rate.coerceIn(0.6f, 2.2f)
    val existing = ttsEngine
    if (existing != null && ttsReady) {
      speakChunksWithEngine(existing, clean, clampedRate, bridgeToken)
      return
    }
    pendingTtsSpeak = Triple(clean, clampedRate, bridgeToken)
    if (existing == null) {
      ttsEngine = TextToSpeech(applicationContext) { status ->
        runOnUiThread {
          if (isFinishing || isDestroyed) return@runOnUiThread
          if (status == TextToSpeech.SUCCESS) {
            ttsReady = true
            val p = pendingTtsSpeak
            pendingTtsSpeak = null
            val eng = ttsEngine
            if (p != null && eng != null) {
              speakChunksWithEngine(eng, p.first, p.second, p.third)
            }
          } else {
            val tok = pendingTtsSpeak?.third ?: bridgeToken
            pendingTtsSpeak = null
            try { ttsEngine?.shutdown() } catch (_: Throwable) {}
            ttsEngine = null
            ttsReady = false
            notifyTtsDoneToJs(tok)
          }
        }
      }
    }
  }

  fun ttsStopNative() {
    pendingTtsSpeak = null
    ttsFinalUtteranceId = null
    try { ttsEngine?.stop() } catch (_: Throwable) {}
  }

  fun authenticateBiometricNative(
    reqId: Long,
    title: String?,
    subtitle: String?,
    bridgeToken: String?
  ) {
    val tok = bridgeToken ?: return
    val replied = AtomicBoolean(false)
    val reply = { ok: Boolean, reason: String ->
      if (replied.compareAndSet(false, true)) {
        val rJson = JSONObject.quote(reason)
        val tJson = JSONObject.quote(tok)
        runOnUiThread {
          if (isFinishing || isDestroyed) return@runOnUiThread
          resolveActiveWebView()?.evaluateJavascript(
            "window.__fynexo_on_biometric_result__ && window.__fynexo_on_biometric_result__($reqId, ${if (ok) "true" else "false"}, $rJson, $tJson);",
            null
          )
        }
      }
    }
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.P) {
      reply(true, "unsupported_api")
      return
    }
    runOnUiThread {
      if (isFinishing || isDestroyed) {
        reply(false, "activity_destroyed")
        return@runOnUiThread
      }
      try {
        val safeTitle = (title ?: "Verify identity").trim().ifEmpty { "Verify identity" }
        val safeSub = (subtitle ?: "").trim()
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
          val bm = getSystemService(BiometricManager::class.java)
          val authTypes = BiometricManager.Authenticators.BIOMETRIC_WEAK or BiometricManager.Authenticators.DEVICE_CREDENTIAL
          val can = bm?.canAuthenticate(authTypes) ?: BiometricManager.BIOMETRIC_ERROR_NO_HARDWARE
          if (can != BiometricManager.BIOMETRIC_SUCCESS) {
            reply(true, "not_enrolled")
            return@runOnUiThread
          }
          val builder = BiometricPrompt.Builder(this)
            .setTitle(safeTitle)
            .setAllowedAuthenticators(authTypes)
          if (safeSub.isNotEmpty()) builder.setSubtitle(safeSub)
          builder.build().authenticate(
            CancellationSignal(),
            mainExecutor,
            object : BiometricPrompt.AuthenticationCallback() {
              override fun onAuthenticationSucceeded(result: BiometricPrompt.AuthenticationResult?) {
                reply(true, "ok")
              }
              override fun onAuthenticationError(errorCode: Int, errString: CharSequence?) {
                reply(false, errString?.toString() ?: "cancelled")
              }
              override fun onAuthenticationFailed() {}
            }
          )
        } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
          @Suppress("DEPRECATION")
          val builder = BiometricPrompt.Builder(this)
            .setTitle(safeTitle)
            .setDeviceCredentialAllowed(true)
          if (safeSub.isNotEmpty()) builder.setSubtitle(safeSub)
          builder.build().authenticate(
            CancellationSignal(),
            mainExecutor,
            object : BiometricPrompt.AuthenticationCallback() {
              override fun onAuthenticationSucceeded(result: BiometricPrompt.AuthenticationResult?) {
                reply(true, "ok")
              }
              override fun onAuthenticationError(errorCode: Int, errString: CharSequence?) {
                if (errorCode == BiometricPrompt.BIOMETRIC_ERROR_NO_BIOMETRICS ||
                  errorCode == BiometricPrompt.BIOMETRIC_ERROR_HW_NOT_PRESENT ||
                  errorCode == BiometricPrompt.BIOMETRIC_ERROR_HW_UNAVAILABLE ||
                  errorCode == BiometricPrompt.BIOMETRIC_ERROR_NO_DEVICE_CREDENTIAL
                ) {
                  reply(true, "not_enrolled")
                } else {
                  reply(false, errString?.toString() ?: "cancelled")
                }
              }
              override fun onAuthenticationFailed() {}
            }
          )
        } else {
          @Suppress("DEPRECATION")
          val builder = BiometricPrompt.Builder(this)
            .setTitle(safeTitle)
            .setNegativeButton("Cancel", mainExecutor) { _, _ -> reply(false, "cancelled") }
          if (safeSub.isNotEmpty()) builder.setSubtitle(safeSub)
          builder.build().authenticate(
            CancellationSignal(),
            mainExecutor,
            object : BiometricPrompt.AuthenticationCallback() {
              override fun onAuthenticationSucceeded(result: BiometricPrompt.AuthenticationResult?) {
                reply(true, "ok")
              }
              override fun onAuthenticationError(errorCode: Int, errString: CharSequence?) {
                if (errorCode == BiometricPrompt.BIOMETRIC_ERROR_NO_BIOMETRICS ||
                  errorCode == BiometricPrompt.BIOMETRIC_ERROR_HW_NOT_PRESENT ||
                  errorCode == BiometricPrompt.BIOMETRIC_ERROR_HW_UNAVAILABLE
                ) {
                  reply(true, "not_enrolled")
                } else {
                  reply(false, errString?.toString() ?: "cancelled")
                }
              }
              override fun onAuthenticationFailed() {}
            }
          )
        }
      } catch (_: Throwable) {
        reply(false, "error")
      }
    }
  }

  fun forceSyncRuntimeSettings() {
    fynexoClient?.syncRuntimeSettings(resolveActiveWebView(), force = true)
  }

  fun lookupSitePermissionPolicy(rawOrigin: String?, kind: String): String {
    val parsed = try {
      Uri.parse(rawOrigin ?: "")
    } catch (_: Throwable) {
      null
    }
    val scheme = (parsed?.scheme ?: "").trim().lowercase(Locale.ROOT)
    val host = (parsed?.host ?: "").trim().lowercase(Locale.ROOT)
    if (host.isEmpty()) return "ask"
    val port = parsed?.port ?: -1
    val defaultPort = (scheme == "https" && port == 443) || (scheme == "http" && port == 80)
    val originKey = if (scheme.isNotEmpty()) {
      if (port > 0 && !defaultPort) "$scheme://$host:$port" else "$scheme://$host"
    } else {
      ""
    }
    val map = fynexoClient?.cachedSitePermissions ?: return "ask"
    val perSite = (if (originKey.isNotEmpty()) map[originKey] else null) ?: map[host] ?: return "ask"
    return perSite[kind.lowercase(Locale.ROOT)]?.lowercase(Locale.ROOT) ?: "ask"
  }

  fun isInternalActiveOrigin(): Boolean {
    val raw = (resolveActiveWebView()?.url ?: "").trim().lowercase(Locale.ROOT)
    if (raw.startsWith("fynexo://")) return true
    val rest = when {
      raw.startsWith("http://") -> raw.removePrefix("http://")
      raw.startsWith("https://") -> raw.removePrefix("https://")
      else -> return false
    }
    val host = rest
      .substringBefore('/')
      .substringBefore('?')
      .substringBefore('#')
      .substringBefore(':')
    return host == "fynexo.localhost"
  }

  companion object {
    // Process-wide secret so Activity configuration/lifecycle recreations stay aligned with Rust's OnceLock.
    private val PROCESS_BRIDGE_SECRET: String by lazy {
      val bytes = ByteArray(16)
      java.security.SecureRandom().nextBytes(bytes)
      bytes.joinToString("") { "%02x".format(it) }
    }
    private val PROCESS_BRIDGE_SECRET_BYTES: ByteArray by lazy {
      PROCESS_BRIDGE_SECRET.toByteArray(Charsets.UTF_8)
    }
    private val FEAT_ALGORITHMIC_DARKENING: Boolean by lazy {
      try { WebViewFeature.isFeatureSupported(WebViewFeature.ALGORITHMIC_DARKENING) } catch (_: Throwable) { false }
    }
    private val FEAT_FORCE_DARK: Boolean by lazy {
      try { WebViewFeature.isFeatureSupported(WebViewFeature.FORCE_DARK) } catch (_: Throwable) { false }
    }
    private val FEAT_FORCE_DARK_STRATEGY: Boolean by lazy {
      try { WebViewFeature.isFeatureSupported(WebViewFeature.FORCE_DARK_STRATEGY) } catch (_: Throwable) { false }
    }
  }

  fun verifyBridgeToken(candidate: String?): Boolean {
    if (candidate.isNullOrEmpty()) return false
    return java.security.MessageDigest.isEqual(
      candidate.toByteArray(Charsets.UTF_8),
      PROCESS_BRIDGE_SECRET_BYTES,
    )
  }

  override fun onCreate(savedInstanceState: Bundle?) {
    // Restore persisted theme polarity from SharedPreferences so DayNight matches Fynexo's palette
    // without recreating the Activity or misclassifying custom light themes.
    val uiPrefs = try {
      getSharedPreferences("fynexo_ui_prefs", Context.MODE_PRIVATE)
    } catch (_: Throwable) {
      null
    }
    val initialLight = uiPrefs?.getBoolean("last_theme_is_light", false) ?: false
    val initialBgHex = normalizeHexColor(uiPrefs?.getString("last_theme_bg", "#0D0E12"), "#0D0E12")
    val initialBgColor = parseColorSafe(initialBgHex, 0xFF0D0E12.toInt())
    lastThemeIsLight = initialLight
    lastThemeBgHex = initialBgHex
    delegate.localNightMode = if (initialLight) {
      AppCompatDelegate.MODE_NIGHT_NO
    } else {
      AppCompatDelegate.MODE_NIGHT_YES
    }

    // Pass formal Android internal filesDir and process-wide bridge token to Rust before native engine boots
    try {
      Os.setenv("FYNEXO_DATA_DIR", filesDir.absolutePath, true)
      Os.setenv("FYNEXO_ANDROID_BRIDGE_TOKEN", PROCESS_BRIDGE_SECRET, true)
    } catch (_: Throwable) {}

    WindowCompat.setDecorFitsSystemWindows(window, false)
    @Suppress("DEPRECATION")
    window.statusBarColor = initialBgColor
    @Suppress("DEPRECATION")
    window.navigationBarColor = initialBgColor
    window.decorView.setBackgroundColor(initialBgColor)
    WindowInsetsControllerCompat(window, window.decorView).apply {
      isAppearanceLightStatusBars = initialLight
      isAppearanceLightNavigationBars = initialLight
    }

    super.onCreate(savedInstanceState)

    extractHttpUrlFromIntent(intent)?.let { url ->
      pendingExternalUrl = url
    }

    val contentView: View = findViewById(android.R.id.content)
    ViewCompat.setOnApplyWindowInsetsListener(contentView) { view, windowInsets ->
      val insets = windowInsets.getInsets(
        WindowInsetsCompat.Type.systemBars()
          or WindowInsetsCompat.Type.displayCutout()
          or WindowInsetsCompat.Type.ime()
      )
      if (
        view.paddingLeft != insets.left ||
        view.paddingTop != insets.top ||
        view.paddingRight != insets.right ||
        view.paddingBottom != insets.bottom
      ) {
        view.setPadding(insets.left, insets.top, insets.right, insets.bottom)
      }
      val imeVisible = windowInsets.isVisible(WindowInsetsCompat.Type.ime())
      if (imeVisible != lastImeVisible) {
        lastImeVisible = imeVisible
        resolveActiveWebView()?.let { wv ->
          wv.post {
            wv.evaluateJavascript(
              "window.__fynexo_on_ime_inset__ && window.__fynexo_on_ime_inset__(${if (imeVisible) "true" else "false"})",
              null
            )
          }
        }
      }
      WindowInsetsCompat.CONSUMED
    }

    // System Back Gesture / Hardware Back Key Interception (Fullscreen -> Overlays -> Active WebView History -> Exit)
    onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
      override fun handleOnBackPressed() {
        if (hideFullscreenCustomView()) {
          return
        }
        val now = SystemClock.uptimeMillis()
        if (backPressInFlight || now - lastHistoryNavMs < 220L) {
          return
        }
        val currentWebView = resolveActiveWebView()
        if (currentWebView == null) {
          isEnabled = false
          onBackPressedDispatcher.onBackPressed()
          isEnabled = true
          return
        }
        backPressInFlight = true
        pendingBackFallback?.let { currentWebView.removeCallbacks(it) }
        val handled = AtomicBoolean(false)
        val performWebViewBackOrExit = {
          backPressInFlight = false
          pendingBackFallback = null
          if (!isFinishing && !isDestroyed) {
            val canBack = try { currentWebView.canGoBack() } catch (_: Throwable) { false }
            if (canBack) {
              lastHistoryNavMs = SystemClock.uptimeMillis()
              try {
                currentWebView.stopLoading()
                currentWebView.goBack()
              } catch (_: Throwable) {}
              syncActiveWebViewNavState()
            } else {
              isEnabled = false
              onBackPressedDispatcher.onBackPressed()
              isEnabled = true
            }
          }
        }
        val fallbackBack = Runnable {
          if (handled.compareAndSet(false, true)) {
            performWebViewBackOrExit()
          }
        }
        pendingBackFallback = fallbackBack
        currentWebView.postDelayed(fallbackBack, 180L)
        try {
          currentWebView.evaluateJavascript(
            "(window.__fynexo_handle_back__ && window.__fynexo_handle_back__()) ? '1' : '0'"
          ) { res ->
            currentWebView.removeCallbacks(fallbackBack)
            if (!handled.compareAndSet(false, true)) {
              return@evaluateJavascript
            }
            if (res == "\"1\"" || res == "1" || res == "true") {
              backPressInFlight = false
              pendingBackFallback = null
              return@evaluateJavascript
            }
            performWebViewBackOrExit()
          }
        } catch (_: Throwable) {
          currentWebView.removeCallbacks(fallbackBack)
          if (handled.compareAndSet(false, true)) {
            performWebViewBackOrExit()
          }
        }
      }
    })

    val receiver = object : BroadcastReceiver() {
      override fun onReceive(context: Context?, intent: Intent?) {
        if (intent?.action == DownloadManager.ACTION_DOWNLOAD_COMPLETE) {
          val dmId = intent.getLongExtra(DownloadManager.EXTRA_DOWNLOAD_ID, -1L)
          if (dmId > 0L) {
            handleSystemDownloadComplete(dmId)
          }
        }
      }
    }
    try {
      ContextCompat.registerReceiver(
        this,
        receiver,
        IntentFilter(DownloadManager.ACTION_DOWNLOAD_COMPLETE),
        ContextCompat.RECEIVER_EXPORTED
      )
      downloadCompleteReceiver = receiver
    } catch (_: Throwable) {}
  }

  override fun onTrimMemory(level: Int) {
    super.onTrimMemory(level)
    @Suppress("DEPRECATION")
    if (
      level >= android.content.ComponentCallbacks2.TRIM_MEMORY_UI_HIDDEN ||
      level == android.content.ComponentCallbacks2.TRIM_MEMORY_RUNNING_LOW ||
      level == android.content.ComponentCallbacks2.TRIM_MEMORY_RUNNING_CRITICAL
    ) {
      synchronized(tabStateBundles) {
        tabStateBundles.clear()
      }
    }
  }

  override fun onDestroy() {
    hideFullscreenCustomView()
    try { ttsEngine?.stop(); ttsEngine?.shutdown() } catch (_: Throwable) {}
    ttsEngine = null
    ttsReady = false
    pendingTtsSpeak = null
    ttsFinalUtteranceId = null
    downloadCompleteReceiver?.let {
      try { unregisterReceiver(it) } catch (_: Throwable) {}
    }
    downloadCompleteReceiver = null
    pendingDmDownloads.clear()
    tabStateBundles.clear()
    try {
      resolveActiveWebView()?.let { wv ->
        wv.stopLoading()
        wv.removeJavascriptInterface("__fynexo_android__")
      }
    } catch (_: Throwable) {}
    try { suggestExecutor.shutdownNow() } catch (_: Throwable) {}
    try { ioExecutor.shutdownNow() } catch (_: Throwable) {}
    super.onDestroy()
  }

  override fun onNewIntent(intent: Intent) {
    super.onNewIntent(intent)
    setIntent(intent)
    val url = extractHttpUrlFromIntent(intent) ?: return
    val wv = resolveActiveWebView()
    if (wv != null) {
      wv.post {
        try {
          if (!isNewTabActiveOrigin() && wv is RustWebView) {
            val msg = """{"type":"NEW_TAB","url":${JSONObject.quote(url)},"background":false}"""
            Rust.ipc(wv.id, "fynexo://newtab", msg)
          } else {
            wv.loadUrl(url)
          }
        } catch (_: Throwable) {
          try {
            wv.loadUrl(url)
          } catch (_: Throwable) {}
        }
      }
    } else {
      pendingExternalUrl = url
    }
  }

  override fun onWebViewCreate(webView: WebView) {
    super.onWebViewCreate(webView)
    activeWebViewRef = WeakReference(webView)
    if (webView is RustWebView) {
      activeWebViewId = webView.id
    }
    try {
      WebView.setWebContentsDebuggingEnabled(isDebuggableBuild())
    } catch (_: Throwable) {}
    webView.addJavascriptInterface(FynexoAndroidBridge(this), "__fynexo_android__")
    webView.setBackgroundColor(parseColorSafe(lastThemeBgHex, 0xFF0D0E12.toInt()))
    webView.setLayerType(View.LAYER_TYPE_NONE, null)
    webView.overScrollMode = View.OVER_SCROLL_NEVER
    webView.isVerticalScrollBarEnabled = false
    webView.isHorizontalScrollBarEnabled = false
    val baseUa = resolveGenuineMobileUa()
    webView.settings.apply {
      useWideViewPort = true
      loadWithOverviewMode = true
      setSupportZoom(true)
      builtInZoomControls = true
      displayZoomControls = false
      setSupportMultipleWindows(true)
      textZoom = 100
      if (baseUa.isNotEmpty()) {
        userAgentString = baseUa
      }
    }
    try {
      val cm = CookieManager.getInstance()
      cm.setAcceptCookie(true)
      cm.setAcceptThirdPartyCookies(webView, true)
    } catch (_: Throwable) {}
    try {
      if (WebViewFeature.isFeatureSupported(WebViewFeature.REQUESTED_WITH_HEADER_ALLOW_LIST)) {
        WebSettingsCompat.setRequestedWithHeaderOriginAllowList(webView.settings, emptySet())
      }
    } catch (_: Throwable) {}
    applyWebViewUserAgentMetadata(webView, isDesktop = false)
    applyWebViewColorScheme(webView, !lastThemeIsLight)

    // Native System DownloadManager Integration (Cookies + UA + Status Notification)
    webView.setDownloadListener { url, userAgent, contentDisposition, mimeType, _ ->
      if (url.isNullOrBlank() || (!url.startsWith("http://") && !url.startsWith("https://"))) {
        return@setDownloadListener
      }
      try {
        val fileName = sanitizeDownloadFileName(URLUtil.guessFileName(url, contentDisposition, mimeType))
        val request = DownloadManager.Request(Uri.parse(url)).apply {
          setMimeType(mimeType)
          CookieManager.getInstance().getCookie(url)?.let { cookie ->
            addRequestHeader("Cookie", cookie)
          }
          if (!userAgent.isNullOrBlank()) {
            addRequestHeader("User-Agent", userAgent)
          }
          setTitle(fileName)
          setDescription("Fynexo download")
          setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED)
          setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, fileName)
        }
        val dm = getSystemService(Context.DOWNLOAD_SERVICE) as DownloadManager
        val dmId = dm.enqueue(request)
        trackSystemDownload(dmId, fileName, url)
        Toast.makeText(this@MainActivity, "Downloading $fileName", Toast.LENGTH_SHORT).show()
      } catch (_: Throwable) {
        Toast.makeText(this@MainActivity, "Download failed", Toast.LENGTH_SHORT).show()
      }
    }

    // 3. Wrap RustWebViewClient & RustWebChromeClient after wry finishes attaching them on the UI looper
    webView.post {
      val baseClient = webView.webViewClient
      if (baseClient !is FynexoWebViewClient) {
        val client = FynexoWebViewClient(baseClient, this@MainActivity, baseUa)
        fynexoClient = client
        webView.webViewClient = client
        client.syncRuntimeSettings(webView, force = true)
        if (webView.progress >= 100) {
          consumePendingExternalUrl(webView)
        }
      }
      val baseChrome = webView.webChromeClient
      if (baseChrome != null && baseChrome !is FynexoWebChromeClient) {
        val chrome = FynexoWebChromeClient(baseChrome, this@MainActivity)
        fynexoChromeClient = chrome
        webView.webChromeClient = chrome
      }
    }
  }

  private fun normalizeTabUrlForState(raw: String?): String {
    val s = (raw ?: "").trim()
    return if (s.endsWith("/") && s.length > 8) s.dropLast(1) else s
  }

  fun switchTabStateOnUi(prevTabId: Int, nextTabId: Int, nextUrl: String) {
    val wv = resolveActiveWebView() ?: return
    val target = nextUrl.trim()
    if (target.isEmpty()) return
    val now = SystemClock.uptimeMillis()
    val allowSaveState = now - lastTabSwitchMs >= 450L
    lastTabSwitchMs = now
    try {
      try {
        wv.stopLoading()
      } catch (_: Throwable) {}
      if (allowSaveState && prevTabId > 0 && prevTabId != nextTabId) {
        val curUrl = wv.url ?: ""
        val isInternal = curUrl.startsWith("fynexo://") ||
          curUrl.startsWith("http://fynexo.localhost") ||
          curUrl.startsWith("https://fynexo.localhost")
        if (curUrl.isNotEmpty() && curUrl != "about:blank" && !isInternal) {
          val histSize = try { wv.copyBackForwardList().size } catch (_: Throwable) { 2 }
          if (histSize > 1) {
            val snapshot = Bundle()
            if (wv.saveState(snapshot) != null) {
              synchronized(tabStateBundles) {
                tabStateBundles[prevTabId] = Pair(normalizeTabUrlForState(curUrl), snapshot)
              }
            }
          }
        }
      }
      wv.clearHistory()
      val cached = synchronized(tabStateBundles) { tabStateBundles[nextTabId] }
      val normTarget = normalizeTabUrlForState(target)
      val restored = if (cached != null && cached.first == normTarget) {
        wv.restoreState(cached.second) != null
      } else {
        false
      }
      if (!restored) {
        wv.loadUrl(target)
      }
      syncActiveWebViewNavState()
    } catch (_: Throwable) {
      try {
        wv.loadUrl(target)
      } catch (_: Throwable) {}
    }
  }

  fun evictTabStateOnUi(tabId: Int) {
    if (tabId > 0) {
      synchronized(tabStateBundles) {
        tabStateBundles.remove(tabId)
      }
    }
  }
}

private class FynexoWebChromeClient(
  private val baseClient: WebChromeClient,
  private val activity: MainActivity
) : WebChromeClient() {
  private var activeGeoDialog: AlertDialog? = null
  override fun onShowCustomView(view: View?, callback: CustomViewCallback?) {
    if (view != null && callback != null) {
      activity.showFullscreenCustomView(view, callback)
    }
  }

  override fun onHideCustomView() {
    activity.hideFullscreenCustomView()
  }

  private val transparentPoster: Bitmap by lazy {
    Bitmap.createBitmap(1, 1, Bitmap.Config.ARGB_8888)
  }

  override fun getDefaultVideoPoster(): Bitmap = transparentPoster

  override fun onPermissionRequest(request: PermissionRequest?) {
    if (request == null) return
    val originStr = request.origin?.toString() ?: ""
    val host = request.origin?.host ?: originStr
    val kinds = ArrayList<String>()
    for (res in request.resources) {
      when (res) {
        PermissionRequest.RESOURCE_VIDEO_CAPTURE -> kinds.add("camera")
        PermissionRequest.RESOURCE_AUDIO_CAPTURE -> kinds.add("microphone")
      }
    }
    if (kinds.isEmpty()) {
      baseClient.onPermissionRequest(request)
      return
    }
    var anyDeny = false
    var allAllow = true
    for (k in kinds) {
      when (activity.lookupSitePermissionPolicy(originStr, k)) {
        "block", "deny" -> { anyDeny = true; allAllow = false }
        "allow" -> {}
        else -> allAllow = false
      }
    }
    if (anyDeny) {
      try { request.deny() } catch (_: Throwable) {}
      return
    }
    if (allAllow) {
      baseClient.onPermissionRequest(request)
      return
    }
    activity.runOnUiThread {
      if (activity.isFinishing || activity.isDestroyed) {
        try { request.deny() } catch (_: Throwable) {}
        return@runOnUiThread
      }
      val resolved = AtomicBoolean(false)
      try {
        val permLabel = kinds.joinToString(" / ")
        AlertDialog.Builder(activity)
          .setTitle(host.ifEmpty { "Site permission" })
          .setMessage("Allow $host to access $permLabel?")
          .setPositiveButton("Allow") { _, _ ->
            if (resolved.compareAndSet(false, true)) {
              try { baseClient.onPermissionRequest(request) } catch (_: Throwable) {}
            }
          }
          .setNegativeButton("Block") { _, _ ->
            if (resolved.compareAndSet(false, true)) {
              try { request.deny() } catch (_: Throwable) {}
            }
          }
          .setOnCancelListener {
            if (resolved.compareAndSet(false, true)) {
              try { request.deny() } catch (_: Throwable) {}
            }
          }
          .setOnDismissListener {
            if (resolved.compareAndSet(false, true)) {
              try { request.deny() } catch (_: Throwable) {}
            }
          }
          .show()
      } catch (_: Throwable) {
        if (resolved.compareAndSet(false, true)) {
          try { request.deny() } catch (_: Throwable) {}
        }
      }
    }
  }

  override fun onPermissionRequestCanceled(request: PermissionRequest?) {
    if (request != null) {
      baseClient.onPermissionRequestCanceled(request)
    }
  }

  override fun onGeolocationPermissionsShowPrompt(
    origin: String?,
    callback: GeolocationPermissions.Callback?
  ) {
    if (origin == null || callback == null) return
    when (activity.lookupSitePermissionPolicy(origin, "geolocation")) {
      "block", "deny" -> {
        callback.invoke(origin, false, false)
        return
      }
      "allow" -> {
        baseClient.onGeolocationPermissionsShowPrompt(origin, callback)
        return
      }
    }
    val host = try { Uri.parse(origin).host ?: origin } catch (_: Throwable) { origin }
    activity.runOnUiThread {
      if (activity.isFinishing || activity.isDestroyed) {
        try { callback.invoke(origin, false, false) } catch (_: Throwable) {}
        return@runOnUiThread
      }
      val resolved = AtomicBoolean(false)
      try {
        try { activeGeoDialog?.dismiss() } catch (_: Throwable) {}
        val dlg = AlertDialog.Builder(activity)
          .setTitle(host.ifEmpty { "Location permission" })
          .setMessage("Allow $host to access your location?")
          .setPositiveButton("Allow") { _, _ ->
            if (resolved.compareAndSet(false, true)) {
              baseClient.onGeolocationPermissionsShowPrompt(origin, callback)
            }
          }
          .setNegativeButton("Block") { _, _ ->
            if (resolved.compareAndSet(false, true)) {
              callback.invoke(origin, false, false)
            }
          }
          .setOnCancelListener {
            if (resolved.compareAndSet(false, true)) {
              callback.invoke(origin, false, false)
            }
          }
          .setOnDismissListener {
            activeGeoDialog = null
            if (resolved.compareAndSet(false, true)) {
              callback.invoke(origin, false, false)
            }
          }
          .show()
        activeGeoDialog = dlg
      } catch (_: Throwable) {
        if (resolved.compareAndSet(false, true)) {
          callback.invoke(origin, false, false)
        }
      }
    }
  }

  override fun onGeolocationPermissionsHidePrompt() {
    activity.runOnUiThread {
      try { activeGeoDialog?.dismiss() } catch (_: Throwable) {}
      activeGeoDialog = null
    }
    baseClient.onGeolocationPermissionsHidePrompt()
  }

  override fun onShowFileChooser(
    webView: WebView?,
    filePathCallback: ValueCallback<Array<Uri>>?,
    fileChooserParams: FileChooserParams?
  ): Boolean {
    if (webView == null || filePathCallback == null || fileChooserParams == null) return false
    return baseClient.onShowFileChooser(webView, filePathCallback, fileChooserParams)
  }

  override fun onJsAlert(view: WebView?, url: String?, message: String?, result: JsResult?): Boolean {
    if (view == null || result == null) return false
    return baseClient.onJsAlert(view, url ?: "", message ?: "", result)
  }

  override fun onJsConfirm(view: WebView?, url: String?, message: String?, result: JsResult?): Boolean {
    if (view == null || result == null) return false
    return baseClient.onJsConfirm(view, url ?: "", message ?: "", result)
  }

  override fun onJsPrompt(
    view: WebView?,
    url: String?,
    message: String?,
    defaultValue: String?,
    result: JsPromptResult?
  ): Boolean {
    if (view == null || result == null) return false
    return baseClient.onJsPrompt(view, url ?: "", message ?: "", defaultValue ?: "", result)
  }

  override fun onJsBeforeUnload(view: WebView?, url: String?, message: String?, result: JsResult?): Boolean {
    if (view == null || result == null) return false
    return baseClient.onJsBeforeUnload(view, url ?: "", message ?: "", result)
  }

  override fun onConsoleMessage(consoleMessage: ConsoleMessage?): Boolean {
    if (consoleMessage == null) return false
    if (!activity.isDebuggableBuild()) return true
    return baseClient.onConsoleMessage(consoleMessage)
  }

  override fun onReceivedTitle(view: WebView?, title: String?) {
    if (view != null && title != null) {
      baseClient.onReceivedTitle(view, title)
    }
  }

  override fun onReceivedIcon(view: WebView?, icon: Bitmap?) {
    if (view != null && icon != null) {
      baseClient.onReceivedIcon(view, icon)
    }
  }

  override fun onProgressChanged(view: WebView?, newProgress: Int) {
    if (view != null) {
      baseClient.onProgressChanged(view, newProgress)
    }
  }

  override fun onCreateWindow(
    view: WebView?,
    isDialog: Boolean,
    isUserGesture: Boolean,
    resultMsg: Message?
  ): Boolean {
    if (view == null || resultMsg == null) return false
    val transport = resultMsg.obj as? WebView.WebViewTransport ?: return false
    return try {
      val tempWv = WebView(activity)
      val routedFlag = AtomicBoolean(false)
      tempWv.webViewClient = object : WebViewClient() {
        private fun routeUrl(targetUrl: String?) {
          val u = (targetUrl ?: "").trim()
          if (u.startsWith("http://") || u.startsWith("https://")) {
            if (!routedFlag.compareAndSet(false, true)) return
            val targetHost = try { Uri.parse(u).host ?: "" } catch (_: Throwable) { "" }
            if (targetHost.isNotEmpty() && FynexoWebViewClient.isBlockedAdHost(targetHost)) {
              tempWv.post {
                try { tempWv.stopLoading(); tempWv.destroy() } catch (_: Throwable) {}
              }
              return
            }
            if (view is RustWebView) {
              val msg = """{"type":"NEW_TAB","url":${JSONObject.quote(u)},"background":false}"""
              try {
                Rust.ipc(view.id, "fynexo://newtab", msg)
              } catch (_: Throwable) {
                view.loadUrl(u)
              }
            } else {
              view.loadUrl(u)
            }
            tempWv.post {
              try { tempWv.stopLoading(); tempWv.destroy() } catch (_: Throwable) {}
            }
          }
        }
        override fun shouldOverrideUrlLoading(v: WebView?, req: WebResourceRequest?): Boolean {
          routeUrl(req?.url?.toString())
          return true
        }
        @Suppress("DEPRECATION")
        override fun shouldOverrideUrlLoading(v: WebView?, url: String?): Boolean {
          routeUrl(url)
          return true
        }
        override fun onPageStarted(v: WebView?, url: String?, favicon: Bitmap?) {
          routeUrl(url)
        }
      }
      tempWv.postDelayed({
        if (routedFlag.compareAndSet(false, true)) {
          try { tempWv.stopLoading(); tempWv.destroy() } catch (_: Throwable) {}
        }
      }, 5000L)
      transport.webView = tempWv
      resultMsg.sendToTarget()
      true
    } catch (_: Throwable) {
      baseClient.onCreateWindow(view, isDialog, isUserGesture, resultMsg)
    }
  }

  override fun onCloseWindow(window: WebView?) {
    if (window != null) {
      baseClient.onCloseWindow(window)
    }
  }
}

private class FynexoWebViewClient(
  private val baseClient: WebViewClient,
  private val activity: MainActivity,
  private val systemDefaultUa: String
) : WebViewClient() {

  private fun resolveDataFile(cleanName: String, legacyName: String): File {
    val clean = File(activity.filesDir, cleanName)
    val legacy = File(activity.filesDir, legacyName)
    val cleanExists = clean.exists()
    val legacyExists = legacy.exists()
    return when {
      cleanExists && legacyExists ->
        if (legacy.lastModified() > clean.lastModified()) legacy else clean
      cleanExists -> clean
      legacyExists -> legacy
      else -> clean
    }
  }

  @Volatile
  private var cachedAdblockEnabled: Boolean = true

  @Volatile
  private var cachedStrictThirdParty: Boolean = false

  @Volatile
  internal var cachedTranslateProvider: String = "auto"

  @Volatile
  internal var cachedSitePermissions: Map<String, Map<String, String>> = emptyMap()

  @Volatile
  private var cachedCustomBlocked: Set<String> = emptySet()

  @Volatile
  private var cachedWhitelisted: Set<String> = emptySet()

  @Volatile
  private var activeMainFrameHost: String = ""

  @Volatile
  private var activeMainFrameExempt: Boolean = false

  @Volatile
  private var lastAppliedUa: String = systemDefaultUa

  @Volatile
  private var manualUaOverrideUntilMs: Long = 0L

  private fun isLocalDevHostLower(lower: String): Boolean {
    if (lower.isEmpty() || lower == "fynexo.localhost") return false
    if (
      lower == "localhost" ||
      lower == "0.0.0.0" ||
      lower == "::1" ||
      lower == "[::1]" ||
      lower.endsWith(".localhost") ||
      lower.endsWith(".local") ||
      lower.endsWith(".test")
    ) {
      return true
    }
    if (lower.startsWith("127.") || lower.startsWith("10.") || lower.startsWith("192.168.")) {
      return true
    }
    if (lower.startsWith("172.")) {
      val second = lower.substring(4).substringBefore('.').toIntOrNull()
      if (second != null && second in 16..31) return true
    }
    return false
  }

  private fun updateMainFrameHost(rawHost: String) {
    val lower = rawHost.trimEnd('.').lowercase(Locale.ROOT)
    activeMainFrameHost = lower
    activeMainFrameExempt = lower.isNotEmpty() && (
      lower == "fynexo.localhost" ||
      isLocalDevHostLower(lower) ||
      isGoogleAuthHostLower(lower) ||
      matchesDomainSetLower(lower, cachedWhitelisted)
    )
  }

  fun overrideAppliedUa(ua: String) {
    lastAppliedUa = ua
    manualUaOverrideUntilMs = System.currentTimeMillis() + 3000L
  }

  private val configRefreshInFlight = AtomicBoolean(false)

  @Volatile
  private var lastAllowEval: Boolean? = null

  @Volatile
  private var lastConfigCheckMs: Long = 0L

  @Volatile
  private var lastConfigMtime: Long = -1L

  @Volatile
  private var lastAdblockMtime: Long = -1L

  @Volatile
  private var lastPermissionsMtime: Long = -1L

  fun syncRuntimeSettings(view: WebView?, force: Boolean = false): Boolean {
    val now = System.currentTimeMillis()
    if (!force && now - lastConfigCheckMs < 1200L) {
      return cachedAdblockEnabled
    }
    if (configRefreshInFlight.compareAndSet(false, true)) {
      lastConfigCheckMs = now
      val viewRef = if (view != null) WeakReference(view) else null
      activity.ioExecutor.execute {
        try {
          refreshRuntimeSettingsFromDisk(viewRef?.get(), force)
        } finally {
          configRefreshInFlight.set(false)
        }
      }
    }
    return cachedAdblockEnabled
  }

  private fun refreshRuntimeSettingsFromDisk(view: WebView?, force: Boolean) {
    val nowLocked = System.currentTimeMillis()
    try {
      val configFile = resolveDataFile("config.json", "fynexo_config.json")
      if (configFile.exists()) {
        val mtime = configFile.lastModified()
        if (force || mtime != lastConfigMtime) {
          val json = JSONObject(configFile.readText())
          lastConfigMtime = mtime
          cachedAdblockEnabled = json.optBoolean("adblock", true)
          cachedStrictThirdParty = json.optBoolean("adblock_strict_third_party", false)
          cachedTranslateProvider = json.optString("translate_provider", "auto").lowercase(Locale.ROOT)
          val allowEval = json.optBoolean("allow_page_eval", false)

          val uaMode = json.optString("user_agent_mode", "default").lowercase(Locale.ROOT)
          val customUa = json.optString("custom_user_agent", "").trim()
          val resolvedUa = when (uaMode) {
            "desktop" -> DESKTOP_CHROME_UA
            "mobile" -> systemDefaultUa.ifEmpty { MOBILE_CHROME_UA }
            "custom" -> if (customUa.isNotEmpty()) customUa else systemDefaultUa
            else -> systemDefaultUa
          }

          if (view != null && (force || allowEval != lastAllowEval)) {
            lastAllowEval = allowEval
            view.post {
              try {
                WebView.setWebContentsDebuggingEnabled(activity.isDebuggableBuild() || allowEval)
              } catch (_: Throwable) {}
            }
          }

          val uaLockedByManualSwitch = !force && nowLocked < manualUaOverrideUntilMs
          val shouldApplyUa = !uaLockedByManualSwitch && resolvedUa != lastAppliedUa
          if (view != null && shouldApplyUa) {
            lastAppliedUa = resolvedUa
            val isDeskUa = uaMode == "desktop"
            view.post {
              try {
                if (view.settings.textZoom != 100) {
                  view.settings.textZoom = 100
                }
                if (resolvedUa.isNotEmpty()) {
                  view.settings.userAgentString = resolvedUa
                }
                activity.applyWebViewUserAgentMetadata(view, isDesktop = isDeskUa)
              } catch (_: Throwable) {}
            }
          }
        }
      }
    } catch (_: Throwable) {}

    try {
      val adblockFile = resolveDataFile("adblock.json", "fynexo_adblock.json")
      if (adblockFile.exists()) {
        val amtime = adblockFile.lastModified()
        if (force || amtime != lastAdblockMtime) {
          val ajson = JSONObject(adblockFile.readText())
          lastAdblockMtime = amtime
          val blockedSet = HashSet<String>()
          ajson.optJSONArray("custom_blocked_domains")?.let { arr ->
            for (i in 0 until arr.length()) {
              val d = arr.optString(i, "").trim().trimEnd('.').lowercase(Locale.ROOT)
              if (d.contains('.')) blockedSet.add(d)
            }
          }
          val whiteSet = HashSet<String>()
          ajson.optJSONArray("whitelisted_domains")?.let { arr ->
            for (i in 0 until arr.length()) {
              val d = arr.optString(i, "").trim().trimEnd('.').lowercase(Locale.ROOT)
              if (d.contains('.')) whiteSet.add(d)
            }
          }
          cachedCustomBlocked = blockedSet
          cachedWhitelisted = whiteSet
          if (activeMainFrameHost.isNotEmpty()) {
            updateMainFrameHost(activeMainFrameHost)
          }
        }
      }
    } catch (_: Throwable) {}

    try {
      val permsFile = resolveDataFile("site_permissions.json", "fynexo_site_permissions.json")
      if (permsFile.exists()) {
        val pmtime = permsFile.lastModified()
        if (force || pmtime != lastPermissionsMtime) {
          val pjson = JSONObject(permsFile.readText())
          lastPermissionsMtime = pmtime
          val permsMap = HashMap<String, Map<String, String>>()
          val originsObj = pjson.optJSONObject("origins") ?: pjson
          val originKeys = originsObj.keys()
          while (originKeys.hasNext()) {
            val orig = originKeys.next()
            val inner = originsObj.optJSONObject(orig) ?: continue
            val im = HashMap<String, String>()
            val pk = inner.keys()
            while (pk.hasNext()) {
              val pName = pk.next()
              im[pName.lowercase(Locale.ROOT)] = inner.optString(pName, "ask").lowercase(Locale.ROOT)
            }
            if (im.isNotEmpty()) {
              val lowerKey = orig.trim().trimEnd('/').lowercase(Locale.ROOT)
              permsMap[lowerKey] = im
              val h = try { (Uri.parse(lowerKey).host ?: "").lowercase(Locale.ROOT) } catch (_: Throwable) { "" }
              if (h.isNotEmpty() && !permsMap.containsKey(h)) {
                permsMap[h] = im
              }
            }
          }
          cachedSitePermissions = permsMap
        }
      } else if (lastPermissionsMtime != 0L) {
        lastPermissionsMtime = 0L
        cachedSitePermissions = emptyMap()
      }
    } catch (_: Throwable) {}
  }

  private fun isYoutubeFirstPartyAdUriLower(lowerHost: String, uri: Uri): Boolean {
    if (lowerHost != "youtube.com" && !lowerHost.endsWith(".youtube.com")) return false
    val path = (uri.encodedPath ?: "").lowercase(Locale.ROOT)
    return path.startsWith("/pagead/")
      || path.startsWith("/api/stats/ads")
      || path.startsWith("/ptracking")
      || path.startsWith("/get_midroll_info")
      || path.startsWith("/ad_data_204")
  }

  private fun isGoogleAuthHostLower(h: String): Boolean {
    return h == "accounts.google.com"
      || h.endsWith(".accounts.google.com")
      || h == "accounts.youtube.com"
      || h == "myaccount.google.com"
      || h.startsWith("accounts.google.")
  }

  private fun isLikelyVisualOrDocumentSubresource(uri: Uri?, headers: Map<String, String>?): Boolean {
    val accept = headers?.entries
      ?.firstOrNull { it.key.equals("Accept", ignoreCase = true) }
      ?.value
      ?.lowercase(Locale.ROOT)
      ?: ""
    if (
      accept.startsWith("text/css") ||
      accept.startsWith("image/") ||
      accept.startsWith("font/") ||
      accept.startsWith("video/") ||
      accept.startsWith("audio/") ||
      accept.contains("text/html")
    ) {
      return true
    }
    val path = (uri?.encodedPath ?: "").lowercase(Locale.ROOT)
    return path.endsWith(".css") ||
      path.endsWith(".png") ||
      path.endsWith(".jpg") ||
      path.endsWith(".jpeg") ||
      path.endsWith(".webp") ||
      path.endsWith(".gif") ||
      path.endsWith(".svg") ||
      path.endsWith(".ico") ||
      path.endsWith(".avif") ||
      path.endsWith(".woff") ||
      path.endsWith(".woff2") ||
      path.endsWith(".ttf") ||
      path.endsWith(".otf") ||
      path.endsWith(".mp4") ||
      path.endsWith(".webm") ||
      path.endsWith(".m3u8") ||
      path.endsWith(".mp3")
  }

  private fun shouldBlockRequestHost(
    view: WebView?,
    rawHost: String,
    uri: Uri? = null,
    isMainFrame: Boolean = false,
    requestHeaders: Map<String, String>? = null
  ): Boolean {
    if (!syncRuntimeSettings(view)) return false
    if (!isMainFrame && activeMainFrameExempt) return false
    val lowerHost = rawHost.trimEnd('.').lowercase(Locale.ROOT)
    if (lowerHost.isEmpty() || lowerHost == "fynexo.localhost" || isLocalDevHostLower(lowerHost)) {
      return false
    }
    if (isGoogleAuthHostLower(lowerHost) || matchesDomainSetLower(lowerHost, cachedWhitelisted)) {
      return false
    }
    var blocked = matchesDomainSetLower(lowerHost, cachedCustomBlocked)
      || matchesDomainSetLower(lowerHost, AD_DOMAINS)
      || (uri != null && isYoutubeFirstPartyAdUriLower(lowerHost, uri))
    // Strict third-party blocking applies only to non-visual third-party subresources,
    // never to top-level main-frame navigations (e.g. clicking a cross-domain search result).
    if (!blocked && !isMainFrame && cachedStrictThirdParty && activeMainFrameHost.isNotEmpty()) {
      val mainRoot = registrableRootLower(activeMainFrameHost)
      val reqRoot = registrableRootLower(lowerHost)
      if (
        mainRoot.isNotEmpty() &&
        reqRoot != mainRoot &&
        !matchesDomainSetLower(lowerHost, SAFE_THIRD_PARTY_CDNS) &&
        !isLikelyVisualOrDocumentSubresource(uri, requestHeaders)
      ) {
        blocked = true
      }
    }
    if (blocked) {
      activity.sessionBlockedAds.incrementAndGet()
      activity.pageBlockedAds.incrementAndGet()
    }
    return blocked
  }

  private fun registrableRootLower(host: String): String {
    val parts = host.split('.')
    if (parts.size <= 2) return host
    return parts[parts.size - 2] + "." + parts[parts.size - 1]
  }

  override fun shouldInterceptRequest(
    view: WebView,
    request: WebResourceRequest
  ): WebResourceResponse? {
    val uri = request.url
    val scheme = uri.scheme
    val host = uri.host
    if (
      scheme.equals("fynexo", ignoreCase = true) ||
      host.equals("fynexo.localhost", ignoreCase = true)
    ) {
      return baseClient.shouldInterceptRequest(view, request)
    }
    if (
      host != null &&
      shouldBlockRequestHost(
        view,
        host,
        uri,
        isMainFrame = request.isForMainFrame,
        requestHeaders = request.requestHeaders
      )
    ) {
      return WebResourceResponse(
        "text/plain",
        "utf-8",
        204,
        "No Content",
        BLOCKED_HEADERS,
        ByteArrayInputStream(EMPTY_BYTES)
      )
    }
    if (request.isForMainFrame && host != null) {
      updateMainFrameHost(host)
    }
    // External subresources (and external main-frames when document-start scripts are active)
    // never match Rust custom protocols; returning null skips JNI Rust.handleRequest & prevents
    // RustWebViewClient's unbounded interceptedState map leak.
    if (!request.isForMainFrame || (view is RustWebView && view.isDocumentStartScriptEnabled)) {
      return null
    }
    return baseClient.shouldInterceptRequest(view, request)
  }

  override fun shouldOverrideUrlLoading(
    view: WebView,
    request: WebResourceRequest
  ): Boolean {
    val uri = request.url
    val scheme = uri.scheme?.lowercase(Locale.ROOT) ?: return false

    if (scheme !in STANDARD_SCHEMES) {
      if (request.isForMainFrame && request.hasGesture()) {
        handleExternalScheme(view, uri, scheme)
      }
      return true
    }

    val host = uri.host
    if (host != null && request.isForMainFrame) {
      if (shouldBlockRequestHost(view, host, uri, isMainFrame = true, requestHeaders = request.requestHeaders)) {
        return true
      }
      updateMainFrameHost(host)
    }

    return baseClient.shouldOverrideUrlLoading(view, request)
  }

  private fun handleExternalScheme(view: WebView, uri: Uri, scheme: String) {
    if (scheme == "file" || scheme == "content") return
    val rawUrl = uri.toString()
    if (scheme == "intent") {
      try {
        val intent = Intent.parseUri(rawUrl, Intent.URI_INTENT_SCHEME).apply {
          addCategory(Intent.CATEGORY_BROWSABLE)
          component = null
          selector = null
          clipData = null
          flags = flags and (
            Intent.FLAG_GRANT_READ_URI_PERMISSION or
              Intent.FLAG_GRANT_WRITE_URI_PERMISSION or
              Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION or
              Intent.FLAG_GRANT_PREFIX_URI_PERMISSION
            ).inv()
        }
        if (intent.`package` == activity.packageName) return
        if (intent.action != null && intent.action != Intent.ACTION_VIEW) return
        val intentScheme = intent.scheme?.lowercase(Locale.ROOT)
        if (intentScheme == "file" || intentScheme == "content") return
        try {
          activity.startActivity(intent)
        } catch (_: ActivityNotFoundException) {
          val fallback = intent.getStringExtra("browser_fallback_url")?.trim()
          if (!fallback.isNullOrBlank() && (fallback.startsWith("http://") || fallback.startsWith("https://"))) {
            val fbHost = try { Uri.parse(fallback).host?.lowercase(Locale.ROOT) ?: "" } catch (_: Throwable) { "" }
            if (fbHost.isNotEmpty() && fbHost != "fynexo.localhost") {
              view.loadUrl(fallback)
            }
          }
        }
      } catch (_: Throwable) {}
      return
    }

    try {
      val intent = Intent(Intent.ACTION_VIEW, uri).apply {
        addCategory(Intent.CATEGORY_BROWSABLE)
      }
      activity.startActivity(intent)
    } catch (_: Throwable) {}
  }

  override fun onPageStarted(view: WebView, url: String, favicon: Bitmap?) {
    activity.pageBlockedAds.set(0)
    try {
      Uri.parse(url).host?.let { updateMainFrameHost(it) }
    } catch (_: Throwable) {}
    syncRuntimeSettings(view)
    baseClient.onPageStarted(view, url, favicon)
  }

  override fun onPageFinished(view: WebView, url: String) {
    baseClient.onPageFinished(view, url)
    activity.syncActiveWebViewNavState(force = true)
    activity.consumePendingExternalUrl(view)
  }

  override fun doUpdateVisitedHistory(view: WebView, url: String, isReload: Boolean) {
    baseClient.doUpdateVisitedHistory(view, url, isReload)
    activity.syncActiveWebViewNavState(force = false)
  }

  override fun onReceivedSslError(
    view: WebView,
    handler: SslErrorHandler,
    error: SslError
  ) {
    val errUrlStr = error.url ?: ""
    val mainUrlStr = view.url ?: ""
    val errHost = try { (Uri.parse(errUrlStr).host ?: "").lowercase(Locale.ROOT) } catch (_: Throwable) { "" }
    val mainHost = try { (Uri.parse(mainUrlStr).host ?: "").lowercase(Locale.ROOT) } catch (_: Throwable) { "" }
    // Silently reject third-party subresource SSL errors to prevent dialog storms and host confusion.
    if (errHost.isNotEmpty() && mainHost.isNotEmpty() && errHost != mainHost) {
      try { handler.cancel() } catch (_: Throwable) {}
      return
    }
    val host = errHost.ifEmpty { mainHost }.ifEmpty { errUrlStr }
    val isZhUi = Locale.getDefault().language.lowercase(Locale.ROOT).startsWith("zh")
    val reason = when (error.primaryError) {
      SslError.SSL_EXPIRED -> if (isZhUi) "证书已过期" else "Certificate expired"
      SslError.SSL_IDMISMATCH -> if (isZhUi) "域名与证书不匹配" else "Hostname mismatch"
      SslError.SSL_UNTRUSTED -> if (isZhUi) "证书颁发机构不受信任（可能是自签证书）" else "Untrusted certificate authority"
      SslError.SSL_NOTYETVALID -> if (isZhUi) "证书尚未生效" else "Certificate not yet valid"
      else -> if (isZhUi) "SSL 安全证书校验失败" else "SSL certificate error"
    }
    activity.runOnUiThread {
      if (activity.isFinishing || activity.isDestroyed) {
        try { handler.cancel() } catch (_: Throwable) {}
        return@runOnUiThread
      }
      val resolved = AtomicBoolean(false)
      try {
        AlertDialog.Builder(activity)
          .setTitle(if (isZhUi) "连接不安全（SSL 警告）" else "Unsafe connection (SSL Warning)")
          .setMessage(
            if (isZhUi) "站点 $host 的安全证书存在风险：\n$reason\n\n仅在信任该内网/本地服务时继续。"
            else "The security certificate for $host has an error:\n$reason\n\nOnly proceed if you trust this local/private server."
          )
          .setPositiveButton(if (isZhUi) "返回安全页" else "Go back") { _, _ ->
            if (resolved.compareAndSet(false, true)) {
              try { handler.cancel() } catch (_: Throwable) {}
            }
          }
          .setNegativeButton(if (isZhUi) "仍要继续（不安全）" else "Proceed anyway") { _, _ ->
            if (resolved.compareAndSet(false, true)) {
              try { handler.proceed() } catch (_: Throwable) {}
            }
          }
          .setOnCancelListener {
            if (resolved.compareAndSet(false, true)) {
              try { handler.cancel() } catch (_: Throwable) {}
            }
          }
          .setOnDismissListener {
            if (resolved.compareAndSet(false, true)) {
              try { handler.cancel() } catch (_: Throwable) {}
            }
          }
          .show()
      } catch (_: Throwable) {
        if (resolved.compareAndSet(false, true)) {
          try { handler.cancel() } catch (_: Throwable) {}
        }
      }
    }
  }

  override fun onReceivedHttpAuthRequest(
    view: WebView,
    handler: HttpAuthHandler,
    host: String,
    realm: String
  ) {
    val isZhUi = Locale.getDefault().language.lowercase(Locale.ROOT).startsWith("zh")
    activity.runOnUiThread {
      if (activity.isFinishing || activity.isDestroyed) {
        try { handler.cancel() } catch (_: Throwable) {}
        return@runOnUiThread
      }
      val resolved = AtomicBoolean(false)
      try {
        val box = LinearLayout(activity).apply {
          orientation = LinearLayout.VERTICAL
          val pad = (20 * activity.resources.displayMetrics.density).toInt()
          setPadding(pad, pad / 2, pad, 0)
        }
        val userInput = EditText(activity).apply {
          hint = if (isZhUi) "用户名" else "Username"
          maxLines = 1
          inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_VISIBLE_PASSWORD
        }
        val passInput = EditText(activity).apply {
          hint = if (isZhUi) "密码" else "Password"
          maxLines = 1
          inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_PASSWORD
          transformationMethod = PasswordTransformationMethod.getInstance()
        }
        box.addView(userInput)
        box.addView(passInput)
        AlertDialog.Builder(activity)
          .setTitle(if (isZhUi) "登录到 $host" else "Sign in to $host")
          .setMessage(realm.ifEmpty { if (isZhUi) "该站点需要身份验证" else "Authentication required" })
          .setView(box)
          .setPositiveButton(if (isZhUi) "登录" else "Sign in") { _, _ ->
            if (resolved.compareAndSet(false, true)) {
              try { handler.proceed(userInput.text.toString(), passInput.text.toString()) } catch (_: Throwable) {}
            }
          }
          .setNegativeButton(if (isZhUi) "取消" else "Cancel") { _, _ ->
            if (resolved.compareAndSet(false, true)) {
              try { handler.cancel() } catch (_: Throwable) {}
            }
          }
          .setOnCancelListener {
            if (resolved.compareAndSet(false, true)) {
              try { handler.cancel() } catch (_: Throwable) {}
            }
          }
          .setOnDismissListener {
            if (resolved.compareAndSet(false, true)) {
              try { handler.cancel() } catch (_: Throwable) {}
            }
          }
          .show()
      } catch (_: Throwable) {
        if (resolved.compareAndSet(false, true)) {
          try { handler.cancel() } catch (_: Throwable) {}
        }
      }
    }
  }

  override fun onReceivedError(
    view: WebView,
    request: WebResourceRequest,
    error: WebResourceError
  ) {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M && request.isForMainFrame) {
      val failedUrl = request.url?.toString() ?: ""
      val errCode = error.errorCode
      val isExternal = failedUrl.startsWith("http://") || failedUrl.startsWith("https://")
      val isInternalHost = try {
        Uri.parse(failedUrl).host.equals("fynexo.localhost", ignoreCase = true)
      } catch (_: Throwable) {
        false
      }
      if (isExternal && !isInternalHost && errCode != ERROR_UNKNOWN) {
        val desc = (error.description?.toString() ?: "ERR_CONNECTION_FAILED").take(96)
        val isLight = activity.lastThemeIsLight
        val bg = activity.lastThemeBgHex
        val card = if (isLight) "#FFFFFF" else "#16181E"
        val fg = if (isLight) "#111827" else "#EAECEF"
        val muted = if (isLight) "#6B7280" else "#8A8F9E"
        val border = if (isLight) "rgba(17,24,39,0.12)" else "#242731"
        val safeUrlHtml = failedUrl
          .replace("&", "&amp;")
          .replace("<", "&lt;")
          .replace(">", "&gt;")
          .replace("\"", "&quot;")
          .replace("'", "&#39;")
        val safeDescHtml = desc
          .replace("&", "&amp;")
          .replace("<", "&lt;")
          .replace(">", "&gt;")
          .replace("\"", "&quot;")
          .replace("'", "&#39;")
        val isZhUi = Locale.getDefault().language.lowercase(Locale.ROOT).startsWith("zh")
        val htmlLang = if (isZhUi) "zh-CN" else "en"
        val errTitle = if (isZhUi) "无法访问此页面" else "Unable to load page"
        val retryLbl = if (isZhUi) "重试" else "Retry"
        val homeLbl = if (isZhUi) "返回起始页" else "Start Page"
        val html = """<!DOCTYPE html><html lang="$htmlLang"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>$errTitle</title><style>*{box-sizing:border-box;margin:0;padding:0}body{min-height:100dvh;background:$bg;color:$fg;font-family:-apple-system,BlinkMacSystemFont,sans-serif;display:flex;align-items:center;justify-content:center;padding:24px 20px 88px}.card{width:100%;max-width:400px;background:$card;border:1px solid $border;border-radius:16px;padding:24px;display:flex;flex-direction:column;gap:14px}.brand{width:34px;height:34px;border-radius:10px;background:rgba(94,106,210,0.14);display:flex;align-items:center;justify-content:center}.h{font-size:17px;font-weight:600;letter-spacing:-0.01em}.url{font-size:12px;color:$muted;word-break:break-all}.code{font-family:monospace;font-size:11px;color:$muted;background:rgba(94,106,210,0.08);border:1px solid $border;border-radius:6px;padding:5px 8px;align-self:flex-start}.acts{display:flex;gap:8px;margin-top:4px}button{flex:1;height:38px;border-radius:10px;font-size:13px;font-weight:500;cursor:pointer;border:1px solid $border;background:transparent;color:$fg}.pri{background:#5E6AD2;border-color:#5E6AD2;color:#fff}</style></head><body><div class="card"><div class="brand"><svg width="18" height="18" viewBox="0 0 16 16" fill="none"><path d="M10.9 3.6H5.1V12.4" stroke="$fg" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M5.1 8H9.1" stroke="#5E6AD2" stroke-width="2" stroke-linecap="round"/></svg></div><div class="h">$errTitle</div><div class="url">$safeUrlHtml</div><div class="code">$safeDescHtml</div><div class="acts"><button class="pri" data-retry="$safeUrlHtml" onclick="var u=this.dataset.retry||'';if(/^https?:\/\//i.test(u))location.replace(u)">$retryLbl</button><button onclick="location.replace('http://fynexo.localhost/newtab')">$homeLbl</button></div></div></body></html>"""
        view.post {
          try {
            view.loadDataWithBaseURL(failedUrl, html, "text/html", "UTF-8", failedUrl)
          } catch (_: Throwable) {}
        }
        return
      }
    }
    baseClient.onReceivedError(view, request, error)
  }

  companion object {
    const val DESKTOP_CHROME_UA =
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/134.0.0.0 Safari/537.36"
    const val MOBILE_CHROME_UA =
      "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/134.0.0.0 Mobile Safari/537.36"

    private val STANDARD_SCHEMES = setOf(
      "http", "https", "fynexo", "about", "data", "blob", "javascript"
    )

    private val SAFE_THIRD_PARTY_CDNS = hashSetOf(
      "gstatic.com", "googleusercontent.com", "ggpht.com", "ytimg.com", "googlevideo.com",
      "googleapis.com", "cloudflare.com", "cdnjs.cloudflare.com", "jsdelivr.net", "unpkg.com",
      "akamaized.net", "fastly.net", "twimg.com", "githubusercontent.com", "githubassets.com",
      "fbcdn.net", "hdslb.com", "bilivideo.com", "qpic.cn", "alicdn.com", "bdstatic.com",
      "qhimg.com", "sinaimg.cn", "zhimg.com", "byteimg.com", "pstatp.com", "vimeocdn.com",
      "jwpcdn.com", "stripe.com", "paypalobjects.com", "hcaptcha.com", "recaptcha.net",
      "challenges.cloudflare.com"
    )

    private val AD_DOMAINS = hashSetOf(
      "doubleclick.net",
      "googlesyndication.com",
      "googleadservices.com",
      "google-analytics.com",
      "googletagmanager.com",
      "googletagservices.com",
      "2mdn.net",
      "adnxs.com",
      "rubiconproject.com",
      "pubmatic.com",
      "criteo.com",
      "criteo.net",
      "taboola.com",
      "outbrain.com",
      "scorecardresearch.com",
      "quantserve.com",
      "adsrvr.org",
      "moatads.com",
      "amazon-adsystem.com",
      "adform.net",
      "openx.net",
      "casalemedia.com",
      "smartadserver.com",
      "teads.tv",
      "popads.net",
      "popcash.net",
      "propellerads.com",
      "exoclick.com",
      "juicyads.com",
      "trafficjunky.net",
      "adsterra.com",
      "revcontent.com",
      "mgid.com",
      "zemanta.com",
      "sharethrough.com",
      "indexexchange.com",
      "3lift.com",
      "bidswitch.net",
      "contextweb.com",
      "lijit.com",
      "sovrn.com",
      "advertising.com",
      "ads-twitter.com",
      "adcolony.com",
      "applovin.com",
      "vungle.com",
      "chartboost.com",
      "inmobi.com",
      "flurry.com",
      "mixpanel.com",
      "hotjar.com",
      "clarity.ms",
      "nr-data.net",
      "mc.yandex.ru",
      "hm.baidu.com",
      "pos.baidu.com",
      "cpro.baidu.com",
      "eclick.baidu.com",
      "cbjs.baidu.com",
      "tanx.com",
      "mmstat.com",
      "cnzz.com",
      "umeng.com",
      "miaozhen.com"
    )

    private val EMPTY_BYTES = ByteArray(0)
    private val BLOCKED_HEADERS = mapOf("Cache-Control" to "max-age=3600")

    fun matchesDomainSetLower(lower: String, domainSet: Set<String>): Boolean {
      if (domainSet.isEmpty() || lower.isEmpty() || lower == "localhost" || lower == "fynexo.localhost") {
        return false
      }
      if (domainSet.contains(lower)) return true
      var dot = lower.indexOf('.')
      while (dot >= 0) {
        val nextStart = dot + 1
        val nextDot = lower.indexOf('.', nextStart)
        if (nextDot < 0) break
        if (domainSet.contains(lower.substring(nextStart))) {
          return true
        }
        dot = nextDot
      }
      return false
    }

    fun matchesDomainSet(rawHost: String, domainSet: Set<String>): Boolean {
      if (domainSet.isEmpty()) return false
      return matchesDomainSetLower(rawHost.trimEnd('.').lowercase(Locale.ROOT), domainSet)
    }

    fun isBlockedAdHost(rawHost: String): Boolean {
      return matchesDomainSet(rawHost, AD_DOMAINS)
    }
  }
}

@Keep
internal class FynexoAndroidBridge(activity: MainActivity) {
  private val activityRef = WeakReference(activity)
  private fun act(): MainActivity? = activityRef.get()

  @Keep
  @JavascriptInterface
  fun getSessionBlockedAds(): Int {
    val a = act() ?: return 0
    return a.sessionBlockedAds.get()
  }

  @Keep
  @JavascriptInterface
  fun getPageBlockedAds(): Int {
    val a = act() ?: return 0
    return a.pageBlockedAds.get()
  }

  @Keep
  @JavascriptInterface
  fun isSystemDarkMode(): Boolean {
    val a = act() ?: return true
    return (a.resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES
  }

  @Keep
  @JavascriptInterface
  fun flushPendingExports(bridgeToken: String?) {
    val a = act() ?: return
    if (!a.verifyBridgeToken(bridgeToken)) return
    a.flushPendingExportsAsync()
  }

  @Keep
  @JavascriptInterface
  fun captureScreenshot(fullPage: Boolean, zh: Boolean, bridgeToken: String?) {
    val a = act() ?: return
    if (!a.verifyBridgeToken(bridgeToken)) return
    a.runOnUiThread {
      a.captureWebViewScreenshot(fullPage, zh)
    }
  }

  @Keep
  @JavascriptInterface
  fun printPage(title: String?, bridgeToken: String?) {
    val a = act() ?: return
    if (!a.verifyBridgeToken(bridgeToken)) return
    a.runOnUiThread {
      a.printActiveWebView(title)
    }
  }

  @Keep
  @JavascriptInterface
  fun setZoomPercent(pct: Int, bridgeToken: String?) {
    val a = act() ?: return
    if (!a.verifyBridgeToken(bridgeToken)) return
    a.runOnUiThread {
      a.setActiveWebViewZoomPercent(pct)
    }
  }

  @Keep
  @JavascriptInterface
  fun openDownloads(bridgeToken: String?) {
    val a = act() ?: return
    if (!a.verifyBridgeToken(bridgeToken)) return
    a.runOnUiThread {
      a.openSystemDownloads()
    }
  }

  @Keep
  @JavascriptInterface
  fun setUserAgentMode(mode: String?, bridgeToken: String?) {
    val a = act() ?: return
    if (!a.verifyBridgeToken(bridgeToken)) return
    a.runOnUiThread {
      a.setActiveWebViewUserAgentMode(mode, reloadCurrent = false)
    }
  }

  @Keep
  @JavascriptInterface
  fun setUserAgentModeAndReload(mode: String?, reloadCurrent: Boolean, bridgeToken: String?) {
    val a = act() ?: return
    if (!a.verifyBridgeToken(bridgeToken)) return
    a.runOnUiThread {
      a.setActiveWebViewUserAgentMode(mode, reloadCurrent = reloadCurrent)
    }
  }

  @Keep
  @JavascriptInterface
  fun fetchSearchSuggestions(
    reqId: Long,
    url: String?,
    engine: String?,
    query: String?,
    bridgeToken: String?
  ) {
    val a = act() ?: return
    if (!a.verifyBridgeToken(bridgeToken)) return
    a.fetchSearchSuggestionsAsync(reqId, url, engine, query, bridgeToken)
  }

  @Keep
  @JavascriptInterface
  fun shareUrl(title: String?, url: String?, bridgeToken: String?) {
    val a = act() ?: return
    if (!a.verifyBridgeToken(bridgeToken)) return
    a.runOnUiThread {
      a.shareUrlNative(title, url)
    }
  }

  @Keep
  @JavascriptInterface
  fun downloadUrl(url: String?, fileName: String?, bridgeToken: String?) {
    val a = act() ?: return
    if (!a.verifyBridgeToken(bridgeToken)) return
    a.runOnUiThread {
      a.enqueueDownloadFromUrl(url, fileName)
    }
  }

  @Keep
  @JavascriptInterface
  fun setSystemBarTheme(bgHex: String?, barHex: String?, isLight: Boolean, bridgeToken: String?) {
    val a = act() ?: return
    if (!a.verifyBridgeToken(bridgeToken)) return
    a.runOnUiThread {
      a.applySystemBarTheme(bgHex, barHex, isLight)
    }
  }

  @Keep
  @JavascriptInterface
  fun haptic(kind: String?, bridgeToken: String?) {
    val a = act() ?: return
    if (!a.verifyBridgeToken(bridgeToken)) return
    a.runOnUiThread {
      a.performHaptic(kind)
    }
  }

  @Keep
  @JavascriptInterface
  fun syncNavState(bridgeToken: String?) {
    val a = act() ?: return
    if (!a.verifyBridgeToken(bridgeToken)) return
    a.runOnUiThread {
      a.syncActiveWebViewNavState()
    }
  }

  @Keep
  @JavascriptInterface
  fun goBack(bridgeToken: String?) {
    val a = act() ?: return
    if (!a.verifyBridgeToken(bridgeToken)) return
    a.runOnUiThread {
      a.navigateHistoryNative(false)
    }
  }

  @Keep
  @JavascriptInterface
  fun goForward(bridgeToken: String?) {
    val a = act() ?: return
    if (!a.verifyBridgeToken(bridgeToken)) return
    a.runOnUiThread {
      a.navigateHistoryNative(true)
    }
  }

  @Keep
  @JavascriptInterface
  fun reload(bridgeToken: String?) {
    val a = act() ?: return
    if (!a.verifyBridgeToken(bridgeToken)) return
    a.runOnUiThread {
      a.reloadNative()
    }
  }

  @Keep
  @JavascriptInterface
  fun stopLoading(bridgeToken: String?) {
    val a = act() ?: return
    if (!a.verifyBridgeToken(bridgeToken)) return
    a.runOnUiThread {
      a.stopLoadingNative()
    }
  }

  @Keep
  @JavascriptInterface
  fun translateBatch(reqId: Long, targetLang: String?, segmentsJson: String?, bridgeToken: String?) {
    val a = act() ?: return
    if (!a.verifyBridgeToken(bridgeToken)) return
    a.translateBatchAsync(reqId, targetLang, segmentsJson, bridgeToken)
  }

  @Keep
  @JavascriptInterface
  fun switchTabState(prevTabId: Int, nextTabId: Int, nextUrl: String?, bridgeToken: String?) {
    val a = act() ?: return
    if (!a.verifyBridgeToken(bridgeToken)) return
    val url = nextUrl ?: return
    a.runOnUiThread {
      a.switchTabStateOnUi(prevTabId, nextTabId, url)
    }
  }

  @Keep
  @JavascriptInterface
  fun evictTabState(tabId: Int, bridgeToken: String?) {
    val a = act() ?: return
    if (!a.verifyBridgeToken(bridgeToken)) return
    a.runOnUiThread {
      a.evictTabStateOnUi(tabId)
    }
  }

  @Keep
  @JavascriptInterface
  fun cloudSyncRequest(
    action: String?,
    provider: String?,
    method: String?,
    url: String?,
    headersJson: String?,
    body: String?,
    bridgeToken: String?
  ) {
    val a = act() ?: return
    if (!a.verifyBridgeToken(bridgeToken)) return
    a.cloudSyncHttpAsync(action, provider, method, url, headersJson, body, bridgeToken)
  }

  @Keep
  @JavascriptInterface
  fun clearBrowsingData(clearCookies: Boolean, clearCache: Boolean, bridgeToken: String?) {
    val a = act() ?: return
    if (!a.verifyBridgeToken(bridgeToken)) return
    a.runOnUiThread {
      a.clearBrowsingDataNative(clearCookies, clearCache)
    }
  }

  @Keep
  @JavascriptInterface
  fun clearOriginCookies(uri: String?, bridgeToken: String?) {
    val a = act() ?: return
    if (!a.verifyBridgeToken(bridgeToken)) return
    a.runOnUiThread {
      a.clearOriginCookiesNative(uri)
    }
  }

  @Keep
  @JavascriptInterface
  fun cancelDownload(dmId: Long, bridgeToken: String?) {
    val a = act() ?: return
    if (!a.verifyBridgeToken(bridgeToken)) return
    a.cancelDownloadNative(dmId)
  }

  @Keep
  @JavascriptInterface
  fun openDownloadFile(dmId: Long, fileName: String?, bridgeToken: String?) {
    val a = act() ?: return
    if (!a.verifyBridgeToken(bridgeToken)) return
    a.runOnUiThread {
      a.openDownloadFileNative(dmId, fileName)
    }
  }

  @Keep
  @JavascriptInterface
  fun saveBase64Download(fileName: String?, mimeType: String?, base64Data: String?, bridgeToken: String?) {
    val a = act() ?: return
    if (!a.verifyBridgeToken(bridgeToken)) return
    a.saveBase64DownloadAsync(fileName, mimeType, base64Data)
  }

  @Keep
  @JavascriptInterface
  fun forceSyncSettings(bridgeToken: String?) {
    val a = act() ?: return
    if (!a.verifyBridgeToken(bridgeToken)) return
    a.runOnUiThread {
      a.forceSyncRuntimeSettings()
    }
  }

  @Keep
  @JavascriptInterface
  fun pinSiteShortcut(title: String?, url: String?, bridgeToken: String?) {
    val a = act() ?: return
    if (!a.verifyBridgeToken(bridgeToken)) return
    a.runOnUiThread {
      a.pinSiteShortcutNative(title, url)
    }
  }

  @Keep
  @JavascriptInterface
  fun getNavHistory(bridgeToken: String?): String {
    val a = act() ?: return """{"currentIndex":-1,"items":[]}"""
    if (!a.verifyBridgeToken(bridgeToken) || a.isFinishing || a.isDestroyed) {
      return """{"currentIndex":-1,"items":[]}"""
    }
    if (Looper.myLooper() == Looper.getMainLooper()) {
      return a.getNavHistoryJsonOnUi()
    }
    val latch = java.util.concurrent.CountDownLatch(1)
    val outRef = AtomicReference("""{"currentIndex":-1,"items":[]}""")
    a.runOnUiThread {
      try {
        if (!a.isFinishing && !a.isDestroyed) {
          outRef.set(a.getNavHistoryJsonOnUi())
        }
      } finally {
        latch.countDown()
      }
    }
    try { latch.await(450L, java.util.concurrent.TimeUnit.MILLISECONDS) } catch (_: Throwable) {}
    return outRef.get()
  }

  @Keep
  @JavascriptInterface
  fun goBackOrForward(steps: Int, bridgeToken: String?) {
    val a = act() ?: return
    if (!a.verifyBridgeToken(bridgeToken)) return
    a.runOnUiThread {
      a.goBackOrForwardNative(steps)
    }
  }

  @Keep
  @JavascriptInterface
  fun readClipboardUrl(bridgeToken: String?): String {
    val a = act() ?: return ""
    if (!a.verifyBridgeToken(bridgeToken) || a.isFinishing || a.isDestroyed) return ""
    if (Looper.myLooper() == Looper.getMainLooper()) {
      return a.readClipboardUrlNative()
    }
    val latch = java.util.concurrent.CountDownLatch(1)
    val outRef = AtomicReference("")
    a.runOnUiThread {
      try {
        if (!a.isFinishing && !a.isDestroyed) {
          outRef.set(a.readClipboardUrlNative())
        }
      } finally {
        latch.countDown()
      }
    }
    try { latch.await(250L, java.util.concurrent.TimeUnit.MILLISECONDS) } catch (_: Throwable) {}
    return outRef.get()
  }

  @Keep
  @JavascriptInterface
  fun saveWebArchive(suggestedTitle: String?, bridgeToken: String?) {
    val a = act() ?: return
    if (!a.verifyBridgeToken(bridgeToken)) return
    a.runOnUiThread {
      a.saveWebArchiveNative(suggestedTitle)
    }
  }

  @Keep
  @JavascriptInterface
  fun ttsSpeak(text: String?, rate: Float, bridgeToken: String?) {
    val a = act() ?: return
    if (!a.verifyBridgeToken(bridgeToken)) return
    a.runOnUiThread {
      a.ttsSpeakNative(text, rate, bridgeToken)
    }
  }

  @Keep
  @JavascriptInterface
  fun ttsStop(bridgeToken: String?) {
    val a = act() ?: return
    if (!a.verifyBridgeToken(bridgeToken)) return
    a.runOnUiThread {
      a.ttsStopNative()
    }
  }

  @Keep
  @JavascriptInterface
  fun authenticateBiometric(reqId: Long, title: String?, subtitle: String?, bridgeToken: String?) {
    val a = act() ?: return
    if (!a.verifyBridgeToken(bridgeToken)) return
    a.authenticateBiometricNative(reqId, title, subtitle, bridgeToken)
  }
}
