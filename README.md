# Fynexo Browser

**Fynexo** 是一款基于 **Rust (`tao` + `wry`)** 构建的跨平台（Windows 桌面端 & Android 移动端）**超低内存占用、全 JSON 模块化 + 全可视化 UI 高自定义**现代极简浏览器。

它采用 **Windows 双 WebView 分离架构（常驻 HUD 外壳 + LRU 缓存标签池 + 可选多窗口与 Chrome 扩展引擎）+ Android 轻量单 WebView 架构 + 双轨自定义系统（`fynexo://settings` 简洁/极客双模式可视化面板 ↔ 模块化 `.json` 文件实时双向同步）**，在极低内存占用下内置广告屏蔽、网页规则注入、纯净阅读模式、密码库与全量外观自定义。

---

## 核心特性

### 1. 极致低内存与双端原生架构
- **Windows 双 WebView 标签池 (`TabPool`) & Android 轻量单 WebView**：Windows 端通过常驻 HUD 外壳与可调上限的后台标签缓存池实现秒切与自动休眠，支持多窗口与分屏；Android 端复用单 WebView + 原生 `Bundle` 状态保存，内存占用极低。
- **按需精简注入 (`HudBootPayload` / `ContentBootPayload`)**：外部网页仅注入最小必要运行配置，不暴露书签、历史、下载或扩展清单；构建期自动压缩全部 HUD 与内部页脚本。
- **零常驻扩展引擎**：内置原生网络层广告拦截、**ScriptForge** 用户脚本引擎（`// ==UserScript==` 与 `GM_*` 沙箱）、站点级 CSS/JS 规则注入、纯 DOM 阅读模式与 `CSS.highlights` 页内查找，无需常驻扩展后台 Service Worker。
- **零轮询热重载 (Zero-Polling Hot Reload)**：不启动任何后台文件监听线程（0 常驻 CPU），仅在窗口重新获得焦点（`WindowEvent::Focused(true)`）时比对各 `.json` 文件修改时间戳并毫秒级热更新。
- **Zero-FX 渲染过滤 & 最小化休眠**：剥离高开销的 `box-shadow`、`text-shadow` 与 `backdrop-filter` 高斯模糊合成层；窗口最小化时自动调用 `MemoryUsageLevel::Low` 释放物理内存。

### 2. 双轨高自定义体系（100% 可视化 UI + 模块化 JSON）
**所有自定义项均可在 `fynexo://settings` 中通过可视化控件直接调整**（无需手改 `.json`），同时底层自动同步读写独立 `.json` 文件，支持单个模块或整套配置包一键导入 / 导出：

| 模块 | 文件路径 | 可视化 UI 控件 (`fynexo://settings`) | 导入 / 导出 / 热重载 |
| :--- | :--- | :--- | :--- |
| **整套配置包** | `fynexo-setup-bundle.json` | 顶部横幅一键打包导出 / 导入恢复所有设置（自动脱敏云同步密钥） | 一键整包导入 / 导出 |
| **主题色板与完整主题包** | `themes/*.json` | 主题卡片切换 + 日夜自动切换 + **可视化取色器调色盘** + 完整主题包（配色+字体+Token+CSS） | 导入 / 导出 / 删除 / 热重载 |
| **全局与搜索** | `config.json` | 简洁/极客模式切换、启动页组、标签行为规则、`{query}` 搜索引擎、`!Bang`、手势、命令链、Web Panels | 聚焦自动热重载 |
| **快捷网站** | `shortcuts.json` | 可视化网站卡片增删管理（与历史记录物理隔离，支持 Chrome HTML 书签导入） | 导入合并 / 导出 / 重置 |
| **广告与白名单** | `adblock.json` | 内置 65+ 屏蔽规则 + EasyList/Hosts 订阅 + 自定义屏蔽域名与白名单 + 右键点选屏蔽元素 | 导入 / 导出 / 热重载 |
| **站点 CSS / ScriptForge** | `rules.json` | 站点 CSS 与内置 **ScriptForge** 用户脚本引擎（支持 `// ==UserScript==`、`@match`/`@include`/`@run-at`、`GM_*`/`GM.*` API） | `.user.js` / JSON 导入导出 / 重置 / 热重载 |
| **组件、字体与 CSS 工作室** | `styles.json` & `fonts/` | 顶栏/底栏/左侧或右侧竖排边栏、Win11 Mica、全局字体与本地 `fonts/`、圆角/滚动条/动效、阅读模式纸张排版、`userChrome.css`/`userPages.css` | 实时双栏联动 + 热重载 |
| **键盘快捷键** | `keybinds.json` | **点击录制（Click-to-Record）快捷键面板**：点击任意功能直接按下新组合键即可改键 | 导入 / 导出 / 重置 / 热重载 |

