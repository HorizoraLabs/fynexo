//! OS integration: per-user Windows Default Browser registration (HKCU, zero UAC),
//! per-profile single-instance Named Pipe hand-off, local HTML/PDF CLI URL resolution,
//! and procedural branded window icon generation.

use std::collections::HashSet;
use std::path::Path;
use std::sync::{LazyLock, RwLock};
use tao::event_loop::EventLoopProxy;

use super::events::UserEvent;
use super::security;
use super::url::normalize_logical_url;

static DROPPED_FILE_URLS: LazyLock<RwLock<HashSet<String>>> =
    LazyLock::new(|| RwLock::new(HashSet::new()));

pub fn register_dropped_file_url(url: &str) {
    let key = url.trim().to_ascii_lowercase();
    if key.starts_with("file:///") && !key.starts_with("file:////") {
        if let Ok(mut set) = DROPPED_FILE_URLS.write() {
            if set.len() > 256 {
                set.clear();
            }
            set.insert(key);
        }
    }
}

pub fn is_allowed_dropped_file_url(url: &str) -> bool {
    let trimmed = url.trim();
    if trimmed.bytes().any(|b| b <= 0x1f || b == 0x7f) {
        return false;
    }
    let key = trimmed.split(['?', '#']).next().unwrap_or(trimmed).to_ascii_lowercase();
    DROPPED_FILE_URLS
        .read()
        .ok()
        .is_some_and(|set| set.contains(&key))
}

fn path_to_local_file_url(path: &Path) -> String {
    let abs = std::fs::canonicalize(path).unwrap_or_else(|_| path.to_path_buf());
    let mut s = abs.to_string_lossy().replace('\\', "/");
    if let Some(stripped) = s.strip_prefix("//?/") {
        s = stripped.to_string();
    }
    let encoded = s
        .replace('%', "%25")
        .replace(' ', "%20")
        .replace('#', "%23")
        .replace('?', "%3F");
    if encoded.starts_with('/') {
        format!("file://{}", encoded)
    } else {
        format!("file:///{}", encoded)
    }
}

/// True when `url` is a local `file:///` document URL pointing to a safe static document (`.htm`, `.html`, `.pdf`).
/// Rejects remote UNC/SMB `file://host/...` URLs, control chars, and non-document extensions.
pub fn is_safe_local_document_file_url(url: &str) -> bool {
    let trimmed = url.trim();
    if trimmed.is_empty() || trimmed.bytes().any(|b| b <= 0x1f || b == 0x7f) {
        return false;
    }
    let lower = trimmed.to_ascii_lowercase();
    let Some(rest) = lower.strip_prefix("file:///") else {
        return false;
    };
    if rest.starts_with('/') {
        return false;
    }
    let clean = rest.split(['?', '#']).next().unwrap_or("");
    let filename = clean.rsplit('/').next().unwrap_or("");
    let Some((_, ext)) = filename.rsplit_once('.') else {
        return false;
    };
    matches!(ext, "html" | "htm" | "pdf")
}

/// Convert an OS-dropped local file path to a `file:///` URL and register it in the explicit
/// user-drop allowlist so previewable media/docs can open safely without widening general navigation.
pub fn parse_dropped_file_path(path: &Path) -> Option<String> {
    if !path.is_file() {
        return None;
    }
    let ext = path
        .extension()
        .and_then(|e| e.to_str())
        .map(|s| s.to_ascii_lowercase())
        .unwrap_or_default();
    if !matches!(
        ext.as_str(),
        "htm"
            | "html"
            | "pdf"
            | "svg"
            | "png"
            | "jpg"
            | "jpeg"
            | "webp"
            | "gif"
            | "bmp"
            | "ico"
            | "avif"
            | "txt"
            | "md"
            | "json"
            | "xml"
            | "csv"
            | "mp4"
            | "webm"
            | "mp3"
            | "wav"
            | "ogg"
    ) {
        return None;
    }
    let file_url = path_to_local_file_url(path);
    register_dropped_file_url(&file_url);
    Some(file_url)
}

/// Resolve a CLI argument (HTTP/HTTPS/fynexo:// URL or existing local `.htm`/`.html`/`.pdf` file path)
/// into a launchable URL string.
pub fn parse_launch_target(raw: &str) -> Option<String> {
    let trimmed = raw.trim().trim_matches('"');
    if trimmed.is_empty() {
        return None;
    }
    if security::is_safe_navigation_target(trimmed) {
        return Some(normalize_logical_url(trimmed));
    }
    if is_safe_local_document_file_url(trimmed) {
        return Some(trimmed.to_string());
    }
    let path = Path::new(trimmed);
    let ext = path
        .extension()
        .and_then(|e| e.to_str())
        .map(|s| s.to_ascii_lowercase())
        .unwrap_or_default();
    if matches!(ext.as_str(), "htm" | "html" | "pdf") && path.is_file() {
        return Some(path_to_local_file_url(path));
    }
    None
}

#[cfg(target_os = "windows")]
fn single_instance_pipe_name(profile_id: &str) -> String {
    let clean: String = profile_id
        .chars()
        .filter(|c| c.is_ascii_alphanumeric() || matches!(c, '-' | '_'))
        .take(32)
        .collect();
    let suffix = if clean.is_empty() { "default" } else { &clean };
    format!(r"\\.\pipe\FynexoSingleInstance_{}", suffix)
}

