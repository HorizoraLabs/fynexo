#[derive(Debug, Clone, Copy, Default, PartialEq)]
pub struct HudInsetLogical {
    pub top: f64,
    pub left: f64,
    pub right: f64,
    pub bottom: f64,
}

#[derive(Debug, Clone, Copy, PartialEq)]
pub struct HudRegionRectLogical {
    pub x: f64,
    pub y: f64,
    pub w: f64,
    pub h: f64,
    pub r: f64,
}

#[derive(Debug, Clone)]
pub enum UserEvent {
    SyncHudLayout {
        win_id: usize,
        inset: HudInsetLogical,
        regions: Vec<HudRegionRectLogical>,
        chrome_count: usize,
        has_overlay: bool,
        frame_radius: f64,
    },
    SyncSideWebPanel {
        win_id: usize,
        open: bool,
        url: String,
        x: f64,
        y: f64,
        w: f64,
        h: f64,
        mobile_ua: bool,
        reload: bool,
        nav: String,
    },
    HoverLinkUrl {
        win_id: usize,
        url: String,
    },
    FindInPage {
        win_id: usize,
        query: String,
        step: i32,
        case_sensitive: bool,
        close: bool,
    },
    FindInPageResult {
        win_id: usize,
        current: usize,
        total: usize,
    },
    BatchTabsAction {
        win_id: usize,
        ids: Vec<usize>,
        action: String,
        group_name: Option<String>,
        group_color: Option<String>,
        group_id: Option<String>,
        folder: Option<String>,
    },
    MoveTabToOtherWindow {
        from_win_id: usize,
        tab_id: usize,
    },
    ContentAction {
        win_id: usize,
        action: String,
        payload: serde_json::Value,
    },
    HudAction {
        win_id: usize,
        action: String,
    },
    ContentPointerDown {
        win_id: usize,
    },
    ContentPageMeta {
        win_id: usize,
        tab_id: usize,
        meta: serde_json::Value,
    },
    ShowPageContextMenu {
        win_id: usize,
        tab_id: usize,
        x_phys: i32,
        y_phys: i32,
        target: serde_json::Value,
    },
    NewWindow { url: Option<String>, incognito: bool, container: Option<String> },
    ListOtherWindows { win_id: usize },
    MoveTabToWindow {
        from_win_id: usize,
        tab_id: usize,
        to_win_id: usize,
        insert_frac: Option<f64>,
    },
    DetachOrMoveTab {
        from_win_id: usize,
        tab_id: usize,
        allow_cross_window: bool,
    },
    SleepTab { win_id: usize, tab_id: usize },
    Navigate { win_id: usize, url: String },
    SwitchTab { win_id: usize, id: usize, url: String },
    ResetWorkspace { win_id: usize, active_id: usize, active_url: String },
    RevealPendingTab { win_id: usize, id: usize, gen: u64 },
    TabPaintReady { win_id: usize, tab_id: usize },
    ToggleBackgroundPlay { win_id: usize, id: usize, active: bool },
    ToggleTabMute { win_id: usize, id: usize, muted: bool },
    ToggleBossKey(usize),
    BootSync { win_id: usize, tab_id: usize },
    SyncNavState { win_id: usize, tab_id: usize },
    SyncConfig,
    SyncTabs(usize),
    PageStarted { win_id: usize, tab_id: usize, url: String },
    PageFinished { win_id: usize, tab_id: usize, url: String },
    DownloadUpdate {
        id: u64,
        name: String,
        status: String,
        bytes_received: u64,
        total_bytes: u64,
        speed_bps: u64,
        saved_path: Option<String>,
        url: Option<String>,
    },
    PauseDownload(u64),
    ResumeDownload(u64),
    CancelDownload(u64),
    RetryDownload {
        win_id: usize,
        url: String,
    },
    StartTurboDownload {
        url: String,
    },
    #[cfg(target_os = "windows")]
    DownloadSaveDialogFinished {
        dialog_id: u64,
        chosen_path: Option<std::path::PathBuf>,
    },
    #[cfg(target_os = "windows")]
    DownloadProbeFinished {
        probe_id: u64,
        supports_range: bool,
        total_bytes: u64,
        cookie_header: String,
    },
    SyncDownloads,
    TranslateResult {
        win_id: usize,
        tab_id: usize,
        req_id: u64,
        target_lang: String,
        items: Vec<(u32, String)>,
        error: Option<String>,
    },
    QuerySiteCookies {
        win_id: usize,
        req_id: u64,
        uri: String,
    },
    SiteCookiesResult {
        win_id: usize,
        req_id: u64,
        uri: String,
        cookies: Vec<super::site_data::SiteCookieItem>,
    },
    DeleteSiteCookie {
        win_id: usize,
        name: String,
        domain: String,
        path: String,
        uri: String,
    },
    ClearOriginCookies {
        win_id: usize,
        uri: String,
    },
    CaptureScreenshot(usize),
    CaptureFullScreenshot(usize),
    SavePagePdf(usize),
    SaveMarkdownFile {
        title: String,
        url: String,
        markdown: String,
    },
    SaveImageUrl {
        win_id: usize,
        url: String,
    },
    ClearBrowsingData {
        win_id: usize,
        range_secs: u64,
        clear_history: bool,
        clear_cookies: bool,
        clear_cache: bool,
    },
    ToggleSplitView {
        win_id: usize,
        tab_id: Option<usize>,
    },
    SplitDropTab {
        win_id: usize,
        source_tab_id: usize,
        target_tab_id: usize,
        side: String,
    },
    RemoveSplitTab {
        win_id: usize,
        tab_id: usize,
    },
    SetSplitRatio {
        win_id: usize,
        node_id: Option<u32>,
        ratio: f64,
    },
    SwapSplitPanes(usize),
    CloseSplitView(usize),
    CloudSyncResult {
        action: String,
        ok: bool,
        silent: bool,
        message: String,
        pulled_bundle: Option<Box<super::sync::CloudSyncBundle>>,
        decrypted_vault: Option<Result<crate::config::PasswordVault, String>>,
    },
    VaultMatches {
        win_id: usize,
        host: String,
        matches: Vec<crate::config::VaultMatchSummary>,
    },
    VaultPromptSave {
        win_id: usize,
        origin: String,
        host: String,
        title: String,
        username: String,
        password: String,
        is_update: bool,
    },
    VaultFillActiveTab {
        win_id: usize,
        username: String,
        password: String,
    },
    AutofillProfileMatches {
        win_id: usize,
        profiles: Vec<crate::config::AutofillProfileSummary>,
    },
    AutofillProfileActiveTab {
        win_id: usize,
        profile: crate::config::AutofillProfile,
    },
    AdblockListsUpdated {
        ok: bool,
        silent: bool,
        message: String,
    },
    PopupBlocked {
        win_id: usize,
        source_host: String,
        target_url: String,
    },
    PageBlockedHostsResult {
        win_id: usize,
        host: String,
        items: Vec<crate::adblock::BlockedHostItem>,
    },
    #[cfg(target_os = "android")]
    AndroidCloudSyncHttp {
        action: String,
        provider: String,
        method: String,
        url: String,
        headers_json: String,
        body: Option<String>,
    },
    ExternalLaunch {
        url: Option<String>,
    },
    InstallWebApp {
        win_id: usize,
        name: String,
        url: String,
        create_desktop: bool,
        create_start_menu: bool,
        icon_png_b64: Option<String>,
        launch_now: bool,
    },
    LaunchWebApp {
        id: String,
    },
    UninstallWebApp {
        id: String,
    },
    RecreateWebAppShortcut {
        id: String,
    },
    OpenAppInBrowser {
        win_id: usize,
        url: String,
    },
    SetWindowAlwaysOnTop {
        win_id: usize,
        enabled: bool,
    },
    SetWindowOpacity {
        win_id: usize,
        opacity: f64,
    },
    MinimizeToTray(usize),
    #[cfg(target_os = "windows")]
    TrayIconReady {
        win_id: usize,
        ok: bool,
    },
    RestoreFromTray(usize),
    OpenLinkPeek {
        win_id: usize,
        url: String,
    },
    UpdatePeekUrl {
        win_id: usize,
        url: String,
    },
    CloseLinkPeek(usize),
    PromoteLinkPeek(usize),
    ClearLocalCertExceptions,
    SetTabAutoReload {
        win_id: usize,
        tab_id: usize,
        interval_secs: u64,
    },
    TickAutoReload {
        win_id: usize,
        tab_id: usize,
        gen: u64,
    },
    NewContainerTab {
        win_id: usize,
        container: String,
        url: Option<String>,
    },
    Toast(String),
    ToggleFullscreen { win_id: usize, explicit: Option<bool> },
    ApplyZoom(f64),
    ClearSiteData(usize),
    SyncAdblockFilters,
    SyncAutofill(bool),
    SyncDevTools(bool),
    RendererCrashed { win_id: usize, tab_id: usize, unresponsive: bool },
    UpdateUserAgent(Option<String>),
    WindowMinimize(usize),
    WindowMaximize(usize),
    WindowClose(usize),
    #[cfg(target_os = "windows")]
    NativeAccelerator {
        win_id: usize,
        action: String,
    },
    WindowDrag(usize),
    GoBack(usize),
    GoForward(usize),
    Reload(usize),
    StopLoading(usize),
    HardReload {
        win_id: usize,
        clear_site_data: bool,
    },
    TabAudioStateChanged {
        win_id: usize,
        tab_id: usize,
        playing: bool,
    },
    CaptureViewportScreenshot(usize),
    ReloadTab { win_id: usize, id: usize },
    OpenDevtools {
        win_id: usize,
        force_open: bool,
        force_window: bool,
    },
    CloseDevtools(usize),
    SetDevtoolsDock {
        win_id: usize,
        side: String,
    },
    SetDevtoolsRatio {
        win_id: usize,
        ratio: f64,
        commit: bool,
    },
    ToggleResponsiveMode {
        win_id: usize,
        explicit: Option<bool>,
    },
    SetResponsiveMode {
        win_id: usize,
        active: bool,
        width: u32,
        height: u32,
        dpr: f64,
        mobile: bool,
        zoom: f64,
        preset: String,
        network: String,
        color_scheme: String,
        dual_view: bool,
    },
    #[cfg(target_os = "windows")]
    DockedDevtoolsTargetReady {
        win_id: usize,
        tab_id: usize,
        frontend_url: Option<String>,
    },
    JumpTabHistory {
        win_id: usize,
        offset: i32,
    },
    MediaControl {
        win_id: usize,
        tab_id: usize,
        action: String,
    },
    OpenDroppedFiles {
        win_id: usize,
        paths: Vec<std::path::PathBuf>,
    },
    QueryTlsCert {
        win_id: usize,
        url: String,
    },
    QueryLanIp(usize),
    TlsCertReady {
        win_id: usize,
        info: super::tls_info::TlsCertInfo,
    },
    CheckBookmarksHealth {
        win_id: usize,
    },
    BookmarksHealthResult {
        win_id: usize,
        results: Vec<super::tls_info::BookmarkHealthItem>,
    },
    EvalScript { win_id: usize, script: String },
    /// Strictly gated script evaluation that ONLY executes when the visible tab is an internal `fynexo://` page.
    EvalInternalScript { win_id: usize, script: String },
    RequestResourceUsage(usize),
    TrimWorkingSet(usize),
    ResourceUsageReady {
        win_id: usize,
        stats_json: serde_json::Value,
        toast_msg: Option<String>,
    },
    RequestTabPreview {
        win_id: usize,
        tab_id: usize,
    },
    TabPreviewCaptured {
        win_id: usize,
        tab_id: usize,
        data_url: String,
    },
    TabPreviewReady {
        win_id: usize,
        tab_id: usize,
        payload: serde_json::Value,
    },
    SweepIdleTabs,
    InstallChromeExtUnpacked {
        entry: Box<crate::chrome_ext::ChromeExtensionEntry>,
    },
    ChromeExtRuntimeReady {
        entry_id: String,
        runtime_id: String,
        enabled: bool,
        error: Option<String>,
    },
    ChromeExtSynced(Vec<(String, String, bool)>),
    ToggleChromeExt {
        id: String,
        enabled: bool,
    },
    RemoveChromeExt {
        id: String,
    },
    OpenChromeExtPopup {
        win_id: usize,
        id: String,
    },
    OpenChromeExtOptions {
        win_id: usize,
        id: String,
    },
    CloseChromeExtPopup,
    OpenUrlInWindow {
        win_id: usize,
        url: String,
    },
    SearchSuggestions {
        win_id: usize,
        req_id: u64,
        query: String,
        engine: String,
        suggestions: Vec<String>,
    },
    #[cfg(target_os = "android")]
    AndroidFetchSuggestions {
        win_id: usize,
        req_id: u64,
        url: String,
        engine: String,
        query: String,
    },
}
