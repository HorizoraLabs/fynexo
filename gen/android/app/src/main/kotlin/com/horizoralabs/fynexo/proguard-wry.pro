# THIS FILE IS AUTO-GENERATED. DO NOT MODIFY!!

# Copyright 2020-2023 Tauri Programme within The Commons Conservancy
# SPDX-License-Identifier: Apache-2.0
# SPDX-License-Identifier: MIT

-keep class com.horizoralabs.fynexo.* {
  native <methods>;
}

-keep class com.horizoralabs.fynexo.WryActivity {
  public <init>(...);

  void setWebView(com.horizoralabs.fynexo.RustWebView);
  java.lang.Class getAppClass(...);
  int getId();
  java.lang.String getVersion();
  int startActivity(...);
}

-keep class com.horizoralabs.fynexo.Ipc {
  public <init>(...);

  @android.webkit.JavascriptInterface public <methods>;
}

-keep class com.horizoralabs.fynexo.RustWebView {
  public <init>(...);

  void loadUrlMainThread(...);
  void loadHTMLMainThread(...);
  void evalScript(...);
}

-keep class com.horizoralabs.fynexo.RustWebChromeClient,com.horizoralabs.fynexo.RustWebViewClient {
  public <init>(...);
}