/// If another Fynexo instance for the same profile is already running, forward the optional
/// launch URL (or focus ping) over the Named Pipe and return `true` so this process can exit cleanly.
#[cfg(target_os = "windows")]
pub fn try_forward_to_running_instance(profile_id: &str, url: Option<&str>) -> bool {
    use std::io::Write;
    let pipe = single_instance_pipe_name(profile_id);
    if let Ok(mut f) = std::fs::OpenOptions::new().write(true).open(&pipe) {
        let payload = format!("{}\n", url.unwrap_or("__FOCUS__"));
        let _ = f.write_all(payload.as_bytes());
        let _ = f.flush();
        true
    } else {
        false
    }
}

#[cfg(not(target_os = "windows"))]
pub fn try_forward_to_running_instance(_profile_id: &str, _url: Option<&str>) -> bool {
    false
}

/// Spawn a lightweight background Named Pipe server thread that forwards external URL clicks
/// into this running Fynexo process as `UserEvent::ExternalLaunch`.
#[cfg(target_os = "windows")]
pub fn start_single_instance_listener(profile_id: &str, proxy: EventLoopProxy<UserEvent>) {
    let pipe_name = single_instance_pipe_name(profile_id);
    let _ = std::thread::Builder::new()
        .name("fynexo-single-instance".to_string())
        .spawn(move || {
            #[link(name = "kernel32")]
            extern "system" {
                fn CreateNamedPipeW(
                    lp_name: *const u16,
                    dw_open_mode: u32,
                    dw_pipe_mode: u32,
                    n_max_instances: u32,
                    n_out_buffer_size: u32,
                    n_in_buffer_size: u32,
                    n_default_time_out: u32,
                    lp_security_attributes: *mut core::ffi::c_void,
                ) -> isize;
                fn ConnectNamedPipe(
                    h_named_pipe: isize,
                    lp_overlapped: *mut core::ffi::c_void,
                ) -> i32;
                fn ReadFile(
                    h_file: isize,
                    lp_buffer: *mut u8,
                    n_number_of_bytes_to_read: u32,
                    lp_number_of_bytes_read: *mut u32,
                    lp_overlapped: *mut core::ffi::c_void,
                ) -> i32;
                fn DisconnectNamedPipe(h_named_pipe: isize) -> i32;
                fn CloseHandle(h_object: isize) -> i32;
                fn GetLastError() -> u32;
            }

            const INVALID_HANDLE_VALUE: isize = -1;
            const PIPE_ACCESS_INBOUND: u32 = 0x0000_0001;
            const PIPE_TYPE_BYTE: u32 = 0x0000_0000;
            const PIPE_READMODE_BYTE: u32 = 0x0000_0000;
            const PIPE_WAIT: u32 = 0x0000_0000;
            const PIPE_REJECT_REMOTE_CLIENTS: u32 = 0x0000_0008;
            const ERROR_PIPE_CONNECTED: u32 = 535;

            let name_w: Vec<u16> = pipe_name
                .encode_utf16()
                .chain(std::iter::once(0))
                .collect();

            let mut handle = INVALID_HANDLE_VALUE;
            loop {
                if handle == INVALID_HANDLE_VALUE {
                    handle = unsafe {
                        CreateNamedPipeW(
                            name_w.as_ptr(),
                            PIPE_ACCESS_INBOUND,
                            PIPE_TYPE_BYTE
                                | PIPE_READMODE_BYTE
                                | PIPE_WAIT
                                | PIPE_REJECT_REMOTE_CLIENTS,
                            8,
                            0,
                            4096,
                            0,
                            std::ptr::null_mut(),
                        )
                    };
                    if handle == INVALID_HANDLE_VALUE {
                        std::thread::sleep(std::time::Duration::from_millis(500));
                        continue;
                    }
                }

                let connected = unsafe {
                    ConnectNamedPipe(handle, std::ptr::null_mut()) != 0
                        || GetLastError() == ERROR_PIPE_CONNECTED
                };
                if connected {
                    let mut buf = [0u8; 4096];
                    let mut bytes_read: u32 = 0;
                    let ok = unsafe {
                        ReadFile(
                            handle,
                            buf.as_mut_ptr(),
                            buf.len() as u32,
                            &mut bytes_read,
                            std::ptr::null_mut(),
                        ) != 0
                    };
                    if ok && bytes_read > 0 {
                        let raw = String::from_utf8_lossy(&buf[..bytes_read as usize]);
                        let line = raw.lines().next().unwrap_or("").trim();
                        if line == "__FOCUS__" || line.is_empty() {
                            let _ = proxy.send_event(UserEvent::ExternalLaunch { url: None });
                        } else if let Some(app_id) = line.strip_prefix("__APP__:") {
                            let clean_id = app_id.trim();
                            if !clean_id.is_empty() {
                                let _ = proxy.send_event(UserEvent::LaunchWebApp {
                                    id: clean_id.to_string(),
                                });
                            }
                        } else if let Some(target) = parse_launch_target(line) {
                            let _ = proxy.send_event(UserEvent::ExternalLaunch {
                                url: Some(target),
                            });
                        }
                    }
                    unsafe {
                        DisconnectNamedPipe(handle);
                    }
                } else {
                    unsafe {
                        CloseHandle(handle);
                    }
                    handle = INVALID_HANDLE_VALUE;
                    std::thread::sleep(std::time::Duration::from_millis(100));
                }
            }
        });
}