### 3. 完备的现代浏览能力
- **固定标签页 (Pinned Tabs) & 恢复已关闭标签 (`Ctrl+Shift+T`)**：支持固定常用标签（自动靠左紧凑排列并防止误关），内置最多 12 条最近关闭标签栈，随时一键恢复。
- **页内查找 (`Ctrl+F`)**：基于现代 `CSS.highlights` API 的非侵入式高亮查找栏（不破坏网页原有 DOM 结构），实时显示 `当前/总数` 并支持上下跳转。
- **纯净阅读模式 (`Alt+R`)**：零依赖纯 DOM 正文提取视图（0 `.innerHTML`，彻底兼容严格 Trusted Types CSP），支持 `A-` / `A+` 字号调节与窄版/宽版切换，关闭即 100% 释放节点。
- **智能强制暗色 (`Alt+Shift+D`)**：自动检测网页背景明度，跳过原生暗色网站，在反转亮色页面的同时保护图片、视频、Canvas 与浏览器 HUD 原色。
- **无痕隐私模式 (Incognito) & 一键清理站点数据**：开启无痕模式后暂停写入浏览历史与会话快照；支持一键清除 WebView 缓存、Cookie 与站点存储。
- **沉浸式全屏 (`F11`) & 页面缩放 (`Ctrl+=` / `Ctrl+-` / `Ctrl+0`)**：无边框沉浸全屏自动收起顶栏（鼠标移至屏幕顶部 `6px` 边缘即可悬停唤出顶栏）。
- **`!Bang` 极速搜索指令**：在地址栏或起始页输入 `!gh wry`、`!yt music`、`!b rust`、`!w linux`、`!rd`、`!tr` 或自定义触发词即可直达对应站点搜索。
- **原生网络层广告拦截 & 系统衔接**：Windows WebView2 `WebResourceRequested` + Android `shouldInterceptRequest` 原生拦截 65+ 广告追踪域名；支持下载自动去重命名、`mailto:`/`tel:`/`intent://` 外部唤起与 Android 预测式返回手势。

---

## JSON 自定义格式速览

> 提示：你既可以在 `fynexo://settings` 界面中全程用鼠标/触控完成以下所有配置，也可以直接编辑或分享对应的 `.json` 文件。

### 1. 自定义主题 (`themes/<theme-id>.json`)
可在 `fynexo://settings` -> **Appearance -> Visual color palette designer** 中直接用取色器调色并点击 **`Save as theme .json`**，或在 `themes/` 目录放入 `.json` 文件：

```json
{
  "id": "catppuccin",
  "name": "Catppuccin Mocha",
  "author": "Community",
  "description": "Soothing pastel dark palette",
  "colors": {
    "bg": "#11111b",
    "panel": "#181825",
    "surface": "#1e1e2e",
    "elevated": "#313244",
    "border": "#313244",
    "border_hover": "#45475a",
    "fg": "#cdd6f4",
    "secondary": "#bac2de",
    "muted": "#7f849c",
    "accent": "#cba6f7",
    "accent_bg": "#2a2438",
    "hover": "#242436",
    "tab_active": "#2b2b3d",
    "tab_inactive": "#1e1e2b"
  }
}
```

### 2. 站点级 CSS & JS 规则 (`fynexo_rules.json`)
支持 `*`（所有外部网页）、`github.com`（精确域名及子域）或 `*.bilibili.com` 匹配，零后台内存开销注入自定义样式与脚本：

```json
[
  {
    "id": "clean-app-banners",
    "name": "Hide Open-in-App floating banners",
    "domain": "*",
    "enabled": true,
    "css": "[class*=\"open-in-app\"], [id*=\"app-banner\"] { display: none !important; }",
    "js": ""
  }
]
```

### 3. 自定义广告屏蔽与白名单 (`fynexo_adblock.json`)
在内置 65+ 广告域名库基础上追加自定义拦截域名或白名单（访问白名单站点或请求白名单域名时自动放行）：

```json
{
  "custom_blocked_domains": ["promo-popup.example.com"],
  "whitelisted_domains": ["trusted-site.org"]
}
```

### 4. 搜索引擎、`!Bang`、UA 与缩放 (`fynexo_config.json`)
```json
{
  "theme": "dark",
  "enforce_perf": true,
  "adblock": true,
  "restore_session": true,
  "force_dark": false,
  "incognito": false,
  "default_zoom": 1.0,
  "user_agent_mode": "default",
  "custom_user_agent": "",
  "search_engine": "google",
  "homepage": "fynexo://newtab",
  "search_engines": [
    { "id": "google", "name": "Google", "url": "https://www.google.com/search?q={query}" }
  ],
  "bangs": [
    { "trigger": "!gh", "name": "GitHub", "url": "https://github.com/search?q={query}" }
  ]
}
```

### 5. 组件几何与起始页布局 (`fynexo_styles.json`)
精细控制 `topbar`、`tabs`、`address_bar`（默认 `mode: "inline"` 按需挂载内联地址栏，平时仅保留轻量 `<button>` 伪装框、点击或 `Ctrl+L` 时才原地替换为 `<input>` 并失焦即销毁；也可在设置或 JSON 中切换为 `"modal"` 居中命令面板）、`search_modal`、`mobile_bar`、`tab_drawer`、`settings_page` 以及 `newtab`（主副标题、时钟显示与 12/24 小时制、快捷卡片列数 `0=自适应 / 2..6`、历史记录开关与 `custom_css`）。