#[cfg(not(target_os = "windows"))]
pub fn start_single_instance_listener(_profile_id: &str, _proxy: EventLoopProxy<UserEvent>) {}

fn poly_sdf(px: f32, py: f32, pts: &[(f32, f32)]) -> f32 {
    let mut d = f32::INFINITY;
    let mut inside = false;
    let n = pts.len();
    let mut j = n - 1;
    for i in 0..n {
        let (xi, yi) = pts[i];
        let (xj, yj) = pts[j];
        let ex = xj - xi;
        let ey = yj - yi;
        let wx = px - xi;
        let wy = py - yi;
        let t = ((wx * ex + wy * ey) / (ex * ex + ey * ey + 1e-12)).clamp(0.0, 1.0);
        let dx = wx - ex * t;
        let dy = wy - ey * t;
        let dist2 = dx * dx + dy * dy;
        if dist2 < d {
            d = dist2;
        }
        let cond = (yi > py) != (yj > py) && px < ((xj - xi) * (py - yi)) / (yj - yi + 1e-12) + xi;
        if cond {
            inside = !inside;
        }
        j = i;
    }
    let dist = d.sqrt();
    if inside {
        -dist
    } else {
        dist
    }
}

/// Procedurally render a crisp anti-aliased RGBA Fynexo brand icon
/// (dark obsidian squircle badge with Fynexo's sculpted 2-blade geometric "F" monogram).
pub fn render_app_icon_rgba(size: u32) -> Vec<u8> {
    const TOP_BLADE: [(f32, f32); 4] = [(33.5, 27.5), (78.5, 27.5), (71.5, 40.5), (33.5, 40.5)];
    const MID_BLADE: [(f32, f32); 4] = [(33.5, 46.5), (68.5, 46.5), (61.8, 59.0), (33.5, 59.0)];
    const STEM_BLADE: [(f32, f32); 4] = [(33.5, 46.5), (47.2, 46.5), (47.2, 74.2), (33.5, 81.0)];

    let mut rgba = vec![0u8; (size * size * 4) as usize];
    let scale = 108.0 / (size as f32);
    let edge_aa = (64.0 / (size as f32)).max(0.35);

    let sample = |px: f32, py: f32| -> [f32; 4] {
        let u = px * scale;
        let v = py * scale;

        // Rounded squircle container centered at (54, 54)
        let nx = (u - 54.0).abs();
        let ny = (v - 54.0).abs();
        let r = 21.5f32;
        let b = 51.0 - r;
        let qx = (nx - b).max(0.0);
        let qy = (ny - b).max(0.0);
        let sdf = (qx * qx + qy * qy).sqrt() - r;
        if sdf > edge_aa {
            return [0.0, 0.0, 0.0, 0.0];
        }
        let alpha = ((edge_aa - sdf) / (2.0 * edge_aa)).clamp(0.0, 1.0);

        // Obsidian-indigo studio backdrop
        let t_diag = ((u * 0.42 + v * 0.58) / 108.0).clamp(0.0, 1.0);
        let mut cr = 22.0 + (9.0 - 22.0) * t_diag;
        let mut cg = 26.0 + (11.0 - 26.0) * t_diag;
        let mut cb = 43.0 + (18.0 - 43.0) * t_diag;

        // Ambient indigo aura behind the F mark
        let gx = (u - 50.0) / 38.0;
        let gy = (v - 44.0) / 38.0;
        let glow = (-(gx * gx + gy * gy) * 1.45).exp() * 0.36;
        cr += 96.0 * glow;
        cg += 108.0 * glow;
        cb += 255.0 * glow;

        // Crisp hairline glass rim
        if sdf > -1.4 && sdf <= 0.1 {
            let top_bias = (1.0 - (v - 4.0) / 86.0).clamp(0.2, 1.0);
            let rim = ((sdf + 1.4) / 1.4).clamp(0.0, 1.0) * 0.28 * top_bias;
            cr = cr * (1.0 - rim) + 158.0 * rim;
            cg = cg * (1.0 - rim) + 170.0 * rim;
            cb = cb * (1.0 - rim) + 255.0 * rim;
        }

        // Subtle drop shadow
        let sh_top = poly_sdf(u - 0.8, v - 2.4, &TOP_BLADE) - 1.2;
        let sh_low = poly_sdf(u - 0.8, v - 2.4, &MID_BLADE)
            .min(poly_sdf(u - 0.8, v - 2.4, &STEM_BLADE))
            - 1.2;
        let sh_min = sh_top.min(sh_low);
        if sh_min < 5.5 {
            let sh_a = ((5.5 - sh_min) / 6.5).clamp(0.0, 1.0) * 0.38;
            cr *= 1.0 - sh_a;
            cg *= 1.0 - sh_a;
            cb *= 1.0 - sh_a;
        }

        // Lower Stem + Mid Blade (electric indigo -> violet-blue)
        let d_low = poly_sdf(u, v, &MID_BLADE).min(poly_sdf(u, v, &STEM_BLADE)) - 1.1;
        if d_low < edge_aa {
            let a = ((edge_aa - d_low) / (2.0 * edge_aa)).clamp(0.0, 1.0);
            let t = (((u - 33.5) * 0.65 + (v - 46.5) * 0.85) / 52.0).clamp(0.0, 1.0);
            let lr = 148.0 + (92.0 - 148.0) * t;
            let lg = 160.0 + (102.0 - 160.0) * t;
            let lb = 255.0 + (245.0 - 255.0) * t;
            cr = cr * (1.0 - a) + lr * a;
            cg = cg * (1.0 - a) + lg * a;
            cb = cb * (1.0 - a) + lb * a;
        }

        // Upper Sweeping Crown (crisp white -> soft periwinkle)
        let d_top = poly_sdf(u, v, &TOP_BLADE) - 1.2;
        if d_top < edge_aa {
            let a = ((edge_aa - d_top) / (2.0 * edge_aa)).clamp(0.0, 1.0);
            let t = ((u - 33.5) / 46.0).clamp(0.0, 1.0);
            let tr = 255.0 + (214.0 - 255.0) * t;
            let tg = 255.0 + (222.0 - 255.0) * t;
            let tb = 255.0;
            cr = cr * (1.0 - a) + tr * a;
            cg = cg * (1.0 - a) + tg * a;
            cb = cb * (1.0 - a) + tb * a;
        }

        [
            cr.clamp(0.0, 255.0),
            cg.clamp(0.0, 255.0),
            cb.clamp(0.0, 255.0),
            alpha * 255.0,
        ]
    };

    for y in 0..size {
        for x in 0..size {
            // 2x2 supersampling for crisp edges
            let mut acc = [0.0f32; 4];
            for sy in [0.25f32, 0.75f32] {
                for sx in [0.25f32, 0.75f32] {
                    let c = sample(x as f32 + sx, y as f32 + sy);
                    for i in 0..4 {
                        acc[i] += c[i] * 0.25;
                    }
                }
            }
            let idx = ((y * size + x) * 4) as usize;
            rgba[idx] = acc[0].round() as u8;
            rgba[idx + 1] = acc[1].round() as u8;
            rgba[idx + 2] = acc[2].round() as u8;
            rgba[idx + 3] = acc[3].round() as u8;
        }
    }
    rgba
}