### 6. 桌面端快捷键映射 (`fynexo_keybinds.json`)
默认快捷键如下（均可在 `fynexo://settings` -> **Shortcuts** 点击按钮直接按键录制修改）：

| 功能字段 | 默认快捷键 | 说明 |
| :--- | :--- | :--- |
| `omnibox` | `Ctrl+L` | 唤起地址栏与本地联想 / `!Bang` 面板 |
| `new_tab` | `Ctrl+T` | 新建标签页 |
| `close_tab` | `Ctrl+W` | 关闭当前未固定标签页 |
| `reopen_closed_tab` | `Ctrl+Shift+T` | 恢复最近关闭的标签页 |
| `next_tab` | `Ctrl+Tab` | 循环切换标签页（配合 `Shift` 反向切换） |
| `bookmark_page` | `Ctrl+D` | 收藏 / 取消收藏当前网页至快捷网站 |
| `find_in_page` | `Ctrl+F` | 打开页内高亮查找栏 |
| `reader_mode` | `Alt+R` | 切换纯净阅读模式 |
| `force_dark` | `Alt+Shift+D` | 切换智能强制暗色模式 |
| `fullscreen` | `F11` | 切换无边框沉浸全屏（顶部边缘悬停唤出顶栏） |
| `preferences` | `Ctrl+,` | 打开 / 返回偏好设置 (`fynexo://settings`) |
| `zoom_in` / `zoom_out` / `zoom_reset` | `Ctrl+=` / `Ctrl+-` / `Ctrl+0` | 页面放大 / 缩小 / 重置 100% |

> 小技巧：桌面端**右键点击任意标签页**即可快速固定 / 取消固定（Pin / Unpin）；移动端打开标签抽屉点击图钉图标即可固定标签。

---

## 数据存储目录

- **开发 / 便携联动模式（桌面端）**：若工作目录下存在 `./themes/`、`./fynexo_config.json`、`./fynexo_styles.json`、`./fynexo_shortcuts.json`、`./fynexo_rules.json`、`./fynexo_adblock.json` 或 `./fynexo_keybinds.json`，Fynexo 会自动与正式配置目录双向同步修改。
- **Windows 正式目录**：`%APPDATA%\Fynexo\`（可通过环境变量 `FYNEXO_DATA_DIR` 自定义覆盖）
- **Android 正式目录**：`/data/data/com.horizoralabs.fynexo/files/`（导出的 `.json` 与配置包保存在系统 `/storage/emulated/0/Download/`）

---

## 编译与打包

### Windows 桌面端运行与构建
```powershell
# 开发调试运行
cargo run

# 编译体积与速度优化的 Release 可执行文件
cargo build --release
```
产物位于 `target/release/fynexo.exe`（已开启 LTO、`codegen-units = 1`、`panic = "abort"` 与符号剥离）。

### Android 移动端编译 APK
```powershell
# 构建 64 位 ARM Debug APK（默认）
.\scripts\build_android.ps1

# 构建 64 位 ARM Release APK（设置 FYNEXO_KEYSTORE_* 环境变量可正式签名）
.\scripts\build_android.ps1 -Release

# 构建全架构 Universal Release APK
.\scripts\build_android.ps1 -Release -Arch all
```
APK 产物位于 `gen/android/app/build/outputs/apk/<arm64|universal>/<debug|release>/`。

---

## 项目源码结构

```text
fynexo/
├── build.rs                  # 编译期压缩 HUD/内部页资源、嵌入 Windows 图标与 .env 配置
├── Cargo.toml                # Rust 依赖与 Release 体积/LTO 优化配置
├── scripts/                  # 前端校验、Windows 打包与 Android 构建脚本
├── packaging/                # Windows Inno Setup 安装器脚本
└── src/
    ├── main.rs               # 桌面端进程入口
    ├── lib.rs                # 跨平台库入口与 Android JNI 绑定
    ├── adblock.rs            # O(1) 原生网络层广告拦截、规则订阅与 WebView2 快捷键钩子
    ├── i18n.rs               # 跨平台语言归一化
    ├── tabs.rs               # 标签状态机、MRU/开关策略、固定标签保护与工作区快照
    ├── util.rs               # 原子写入、锁安全、JSON 安全转义与模板拼接工具
    ├── chrome_ext/           # CRX3/ZIP 解析与 Chromium 扩展引擎支持
    ├── app/                  # 事件循环、IPC 分发器 (ipc/)、安全校验、标签池、下载加速、同步与翻译
    ├── config/               # 模块化 JSON 配置、完整主题包、密码库 (vault.rs) 与精简 Payload
    ├── hud/                  # HUD 外壳、轻量内容页代理 (content_agent.js)、ScriptForge、强暗与样式
    └── pages/                # 内置页面（newtab / settings / bookmarks / history / downloads）
```