pub fn create_app_window_icon() -> Option<tao::window::Icon> {
    static CACHED_ICON_RGBA: std::sync::OnceLock<Vec<u8>> = std::sync::OnceLock::new();
    let size = 64u32;
    let rgba = CACHED_ICON_RGBA.get_or_init(|| render_app_icon_rgba(size));
    tao::window::Icon::from_rgba(rgba.clone(), size, size).ok()
}

#[cfg(target_os = "windows")]
fn set_reg_sz(subkey: &str, value_name: Option<&str>, data: &str) -> Result<(), String> {
    use windows::core::HSTRING;
    use windows::Win32::System::Registry::{
        RegCloseKey, RegCreateKeyExW, RegSetValueExW, HKEY, HKEY_CURRENT_USER, KEY_WRITE,
        REG_OPTION_NON_VOLATILE, REG_SZ,
    };

    let subkey_h = HSTRING::from(subkey);
    let mut hkey = HKEY::default();
    let status = unsafe {
        RegCreateKeyExW(
            HKEY_CURRENT_USER,
            &subkey_h,
            Some(0),
            None,
            REG_OPTION_NON_VOLATILE,
            KEY_WRITE,
            None,
            &mut hkey,
            None,
        )
    };
    if status.is_err() {
        return Err(format!("RegCreateKeyExW failed for {}", subkey));
    }

    let utf16: Vec<u16> = data.encode_utf16().chain(std::iter::once(0)).collect();
    let bytes = unsafe {
        std::slice::from_raw_parts(utf16.as_ptr() as *const u8, utf16.len() * 2)
    };
    let val_h = value_name.map(HSTRING::from);
    let set_status = unsafe {
        match &val_h {
            Some(name) => RegSetValueExW(hkey, name, Some(0), REG_SZ, Some(bytes)),
            None => RegSetValueExW(hkey, None, Some(0), REG_SZ, Some(bytes)),
        }
    };
    unsafe {
        let _ = RegCloseKey(hkey);
    }
    if set_status.is_err() {
        return Err(format!("RegSetValueExW failed for {}", subkey));
    }
    Ok(())
}

/// Register Fynexo as a per-user Windows browser (`HKCU`, no administrator privileges required)
/// and launch Windows Settings -> Default Apps so the user can select Fynexo for HTTP/HTTPS.
#[cfg(target_os = "windows")]
pub fn register_default_browser_and_open_settings() -> Result<(), String> {
    use windows::core::HSTRING;
    use windows::Win32::UI::Shell::ShellExecuteW;
    use windows::Win32::UI::WindowsAndMessaging::SW_SHOWNORMAL;

    let exe = std::env::current_exe().map_err(|e| format!("Cannot resolve exe path: {}", e))?;
    let exe_str = exe.to_string_lossy().to_string();
    let open_cmd = format!("\"{}\" \"%1\"", exe_str);
    let launch_cmd = format!("\"{}\"", exe_str);
    let icon_val = format!("{},0", exe_str);

    // 1. ProgID for FynexoHTML
    set_reg_sz(r"Software\Classes\FynexoHTML", None, "Fynexo HTML Document")?;
    set_reg_sz(r"Software\Classes\FynexoHTML", Some("URL Protocol"), "")?;
    set_reg_sz(r"Software\Classes\FynexoHTML\DefaultIcon", None, &icon_val)?;
    set_reg_sz(r"Software\Classes\FynexoHTML\shell\open\command", None, &open_cmd)?;

    // 2. StartMenuInternet browser capabilities
    set_reg_sz(r"Software\Clients\StartMenuInternet\Fynexo", None, "Fynexo")?;
    set_reg_sz(
        r"Software\Clients\StartMenuInternet\Fynexo\DefaultIcon",
        None,
        &icon_val,
    )?;
    set_reg_sz(
        r"Software\Clients\StartMenuInternet\Fynexo\shell\open\command",
        None,
        &launch_cmd,
    )?;
    set_reg_sz(
        r"Software\Clients\StartMenuInternet\Fynexo\Capabilities",
        Some("ApplicationName"),
        "Fynexo",
    )?;
    set_reg_sz(
        r"Software\Clients\StartMenuInternet\Fynexo\Capabilities",
        Some("ApplicationDescription"),
        "Fynexo Studio Browser",
    )?;
    set_reg_sz(
        r"Software\Clients\StartMenuInternet\Fynexo\Capabilities\URLAssociations",
        Some("http"),
        "FynexoHTML",
    )?;
    set_reg_sz(
        r"Software\Clients\StartMenuInternet\Fynexo\Capabilities\URLAssociations",
        Some("https"),
        "FynexoHTML",
    )?;
    set_reg_sz(
        r"Software\Clients\StartMenuInternet\Fynexo\Capabilities\FileAssociations",
        Some(".htm"),
        "FynexoHTML",
    )?;
    set_reg_sz(
        r"Software\Clients\StartMenuInternet\Fynexo\Capabilities\FileAssociations",
        Some(".html"),
        "FynexoHTML",
    )?;

    // 3. RegisteredApplications entry
    set_reg_sz(
        r"Software\RegisteredApplications",
        Some("Fynexo"),
        r"Software\Clients\StartMenuInternet\Fynexo\Capabilities",
    )?;

    // 4. Open Windows Settings -> Default Apps
    let verb = HSTRING::from("open");
    let target = HSTRING::from("ms-settings:defaultapps");
    unsafe {
        ShellExecuteW(None, &verb, &target, None, None, SW_SHOWNORMAL);
    }
    Ok(())
}

#[cfg(not(target_os = "windows"))]
pub fn register_default_browser_and_open_settings() -> Result<(), String> {
    Err("Default browser registration is currently supported on Windows.".to_string())
}

/// Apply Windows 11 native DWM system backdrop (`none` | `mica` | `acrylic` | `tabbed`)
/// and immersive dark titlebar polarity to a borderless `tao::window::Window`.
/// Gracefully no-ops on Windows 10 or non-Windows platforms.
#[cfg(target_os = "windows")]
pub fn apply_window_backdrop(window: &tao::window::Window, backdrop: &str, is_dark: bool) {
    use tao::platform::windows::WindowExtWindows;
    #[repr(C)]
    struct Margins {
        cx_left_width: i32,
        cx_right_width: i32,
        cy_top_height: i32,
        cy_bottom_height: i32,
    }
    #[link(name = "dwmapi")]
    extern "system" {
        fn DwmSetWindowAttribute(
            hwnd: isize,
            dw_attribute: u32,
            pv_attribute: *const core::ffi::c_void,
            cb_attribute: u32,
        ) -> i32;
        fn DwmExtendFrameIntoClientArea(hwnd: isize, p_mar_inset: *const Margins) -> i32;
    }

    const DWMWA_USE_IMMERSIVE_DARK_MODE: u32 = 20;
    const DWMWA_SYSTEMBACKDROP_TYPE: u32 = 38;
    const DWMSBT_NONE: i32 = 1;
    const DWMSBT_MAINWINDOW: i32 = 2; // Mica
    const DWMSBT_TRANSIENTWINDOW: i32 = 3; // Acrylic
    const DWMSBT_TABBEDWINDOW: i32 = 4; // Mica Alt / Tabbed

    let hwnd = window.hwnd();
    let dark_val: i32 = if is_dark { 1 } else { 0 };
    let backdrop_val: i32 = match backdrop.trim().to_ascii_lowercase().as_str() {
        "mica" => DWMSBT_MAINWINDOW,
        "acrylic" => DWMSBT_TRANSIENTWINDOW,
        "tabbed" | "mica_alt" => DWMSBT_TABBEDWINDOW,
        _ => DWMSBT_NONE,
    };
    let margins = if backdrop_val != DWMSBT_NONE {
        Margins {
            cx_left_width: -1,
            cx_right_width: -1,
            cy_top_height: -1,
            cy_bottom_height: -1,
        }
    } else {
        Margins {
            cx_left_width: 0,
            cx_right_width: 0,
            cy_top_height: 0,
            cy_bottom_height: 0,
        }
    };

    unsafe {
        let _ = DwmSetWindowAttribute(
            hwnd,
            DWMWA_USE_IMMERSIVE_DARK_MODE,
            (&dark_val as *const i32).cast(),
            std::mem::size_of::<i32>() as u32,
        );
        let _ = DwmExtendFrameIntoClientArea(hwnd, &margins);
        let _ = DwmSetWindowAttribute(
            hwnd,
            DWMWA_SYSTEMBACKDROP_TYPE,
            (&backdrop_val as *const i32).cast(),
            std::mem::size_of::<i32>() as u32,
        );
    }
}

#[cfg(not(target_os = "windows"))]
pub fn apply_window_backdrop(_window: &tao::window::Window, _backdrop: &str, _is_dark: bool) {}

/// Query Windows HKCU `AppsUseLightTheme` registry key (`true` when OS dark mode is active),
/// cached briefly (3s TTL) to avoid opening the registry on every theme/payload lookup.
#[cfg(target_os = "windows")]
pub fn system_prefers_dark_mode() -> bool {
    use std::sync::Mutex;
    use std::time::{Duration, Instant};
    static CACHE: Mutex<Option<(Instant, bool)>> = Mutex::new(None);
    if let Ok(guard) = CACHE.lock() {
        if let Some((at, val)) = *guard {
            if at.elapsed() < Duration::from_secs(3) {
                return val;
            }
        }
    }
    use windows::core::w;
    use windows::Win32::System::Registry::{
        RegCloseKey, RegOpenKeyExW, RegQueryValueExW, HKEY, HKEY_CURRENT_USER, KEY_READ,
    };
    let dark = unsafe {
        let mut hkey = HKEY::default();
        let ok = RegOpenKeyExW(
            HKEY_CURRENT_USER,
            w!(r"Software\Microsoft\Windows\CurrentVersion\Themes\Personalize"),
            Some(0),
            KEY_READ,
            &mut hkey,
        );
        if ok.is_err() {
            true
        } else {
            let mut data: u32 = 0;
            let mut size: u32 = std::mem::size_of::<u32>() as u32;
            let q = RegQueryValueExW(
                hkey,
                w!("AppsUseLightTheme"),
                None,
                None,
                Some((&mut data as *mut u32).cast::<u8>()),
                Some(&mut size),
            );
            let _ = RegCloseKey(hkey);
            if q.is_ok() {
                data == 0
            } else {
                true
            }
        }
    };
    if let Ok(mut guard) = CACHE.lock() {
        *guard = Some((Instant::now(), dark));
    }
    dark
}

#[cfg(not(target_os = "windows"))]
pub fn system_prefers_dark_mode() -> bool {
    true
}

// =========================================================================
// Always-on-Top Window Opacity & Native Windows System Tray Residency
// =========================================================================

/// Adjusts the native Win32 window opacity (`0.45..=1.0`). At `>= 0.99`, removes
/// `WS_EX_LAYERED` so DWM / WebView2 compositing has zero extra overhead.
#[cfg(target_os = "windows")]
pub fn set_window_opacity(window: &tao::window::Window, opacity: f64) {
    use tao::platform::windows::WindowExtWindows;
    use windows::Win32::Foundation::{COLORREF, HWND};
    use windows::Win32::Graphics::Gdi::{
        RedrawWindow, RDW_ALLCHILDREN, RDW_ERASE, RDW_FRAME, RDW_INVALIDATE,
    };
    use windows::Win32::UI::WindowsAndMessaging::{
        GetWindowLongW, SetLayeredWindowAttributes, SetWindowLongW, GWL_EXSTYLE, LWA_ALPHA,
        WS_EX_LAYERED,
    };
    let clamped = if opacity.is_finite() {
        opacity.clamp(0.45, 1.0)
    } else {
        1.0
    };
    let hwnd = HWND(window.hwnd() as *mut core::ffi::c_void);
    unsafe {
        let ex = GetWindowLongW(hwnd, GWL_EXSTYLE);
        if clamped >= 0.99 {
            if (ex & (WS_EX_LAYERED.0 as i32)) != 0 {
                let _ = SetWindowLongW(hwnd, GWL_EXSTYLE, ex & !(WS_EX_LAYERED.0 as i32));
                let _ = RedrawWindow(
                    Some(hwnd),
                    None,
                    None,
                    RDW_ERASE | RDW_INVALIDATE | RDW_FRAME | RDW_ALLCHILDREN,
                );
            }
        } else {
            if (ex & (WS_EX_LAYERED.0 as i32)) == 0 {
                let _ = SetWindowLongW(hwnd, GWL_EXSTYLE, ex | (WS_EX_LAYERED.0 as i32));
            }
            let alpha = (clamped * 255.0).round().clamp(115.0, 255.0) as u8;
            let _ = SetLayeredWindowAttributes(hwnd, COLORREF(0), alpha, LWA_ALPHA);
        }
    }
}

#[cfg(not(target_os = "windows"))]
pub fn set_window_opacity(_window: &tao::window::Window, _opacity: f64) {}

/// Handle to a native Windows notification-area tray icon running on a lightweight message thread.
pub struct TrayIconHandle {
    #[cfg(target_os = "windows")]
    hwnd: std::sync::Arc<std::sync::atomic::AtomicIsize>,
    #[cfg(target_os = "windows")]
    thread: Option<std::thread::JoinHandle<()>>,
}

impl TrayIconHandle {
    pub fn dismiss(mut self) {
        self.dismiss_inner();
    }

    fn dismiss_inner(&mut self) {
        #[cfg(target_os = "windows")]
        {
            use std::sync::atomic::Ordering;
            let raw = self.hwnd.swap(0, Ordering::AcqRel);
            if raw != 0 {
                use windows::Win32::Foundation::{HWND, LPARAM, WPARAM};
                use windows::Win32::UI::WindowsAndMessaging::{PostMessageW, WM_CLOSE};
                unsafe {
                    let _ = PostMessageW(
                        Some(HWND(raw as *mut core::ffi::c_void)),
                        WM_CLOSE,
                        WPARAM(0),
                        LPARAM(0),
                    );
                }
            }
            if let Some(handle) = self.thread.take() {
                if handle.thread().id() != std::thread::current().id() {
                    let _ = handle.join();
                }
            }
        }
    }
}

impl Drop for TrayIconHandle {
    fn drop(&mut self) {
        self.dismiss_inner();
    }
}

#[cfg(target_os = "windows")]
fn create_fynexo_tray_hicon() -> Option<windows::Win32::UI::WindowsAndMessaging::HICON> {
    use windows::Win32::UI::WindowsAndMessaging::CreateIcon;
    let size = 32u32;
    let rgba = render_app_icon_rgba(size);
    let mut bgra = Vec::with_capacity(rgba.len());
    let row_mask_bytes = ((size + 31) / 32 * 4) as usize;
    let mut and_mask = vec![0u8; row_mask_bytes * size as usize];
    for y in 0..size {
        for x in 0..size {
            let i = ((y * size + x) * 4) as usize;
            let r = rgba[i];
            let g = rgba[i + 1];
            let b = rgba[i + 2];
            let a = rgba[i + 3];
            bgra.push(b);
            bgra.push(g);
            bgra.push(r);
            bgra.push(a);
            if a < 128 {
                and_mask[(y as usize) * row_mask_bytes + (x as usize) / 8] |= 1 << (7 - (x % 8));
            }
        }
    }
    unsafe {
        CreateIcon(
            None,
            size as i32,
            size as i32,
            1,
            32,
            and_mask.as_ptr(),
            bgra.as_ptr(),
        )
        .ok()
    }
}

#[cfg(target_os = "windows")]
pub fn show_window_tray_icon(
    win_id: usize,
    tooltip: &str,
    proxy: EventLoopProxy<UserEvent>,
) -> Option<TrayIconHandle> {
    use std::sync::atomic::{AtomicBool, AtomicIsize, Ordering};
    use std::sync::{mpsc, Arc};
    use windows::core::{w, PCWSTR};
    use windows::Win32::Foundation::{HINSTANCE, HWND, LPARAM, LRESULT, WPARAM};
    use windows::Win32::System::LibraryLoader::GetModuleHandleW;
    use windows::Win32::UI::Shell::{
        Shell_NotifyIconW, NIF_ICON, NIF_MESSAGE, NIF_TIP, NIM_ADD, NIM_DELETE, NOTIFYICONDATAW,
    };
    use windows::Win32::UI::WindowsAndMessaging::{
        CreateWindowExW, DefWindowProcW, DestroyIcon, DestroyWindow, DispatchMessageW,
        GetMessageW, GetWindowLongPtrW, LoadIconW, PostQuitMessage, RegisterClassW,
        SetWindowLongPtrW, GWLP_USERDATA, HICON, IDI_APPLICATION, MSG, WINDOW_EX_STYLE,
        WINDOW_STYLE, WM_APP, WM_CLOSE, WM_DESTROY, WM_LBUTTONDBLCLK, WM_LBUTTONUP, WM_RBUTTONUP,
        WNDCLASSW,
    };

    const WM_TRAY_CB: u32 = WM_APP + 101;

    struct TrayCtx {
        win_id: usize,
        proxy: EventLoopProxy<UserEvent>,
        nid: NOTIFYICONDATAW,
        hwnd_slot: Arc<AtomicIsize>,
        owned_icon: Option<HICON>,
    }

    unsafe extern "system" fn tray_wnd_proc(
        hwnd: HWND,
        msg: u32,
        wparam: WPARAM,
        lparam: LPARAM,
    ) -> LRESULT {
        if msg == WM_TRAY_CB {
            let ev = (lparam.0 & 0xffff) as u32;
            if ev == WM_LBUTTONUP || ev == WM_LBUTTONDBLCLK || ev == WM_RBUTTONUP {
                let ptr = GetWindowLongPtrW(hwnd, GWLP_USERDATA) as *mut TrayCtx;
                if !ptr.is_null() {
                    let ctx = &*ptr;
                    ctx.hwnd_slot.store(0, Ordering::Release);
                    let _ = ctx.proxy.send_event(UserEvent::RestoreFromTray(ctx.win_id));
                }
                let _ = DestroyWindow(hwnd);
                return LRESULT(0);
            }
        } else if msg == WM_CLOSE {
            let _ = DestroyWindow(hwnd);
            return LRESULT(0);
        } else if msg == WM_DESTROY {
            let ptr = GetWindowLongPtrW(hwnd, GWLP_USERDATA) as *mut TrayCtx;
            if !ptr.is_null() {
                SetWindowLongPtrW(hwnd, GWLP_USERDATA, 0);
                let ctx = Box::from_raw(ptr);
                ctx.hwnd_slot.store(0, Ordering::Release);
                let _ = Shell_NotifyIconW(NIM_DELETE, &ctx.nid);
                if let Some(hicon) = ctx.owned_icon {
                    let _ = DestroyIcon(hicon);
                }
            }
            PostQuitMessage(0);
            return LRESULT(0);
        }
        DefWindowProcW(hwnd, msg, wparam, lparam)
    }

    let tip = tooltip.trim().to_string();
    let hwnd_slot = Arc::new(AtomicIsize::new(0));
    let cancelled = Arc::new(AtomicBool::new(false));
    let slot_bg = Arc::clone(&hwnd_slot);
    let cancel_bg = Arc::clone(&cancelled);
    let (tx, rx) = mpsc::channel::<bool>();

    let join = std::thread::Builder::new()
        .name(format!("fynexo-tray-{}", win_id))
        .spawn(move || unsafe {
            let hinst = GetModuleHandleW(None)
                .map(|h| HINSTANCE(h.0))
                .unwrap_or_else(|_| HINSTANCE(std::ptr::null_mut()));
            let class_name = w!("FynexoTrayHelperWnd");
            let wc = WNDCLASSW {
                lpfnWndProc: Some(tray_wnd_proc),
                hInstance: hinst,
                lpszClassName: class_name,
                ..Default::default()
            };
            let _ = RegisterClassW(&wc);

            let Ok(hwnd) = CreateWindowExW(
                WINDOW_EX_STYLE(0),
                class_name,
                PCWSTR::null(),
                WINDOW_STYLE(0),
                0,
                0,
                0,
                0,
                None,
                None,
                Some(hinst),
                None,
            ) else {
                let _ = tx.send(false);
                return;
            };

            if cancel_bg.load(Ordering::Acquire) {
                let _ = DestroyWindow(hwnd);
                return;
            }

            let owned_icon = create_fynexo_tray_hicon();
            let hicon = owned_icon
                .or_else(|| LoadIconW(None, IDI_APPLICATION).ok())
                .unwrap_or_default();

            let mut nid = NOTIFYICONDATAW {
                cbSize: std::mem::size_of::<NOTIFYICONDATAW>() as u32,
                hWnd: hwnd,
                uID: (win_id as u32).wrapping_add(1000),
                uFlags: NIF_MESSAGE | NIF_ICON | NIF_TIP,
                uCallbackMessage: WM_TRAY_CB,
                hIcon: hicon,
                ..Default::default()
            };
            let tip_utf16: Vec<u16> = tip.encode_utf16().take(126).collect();
            for (i, ch) in tip_utf16.into_iter().enumerate() {
                nid.szTip[i] = ch;
            }
            if !Shell_NotifyIconW(NIM_ADD, &nid).as_bool() {
                if let Some(ic) = owned_icon {
                    let _ = DestroyIcon(ic);
                }
                let _ = DestroyWindow(hwnd);
                let _ = tx.send(false);
                return;
            }

            let ctx = Box::new(TrayCtx {
                win_id,
                proxy,
                nid,
                hwnd_slot: Arc::clone(&slot_bg),
                owned_icon,
            });
            SetWindowLongPtrW(hwnd, GWLP_USERDATA, Box::into_raw(ctx) as isize);
            slot_bg.store(hwnd.0 as isize, Ordering::Release);
            let _ = tx.send(true);

            if cancel_bg.load(Ordering::Acquire) {
                let _ = DestroyWindow(hwnd);
            }

            let mut msg = MSG::default();
            while GetMessageW(&mut msg, None, 0, 0).as_bool() {
                DispatchMessageW(&msg);
            }
        })
        .ok()?;

    match rx.recv_timeout(std::time::Duration::from_millis(800)) {
        Ok(true) => Some(TrayIconHandle {
            hwnd: hwnd_slot,
            thread: Some(join),
        }),
        _ => {
            cancelled.store(true, Ordering::Release);
            let mut tmp = TrayIconHandle {
                hwnd: hwnd_slot,
                thread: Some(join),
            };
            tmp.dismiss_inner();
            None
        }
    }
}

#[cfg(not(target_os = "windows"))]
pub fn show_window_tray_icon(
    _win_id: usize,
    _tooltip: &str,
    _proxy: EventLoopProxy<UserEvent>,
) -> Option<TrayIconHandle> {
    None
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn safe_local_document_urls_only_allow_html_and_pdf() {
        assert!(is_safe_local_document_file_url("file:///C:/docs/index.html"));
        assert!(is_safe_local_document_file_url("file:///C:/docs/guide.htm#top"));
        assert!(is_safe_local_document_file_url("file:///C:/docs/manual.pdf?page=2"));
        assert!(!is_safe_local_document_file_url("file:///C:/Windows/win.ini"));
        assert!(!is_safe_local_document_file_url("file:///C:/Users/me/secret.txt"));
        assert!(!is_safe_local_document_file_url("https://example.com/a.html"));
    }

    #[test]
    fn procedural_window_icon_renders_valid_rgba() {
        let rgba = render_app_icon_rgba(64);
        assert_eq!(rgba.len(), 64 * 64 * 4);
        // Center pixel should be opaque bright spark color
        let c = ((32 * 64 + 32) * 4) as usize;
        assert_eq!(rgba[c + 3], 255);
        assert!(rgba[c + 2] > 180);
        // Corner pixel (0, 0) outside squircle should be transparent
        assert_eq!(rgba[3], 0);
    }
}
